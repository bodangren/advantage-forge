import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';
import { add, clamp01, frame, mul, smoothstep, Soup, unit, type V3 } from './parts/foliage.js';

/**
 * Design note - Riven Lands moss tuft, from mockups/game-set/moss-tuft.jpg.
 *
 * Role: low ground dressing for forest floor and stone seams; reads at 128 px.
 * Same footprint and body names as the Chibi Quest source: a squat tuft about 0.4 m across and
 * 0.18 m to the highest stalk, on y = 0, facing +Z.
 * The one idea: a heap of small soft cushions with a fuzzy edge and fine spore stalks.
 * Riven treatment: moss-green (#5a6b45) cushions, deep forest (#39483a) in the gaps, olive
 * (#6b6b45) on the tops and small olive spore heads. Weathered, desaturated, matte.
 * Foliage rule: every fuzz point and stalk starts inside a cushion.
 * Rig/animation: none (matches the Chibi Quest source).
 */

const DEEP = rgb('#2b382c');
const MOSS = rgb('#4d5f3c');
const OLIVE = rgb('#6b6b45');
const TIP = rgb('#83834f');
const STALK = rgb('#6b6b45');
const CAP = rgb('#6e5f3a');

interface Cushion {
  readonly x: number;
  readonly z: number;
  readonly rx: number;
  readonly h: number;
  readonly rz: number;
}

// Nine cushions: one high in the middle, a ring of mid ones, and two small ones at the edge.
const CUSHIONS: readonly Cushion[] = [
  { x: -0.005, z: 0.005, rx: 0.082, h: 0.108, rz: 0.078 },
  { x: 0.105, z: 0.03, rx: 0.068, h: 0.075, rz: 0.062 },
  { x: -0.11, z: 0.02, rx: 0.066, h: 0.082, rz: 0.064 },
  { x: 0.035, z: -0.088, rx: 0.064, h: 0.072, rz: 0.058 },
  { x: -0.06, z: -0.08, rx: 0.056, h: 0.06, rz: 0.054 },
  { x: 0.03, z: 0.095, rx: 0.062, h: 0.06, rz: 0.056 },
  { x: -0.072, z: 0.09, rx: 0.048, h: 0.042, rz: 0.044 },
  { x: 0.138, z: -0.048, rx: 0.046, h: 0.04, rz: 0.044 },
  { x: -0.158, z: -0.038, rx: 0.038, h: 0.034, rz: 0.038 },
];

const cushionShape = (c: Cushion): Sdf => sdf.ellipsoid([c.rx, c.h, c.rz]).at(c.x, 0.004, c.z);

/** A point on one cushion's dome and its normal; `dy` 0 is the foot and 1 the crown. */
const onCushion = (c: Cushion, a: number, dy: number): { p: V3; n: V3 } => {
  const rr = Math.sqrt(Math.max(0, 1 - dy * dy));
  const d: V3 = [Math.cos(a) * rr, dy, Math.sin(a) * rr];
  return {
    p: [c.x + d[0] * c.rx, 0.004 + d[1] * c.h, c.z + d[2] * c.rz],
    n: unit([d[0] / c.rx, d[1] / c.h, d[2] / c.rz]),
  };
};

/** True when another cushion covers the point. */
const covered = (p: V3, own: Cushion): boolean =>
  CUSHIONS.some((c) => c !== own && Math.hypot((p[0] - c.x) / c.rx, (p[1] - 0.004) / c.h, (p[2] - c.z) / c.rz) < 0.95);

/** 0 in the gaps and at the foot, 1 on the crown of the cushion that owns the point. */
const crownness = (x: number, y: number, z: number): number => {
  let best = 0;
  let bestD = Infinity;
  for (const c of CUSHIONS) {
    const d = Math.hypot((x - c.x) / c.rx, (y - 0.004) / c.h, (z - c.z) / c.rz);
    if (d < bestD) {
      bestD = d;
      best = clamp01((y - 0.004) / c.h);
    }
  }
  return best;
};

const mossColor = (x: number, y: number, z: number): Rgb => {
  const t = clamp01(crownness(x, y, z) + 0.22 * noise.fbm(x * 55, y * 55, z * 55, 2, 5));
  const c = mixRgb(DEEP, MOSS, smoothstep(0.15, 0.55, t));
  return mixRgb(c, OLIVE, smoothstep(0.68, 0.95, t));
};

const FUZZ = 540;

/** Short soft sprigs: one small pointed triangle each, standing off the cushion surface. */
function pushFuzz(soup: Soup): void {
  const area = CUSHIONS.reduce((s, c) => s + c.rx * (c.h + c.rz), 0);
  let pushed = 0;
  CUSHIONS.forEach((c, ci) => {
    const n = Math.round((FUZZ * 1.25 * c.rx * (c.h + c.rz)) / area);
    for (let i = 0; i < n && pushed < FUZZ; i++) {
      const dy = 0.04 + 0.96 * ((i + 0.5) / n);
      const { p, n: normal } = onCushion(c, i * 2.39996323 + ci, dy);
      if (covered(p, c)) continue;
      const rnd = (s: number): number => noise.random(i, ci, s);
      const [x, y] = frame(normal);
      const lean = unit(add(normal, add(mul(x, rnd(1) - 0.5), mul(y, rnd(2) - 0.5))));
      const turn = rnd(3) * Math.PI;
      const across = add(mul(x, Math.cos(turn) * 0.0048), mul(y, Math.sin(turn) * 0.0048));
      const root = add(p, mul(normal, -0.002));
      const base = mixRgb(mossColor(p[0], p[1], p[2]), TIP, 0.22);
      soup.tri(
        soup.vert(add(root, across), base),
        soup.vert(add(root, mul(across, -1)), base),
        soup.vert(add(p, mul(lean, 0.008 + 0.008 * rnd(4))), mixRgb(base, TIP, 0.25 + 0.5 * dy * rnd(5))),
      );
      pushed++;
    }
  });
}

/** A thin stalk with a small round spore head. */
function pushStalk(soup: Soup, c: Cushion, i: number): void {
  const rnd = (s: number): number => noise.random(i, s, 211);
  const { p, n } = onCushion(c, i * 2.39996323, 0.72 + 0.26 * rnd(1));
  const up = unit(add(add(n, [0, 1.6, 0]), [(rnd(2) - 0.5) * 0.7, 0, (rnd(3) - 0.5) * 0.7]));
  const top = add(p, mul(up, 0.034 + 0.028 * rnd(4)));
  soup.tube([add(p, mul(up, -0.006)), top], () => 0.0019, 3, () => STALK);
  const size = 0.0062 + 0.0018 * rnd(5);
  const [x, y] = frame(up);
  const color = mixRgb(CAP, TIP, rnd(6));
  const low = soup.vert(add(top, mul(up, -size)), STALK);
  const high = soup.vert(add(top, mul(up, size * 1.3)), mixRgb(color, TIP, 0.5));
  const ring = [x, y, mul(x, -1), mul(y, -1)].map((d) => soup.vert(add(top, mul(d, size)), color));
  for (let k = 0; k < 4; k++) {
    soup.tri(low, ring[(k + 1) % 4]!, ring[k]!);
    soup.tri(high, ring[k]!, ring[(k + 1) % 4]!);
  }
}

export default defineAsset({
  name: 'moss-tuft',
  description: 'Riven Lands moss tuft: soft moss-green cushions with a fuzzy edge and fine spore stalks.',
  reference: 'packs/riven-lands/mockups/game-set/moss-tuft.jpg',
  detail: 0.005,
  texture: { size: 1024 },

  build(k) {
    // --------------------------------------------------------------- cushions
    const mound = sdf
      .smoothUnion(0.006, ...CUSHIONS.map(cushionShape))
      .displace(0.004, (x, y, z) => noise.fbm(x * 45, y * 45, z * 45, 2))
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .paintFn(mossColor);
    k.body('mound', mound, {
      color: '#5a6b45',
      roughness: 0.97,
      metalness: 0,
      detail: 0.007,
      maxTriangles: 760,
      bump: (x, y, z) => 0.003 * noise.fbm(x * 110, y * 110, z * 110, 2),
    });

    // --------------------------------------------------------------- tufts
    // Fuzz over the whole surface, then spore stalks in small groups on the higher cushions.
    const tufts = new Soup();
    pushFuzz(tufts);
    for (let i = 0; i < 24; i++) pushStalk(tufts, CUSHIONS[[0, 0, 0, 1, 2, 2, 3, 5][i % 8]!]!, i);
    k.add('tufts', tufts.mesh(0.97));
  },
});
