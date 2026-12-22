import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands hay-bale, from mockups/game-set/hay-bale.jpg.
 *
 * Same footprint as Chibi Quest: 0.9 x 0.7 x 0.62 m bale on y = 0, +Z front, bands at x = ±0.2.
 * One idea: a square-cut bale of dried grass, cinched by two dark rope bands, bristling with wisps.
 * Detail: open flake joints and slits, notched edges and broken corners in geometry,
 *   crossing painted stalks with a swirl on the cut ends, rope-twist bands, and 26 grounded wisps.
 */

const DRIED = rgb('#917648');
const GOLD = rgb('#ab8c56');
const LINEN = rgb('#bea780');
const EARTH = rgb('#6b5540');
const DARK = rgb('#3c2f23');
const CLOTH = rgb('#33302e');
const RUST = rgb('#7a4a34');

const W = 0.9;
const H = 0.7;
const D = 0.62;
const BANDS = [-0.2, 0.2];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// 26 wisps: [x, y, z, dirX, dirY, dirZ, length]; bases sit just inside the surface.
const WISPS: [number, number, number, number, number, number, number][] = [];
for (let i = 0; i < 26; i++) {
  const r = (n: number) => noise.random(i, n, 5);
  const side = r(1) < 0.5 ? -1 : 1;
  const kind = i % 3;
  if (kind === 0) {
    WISPS.push([(r(2) - 0.5) * 0.6, H - 0.03, side * (0.18 + 0.06 * r(3)), (r(4) - 0.5) * 0.3, 1, side * 0.3, 0.15 + 0.06 * r(5)]);
  } else if (kind === 1) {
    WISPS.push([side * (W / 2 - 0.08), 0.12 + 0.46 * r(2), (r(3) - 0.5) * 0.4, side, 0.3 * (r(4) - 0.3), (r(5) - 0.5) * 0.5, 0.07 + 0.02 * r(6)]);
  } else {
    WISPS.push([side * (W / 2 - 0.1), H - 0.04, (r(2) - 0.5) * 0.4, side * 0.05, 1, (r(3) - 0.5) * 0.3, 0.15 + 0.06 * r(4)]);
  }
}

// Painted stalks, bucketed per face. Faces: 0 front, 1 back, 2 top, 3 +X end, 4 -X end.
interface Stalk {
  u: number;
  v: number;
  c: number;
  s: number;
  half: number;
  wide: number;
  layer: number;
  tone: number;
}
const CELL = 0.06;
const cellKey = (face: number, i: number, j: number) => face * 10000 + (i + 40) * 100 + (j + 40);
const STALKS = new Map<number, Stalk[]>();
for (let face = 0; face < 5; face++) {
  for (let i = -9; i <= 8; i++) {
    for (let j = -7; j <= 12; j++) {
      const list: Stalk[] = [];
      for (let n = 0; n < 4; n++) {
        const r = (s: number) => noise.random(cellKey(face, i, j), n, s);
        const u = (i + r(1)) * CELL;
        const v = (j + r(2)) * CELL;
        // The cut ends swirl round their middle; the long faces cross at shallow and steep angles.
        const angle =
          face >= 3
            ? Math.atan2(u, -(v - H / 2)) + (r(3) - 0.5) * 0.7
            : (r(8) < 0.5 ? 0.5 : -0.5) + (r(3) - 0.5) * 1.3;
        list.push({
          u,
          v,
          c: Math.cos(angle),
          s: Math.sin(angle),
          half: 0.03 + 0.027 * r(4),
          wide: 0.0042 + 0.0032 * r(5),
          layer: r(6),
          tone: r(7),
        });
      }
      STALKS.set(cellKey(face, i, j), list);
    }
  }
}

/** The face of a surface point, and how far the point lies under the clean box. */
const locate = (x: number, y: number, z: number) => {
  const dx = W / 2 - Math.abs(x);
  const dy = H - y;
  const dz = D / 2 - Math.abs(z);
  const depth = Math.min(dx, dy, dz);
  if (depth === dy) return { face: 2, u: x, v: z, depth };
  if (depth === dz) return { face: z > 0 ? 0 : 1, u: x, v: y, depth };
  return { face: x > 0 ? 3 : 4, u: z, v: y, depth };
};

/** The top stalk under a point: `edge` runs 0 at its spine to 1 at its rim. */
const stalkAt = (face: number, u: number, v: number) => {
  let best: Stalk | null = null;
  let edge = 1;
  const i = Math.floor(u / CELL);
  const j = Math.floor(v / CELL);
  for (let a = i - 1; a <= i + 1; a++) {
    for (let b = j - 1; b <= j + 1; b++) {
      for (const st of STALKS.get(cellKey(face, a, b)) ?? []) {
        if (best && st.layer <= best.layer) continue;
        const du = u - st.u;
        const dv = v - st.v;
        const along = Math.max(-st.half, Math.min(st.half, du * st.c + dv * st.s));
        const dist = Math.hypot(du - along * st.c, dv - along * st.s);
        const wide = st.wide * (1 - 0.35 * Math.abs(along / st.half));
        if (dist < wide) {
          best = st;
          edge = dist / wide;
        }
      }
    }
  }
  return { st: best, edge };
};

const strawBump = (x: number, y: number, z: number) => {
  const p = locate(x, y, z);
  const { st, edge } = stalkAt(p.face, p.u, p.v);
  const relief = st ? 0.0024 * (1 - edge * edge) * (0.45 + 0.55 * st.layer) : -0.0012;
  return relief + 0.0008 * noise.fbm(x * 30, y * 30, z * 30, 2, 23);
};

// Inward-only and low-frequency: faces sag unevenly, and the cut geometry stays crisp.
const breakUp = (x: number, y: number, z: number) => 0.5 * (1 + noise.fbm(x * 6 + 3, y * 6, z * 6, 2, 13));

const strawPaint = (x: number, y: number, z: number) => {
  const t = clamp01(y / H);
  const p = locate(x, y, z);
  const { st, edge } = stalkAt(p.face, p.u, p.v);
  let c = mixRgb(DARK, EARTH, 0.4);
  if (st) {
    const k = st.tone;
    c = k < 0.18 ? EARTH : k < 0.55 ? DRIED : k < 0.8 ? GOLD : LINEN;
    c = mixRgb(c, DARK, 0.55 * smooth(0.55, 1, edge));
    c = mixRgb(c, DARK, 0.25 * (1 - st.layer));
  }
  if (p.face === 2) c = mixRgb(c, LINEN, 0.18);
  if (p.face >= 3) c = mixRgb(c, DARK, 0.22 + 0.45 * clamp01(1 - 2.2 * Math.hypot(p.u, p.v - H / 2)));
  // Weathering: grey rot patches and a few rusty ones, broad enough to read small.
  const mottle = noise.fbm(x * 4.5 + 5, y * 4.5, z * 4.5, 3, 17);
  c = mixRgb(c, CLOTH, 0.42 * smooth(0.12, 0.3, mottle));
  c = mixRgb(c, RUST, 0.3 * smooth(0.15, 0.35, -mottle));
  // Open joints, slits, and breaks fall into shadow.
  c = mixRgb(c, DARK, 0.66 * smooth(0.009, 0.024, p.depth));
  // Contact shadow where the bands press into the straw.
  let near = 0;
  for (const bx of BANDS) near = Math.max(near, smooth(0.055, 0.025, Math.abs(x - bx)));
  c = mixRgb(c, DARK, 0.7 * near);
  // A wisp base sits in a small insertion shadow so it never reads as floating.
  let wisp = 0;
  for (const w of WISPS) {
    if (w[1] < H - 0.1) continue;
    wisp = Math.max(wisp, smooth(0.03, 0.01, Math.hypot(x - w[0], z - w[2])));
  }
  c = mixRgb(c, DARK, 0.5 * wisp * smooth(H - 0.06, H - 0.02, y));
  return mixRgb(c, DARK, 0.7 * (1 - smooth(0, 0.2, t * H)));
};

const ropeTwist = (x: number, y: number, z: number) => {
  const rel = x - (x > 0 ? 0.2 : -0.2);
  const a = Math.atan2(z, y - H / 2);
  return Math.sin(a * 110 + rel * 190 + 1.4 * noise.fbm(x * 24, y * 24, z * 24, 2, 5));
};

const ropePaint = (x: number, y: number, z: number) => {
  const tw = ropeTwist(x, y, z);
  let c = mixRgb(CLOTH, DARK, 0.3);
  c = mixRgb(c, EARTH, 0.75 * smooth(0.0, 0.8, tw));
  const wear = noise.fbm(x * 7 + 3, y * 7, z * 7, 2, 13);
  c = mixRgb(c, CLOTH, 0.45 * clamp01(0.3 - wear));
  return mixRgb(c, RUST, 0.12 * clamp01(noise.fbm(x * 16 + 7, y * 22, z * 16, 2) - 0.35));
};

// Dark at the base where the wisp leaves the bale, bleached at the free tip.
const wispPaint = (x: number, y: number, z: number) => {
  const out = Math.max(clamp01((y - 0.6) / 0.2), clamp01((Math.abs(x) - 0.36) / 0.09));
  let c = mixRgb(DARK, EARTH, clamp01(out / 0.4));
  c = mixRgb(c, DRIED, clamp01((out - 0.35) / 0.35));
  return mixRgb(c, LINEN, 0.7 * clamp01((out - 0.7) / 0.3));
};

/** Ragged joints between the flakes of the bale: [x, lean, width, lowest point]. */
const JOINTS: [number, number, number, number][] = [
  [-0.318, 0.05, 0.015, 0],
  [-0.072, -0.06, 0.014, 0.2],
  [0.098, 0.035, 0.011, 0],
  [0.322, -0.045, 0.017, 0],
];
/** Torn slits where stalks have pulled apart: [x, y, z, length, lean, on an end face]. */
const SLITS: [number, number, number, number, number, boolean][] = [
  [-0.01, 0.46, D / 2, 0.13, 14, false],
  [0.04, 0.2, D / 2, 0.11, -18, false],
  [-0.37, 0.31, D / 2, 0.1, -14, false],
  [0.015, 0.29, -D / 2, 0.14, -12, false],
  [0.37, 0.46, -D / 2, 0.1, 16, false],
  [W / 2, 0.48, -0.06, 0.27, 11, true],
  [W / 2, 0.22, 0.09, 0.2, -16, true],
  [-W / 2, 0.43, 0.05, 0.25, -13, true],
  [-W / 2, 0.2, -0.08, 0.22, 14, true],
];

/** A jagged strip along v: the middle line wanders, the ends stay true so that faces meet. */
const jagged = (from: number, to: number, mid: (v: number) => number, half: (t: number) => number, seed: number) => {
  const steps = 7;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let n = 0; n <= steps; n++) {
    const t = n / steps;
    const v = from + (to - from) * t;
    const jit = n === 0 || n === steps ? 0 : (noise.random(seed, n, 17) - 0.5) * 0.03 + (n % 2 ? 0.006 : -0.006);
    const u = mid(v) + jit;
    left.push([u - half(t), v]);
    right.push([u + half(t), v]);
  }
  return profile.polygon([...right, ...left.reverse()]);
};

/** Notches bitten out of the long edges: [x, y, z, size]. */
const NOTCHES: [number, number, number, number][] = [
  [-0.36, H, D / 2, 0.085],
  [0.015, H, D / 2, 0.105],
  [0.27, H, D / 2, 0.06],
  [-0.09, H, -D / 2, 0.075],
  [0.375, H, -D / 2, 0.095],
  [-0.29, 0, D / 2, 0.072],
  [0.12, 0, D / 2, 0.055],
  [0.34, 0, -D / 2, 0.075],
];
/** Broken corners: [x, y, z, size]. */
const CORNERS: [number, number, number, number][] = [
  [W / 2, H, D / 2, 0.19],
  [-W / 2, H, -D / 2, 0.16],
  [-W / 2, H, D / 2, 0.11],
  [W / 2, 0, D / 2, 0.11],
  [-W / 2, 0, D / 2, 0.15],
  [W / 2, H, -D / 2, 0.1],
];

export default defineAsset({
  name: 'hay-bale',
  description: 'Square-cut dried grass bale with two dark rope bands and loose wisps.',
  detail: 0.008,
  texture: { size: 1024 },

  build(k) {
    const rawBox = () => sdf.box([W, H, D], 0.012).at(0, H / 2, 0);

    const joints = JOINTS.flatMap(([x, lean, width, low], n) => {
      const mid = (y: number) => x + (lean * (y - H / 2)) / H;
      const taper = (t: number) => (width / 2) * (low > 0 ? Math.min(1, 0.65 + t) : 1);
      const sides = sdf
        .extrude(jagged(low > 0 ? low : -0.04, H + 0.01, mid, taper, n), D + 0.1)
        .subtract(sdf.box([2, 2, D - 0.052]).at(0, H / 2, 0));
      const top = sdf
        .extrude(jagged(-D / 2, D / 2 + 0.005, () => mid(H), () => width / 2, n + 9), 0.052)
        .rotateX(90)
        .at(0, H, 0);
      return [sides, top];
    });
    const slits = SLITS.map(([x, y, z, len, lean, end], n) => {
      const tear = sdf.extrude(
        jagged(-len / 2, len / 2, () => 0, (t) => 0.002 + 0.011 * Math.sin(Math.PI * t), n + 30),
        0.05,
      );
      // The strip runs along v; a quarter turn lays it flat along the face.
      const flat = tear.rotateZ(90);
      return end ? flat.rotateY(90).rotateX(lean).at(x, y, z) : flat.rotateZ(lean).at(x, y, z);
    });
    const notches = NOTCHES.map(([x, y, z, size]) =>
      sdf.box([size, size * 0.8, size * 0.8]).rotateX(45).rotateY(14).at(x, y, z),
    );
    const corners = CORNERS.map(([x, y, z, size]) =>
      sdf.box([size, size, size]).rotateY(45).rotateX(35).at(x, y, z),
    );
    const bale = rawBox()
      .displace(0.007, breakUp, 1.1)
      .subtract(...joints, ...slits, ...notches, ...corners)
      .intersect(sdf.halfSpace([0, -1, 0], 0));
    k.body('straw', bale.paintFn(strawPaint), {
      color: DRIED, roughness: 0.92, metalness: 0, detail: 0.0065, textureDensity: 2,
      maxTriangles: 1160, bump: strawBump,
    });

    // Thin rings round the clean box, so they stay taut and proud of the sagging straw.
    const ring = rawBox()
      .round(0.005)
      .subtract(sdf.box([2, H - 0.05, D - 0.05]).at(0, H / 2, 0));
    const bands = sdf
      .union(...BANDS.map((bx) => ring.intersect(sdf.box([0.046, 3, 3]).at(bx, 0, 0))))
      .intersect(sdf.halfSpace([0, -1, 0], 0));
    k.body('twine', bands.paintFn(ropePaint), {
      color: CLOTH, roughness: 0.95, metalness: 0, detail: 0.006,
      maxTriangles: 360,
      bump: (x, y, z) => 0.0022 * ropeTwist(x, y, z) + 0.0005 * noise.fbm(x * 60, y * 60, z * 60, 2, 3),
    });

    const wisps = WISPS.map(([x, y, z, dx, dy, dz, len]) => {
      const m = Math.hypot(dx, dy, dz);
      return sdf
        .cone([x, y, z], [x + (dx / m) * len, y + (dy / m) * len, z + (dz / m) * len], 0.011, 0.005)
        .paintFn(wispPaint);
    });
    k.body('wisps', sdf.union(...wisps), {
      color: EARTH, roughness: 0.9, metalness: 0, detail: 0.004, paintWeight: 1, maxTriangles: 710,
    });
  },
});
