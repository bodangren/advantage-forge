import { defineAsset, mixRgb, noise, rgb, sdf, Sdf, type Rgb } from '../../../src/index.js';
import { TILE, clamp01, smooth, tileNoise } from './parts/riven-turf.js';

/**
 * Riven Lands plank floor tile: the same 2 m slab, seven planks along X and body name as Chibi Quest.
 *
 * - Look: old weathered oak gone grey-brown, staggered butt joints, iron nails over the joists,
 *   splits and knots; plank ends, a heavy joist beam and a rough grey stone footing on the sides.
 * - Repeats: plank rows sit at fixed z bands and every value along X has a period of one tile (2 m).
 */

const SLAB = 0.3;
/** It divides 2 m and 0.3 m, so grid points lie on the box faces and the corners stay square. */
const CELL = 0.025;
const SKIN = 1e-6;
const PLANKS = 7;
const PW = TILE / PLANKS;
const JOIST = 0.5;

const TIMBER = rgb('#6f5a45');
const TIMBER_DARK = rgb('#4f3d2d');
const TIMBER_GREY = rgb('#726758');
const TIMBER_WARM = rgb('#7d5d40');
const WORN = rgb('#8f7a5e');
const GRAIN = rgb('#3c2e22');
const SEAM = rgb('#1f1812');
const IRON = rgb('#2c2b2b');
const IRON_LIT = rgb('#7c7872');
const BEAM = rgb('#43332a');
const STONE = rgb('#77736a');
const STONE_DARK = rgb('#55524c');
const MORTAR = rgb('#35312c');

/** Tone per plank; the two edge rows stay close, so copies show no repeated light and dark line. */
const PLANK_BASE: ReadonlyArray<Rgb> = [
  TIMBER,
  TIMBER_GREY,
  TIMBER_DARK,
  mixRgb(TIMBER, TIMBER_WARM, 0.8),
  mixRgb(TIMBER_GREY, TIMBER_DARK, 0.6),
  mixRgb(TIMBER, TIMBER_GREY, 0.5),
  mixRgb(TIMBER, TIMBER_DARK, 0.3),
];

/** Butt joint of each plank, on a joist. */
const BUTTS: ReadonlyArray<number> = [-0.75, 0.25, -0.25, 0.75, -0.75, 0.25, -0.25];

/** Knots: [x, z, half length along x, half width]. */
const KNOTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.48, -0.571, 0.05, 0.026],
  [-0.56, 0.03, 0.042, 0.022],
  [0.12, 0.857, 0.044, 0.024],
  [-0.4, -0.29, 0.034, 0.019],
];

/** Splits from wear: [x start, x end, z]. */
const SPLITS: ReadonlyArray<readonly [number, number, number]> = [
  [-0.68, -0.34, -0.815],
  [0.3, 0.72, -0.3],
  [-0.14, 0.18, 0.31],
  [0.52, 0.71, 0.62],
  [-0.73, -0.5, 0.57],
];

const plankIndex = (z: number) => Math.max(0, Math.min(PLANKS - 1, Math.floor((z + 1) / PW)));
const seamDist = (z: number) => {
  const local = (z + 1) / PW - plankIndex(z);
  return Math.min(local, 1 - local) * PW;
};
const near = (d: number, period: number) => d - period * Math.round(d / period);

const buttDist = (x: number, z: number) => Math.abs(near(x - BUTTS[plankIndex(z)]!, TILE));

/** Distance to the nearest nail: two per plank on each joist, two beside the butt joint. */
function nailDist(x: number, z: number): number {
  const i = plankIndex(z);
  const lz = z - (-1 + PW * (i + 0.5));
  const dz = Math.abs(Math.abs(lz) - PW * 0.27);
  const jx = Math.abs(near(x - 0.25, JOIST));
  const butt = buttDist(x, z);
  const atButt = Math.abs(butt - 0.035);
  return Math.hypot(Math.min(butt < 0.1 ? 1 : jx, atButt), dz);
}

function splitMask(x: number, z: number): number {
  let m = 0;
  for (const [x0, x1, zz] of SPLITS) {
    if (x < x0 || x > x1) continue;
    const t = (x - x0) / (x1 - x0);
    const wz = zz + 0.008 * tileNoise(x, zz, 30, 17);
    const w = 0.0022 + 0.004 * Math.sin(Math.PI * t);
    m = Math.max(m, 1 - smooth(w * 0.5, w * 1.4, Math.abs(z - wz)));
  }
  return m;
}

function knotAt(x: number, z: number): number {
  let d = Infinity;
  for (const [kx, kz, rx, rz] of KNOTS) d = Math.min(d, Math.hypot((x - kx) / rx, (z - kz) / rz));
  return d;
}

/** Grain: long streaks along X that bend round the knots; period 2 m in x. */
function grainAt(x: number, z: number): number {
  const i = plankIndex(z);
  const bend = 0.012 * tileNoise(x, z, 4, 23) + 0.006 * tileNoise(x, z, 11, 24);
  const u = (z + bend) * 95 + i * 7.3;
  const row = Math.floor(u);
  const f = u - row;
  const at = (r: number) => {
    const s = ((x + 1) / TILE) * 9;
    const a = Math.floor(s);
    const t = smooth(0, 1, s - a);
    const n = (k: number) => noise.random(((k % 9) + 9) % 9, r, i);
    return n(a) + (n(a + 1) - n(a)) * t;
  };
  return (at(row) + (at(row + 1) - at(row)) * smooth(0, 1, f)) * 2 - 1;
}

function topColor(x: number, z: number): Rgb {
  const i = plankIndex(z);
  let c = PLANK_BASE[i]!;
  // Past the butt joint the plank is another board with its own tone.
  const past = near(x - BUTTS[i]!, TILE) > 0;
  c = mixRgb(c, past ? TIMBER_GREY : TIMBER_DARK, 0.22);

  const patch = tileNoise(x, z + i * 0.61, 7, 25) * 0.7 + tileNoise(x, z, 17, 26) * 0.4;
  c = mixRgb(c, patch > 0 ? TIMBER_GREY : TIMBER_DARK, clamp01(Math.abs(patch) * 0.55));
  const grain = grainAt(x, z);
  c = mixRgb(c, grain > 0 ? GRAIN : WORN, Math.min(0.55, Math.abs(grain) * (grain > 0 ? 0.75 : 0.3)));
  const wear = smooth(0.05, 0.6, tileNoise(x, z, 4, 27) * 0.8 + tileNoise(x, z, 12, 28) * 0.4);
  c = mixRgb(c, WORN, wear * 0.4);
  c = mixRgb(c, WORN, 0.35 * smooth(0.034, 0.02, seamDist(z)) * smooth(0, 0.5, tileNoise(x, z, 14, 29)));

  const kd = knotAt(x, z);
  if (kd < 1.6) {
    c = mixRgb(c, GRAIN, 0.55 * smooth(1.6, 1.1, kd) * smooth(0.6, 1.0, kd));
    c = mixRgb(c, SEAM, 0.8 * smooth(0.85, 0.4, kd));
  }
  c = mixRgb(c, SEAM, splitMask(x, z) * 0.85);

  const nail = nailDist(x, z);
  c = mixRgb(c, GRAIN, 0.55 * smooth(0.034, 0.016, nail));
  c = mixRgb(c, mixRgb(IRON, IRON_LIT, smooth(0.011, 0.0, nail) * 0.6), smooth(0.018, 0.013, nail));

  const seam = Math.min(seamDist(z), buttDist(x, z) * 1.6);
  c = mixRgb(c, SEAM, 0.45 * smooth(0.03, 0.008, seam));
  return mixRgb(c, SEAM, smooth(0.013, 0.006, seam));
}

/** Height of the walking surface; it lives in the normal map only. */
function topHeight(x: number, z: number): number {
  const sd = seamDist(z);
  const g = Math.max(0, 1 - Math.min(sd, buttDist(x, z) * 1.6) / 0.022);
  let h = -0.0035 * g * g + 0.0016 * clamp01(sd / 0.05);
  h -= 0.0009 * Math.max(0, grainAt(x, z));
  h -= 0.0022 * splitMask(x, z);
  h += 0.0012 * tileNoise(x, z, 13, 30);
  const nail = nailDist(x, z);
  if (nail < 0.018) h += 0.0025 * Math.sqrt(1 - (nail / 0.018) ** 2);
  const kd = knotAt(x, z);
  if (kd < 1) h -= 0.0012 * (1 - kd * kd);
  return h;
}

/** Rough footing stones under the beam: two courses, period 2 m. */
function footing(along: number, y: number) {
  const course = y > -0.235 ? 0 : 1;
  const u = ((along + 1) / 0.4) + (course ? 0.5 : 0) + 0.09 * Math.sin(y * 60 + along * Math.PI * 4);
  const block = Math.floor(u);
  const fx = (0.5 - Math.abs(u - block - 0.5)) * 0.4;
  const top = course ? -0.235 : -0.17;
  const bottom = course ? -SLAB : -0.235;
  const fy = Math.min(top - y, y - bottom + (course ? 0.012 : 0));
  const edge = Math.min(fx, fy) + 0.006 * noise.fbm(along * 30, y * 30, 3.3, 2);
  return { block: noise.random(((block % 5) + 5) % 5, course, 33), mortar: smooth(0.011, 0.005, edge), round: smooth(0.004, 0.03, edge) };
}

/** Side color: plank ends, then a heavy joist beam, then the stone footing. */
function sideColor(x: number, y: number, z: number): Rgb {
  const onX = Math.abs(x) > Math.abs(z);
  const along = onX ? z : x;
  if (y > -0.065) {
    let c = mixRgb(topColor(x, z), GRAIN, 0.25);
    if (onX) {
      // End grain: rings round a low centre in each plank.
      const local = z - (-1 + PW * (plankIndex(z) + 0.5));
      const ring = Math.sin(Math.hypot(local, (y + 0.085) * 1.4) * 260);
      c = mixRgb(c, ring > 0 ? GRAIN : WORN, Math.abs(ring) * 0.3);
      c = mixRgb(c, SEAM, smooth(0.012, 0.005, seamDist(z)));
    } else {
      c = mixRgb(c, GRAIN, 0.5 * clamp01(noise.fbm(along * 6, y * 90, 1.1, 2) * 2));
    }
    return mixRgb(c, SEAM, 0.7 * smooth(-0.052, -0.065, y));
  }
  if (y > -0.17) {
    let c = mixRgb(BEAM, SEAM, clamp01(0.25 + noise.fbm(along * 4, y * 70, 1.7, 3)) * 0.6);
    c = mixRgb(c, TIMBER_GREY, 0.3 * clamp01(noise.fbm(along * 9, y * 40, 5.1, 2) * 2));
    const peg = Math.hypot(near(along - 0.25, JOIST), y + 0.118);
    c = mixRgb(c, IRON, smooth(0.022, 0.016, peg));
    c = mixRgb(c, IRON_LIT, smooth(0.008, 0.003, peg) * 0.6);
    return mixRgb(c, SEAM, 0.7 * smooth(-0.155, -0.17, y) + 0.5 * smooth(-0.082, -0.068, y));
  }
  const f = footing(along, y);
  let c = mixRgb(STONE, STONE_DARK, f.block);
  c = mixRgb(c, STONE_DARK, clamp01(noise.fbm(along * 16, y * 16, 2.3, 3) * 1.4) * 0.6);
  c = mixRgb(c, rgb('#8c887d'), clamp01(noise.fbm(along * 30, y * 30, 8.3, 2) * 1.4) * 0.4);
  return mixRgb(c, MORTAR, f.mortar);
}

const box = sdf.box([TILE, SLAB, TILE]).at(0, -SLAB / 2, 0);

/** The same box (±1 m, top at y = 0), side walls weighted down near the rims to lean the corner normals. */
function slabField(x: number, y: number, z: number): number {
  const w = 0.7 + 0.3 * smooth(0.016, 0.048, Math.min(Math.abs(y), Math.abs(y + SLAB)));
  const qx = w * (Math.abs(x) - 1 - SKIN);
  const qy = Math.max(y, -SLAB - y) - SKIN;
  const qz = w * (Math.abs(z) - 1 - SKIN);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
}

export default defineAsset({
  name: 'wood-floor',
  description: 'Modular 2 m weathered plank floor tile, a 0.3 m slab with its top at y = 0: dark seams, iron nails and wear on top; plank ends, a joist beam and a stone footing on the sides.',
  detail: CELL,
  reference: 'packs/riven-lands/mockups/game-set/wood-floor.jpg',
  texture: { size: 1024 },

  build(k) {
    const slab = new Sdf(slabField, box.bounds);
    const painted = slab.paintFn((x, y, z) => (y > -0.007 ? topColor(x, z) : sideColor(x, y, z)));

    // The bake reads `shape - bump`: a level height field on top, so the joint carries no tilted
    // normals, and the true box with its beam and stones on the side walls.
    const bump = (x: number, y: number, z: number) => {
      if (y > -0.0045) return slabField(x, y, z) - (y - topHeight(x, z));
      const along = Math.abs(x) > Math.abs(z) ? z : x;
      let relief = 0.0015 * noise.fbm(along * 20, y * 60, 8.8, 2);
      if (y < -0.17) {
        const f = footing(along, y);
        relief = 0.012 * f.round - 0.008 * f.mortar + 0.004 * noise.fbm(along * 22, y * 22, 8.8, 3);
      } else if (y > -0.065) relief += 0.006;
      return slabField(x, y, z) - (box.dist(x, y, z) - relief);
    };

    k.body('planks', painted, { color: '#6f5a45', roughness: 0.86, metalness: 0, bump, maxTriangles: 32, textureDensity: 2 });
  },
});
