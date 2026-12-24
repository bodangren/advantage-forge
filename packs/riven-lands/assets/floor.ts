import { defineAsset, mixRgb, noise, rgb, sdf, Sdf, type Rgb } from '../../../src/index.js';
import { clamp01, smooth, tileNoise } from './parts/riven-turf.js';

/**
 * Riven Lands dungeon floor tile: the same 2 m square, flagstone grid, wet places and body names as
 * Chibi Quest.
 *
 * - Look: rough grey slate flagstones with broken corners, hairline fractures and worn centres over
 *   black earth joints with a little dull moss; wet patches from the dripping vault.
 * - Heights: joint floor 0.072, flagstone tops 0.08, as in the source.
 * - Repeats: the joint paint and relief have a period of one tile (2 m).
 */

const TOP = 0.08;
const BASE_H = 0.072;
const SLAB_H = 0.024;
const CELL = 2 / 3;
const GROUT = 0.045;
const HALF = CELL / 2 - GROUT / 2;
const BEVEL = 0.01;

const SKIN = 1e-6;
const JOINT = rgb('#282724');
const JOINT_LIT = rgb('#4a453b');
const STONE_DEEP = rgb('#393e43');
const STONE = rgb('#585d60');
const STONE_WARM = rgb('#625f57');
const STONE_COOL = rgb('#51585d');
const STONE_PALE = rgb('#777973');
const WET = rgb('#353e45');
const MOSS = rgb('#55613f');

interface Slab {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
  readonly id: number;
}

/** Cells cut into two stones: [column, row, direction of the cut, share of the first stone]. */
const SPLITS: ReadonlyArray<readonly [number, number, 'x' | 'z', number]> = [
  [1, 0, 'x', 0.46],
  [2, 1, 'z', 0.56],
  [0, 2, 'x', 0.55],
  [0, 0, 'z', 0.4],
  [0, 1, 'x', 0.4],
  [2, 2, 'z', 0.62],
];

const SLABS: ReadonlyArray<Slab> = (() => {
  const out: Slab[] = [];
  let id = 0;
  for (let iz = 0; iz < 3; iz++)
    for (let ix = 0; ix < 3; ix++) {
      const cx = (ix - 1) * CELL;
      const cz = (iz - 1) * CELL;
      const split = SPLITS.find(([sx, sz]) => sx === ix && sz === iz);
      if (!split) {
        out.push({ x0: cx - HALF, x1: cx + HALF, z0: cz - HALF, z1: cz + HALF, id: id++ });
        continue;
      }
      const at = -CELL / 2 + CELL * split[3];
      if (split[2] === 'x') {
        out.push({ x0: cx - HALF, x1: cx + HALF, z0: cz - HALF, z1: cz + at - GROUT / 2, id: id++ });
        out.push({ x0: cx - HALF, x1: cx + HALF, z0: cz + at + GROUT / 2, z1: cz + HALF, id: id++ });
      } else {
        out.push({ x0: cx - HALF, x1: cx + at - GROUT / 2, z0: cz - HALF, z1: cz + HALF, id: id++ });
        out.push({ x0: cx + at + GROUT / 2, x1: cx + HALF, z0: cz - HALF, z1: cz + HALF, id: id++ });
      }
    }
  return out;
})();

/** One flagstone: its rectangle as a worn block with four unevenly knocked corners. */
function flagstone(s: Slab) {
  const w = s.x1 - s.x0;
  const d = s.z1 - s.z0;
  const cx = (s.x0 + s.x1) / 2;
  const cz = (s.z0 + s.z1) / 2;
  let stone = sdf.box([w, SLAB_H, d], BEVEL).at(cx, TOP - SLAB_H / 2, cz);
  for (const [k, sx, sz] of [
    [1, -1, -1],
    [2, 1, -1],
    [3, 1, 1],
    [4, -1, 1],
  ] as const) {
    const cut = 0.022 + 0.085 * noise.random(s.id, k, 19) ** 2;
    // The plane through the two points `cut` from the corner along its sides.
    const corner = sx * (cx + (sx * w) / 2) + sz * (cz + (sz * d) / 2);
    stone = stone.smoothIntersect(0.008, sdf.halfSpace([sx, 0, sz], (corner - cut) / Math.SQRT2));
  }
  return stone;
}

const slabAt = (x: number, z: number) => SLABS.find((s) => x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1);

/** Hairline fractures across single flagstones. */
const FRACTURES: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[-0.96, -0.62], [-0.82, -0.66], [-0.73, -0.57], [-0.6, -0.55], [-0.5, -0.46]],
  [[0.46, -0.96], [0.52, -0.82], [0.66, -0.76], [0.7, -0.62]],
  [[-0.3, -0.06], [-0.16, 0.02], [-0.12, 0.14], [0.04, 0.2], [0.14, 0.31]],
  [[0.72, 0.42], [0.8, 0.55], [0.93, 0.6]],
  [[-0.92, 0.2], [-0.78, 0.25], [-0.74, 0.31]],
  [[0.02, 0.56], [0.1, 0.68], [0.06, 0.8], [0.16, 0.96]],
];

function fractureAt(x: number, z: number): number {
  const wx = x + 0.012 * tileNoise(x, z, 34, 3);
  const wz = z + 0.012 * tileNoise(x, z, 34, 4);
  let m = 0;
  for (const line of FRACTURES) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1]!;
      const bx = line[i]![0] - ax;
      const bz = line[i]![1] - az;
      const t = clamp01(((wx - ax) * bx + (wz - az) * bz) / (bx * bx + bz * bz));
      const d = Math.hypot(wx - ax - bx * t, wz - az - bz * t);
      const along = (i - 1 + t) / (line.length - 1);
      const w = 0.0025 + 0.0045 * Math.sin(Math.PI * along);
      m = Math.max(m, 1 - smooth(w * 0.5, w * 1.4, d));
    }
  }
  return m;
}

/** Height of one flagstone top under its crown, for the normal map. */
function stoneRelief(x: number, z: number): number {
  const ridge = noise.fbm(x * 7, 2.2, z * 7, 3);
  return (
    0.0045 * Math.floor(ridge * 4) * 0.45 +
    0.0032 * noise.fbm(x * 18, 0, z * 18, 3) +
    0.0007 * noise.noise3(x * 60, 0, z * 60) -
    0.003 * fractureAt(x, z)
  );
}

function slabPaint(x: number, y: number, z: number): Rgb {
  const s = slabAt(x, z);
  const id = s?.id ?? 0;
  const t = clamp01((y - BASE_H) / (TOP - BASE_H));
  const pick = noise.random(id, 5, 7);
  let c = mixRgb(STONE, pick > 0.5 ? STONE_WARM : STONE_COOL, Math.abs(pick - 0.5) * 2);
  const tone = id === 7 ? 0.9 : noise.random(id, 2, 41);
  c = mixRgb(c, tone > 0.5 ? STONE_PALE : STONE_DEEP, Math.abs(tone - 0.5) * 0.65);

  const blotch = noise.fbm(x * 6, 4.4, z * 6, 3);
  c = mixRgb(c, blotch > 0 ? STONE_PALE : STONE_DEEP, Math.min(0.55, Math.abs(blotch) * 0.9));
  if (s) {
    const inset = Math.min(x - s.x0, s.x1 - x, z - s.z0, s.z1 - z) + 0.02 * noise.fbm(x * 15, 0, z * 15, 2);
    c = mixRgb(c, STONE_PALE, 0.4 * smooth(0.04, 0.16, inset) * clamp01(noise.fbm(x * 3, 1, z * 3, 2) + 0.4));
    c = mixRgb(c, STONE_PALE, 0.45 * t * smooth(0.035, 0.012, inset) * smooth(-0.1, 0.3, noise.fbm(x * 11, 6, z * 11, 2)));
  }
  const speck = noise.fbm(x * 38, y * 38, z * 38, 2);
  c = mixRgb(c, speck > 0 ? STONE_PALE : STONE_DEEP, Math.min(0.5, Math.abs(speck) * 0.55));
  c = mixRgb(c, JOINT, fractureAt(x, z) * 0.75);
  return mixRgb(c, JOINT, 0.8 * clamp01((BASE_H + 0.007 - y) / 0.008));
}

const MOSS_BLOBS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-0.33, 0.38, 0.13, 0.16],
  [0.33, -0.44, 0.1, 0.2],
  [-0.66, -0.33, 0.2, 0.09],
  [0.7, 0.33, 0.16, 0.09],
];

function jointPaint(x: number, y: number, z: number): Rgb {
  if (y < BASE_H - 0.006) return mixRgb(STONE_DEEP, JOINT, clamp01((BASE_H - y) / BASE_H));
  const grit = tileNoise(x, z, 90, 45) * 0.6 + tileNoise(x, z, 34, 46) * 0.6;
  let c = mixRgb(JOINT, JOINT_LIT, clamp01(grit));
  let moss = 0;
  for (const [mx, mz, rx, rz] of MOSS_BLOBS) {
    moss = Math.max(moss, clamp01((1 - Math.hypot((x - mx) / rx, (z - mz) / rz)) * 2));
  }
  moss *= smooth(-0.3, 0.25, noise.fbm(x * 30, 0, z * 30, 2));
  c = mixRgb(c, MOSS, moss * 0.95);
  return c;
}

const WET_PATCHES: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.1, -0.12, 0.17, 0.13],
  [-0.76, 0.08, 0.14, 0.11],
  [0.72, -0.55, 0.12, 0.1],
];

export default defineAsset({
  name: 'floor',
  description:
    'Dungeon floor tile: a 2 m square of rough grey slate flagstones over dark mossy joints, flush tops at y = 0.08, with wet patches.',
  detail: 0.008,
  reference: 'packs/riven-lands/mockups/game-set/floor.jpg',
  texture: { size: 1024 },

  build(k) {
    // Side walls weighted down near the rims, so the sampled corners stay square.
    const box = sdf.box([2, BASE_H, 2]).at(0, BASE_H / 2, 0);
    const base = new Sdf((x, y, z) => {
      const w = 0.7 + 0.3 * smooth(0.008, 0.024, Math.min(Math.abs(y), Math.abs(y - BASE_H)));
      const qx = w * (Math.abs(x) - 1 - SKIN);
      const qy = Math.abs(y - BASE_H / 2) - BASE_H / 2 - SKIN;
      const qz = w * (Math.abs(z) - 1 - SKIN);
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
    }, box.bounds);
    k.body('grout', base.paintFn(jointPaint), {
      color: '#282724',
      roughness: 0.96,
      metalness: 0,
      detail: 0.008,
      maxTriangles: 120,
      // A level height field on top, periodic, so the joint between tiles carries no tilted normals.
      bump: (x, y, z) =>
        y > BASE_H - 0.003
          ? base.dist(x, y, z) - (y - BASE_H - 0.0022 * tileNoise(x, z, 60, 47) - 0.001 * tileNoise(x, z, 24, 48))
          : 0,
    });

    const stones = sdf.union(...SLABS.map(flagstone));
    k.body('slabs', stones.paintFn(slabPaint), {
      color: '#585d60',
      roughness: 0.82,
      metalness: 0,
      detail: 0.006,
      maxTriangles: 5500,
      paintWeight: 2,
      textureDensity: 1.5,
      bump: (x, y, z) => (y > BASE_H + 0.002 ? stoneRelief(x, z) : 0.001 * noise.fbm(x * 30, y * 60, z * 30, 2)),
    });

    const wet = sdf
      .union(
        ...WET_PATCHES.map(([wx, wz, rx, rz]) => sdf.ellipsoid([rx, 0.026, rz]).at(wx, TOP + 0.005 - 0.026, wz)),
      )
      .displace(0.006, (x, y, z) => noise.fbm(x * 9, y * 9, z * 9, 2));
    k.body(
      'wet',
      wet.paintFn((x, y, z) => {
        let w = 0;
        for (const [wx, wz, rx, rz] of WET_PATCHES) {
          w = Math.max(w, clamp01((1 - Math.hypot((x - wx) / rx, (z - wz) / rz)) * 1.5));
        }
        w = w * w * (3 - 2 * w);
        return mixRgb(slabPaint(x, y, z), WET, w * 0.75);
      }),
      {
        color: '#353e45',
        roughness: 0.46,
        metalness: 0,
        detail: 0.004,
        maxTriangles: 1000,
        textureDensity: 1.5,
        bump: (x, _y, z) => stoneRelief(x, z) * 0.35,
      },
    );
  },
});
