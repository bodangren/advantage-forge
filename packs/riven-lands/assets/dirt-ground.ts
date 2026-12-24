import { defineAsset, noise, rgb, mixRgb, sdf, Sdf } from '../../../src/index.js';

/**
 * Riven Lands bare-dirt ground tile: the same 2 m slab, pebble places and body names as Chibi Quest.
 *
 * - Look: dry packed earth, muted and grounded: fine hair cracks, sunk gravel, dark stony sides.
 * - Repeats: every top-face value has a period of one tile (2 m), so copies join with no seam.
 *   No patch, crack or stone is large or dark enough to mark the grid.
 * - Value: a mid-light dusty tan, lighter than leather and cloth, so figures stand out on it.
 */

const TILE = 2;
const SLAB = 0.3;
/**
 * Mesh cell of the slab: it divides 2 m and 0.3 m, so grid points lie on the box faces. SKIN puts
 * them just inside, so the mesher puts its vertices on the box corners and the edges stay square.
 */
const CELL = 0.0125;
const SKIN = 1e-6;

const DIRT = rgb('#826849');
const DIRT_WARM = rgb('#8a6c4a');
const DIRT_DARK = rgb('#6b533c');
const DIRT_DUST = rgb('#94805f');
const CRACK = rgb('#423125');
const GRIT = rgb('#938570');
const GRIT_SHADE = rgb('#554232');
const SOIL = rgb('#56402c');
const STRATA = rgb('#3a2a1e');
const SIDE_STONE = rgb('#6d5f4f');
const PEBBLE = rgb('#8a7b65');
const PEBBLE_DARK = rgb('#6d5b47');

const wrap = (i: number, n: number) => ((i % n) + n) % n;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Shortest offset on the repeating tile. */
const near = (d: number) => d - TILE * Math.round(d / TILE);

/** Value noise in [-1, 1] that repeats every tile; `cells` lattice steps per tile. */
function tileNoise(x: number, z: number, cells: number, seed: number): number {
  const u = (x / TILE) * cells;
  const v = (z / TILE) * cells;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const su = fu * fu * (3 - 2 * fu);
  const sv = fv * fv * (3 - 2 * fv);
  const at = (a: number, b: number) => noise.random(wrap(a, cells), wrap(b, cells), seed);
  const low = at(i, j) + (at(i + 1, j) - at(i, j)) * su;
  const high = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * su;
  return (low + (high - low) * sv) * 2 - 1;
}

/** Hair cracks of dry earth, as polylines spread evenly over the tile. */
const CRACKS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[-0.78, -0.7], [-0.72, -0.67], [-0.68, -0.69], [-0.62, -0.63]],
  [[-0.14, -0.78], [-0.1, -0.71], [-0.11, -0.66]],
  [[0.52, -0.82], [0.6, -0.79], [0.64, -0.81], [0.71, -0.77]],
  [[-0.5, -0.24], [-0.44, -0.2], [-0.43, -0.14]],
  [[0.1, -0.3], [0.17, -0.27], [0.21, -0.29], [0.29, -0.24]],
  [[0.17, -0.27], [0.19, -0.2]],
  [[0.74, -0.18], [0.77, -0.12], [0.84, -0.09]],
  [[-0.92, 0.12], [-0.85, 0.15], [-0.8, 0.13]],
  [[-0.22, 0.2], [-0.17, 0.26], [-0.18, 0.31], [-0.12, 0.36]],
  [[0.42, 0.3], [0.5, 0.33], [0.55, 0.31]],
  [[-0.62, 0.66], [-0.58, 0.72], [-0.5, 0.74]],
  [[0.06, 0.82], [0.13, 0.8], [0.17, 0.83]],
  [[0.8, 0.62], [0.83, 0.69], [0.82, 0.74], [0.87, 0.8]],
  [[0.96, -0.5], [1.02, -0.46], [1.08, -0.47]],
  [[-0.34, 0.97], [-0.31, 1.03], [-0.33, 1.08]],
];

function crackAt(x: number, z: number): number {
  const wx = x + 0.008 * tileNoise(x, z, 40, 3);
  const wz = z + 0.008 * tileNoise(x, z, 40, 4);
  let amount = 0;
  for (const line of CRACKS) {
    const [ox, oz] = line[0]!;
    const px = near(wx - ox);
    const pz = near(wz - oz);
    if (Math.abs(px) > 0.3 || Math.abs(pz) > 0.3) continue;
    for (let i = 1; i < line.length; i++) {
      const ax = line[i - 1]![0] - ox;
      const az = line[i - 1]![1] - oz;
      const bx = line[i]![0] - ox - ax;
      const bz = line[i]![1] - oz - az;
      const t = clamp01(((px - ax) * bx + (pz - az) * bz) / (bx * bx + bz * bz));
      const d = Math.hypot(px - ax - bx * t, pz - az - bz * t);
      // Widest in the middle of the line, thin at its two ends.
      const along = (i - 1 + t) / (line.length - 1);
      const width = 0.003 + 0.0045 * Math.sin(Math.PI * along);
      amount = Math.max(amount, 1 - smooth(width * 0.6, width * 1.4, d));
    }
  }
  return amount;
}

const GRIT_CELLS = 22;

/** Sunk gravel: the stone under a point (body), its shadow on the south-east side, and its height. */
function gritAt(x: number, z: number) {
  const size = TILE / GRIT_CELLS;
  const ci = Math.floor(x / size);
  const cj = Math.floor(z / size);
  let body = 0;
  let shade = 0;
  let height = 0;
  let tone = 0.5;
  for (let a = ci - 1; a <= ci + 1; a++) {
    for (let b = cj - 1; b <= cj + 1; b++) {
      const i = wrap(a, GRIT_CELLS);
      const j = wrap(b, GRIT_CELLS);
      const crowd = 0.3 + 0.3 * tileNoise((a + 0.5) * size, (b + 0.5) * size, 5, 61);
      if (noise.random(i, j, 1) > crowd) continue;
      const r = 0.008 + 0.014 * noise.random(i, j, 2) ** 2;
      const dx = x - (a + noise.random(i, j, 3)) * size;
      const dz = z - (b + noise.random(i, j, 4)) * size;
      const wobble = 1 + 0.25 * tileNoise(x, z, 90, 9);
      const d = Math.hypot(dx, dz) * wobble;
      const cover = 1 - smooth(r * 0.75, r * 1.15, d);
      if (cover > body) {
        body = cover;
        tone = noise.random(i, j, 5);
      }
      shade = Math.max(shade, 1 - smooth(r * 0.7, r * 1.4, Math.hypot(dx - r * 0.55, dz - r * 0.55) * wobble));
      height = Math.max(height, r * 0.45 * Math.sqrt(Math.max(0, 1 - (d / (r * 1.15)) ** 2)));
    }
  }
  return { body, shade: shade * (1 - body), height, tone };
}

function topColor(x: number, z: number) {
  const bx = x + 0.12 * tileNoise(x, z, 6, 21);
  const bz = z + 0.12 * tileNoise(x, z, 6, 22);
  const broad = tileNoise(bx, bz, 5, 11) * 0.65 + tileNoise(bx, bz, 11, 12) * 0.35;
  const mid = tileNoise(bx, bz, 13, 31);
  const grain = tileNoise(x, z, 64, 41);

  let c = mixRgb(DIRT, DIRT_WARM, clamp01(0.5 + 0.8 * tileNoise(bx, bz, 5, 13)));
  c = mixRgb(c, DIRT_DARK, 0.38 * smooth(0.0, 0.7, -broad) + 0.16 * smooth(0.1, 0.8, -mid));
  c = mixRgb(c, DIRT_DUST, 0.32 * smooth(0.05, 0.7, broad) + 0.14 * smooth(0.2, 0.8, mid));
  c = mixRgb(c, grain > 0 ? DIRT_DUST : DIRT_DARK, Math.abs(grain) * 0.16);

  const grit = gritAt(x, z);
  c = mixRgb(c, GRIT_SHADE, grit.shade * 0.6);
  c = mixRgb(c, mixRgb(GRIT, DIRT_DARK, grit.tone * 0.8), grit.body * 0.7);
  return mixRgb(c, CRACK, crackAt(x, z) * 0.75);
}

/** Rounded stones set in the side walls, two courses deep; `lit` is their upper part. */
function sideStone(along: number, y: number) {
  const size = TILE / 11;
  const at = Math.floor(along / size);
  let body = 0;
  let lit = 0;
  let shade = 0;
  let height = 0;
  for (let a = at - 1; a <= at + 1; a++) {
    for (let row = 0; row < 2; row++) {
      const i = wrap(a, 11);
      if (noise.random(i, row, 71) > 0.65) continue;
      const rx = 0.014 + 0.048 * noise.random(i, row, 72) ** 2;
      const ry = rx * (0.55 + 0.2 * noise.random(i, row, 73));
      const dx = along - (a + 0.2 + 0.6 * noise.random(i, row, 74)) * size;
      const dy = y - (-0.095 - 0.08 * row - 0.085 * noise.random(i, row, 75));
      const wobble = 1 + 0.5 * noise.fbm(along * 28, y * 28, 6.6, 2);
      const d = Math.hypot(dx / rx, dy / ry) * wobble;
      const cover = 1 - smooth(0.8, 1.1, d);
      if (cover > body) {
        body = cover;
        lit = clamp01(0.5 + dy / ry);
      }
      shade = Math.max(shade, 1 - smooth(0.8, 1.3, Math.hypot(dx / rx, (dy + ry * 0.6) / ry) * wobble));
      height = Math.max(height, ry * 0.4 * Math.sqrt(Math.max(0, 1 - (d / 1.1) ** 2)));
    }
  }
  return { body, lit, shade: shade * (1 - body), height };
}

/** Side color: a ragged lip of the top color over dark packed earth with set stones. */
function sideColor(x: number, y: number, z: number) {
  const along = Math.abs(x) > Math.abs(z) ? z : x;
  const drip =
    0.04 + 0.016 * Math.sin(along * Math.PI * 3 + 0.7) + 0.012 * Math.sin(along * Math.PI * 7 + 2.1) +
    0.012 * noise.fbm(along * 18, 2.3, 4.1, 2);
  if (y > -drip) return mixRgb(topColor(x, z), DIRT_DARK, 0.3 * smooth(0, drip, -y));
  let c = mixRgb(SOIL, STRATA, smooth(0.04, SLAB, -y));
  c = mixRgb(c, STRATA, 0.7 * (1 - smooth(0, 0.018, -y - drip)));
  const clump = noise.fbm(along * 11, y * 14, 11.7, 3);
  c = mixRgb(c, clump > 0 ? STRATA : SOIL, Math.min(1, Math.abs(clump) * 1.4) * 0.5);
  const stone = sideStone(along, y);
  c = mixRgb(c, STRATA, stone.shade * 0.8);
  return mixRgb(c, mixRgb(SOIL, SIDE_STONE, 0.3 + 0.7 * stone.lit), stone.body * 0.85);
}

const box = sdf.box([TILE, SLAB, TILE]).at(0, -SLAB / 2, 0);

/**
 * The same box surface (±1 m, top at y = 0) with the side walls weighted down near the top and
 * bottom, so the corner normals lean to the vertical.
 */
function slabField(x: number, y: number, z: number): number {
  const w = 0.7 + 0.3 * smooth(0.008, 0.024, Math.min(Math.abs(y), Math.abs(y + SLAB)));
  const qx = w * (Math.abs(x) - 1 - SKIN);
  const qy = Math.max(y, -SLAB - y) - SKIN;
  const qz = w * (Math.abs(z) - 1 - SKIN);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
}

/** Relief of the walking surface; it lives in the normal map only. */
function topHeight(x: number, z: number): number {
  return (
    0.006 * tileNoise(x, z, 9, 51) +
    0.0022 * tileNoise(x, z, 34, 52) +
    gritAt(x, z).height -
    0.004 * crackAt(x, z)
  );
}

export default defineAsset({
  name: 'dirt-ground',
  description: 'Modular 2 m square bare-dirt ground tile, a 0.3 m slab with its top at y = 0; cracked dry earth over stony sides.',
  detail: 0.012,
  reference: 'packs/riven-lands/mockups/game-set/dirt-ground.jpg',

  build(k) {
    const slab = new Sdf(slabField, box.bounds);
    const painted = slab.paintFn((x, y, z) => (y > -0.007 ? topColor(x, z) : sideColor(x, y, z)));

    // The bake reads `shape - bump`: a level height field on top, so the joint carries no tilted
    // normals, and the true box with its stones on the side walls.
    const bump = (x: number, y: number, z: number) => {
      if (y > -0.0045) return slabField(x, y, z) - (y - topHeight(x, z));
      const along = Math.abs(x) > Math.abs(z) ? z : x;
      const relief = sideStone(along, y).height + 0.004 * noise.fbm(along * 16, y * 16, 8.8, 2);
      return slabField(x, y, z) - (box.dist(x, y, z) - relief);
    };

    k.body('dirt', painted, { color: '#826849', roughness: 0.95, metalness: 0, detail: CELL, bump, maxTriangles: 8000 });

    // The five Chibi Quest pebble places and heights, as flat-topped irregular field stones.
    const stones: ReadonlyArray<readonly [number, number, number, number]> = [
      [-0.62, -0.45, 0.02, 25],
      [0.35, 0.58, 0.018, -40],
      [-0.18, 0.72, 0.016, 70],
      [0.68, -0.55, 0.019, 10],
      [-0.78, 0.32, 0.015, -65],
    ];
    const pebbles = sdf
      .union(
        ...stones.map(([px, pz, r, turn]) =>
          sdf.ellipsoid([r * 1.45, r, r * 1.05]).rotateY(turn).at(px, r * 0.6, pz),
        ),
      )
      .paintFn((x, y, z) => {
        const mottle = clamp01(0.5 + noise.fbm(x * 60, y * 60, z * 60, 2));
        const c = mixRgb(PEBBLE, PEBBLE_DARK, 0.5 * mottle);
        return mixRgb(c, DIRT_DARK, 1 - smooth(0.002, 0.014, y));
      });
    k.body('pebbles', pebbles, { color: '#8a7b65', roughness: 0.9, metalness: 0, maxTriangles: 318 });
  },
});
