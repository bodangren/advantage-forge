import { mixRgb, noise, rgb, type Rgb } from '../../../../src/index.js';

/**
 * Riven Lands meadow turf over stony soil: the ground paint that grass-ground and river-straight share,
 * so their top faces meet with no seam. Every top value has a period of one tile (2 m).
 */

export const TILE = 2;
export const SLAB = 0.3;
const TURF = rgb('#5a6540');
const TURF_DEEP = rgb('#46532f');
const TURF_OLIVE = rgb('#6b6b43');
export const STRAW = rgb('#87794b');
const BLADE = rgb('#7d8450');
export const BLADE_DRY = rgb('#9a8a58');
export const BLADE_SHADE = rgb('#354024');
export const EARTH = rgb('#6b5540');
export const EARTH_PALE = rgb('#857055');
export const PEBBLE = rgb('#8d897f');
export const PEBBLE_SHADE = rgb('#3c3528');
export const SOIL = rgb('#4e3b2a');
export const STRATA = rgb('#33261b');
const SIDE_STONE = rgb('#625f57');

const wrap = (i: number, n: number) => ((i % n) + n) % n;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Value noise in [-1, 1] that repeats every tile; `cells` lattice steps per tile. */
export function tileNoise(x: number, z: number, cells: number, seed: number): number {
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

/** Bare earth showing through the turf, 0 to 1. */
function bareAt(x: number, z: number): number {
  const wx = x + 0.09 * tileNoise(x, z, 9, 81);
  const wz = z + 0.09 * tileNoise(x, z, 9, 82);
  return smooth(0.22, 0.5, tileNoise(wx, wz, 5, 7) * 0.75 + tileNoise(wx, wz, 13, 8) * 0.35);
}

const TUFT_CELLS = 24;

/** Grass tufts seen from above: blades lying one way from a root, shaded on the south-east side. */
function tuftAt(x: number, z: number) {
  const size = TILE / TUFT_CELLS;
  const ci = Math.floor(x / size);
  const cj = Math.floor(z / size);
  let blade = 0;
  let shade = 0;
  let tone = 0.5;
  for (let a = ci - 1; a <= ci + 1; a++) {
    for (let b = cj - 1; b <= cj + 1; b++) {
      const i = wrap(a, TUFT_CELLS);
      const j = wrap(b, TUFT_CELLS);
      const cx = (a + 0.1 + 0.8 * noise.random(i, j, 13)) * size;
      const cz = (b + 0.1 + 0.8 * noise.random(i, j, 14)) * size;
      const dx = x - cx;
      const dz = z - cz;
      if (Math.abs(dx) > 0.1 || Math.abs(dz) > 0.1) continue;
      if (noise.random(i, j, 11) < bareAt(cx, cz) * 0.95) continue;
      const len = 0.048 + 0.045 * noise.random(i, j, 12);
      shade = Math.max(shade, 1 - smooth(len * 0.35, len * 0.95, Math.hypot(dx - len * 0.28, dz - len * 0.28)));
      const lean = -Math.PI / 2 + 1.5 * tileNoise(cx, cz, 5, 16);
      for (let n = 0; n < 4; n++) {
        const turn = lean + (n - 1.5) * 0.36 + 0.3 * (noise.random(i, j, 20 + n) - 0.5);
        const l = len * (0.65 + 0.5 * noise.random(i, j, 30 + n));
        const ux = Math.cos(turn);
        const uz = Math.sin(turn);
        const t = clamp01((dx * ux + dz * uz) / l);
        const d = Math.hypot(dx - ux * l * t, dz - uz * l * t);
        const width = 0.0085 * (1 - 0.75 * t);
        const cover = 1 - smooth(width * 0.55, width * 1.25, d);
        if (cover > blade) {
          blade = cover;
          tone = 0.35 * t + 0.65 * noise.random(i, j, 15);
        }
      }
    }
  }
  return { blade, shade: shade * (1 - blade), tone };
}

const STONE_CELLS = 9;

/** Small grey stones half sunk in the turf. */
export function stoneAt(x: number, z: number) {
  const size = TILE / STONE_CELLS;
  const ci = Math.floor(x / size);
  const cj = Math.floor(z / size);
  let body = 0;
  let shade = 0;
  let lit = 0.5;
  let height = 0;
  for (let a = ci - 1; a <= ci + 1; a++) {
    for (let b = cj - 1; b <= cj + 1; b++) {
      const i = wrap(a, STONE_CELLS);
      const j = wrap(b, STONE_CELLS);
      const cx = (a + 0.15 + 0.7 * noise.random(i, j, 43)) * size;
      const cz = (b + 0.15 + 0.7 * noise.random(i, j, 44)) * size;
      if (noise.random(i, j, 41) > 0.3 + 0.45 * bareAt(cx, cz)) continue;
      const r = 0.015 + 0.022 * noise.random(i, j, 42) ** 2;
      const dx = x - cx;
      const dz = z - cz;
      const wobble = 1 + 0.25 * tileNoise(x, z, 70, 45);
      const d = Math.hypot(dx, dz * 1.3) * wobble;
      const cover = 1 - smooth(r * 0.82, r * 1.1, d);
      if (cover > body) {
        body = cover;
        lit = clamp01(0.55 - ((dx + dz) / r) * 0.45);
      }
      shade = Math.max(shade, 1 - smooth(r * 0.8, r * 1.45, Math.hypot(dx - r * 0.5, (dz - r * 0.5) * 1.3) * wobble));
      height = Math.max(height, r * 0.5 * Math.sqrt(Math.max(0, 1 - (d / (r * 1.1)) ** 2)));
    }
  }
  return { body, shade: shade * (1 - body), lit, height };
}

export function topColor(x: number, z: number): Rgb {
  const bx = x + 0.1 * tileNoise(x, z, 7, 21);
  const bz = z + 0.1 * tileNoise(x, z, 7, 22);
  const broad = tileNoise(bx, bz, 5, 31) * 0.7 + tileNoise(bx, bz, 11, 32) * 0.4;
  const dry = tileNoise(bx, bz, 7, 33) * 0.75 + tileNoise(bx, bz, 17, 34) * 0.35;
  const grain = tileNoise(x, z, 72, 35);
  const bare = bareAt(x, z);

  let c = mixRgb(TURF, TURF_DEEP, smooth(0.0, 0.6, -broad));
  c = mixRgb(c, TURF_OLIVE, smooth(0.0, 0.55, broad));
  c = mixRgb(c, STRAW, smooth(0.1, 0.65, dry) * 0.75);
  const soil = mixRgb(EARTH, EARTH_PALE, clamp01(0.5 + tileNoise(bx, bz, 15, 36)));
  c = mixRgb(c, soil, bare * 0.95);
  c = mixRgb(c, grain > 0 ? STRAW : BLADE_SHADE, Math.abs(grain) * 0.18);

  const stone = stoneAt(x, z);
  c = mixRgb(c, PEBBLE_SHADE, stone.shade * 0.65);
  c = mixRgb(c, mixRgb(PEBBLE_SHADE, PEBBLE, 0.45 + 0.55 * stone.lit), stone.body * 0.95);

  const tuft = tuftAt(x, z);
  const tip = mixRgb(BLADE, BLADE_DRY, smooth(-0.1, 0.6, dry));
  c = mixRgb(c, BLADE_SHADE, tuft.shade * 0.55);
  return mixRgb(c, mixRgb(TURF_DEEP, tip, 0.25 + 0.75 * tuft.tone), tuft.blade * 0.9);
}

/** Grey stones set in the soil of the side walls; `lit` is their upper part. */
export function sideStone(along: number, y: number) {
  const size = TILE / 9;
  const at = Math.floor(along / size);
  let body = 0;
  let lit = 0;
  let shade = 0;
  let height = 0;
  for (let a = at - 1; a <= at + 1; a++) {
    for (let row = 0; row < 2; row++) {
      const i = wrap(a, 9);
      if (noise.random(i, row, 71) > 0.62) continue;
      const rx = 0.025 + 0.055 * noise.random(i, row, 72) ** 2;
      const ry = rx * (0.6 + 0.2 * noise.random(i, row, 73));
      const dx = along - (a + 0.2 + 0.6 * noise.random(i, row, 74)) * size;
      const dy = y - (-0.115 - 0.085 * row - 0.05 * noise.random(i, row, 75));
      const wobble = 1 + 0.4 * noise.fbm(along * 24, y * 24, 6.6, 2);
      const d = Math.hypot(dx / rx, dy / ry) * wobble;
      const cover = 1 - smooth(0.85, 1.08, d);
      if (cover > body) {
        body = cover;
        lit = clamp01(0.5 + dy / ry);
      }
      shade = Math.max(shade, 1 - smooth(0.8, 1.35, Math.hypot(dx / rx, (dy + ry * 0.6) / ry) * wobble));
      height = Math.max(height, ry * 0.45 * Math.sqrt(Math.max(0, 1 - (d / 1.08) ** 2)));
    }
  }
  return { body, lit, shade: shade * (1 - body), height };
}

/** Side color: a ragged turf lip with hanging blades over dark soil with set stones. */
export function sideColor(x: number, y: number, z: number): Rgb {
  const along = Math.abs(x) > Math.abs(z) ? z : x;
  const blades = Math.abs(noise.noise3(along * 46, 1.7, 3.3));
  const drip = 0.045 + 0.014 * Math.sin(along * Math.PI * 5 + 0.7) + 0.05 * blades;
  if (y > -drip) {
    const turf = mixRgb(topColor(x, z), BLADE, 0.25 * clamp01(noise.noise3(along * 90, y * 14, 5.1) * 2));
    return mixRgb(turf, BLADE_SHADE, 0.6 * smooth(0, drip, -y));
  }
  let c = mixRgb(SOIL, STRATA, smooth(0.04, SLAB, -y));
  c = mixRgb(c, STRATA, 0.75 * (1 - smooth(0, 0.022, -y - drip)));
  const clump = noise.fbm(along * 11, y * 14, 11.7, 3);
  c = mixRgb(c, clump > 0 ? STRATA : EARTH, Math.min(1, Math.abs(clump) * 1.4) * 0.5);
  const stone = sideStone(along, y);
  c = mixRgb(c, STRATA, stone.shade * 0.85);
  return mixRgb(c, mixRgb(SOIL, SIDE_STONE, 0.3 + 0.7 * stone.lit), stone.body * 0.92);
}

/** Relief of the turf surface, for the normal map only. */
export function topHeight(x: number, z: number): number {
  const tuft = tuftAt(x, z);
  return (
    0.005 * tileNoise(x, z, 11, 51) +
    0.0025 * tileNoise(x, z, 40, 52) +
    0.007 * tuft.blade * (0.4 + tuft.tone) +
    stoneAt(x, z).height
  );
}

/** Relief of the side walls: the set stones and a rough soil face. */
export function sideHeight(x: number, y: number, z: number): number {
  const along = Math.abs(x) > Math.abs(z) ? z : x;
  return sideStone(along, y).height + 0.004 * noise.fbm(along * 16, y * 16, 8.8, 2);
}
