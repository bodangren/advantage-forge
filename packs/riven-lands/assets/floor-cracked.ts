import { defineAsset, mixRgb, noise, rgb, sdf, Sdf } from '../../../src/index.js';
import type { Rgb } from '../../../src/index.js';
import { tileNoise } from './parts/riven-turf.js';

/**
 * Riven Lands cracked dungeon floor tile: the same 2 m slab grid and crack path as Chibi Quest.
 *
 * - Look: the grey slate and black earth joints of the Riven floor tile; uneven joint lines, chipped
 *   arrises, hairline fractures and one jagged crack.
 * - Joins: a half joint runs round the rim, so two copies make one full joint line.
 * - Repeats: the damage is lines only. A hole, earth or loose stones would show as a grid of spots
 *   when copies lie side by side.
 */

type Pt = readonly [number, number];

const GROUT_W = 0.042; // grout line width between slabs
const MOSS = rgb('#55613f');
/** It divides 2 m and 0.08 m, so grid points lie on the box faces and the corners stay square. */
const CELL = 0.01;
const SKIN = 1e-6;

const GROUT = rgb('#282724');
const GROUT_DEEP = rgb('#1c1b19');
const SLAB_DARK = rgb('#44494d');
const SLAB_LIGHT = rgb('#63676a');
const WORN = rgb('#72746f');
const EDGE_LIGHT = rgb('#7f817a');
const DAMP = rgb('#3b444b');
const SHEEN = rgb('#6c777d');
const CRACK = rgb('#201f1d');
const SIDE = rgb('#363a3d');
const SIDE_DEEP = rgb('#26282a');

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smoothstep = (a: number, b: number, t: number) => {
  const s = clamp01((t - a) / (b - a));
  return s * s * (3 - 2 * s);
};

// ---------------------------------------------------------------- slab grid
// Jittered 4 x 4 flagstone grid. Interior grid nodes wander a little; the tile edge nodes
// stay exact so the tile boundary is a perfect 2 m square for seamless placement.

const XS = [-1, -0.52, 0.14, 0.72, 1];
const ZS = [-1, -0.58, 0.08, 0.66, 1];

function node(i: number, j: number): Pt {
  const jx = i > 0 && i < 4 ? (noise.random(i * 7 + 3, 1, j * 5 + 2) - 0.5) * 0.09 : 0;
  const jz = j > 0 && j < 4 ? (noise.random(i * 3 + 8, 2, j * 11 + 5) - 0.5) * 0.09 : 0;
  return [XS[i]! + jx, ZS[j]! + jz];
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? clamp01(((px - ax) * dx + (pz - az) * dz) / l2) : 0;
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}

// Grout lines: interior boundary polylines only (the tile edges carry no grout).
const VLINE: Pt[][][] = []; // VLINE[i] = polyline segments of the vertical line at x index i
const HLINE: Pt[][][] = [];
for (let i = 1; i <= 3; i++) {
  const segs: Pt[][] = [];
  for (let j = 0; j < 4; j++) segs.push([node(i, j), node(i, j + 1)]);
  VLINE[i] = segs;
}
for (let j = 1; j <= 3; j++) {
  const segs: Pt[][] = [];
  for (let i = 0; i < 4; i++) segs.push([node(i, j), node(i + 1, j)]);
  HLINE[j] = segs;
}

function cellOf(x: number, z: number): [number, number] {
  let i = 0;
  let j = 0;
  for (let k = 1; k <= 3; k++) {
    if (x > XS[k]!) i = k;
    if (z > ZS[k]!) j = k;
  }
  return [i, j];
}

/** Distance to the nearest grout boundary of cell (i, j); large near the tile edges. */
function cellDist(x: number, z: number, i: number, j: number): number {
  let d = Infinity;
  const line = (segs: Pt[][] | undefined) => {
    if (!segs) return;
    for (const seg of segs) {
      const a = seg[0], b = seg[1];
      if (a && b) d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1]));
    }
  };
  if (i > 0) line(VLINE[i]);
  if (i < 3) line(VLINE[i + 1]);
  if (j > 0) line(HLINE[j]);
  if (j < 3) line(HLINE[j + 1]);
  return d;
}

// ---------------------------------------------------------------- the crack
// One jagged crack from one joint across to the far edge, with two short branches.
// Painted and bumped only — never displaced through the tile.

const CRACK_MAIN: Pt[] = [
  [0.73, 0.85], [0.6, 0.76], [0.33, 0.55], [0.18, 0.66], [0.02, 0.5],
  [-0.16, 0.58], [-0.38, 0.42], [-0.62, 0.52], [-1.02, 0.34],
];
const CRACK_B1: Pt[] = [[0.02, 0.5], [0.1, 0.3], [-0.02, 0.1], [0.04, -0.1]];
const CRACK_B2: Pt[] = [[-0.38, 0.42], [-0.48, 0.22], [-0.42, 0.02]];

interface CrackSeg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  hw: number; // half width, tapering along the crack
}

const CRACK_SEGS: CrackSeg[] = [];
for (let i = 0; i < CRACK_MAIN.length - 1; i++) {
  const [ax, az] = CRACK_MAIN[i]!;
  const [bx, bz] = CRACK_MAIN[i + 1]!;
  CRACK_SEGS.push({ ax, az, bx, bz, hw: 0.0145 - (0.008 * i) / (CRACK_MAIN.length - 2) });
}
for (let i = 0; i < CRACK_B1.length - 1; i++) {
  const [ax, az] = CRACK_B1[i]!;
  const [bx, bz] = CRACK_B1[i + 1]!;
  CRACK_SEGS.push({ ax, az, bx, bz, hw: 0.005 - 0.0015 * (i / (CRACK_B1.length - 2)) });
}
for (let i = 0; i < CRACK_B2.length - 1; i++) {
  const [ax, az] = CRACK_B2[i]!;
  const [bx, bz] = CRACK_B2[i + 1]!;
  CRACK_SEGS.push({ ax, az, bx, bz, hw: 0.0045 - 0.0015 * (i / (CRACK_B2.length - 2)) });
}

function crackMask(x: number, z: number): number {
  let s = Infinity;
  for (const g of CRACK_SEGS) s = Math.min(s, segDist(x, z, g.ax, g.az, g.bx, g.bz) - g.hw * 2.1);
  return 1 - smoothstep(-0.003, 0.005, s);
}

// ---------------------------------------------------------------- painting

const groutMask = (d: number) => 1 - smoothstep(GROUT_W * 0.5 - 0.006, GROUT_W * 0.5 + 0.006, d);

function streak(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  rot: number,
): number {
  const dx = x - cx;
  const dz = z - cz;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const u = (c * dx + s * dz) / rx;
  const v = (-s * dx + c * dz) / rz;
  const q = u * u + v * v;
  return q < 1 ? (1 - q) * (1 - q) : 0;
}

/** Uneven joint lines: a small wander with the period of the tile. */
const warpX = (x: number, z: number) => x + 0.011 * tileNoise(x, z, 17, 5) + 0.006 * tileNoise(x, z, 43, 6);
const warpZ = (x: number, z: number) => z + 0.011 * tileNoise(x, z, 17, 7) + 0.006 * tileNoise(x, z, 43, 8);

/** Joint mask: the slab grid and the half joint round the rim. */
function jointAt(x: number, z: number): { g: number; d: number } {
  const wx = warpX(x, z);
  const wz = warpZ(x, z);
  const [i, j] = cellOf(wx, wz);
  const rim = 1 - Math.max(Math.abs(x), Math.abs(z)) + GROUT_W * 0.02 + 0.004 * tileNoise(x, z, 31, 9);
  const d = Math.min(cellDist(wx, wz, i, j), Math.max(0, rim));
  return { g: groutMask(d), d };
}

function topColor(x: number, z: number): Rgb {
  const [i, j] = cellOf(warpX(x, z), warpZ(x, z));
  let c = mixRgb(SLAB_DARK, SLAB_LIGHT, 0.18 + 0.64 * noise.random(i * 13 + 5, 7, j * 17 + 3));
  const dp = noise.fbm(x * 1.8 + 4, 0, z * 1.8 - 2, 2);
  if (dp > 0.22) c = mixRgb(c, DAMP, Math.min(0.45, (dp - 0.22) * 1.3));
  const blotch = noise.fbm(x * 7, 4.4, z * 7, 3);
  c = mixRgb(c, blotch > 0 ? WORN : SIDE, Math.min(0.5, Math.abs(blotch) * 0.85));
  const w = noise.fbm(x * 4.5 - 3, 0, z * 4.5 + 7, 3);
  if (w > 0.28) c = mixRgb(c, WORN, Math.min(0.5, (w - 0.28) * 1.5));
  const { g, d } = jointAt(x, z);
  const band = 1 - smoothstep(GROUT_W * 0.5 + 0.006, GROUT_W * 0.5 + 0.026, d);
  c = mixRgb(c, EDGE_LIGHT, 0.5 * band * smoothstep(-0.2, 0.3, noise.fbm(x * 11, 6, z * 11, 2)));
  const sp = noise.fbm(x * 30 + 11, 0, z * 30 - 4, 2);
  if (sp > 0.3) c = mixRgb(c, WORN, 0.3);
  if (sp < -0.35) c = mixRgb(c, SIDE, 0.4);
  const sheen = Math.max(
    streak(x, z, 0.42, -0.42, 0.36, 0.15, -0.2),
    streak(x, z, -0.55, 0.72, 0.3, 0.13, 0.26),
  );
  c = mixRgb(c, SHEEN, 0.16 * sheen);
  if (g > 0.002)
    c = mixRgb(
      c,
      mixRgb(GROUT, GROUT_DEEP, 0.35 + 0.65 * noise.random(Math.floor(x * 90 + 40), 3, Math.floor(z * 90 + 40))),
      g,
    );
  c = mixRgb(c, MOSS, g * smoothstep(0.25, 0.55, noise.fbm(x * 5 + 2, 0, z * 5, 2)) * 0.6);
  const cm = crackMask(x, z);
  const halo = crackMask(x + 0.014, z + 0.012);
  c = mixRgb(c, WORN, 0.45 * halo * (1 - cm));
  if (cm > 0.002) c = mixRgb(c, CRACK, cm);
  return c;
}

function wallColor(x: number, y: number, z: number): Rgb {
  const n = noise.fbm(x * 10, y * 10, z * 10, 2) * 0.5 + 0.5;
  return mixRgb(SIDE, SIDE_DEEP, 0.35 + 0.4 * n);
}

function slabColor(x: number, y: number, z: number): Rgb {
  if (y > 0.072) return topColor(x, z);
  if (y < 0.006) return SIDE_DEEP;
  return wallColor(x, y, z);
}

/** Height of the walking surface; it lives in the normal map only. */
function topHeight(x: number, z: number): number {
  const { g, d } = jointAt(x, z);
  let b = 0.0016 * smoothstep(GROUT_W * 0.5, GROUT_W * 0.5 + 0.07, d);
  b -= 0.0034 * g;
  b -= 0.0036 * crackMask(x, z);
  b += 0.0016 * tileNoise(x, z, 34, 11) + 0.0008 * tileNoise(x, z, 90, 12) + 0.0022 * tileNoise(x, z, 13, 13) * (1 - g);
  return b;
}

// ---------------------------------------------------------------- asset

export default defineAsset({
  name: 'floor-cracked',
  description:
    'Cracked 2 m dungeon floor tile: grey slate flagstones over dark joints with one jagged crack and hairline fractures.',
  detail: 0.01,
  reference: 'packs/riven-lands/mockups/game-set/floor-cracked.jpg',
  texture: { size: 1024 },

  build(k) {
    // Slab: flat 2 x 0.08 x 2 m, top at y = 0.08.
    const box = sdf.box([2, 0.08, 2]).at(0, 0.04, 0);
    // Side walls weighted down near the rims, so the sampled corners stay square.
    const slabField = new Sdf((x, y, z) => {
      const w = 0.7 + 0.3 * smoothstep(0.008, 0.024, Math.min(Math.abs(y), Math.abs(y - 0.08)));
      const qx = w * (Math.abs(x) - 1 - SKIN);
      const qy = Math.abs(y - 0.04) - 0.04 - SKIN;
      const qz = w * (Math.abs(z) - 1 - SKIN);
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
    }, box.bounds);
    // An endless ground trimmed hard, so the tile faces stay square. The normal bake on the walking
    // surface reads the endless ground.
    const open = sdf.halfSpace([0, 1, 0], 0.08 + SKIN);
    const slab = sdf.intersect(slabField, open);
    k.body('slab', slab.paintFn(slabColor), {
      color: '#54595c',
      roughness: 0.86,
      metalness: 0,
      detail: CELL,
      maxError: 0.0035,
      maxTriangles: 420,
      textureDensity: 2,
      bump: (x, y, z) => {
        const d = open.dist(x, y, z);
        if (y > 0.0755 && d > -0.0045) return slab.dist(x, y, z) - (d - topHeight(x, z));
        return 0.0035 * noise.fbm(x * 22, y * 60, z * 22, 3);
      },
    });
  },
});
