import { defineAsset, mixRgb, noise, rgb, sdf } from '../../../src/index.js';

/**
 * Design note: Riven Lands crate, from mockups/game-set/crate.jpg.
 *
 * Same footprint as Chibi Quest: 0.54 x 0.41 x 0.44 m (X, Y, Z), stands on y = 0, faces +Z.
 * One idea: an open slatted crate of heavy dark timber, with a square block at every corner.
 * Detail: 4 posts, 8 corner blocks, 8 rails, 2 slats on each side, a slatted floor;
 * pale worn edges, long grain splits, and nail holes. No metal.
 */

type Kind = 'block' | 'post' | 'rail' | 'slat' | 'floor';
type V3 = [number, number, number];
interface Piece {
  kind: Kind;
  c: V3;
  s: V3;
  grain: 0 | 1 | 2;
  turn: 0 | 1 | 2;
  deg: number;
  id: number;
}

const WOOD = rgb('#54433a');
const WOOD_WARM = rgb('#62493e');
const WOOD_COOL = rgb('#493f3a');
const WOOD_DEEP = rgb('#31241f');
const WORN = rgb('#a8896e');
const END = rgb('#5c4a3a');
const CRACK = rgb('#17100b');

const W = 0.54;
const H = 0.41;
const D = 0.44;
const BX = 0.106;
const BY = 0.12;
const BZ = 0.102;
const POST = 0.07;
const BLOCK_X = W / 2 - BX / 2;
const BLOCK_Z = D / 2 - BZ / 2;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const PIECES: Piece[] = [];
const add = (kind: Kind, c: V3, s: V3, grain: 0 | 1 | 2, turn: 0 | 1 | 2 = 1, deg = 0) => {
  PIECES.push({ kind, c, s, grain, turn, deg, id: PIECES.length });
};
const jit = (n: number) => noise.random(n, 11, 3) - 0.5;

for (const sx of [-1, 1]) {
  for (const sz of [-1, 1]) {
    const n = PIECES.length;
    add('block', [sx * BLOCK_X, H - BY / 2, sz * BLOCK_Z], [BX, BY, BZ], 1, 1, jit(n) * 3);
    add('block', [sx * BLOCK_X, BY / 2, sz * BLOCK_Z], [BX, BY, BZ], 1, 1, jit(n + 1) * 3);
    add('post', [sx * (W / 2 - 0.012 - POST / 2), H / 2, sz * (D / 2 - 0.012 - POST / 2)], [POST, H - BY, POST], 1);
  }
}

const RAIL_T = 0.046;
const SLAT_T = 0.03;
const spanX = W - 2 * BX + 0.04;
const spanZ = D - 2 * BZ + 0.04;
for (const side of [-1, 1]) {
  const rz = side * (D / 2 - 0.016 - RAIL_T / 2);
  const rx = side * (W / 2 - 0.016 - RAIL_T / 2);
  add('rail', [0, 0.35, rz], [spanX, 0.068, RAIL_T], 0, 2, side * 0.7);
  add('rail', [0, 0.046, rz], [spanX, 0.062, RAIL_T], 0, 2, -side * 0.6);
  add('rail', [rx, 0.35, 0], [RAIL_T, 0.068, spanZ], 2, 0, -side * 0.9);
  add('rail', [rx, 0.046, 0], [RAIL_T, 0.062, spanZ], 2, 0, side * 0.7);
  const sz = side * (D / 2 - 0.034 - SLAT_T / 2);
  const sx = side * (W / 2 - 0.034 - SLAT_T / 2);
  add('slat', [0, 0.25, sz], [W - 0.1, 0.075, SLAT_T], 0, 2, side * 0.9);
  add('slat', [0, 0.161, sz], [W - 0.1, 0.076, SLAT_T], 0, 2, -side * 0.6);
  add('slat', [sx, 0.25, 0], [SLAT_T, 0.075, D - 0.1], 2, 0, side * 0.8);
  add('slat', [sx, 0.161, 0], [SLAT_T, 0.076, D - 0.1], 2, 0, -side * 1.0);
}
for (let i = 0; i < 4; i++) {
  add('floor', [-0.165 + i * 0.11, 0.031, 0], [0.098, 0.022, D - 0.09], 2, 1, jit(40 + i) * 2);
}

const toLocal = (p: Piece, x: number, y: number, z: number): V3 => {
  const d: V3 = [x - p.c[0], y - p.c[1], z - p.c[2]];
  if (p.deg === 0) return d;
  const i = (p.turn + 1) % 3;
  const j = (p.turn + 2) % 3;
  const a = (-p.deg * Math.PI) / 180;
  const u = d[i]!;
  const v = d[j]!;
  d[i] = u * Math.cos(a) - v * Math.sin(a);
  d[j] = u * Math.sin(a) + v * Math.cos(a);
  return d;
};

const locate = (x: number, y: number, z: number) => {
  let best = PIECES[0]!;
  let bestQ: V3 = [0, 0, 0];
  let bestD = 9;
  for (const p of PIECES) {
    const q = toLocal(p, x, y, z);
    const ex = Math.abs(q[0]) - p.s[0] / 2;
    const ey = Math.abs(q[1]) - p.s[1] / 2;
    const ez = Math.abs(q[2]) - p.s[2] / 2;
    const out = Math.hypot(Math.max(ex, 0), Math.max(ey, 0), Math.max(ez, 0));
    const dist = Math.abs(out + Math.min(0, Math.max(ex, ey, ez)));
    if (dist < bestD) {
      bestD = dist;
      best = p;
      bestQ = q;
    }
  }
  return { p: best, q: bestQ };
};

/** Face coordinates: the face normal axis, the along-grain coordinate, and the cross-grain coordinate. */
const face = (p: Piece, q: V3) => {
  const gap = [0, 1, 2].map((i) => p.s[i]! / 2 - Math.abs(q[i]!));
  let n = 0;
  if (gap[1]! < gap[n]!) n = 1;
  if (gap[2]! < gap[n]!) n = 2;
  const edge = [...gap].sort((a, b) => a - b)[1]!;
  const l = n === p.grain ? (p.grain + 2) % 3 : p.grain;
  const c = 3 - n - l;
  const key = p.id * 7 + n * 2 + (q[n]! > 0 ? 1 : 0);
  return { n, l, c, key, u: q[l]!, v: q[c]!, len: p.s[l]!, wide: p.s[c]!, edge };
};

/** 0 outside a split, 1 in its middle. */
const split = (f: ReturnType<typeof face>, kind: Kind) => {
  const count = kind === 'block' ? 2 : kind === 'floor' ? 1 : 3;
  let m = 0;
  for (let k = 0; k < count; k++) {
    const r = (s: number) => noise.random(f.key, k, s);
    if (r(9) < 0.25) continue;
    const half = f.len * (kind === 'block' ? 0.12 + 0.2 * r(1) : 0.1 + 0.24 * r(1));
    const fromEnd = kind === 'block' || r(2) < 0.35;
    const u0 = fromEnd ? (r(3) < 0.5 ? -1 : 1) * (f.len / 2 - half * 0.6) : (r(3) - 0.5) * f.len * 0.7;
    const t = 1 - Math.pow((f.u - u0) / half, 2);
    if (t <= 0) continue;
    const v0 = (r(4) - 0.5) * f.wide * 0.7 + (r(5) - 0.5) * 0.2 * (f.u - u0);
    const wob = noise.fbm(f.u * 45 + f.key, k * 3.7, 0.5, 2) * 0.006;
    const w = (0.0008 + 0.0019 * r(6)) * Math.sqrt(t);
    m = Math.max(m, 1 - smooth(w * 0.6, w * 1.7, Math.abs(f.v - v0 - wob)));
  }
  return m;
};

/** A jagged check that runs from the top or bottom edge of a block face: 1 in its middle. */
const fork = (f: ReturnType<typeof face>) => {
  if (f.n === 1 || noise.random(f.key, 31, 1) < 0.35) return 0;
  const end = noise.random(f.key, 32, 1) < 0.5 ? -1 : 1;
  const depth = (end * f.len) / 2 - f.u;
  const reach = 0.022 + 0.04 * noise.random(f.key, 33, 1);
  const t = 1 - (end * depth) / reach;
  if (t <= 0 || t > 1.2) return 0;
  const v0 = (noise.random(f.key, 34, 1) - 0.5) * f.wide * 0.7;
  const zig = noise.fbm(f.u * 120 + f.key, 2.3, 0.5, 2) * 0.012;
  const w = 0.0006 + 0.0028 * Math.min(1, t);
  return 1 - smooth(w * 0.5, w * 1.8, Math.abs(f.v - v0 - zig));
};

/** Nail hole on the two outer side faces of a corner block. */
const nail = (p: Piece, q: V3, f: ReturnType<typeof face>) => {
  if (p.kind !== 'block' || f.n === 1 || Math.sign(q[f.n]!) !== Math.sign(p.c[f.n]!)) return 9;
  const ou = (noise.random(f.key, 21, 1) - 0.5) * 0.056;
  const ov = (noise.random(f.key, 22, 1) - 0.5) * 0.05;
  const rough = 1 + 0.45 * noise.fbm(f.u * 260 + f.key, f.v * 260, 0.5, 2);
  return (Math.hypot(f.u - ou, (f.v - ov) * 1.25) / 0.0068) * rough;
};

const paint = (x: number, y: number, z: number) => {
  const { p, q } = locate(x, y, z);
  const f = face(p, q);
  const pick = noise.random(p.id, 4, 4);
  let c = mixRgb(mixRgb(WOOD_COOL, WOOD_WARM, pick), WOOD, 0.4);
  if (p.kind === 'floor') c = mixRgb(c, WOOD_DEEP, 0.55);
  const wob = noise.fbm(f.u * 7 + p.id, f.v * 12, f.n, 2) * 0.01;
  const streak = noise.fbm(f.u * 8 + f.key * 3.1, (f.v + wob) * 90, f.key * 1.7, 3);
  c = mixRgb(c, WOOD_DEEP, 0.75 * smooth(0.02, 0.45, streak));
  c = mixRgb(c, WORN, 0.28 * smooth(0.18, 0.55, -streak));
  if (p.kind === 'block' && f.n === 1) {
    const ring = Math.sin(Math.hypot(q[0] - 0.035, q[2] + 0.022) * 430 + 5 * noise.fbm(x * 30, y * 30, z * 30, 2));
    c = mixRgb(END, WOOD_DEEP, 0.16 * smooth(0.2, 0.9, ring) + 0.4 * smooth(0.0, 0.5, noise.fbm(x * 24, y, z * 24, 3)));
  }
  c = mixRgb(c, WOOD_DEEP, 0.4 * (1 - smooth(0.0, 0.17, y)));

  const inner = f.n !== 1 && p.kind !== 'block' && Math.sign(q[f.n]!) !== Math.sign(p.c[f.n]!) && p.c[f.n] !== 0;
  if (inner) c = mixRgb(c, CRACK, 0.3);

  const ragged = noise.fbm(x * 55, y * 55, z * 55, 2);
  const wear = 1 - smooth(0.0025, 0.0072, f.edge + ragged * 0.006);
  const patch = smooth(-0.35, 0.15, noise.fbm(x * 13 + 5, y * 13, z * 13, 2));
  const lit = p.kind === 'floor' || inner ? 0.25 : p.kind === 'slat' ? 0.6 : 0.95;
  c = mixRgb(c, WORN, lit * wear * (0.35 + 0.65 * patch));

  c = mixRgb(c, CRACK, 0.92 * split(f, p.kind));
  if (p.kind === 'block') {
    const nick = fork(f);
    c = mixRgb(c, WORN, 0.45 * smooth(0.05, 0.3, nick) * (1 - smooth(0.45, 0.75, nick)));
    c = mixRgb(c, CRACK, smooth(0.4, 0.75, nick));
  }
  const e = nail(p, q, f);
  c = mixRgb(c, WORN, 0.22 * (1 - smooth(1.25, 1.7, e)) * smooth(0.85, 1.15, e));
  return mixRgb(c, CRACK, 1 - smooth(0.8, 1.1, e));
};

const bump = (x: number, y: number, z: number) => {
  const { p, q } = locate(x, y, z);
  const f = face(p, q);
  const grain = noise.fbm(f.u * 9 + f.key * 3.1, f.v * 110, f.key * 1.7, 3);
  const check = p.kind === 'block' ? fork(f) : 0;
  return -0.0011 * smooth(0.0, 0.5, grain) - 0.0028 * Math.max(split(f, p.kind), check) - 0.003 * (1 - smooth(0.7, 1.3, nail(p, q, f)));
};

const solid = (p: Piece) => {
  let s = sdf.box(p.s, p.kind === 'block' ? 0.009 : p.kind === 'floor' ? 0.004 : 0.007);
  if (p.deg !== 0) s = p.turn === 0 ? s.rotateX(p.deg) : p.turn === 1 ? s.rotateY(p.deg) : s.rotateZ(p.deg);
  return s.at(...p.c);
};

/** A hewn, uneven surface. */
const hewn = (x: number, y: number, z: number) => noise.fbm(x * 17, y * 17, z * 17, 2);

const CHIPS: [V3, V3][] = [
  [[BLOCK_X + BX / 2, H, BLOCK_Z - 0.01], [0.017, 0.022, 0.014]],
  [[BLOCK_X - 0.006, H, D / 2], [0.011, 0.012, 0.016]],
  [[-W / 2, H - BY + 0.012, D / 2], [0.018, 0.017, 0.018]],
  [[W / 2, BY, -BLOCK_Z + 0.01], [0.016, 0.014, 0.018]],
  [[-BLOCK_X + BX / 2, H, -BLOCK_Z + 0.015], [0.014, 0.018, 0.016]],
  [[-BLOCK_X + 0.012, H, D / 2], [0.014, 0.013, 0.012]],
  [[BLOCK_X - BX / 2, 0.052, D / 2], [0.011, 0.018, 0.01]],
  [[-W / 2, 0.022, BLOCK_Z + 0.02], [0.012, 0.016, 0.012]],
  [[0.055, 0.384, D / 2 - 0.016], [0.022, 0.008, 0.012]],
  [[W / 2 - 0.016, 0.384, -0.03], [0.012, 0.008, 0.02]],
  [[-0.07, 0.077, D / 2 - 0.016], [0.017, 0.007, 0.01]],
];

export default defineAsset({
  name: 'crate',
  description:
    'Open slatted crate of dark weathered timber with heavy corner blocks, worn pale edges, split grain, and nail holes.',
  detail: 0.0055,
  texture: { size: 1024 },

  build(k) {
    const chips = CHIPS.map(([at, r]) => sdf.ellipsoid(r).at(...at));
    const body = (name: string, kinds: Kind[], wobble: number, maxTriangles: number, textureDensity: number) => {
      const shape = sdf
        .union(...PIECES.filter((p) => kinds.includes(p.kind)).map(solid))
        .displace(wobble, hewn, 1.6)
        .subtract(...chips)
        .intersect(sdf.box([W, H, D], 0.003).at(0, H / 2, 0))
        .paintFn(paint);
      k.body(name, shape, {
        color: '#54433a',
        roughness: 0.86,
        metalness: 0,
        paintWeight: 1,
        textureDensity,
        maxTriangles,
        bump,
      });
    };
    body('corners', ['block', 'post'], 0.0025, 2300, 1.3);
    body('boards', ['rail', 'slat'], 0.0032, 2600, 1.2);
    body('floor', ['floor'], 0.0015, 260, 0.6);
  },
});
