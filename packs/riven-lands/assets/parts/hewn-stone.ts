import { mixRgb, noise, rgb, sdf, type Rgb, type Sdf } from '../../../../src/index.js';

/**
 * Riven Lands dungeon masonry, shared by the wall, the wall corner, and the stairs: hewn dark
 * grey stones with chipped arrises over a dark joint bed, pale worn tops, and dull olive moss.
 * The palette matches the Riven pillar.
 */

export const STONE = rgb('#54545a');
export const STONE_COOL = rgb('#4a4e56');
export const STONE_WARM = rgb('#5d5852');
export const STONE_LIGHT = rgb('#737069');
export const STONE_DARK = rgb('#323339');
export const EDGE = rgb('#928e85');
export const JOINT = rgb('#222126');
export const BED = rgb('#2e2d32');
export const MOSS = rgb('#4c5531');
export const MOSS_LIGHT = rgb('#62693a');
export const MOSS_DARK = rgb('#2f3625');

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/** Course heights of the dungeon wall. Every piece that meets another one uses them. */
export const COURSES: readonly (readonly [number, number])[] = [
  [0, 0.33],
  [0.33, 0.6],
  [0.6, 0.91],
  [0.91, 1.2],
];
export const GAP = 0.022;

export type Span = readonly [number, number];
export type Stone = { readonly x: Span; readonly y: Span; readonly z: Span; readonly tone: Rgb };

export const toneOf = (seed: number): Rgb => {
  const t = noise.random(seed, 3, 41);
  if (t > 0.78) return STONE_LIGHT;
  if (t > 0.52) return STONE_WARM;
  if (t > 0.25) return STONE;
  return STONE_COOL;
};

/** An angular broken piece, used as a cutter. */
export const chip = (x: number, y: number, z: number, s: number, turn = 0): Sdf =>
  sdf
    .box([s, s, s])
    .rotate(35 + turn * 7, 45 + turn * 13, 35)
    .at(x, y, z);

/**
 * One hewn stone with broken arrises. `keep` rejects a chip position, for example on a tiling
 * end or on the floor section.
 */
export const hewnStone = (
  stone: Stone,
  seed: number,
  chips: number,
  keep: (x: number, y: number, z: number) => boolean,
  notch: Span = [0.042, 0.03],
): Sdf => {
  const size = [stone.x[1] - stone.x[0], stone.y[1] - stone.y[0], stone.z[1] - stone.z[0]] as const;
  const mid = [
    (stone.x[0] + stone.x[1]) / 2,
    (stone.y[0] + stone.y[1]) / 2,
    (stone.z[0] + stone.z[1]) / 2,
  ] as const;
  const box = sdf.box([size[0], size[1], size[2]], 0.014).at(mid[0], mid[1], mid[2]);
  const cuts: Sdf[] = [];
  for (let i = 0; cuts.length < chips && i < chips * 8; i++) {
    const r = (n: number): number => noise.random(seed * 17 + i, n, 29);
    // An edge: one axis runs along it, the two other axes sit on a side.
    const along = Math.floor(r(1) * 3) % 3;
    const p: [number, number, number] = [0, 0, 0];
    for (let a = 0; a < 3; a++) {
      const sign = r(2 + a) > 0.5 ? 1 : -1;
      const t = a === along ? (r(6) - 0.5) * 0.85 : sign * 0.52;
      p[a] = mid[a]! + t * size[a]!;
    }
    if (keep(p[0], p[1], p[2])) cuts.push(chip(p[0], p[1], p[2], notch[0] + notch[1] * r(7), i));
  }
  return cuts.length > 0 ? box.subtract(sdf.union(...cuts)) : box;
};

/** The stone that holds a point, or the nearest one. */
export const stoneAt = (stones: readonly Stone[], x: number, y: number, z: number): [Stone, number] => {
  let best = stones[0]!;
  let bestD = Infinity;
  for (const s of stones) {
    const d = Math.max(s.x[0] - x, x - s.x[1], s.y[0] - y, y - s.y[1], s.z[0] - z, z - s.z[1]);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return [best, bestD];
};

/**
 * Nearness to an edge of the stone box, in [0, 1], for the pale broken arrises. Every ramp in the
 * stone paint is wider than a mesh cell, so vertex-color builds add no seams to it.
 */
export const rim = (s: Stone, x: number, y: number, z: number): number => {
  const d = [
    Math.min(Math.abs(x - s.x[0]), Math.abs(s.x[1] - x)),
    Math.min(Math.abs(y - s.y[0]), Math.abs(s.y[1] - y)),
    Math.min(Math.abs(z - s.z[0]), Math.abs(s.z[1] - z)),
  ].sort((a, b) => a - b);
  return smoothstep(0.045, 0.004, d[1]!);
};

/** Shared stone surface: broad stains, grain, and moss low on the masonry. */
export const weather = (base: Rgb, x: number, y: number, z: number): Rgb => {
  const broad = noise.fbm(x * 6, y * 5, z * 6, 2, 4);
  let c = mixRgb(base, STONE_DARK, smoothstep(-0.05, 0.45, broad) * 0.5);
  c = mixRgb(c, STONE_LIGHT, smoothstep(0.0, 0.5, -broad) * 0.4);
  c = mixRgb(c, STONE_LIGHT, smoothstep(-0.7, 0.7, noise.noise3(x * 17, y * 17, z * 17, 9)) * 0.16);
  c = mixRgb(c, STONE_DARK, smoothstep(0.2, 0.0, y) * 0.35);
  const m = noise.fbm(x * 5, y * 7, z * 5, 3, 29);
  return mixRgb(c, MOSS, smoothstep(0.0, 0.36, m) * smoothstep(0.34, 0.04, y) * 0.75);
};

/** The paint of a set of wall stones: tone, wear, and the pale top that reads from above. */
export const stonePaint =
  (stones: readonly Stone[], topAt: (x: number, z: number) => number) =>
  (x: number, y: number, z: number): Rgb => {
    const [stone] = stoneAt(stones, x, y, z);
    let c = mixRgb(weather(stone.tone, x, y, z), EDGE, rim(stone, x, y, z) * 0.45);
    // Each stone is darker toward its foot, so the courses separate without a hard line.
    c = mixRgb(c, STONE_DARK, smoothstep(stone.y[0] + 0.14, stone.y[0], y) * 0.28);
    c = mixRgb(c, STONE_LIGHT, smoothstep(stone.y[1] - 0.06, stone.y[1], y) * 0.3);
    const top = topAt(x, z);
    return mixRgb(c, EDGE, smoothstep(top - 0.04, top - 0.004, y) * 0.6);
  };

/**
 * The dressed face of the dungeon stone: darkened tone, pale broken arrises that stay readable at
 * tile size, and a paler top surface.
 */
export const dressedPaint = (
  stones: readonly Stone[],
  topAt: (x: number, z: number) => number,
): ((x: number, y: number, z: number) => Rgb) => {
  const base = stonePaint(stones, topAt);
  return (x, y, z) => {
    const [stone] = stoneAt(stones, x, y, z);
    let c = mixRgb(mixRgb(base(x, y, z), STONE_COOL, 0.3), STONE_DARK, 0.18);
    const broken = smoothstep(-0.3, 0.3, noise.fbm(x * 13, y * 13, z * 13, 2, 61));
    c = mixRgb(c, EDGE, rim(stone, x, y, z) * (0.15 + 0.55 * broken));
    // Moss climbs the foot of the masonry in patches, over the darkened stone.
    const m = noise.fbm(x * 4.5, y * 6, z * 4.5, 2, 37);
    c = mixRgb(c, MOSS, smoothstep(-0.1, 0.3, m) * smoothstep(0.3, 0.04, y) * 0.7);
    const top = topAt(x, z);
    return mixRgb(c, EDGE, smoothstep(top - 0.045, top - 0.004, y) * 0.55);
  };
};

/** Rough hewn faces. The tiling ends and the floor section stay exact. */
export const roughen = (solid: Sdf): Sdf =>
  solid.displace(
    0.012,
    (x, y, z) =>
      smoothstep(1.0, 0.9, Math.max(Math.abs(x), Math.abs(z))) *
      smoothstep(0.01, 0.07, y) *
      noise.fbm(x * 9, y * 9, z * 9, 2, 51),
  );

export const stoneBump = (x: number, y: number, z: number): number =>
  0.0035 * noise.fbm(x * 17, y * 17, z * 17, 3, 21) + 0.0009 * noise.noise3(x * 75, y * 75, z * 75, 7);

/**
 * A low, ragged moss tuft with the footprint [rx, rz] at a point on the floor: three round lobes
 * about `ry` high, each rooted in the floor. Cut the union at y = 0. A capsule gives an exact
 * distance, so the mesh has no holes.
 */
export const tuft = (
  x: number,
  z: number,
  rx: number,
  rz: number,
  seed: number,
  ry = Math.min(rx, rz) * 0.55,
): Sdf => {
  const alongX = rx >= rz;
  const long = Math.max(rx, rz);
  const short = Math.min(rx, rz);
  const lobe = (i: number, offset: number, size: number): Sdf => {
    const r = short * size * 1.1;
    const run = offset * Math.max(0, long - r);
    const side = (noise.random(seed, i, 13) - 0.5) * short * 0.5;
    // Never taller than its radius, so a lobe stays a low dome and not a peg.
    const top = Math.min(ry * (0.55 + 0.5 * noise.random(seed, i, 23)), r * 0.8);
    const cx = x + (alongX ? run : side);
    const cz = z + (alongX ? side : run);
    return sdf.capsule([cx, Math.min(0, top - r) - 0.001, cz], [cx, top - r, cz], r);
  };
  return sdf.smoothUnion(0.014, lobe(1, -1, 0.8), lobe(2, -0.05, 1), lobe(3, 1, 0.7));
};

export const mossPaint = (x: number, y: number, z: number): Rgb => {
  const n = noise.fbm(x * 15, y * 15, z * 15, 2, 5);
  const c = mixRgb(mixRgb(MOSS, MOSS_LIGHT, smoothstep(0.0, 0.5, n)), MOSS_DARK, smoothstep(0.0, 0.5, -n));
  return mixRgb(c, MOSS_DARK, smoothstep(0.045, 0.0, y) * 0.6);
};

export const mossBump = (x: number, y: number, z: number): number =>
  0.005 * noise.fbm(x * 30, y * 30, z * 30, 2);
