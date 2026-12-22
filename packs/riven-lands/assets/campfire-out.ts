import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands burnt-out campfire, from mockups/game-set/campfire-out.jpg.
 *
 * Role: the cold state of the campfire. It marks a camp that the party or an enemy left.
 * Footprint: the same as the Chibi Quest source (assets/campfire-out.ts): 0.629 x 0.623 m,
 *   0.143 m to the highest log end, on y = 0 with the pivot at the ground centre. The nine stones,
 *   the ash mound with its two spill lobes, the four logs and the three coal nuggets keep their
 *   source positions. Bodies: stones, ash, stubs.
 * One idea: a ring of broken grey-brown field stones, sooty on the fire side, around a scorched
 *   black bed with a pale ash heap and four split, charred logs.
 * Shape language: angular hewn facets, chips and open cracks, broken log ends.
 * Palette: warm and cool field greys, soot, bone-pale ash, umber bark, charcoal. No glow.
 * Surface: one tone per stone, soot, pale arrises, ash dust on the logs.
 * Rig/animation: none (a static prop).
 */

const STONE = rgb('#5c5a55');
const STONE_PALE = rgb('#827e74');
const STONE_COOL = rgb('#464d52');
const STONE_DARK = rgb('#36332f');
const SOOT = rgb('#24211f');
const EARTH = rgb('#4e4032');
const ASH = rgb('#8d887f');
const ASH_PALE = rgb('#aca79c');
const ASH_GREY = rgb('#66625b');
const SCORCH = rgb('#2c2825');
const BARK = rgb('#54392a');
const BARK_DARK = rgb('#2f221a');
const CHAR = rgb('#1f1b18');
const HEARTWOOD = rgb('#806347');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

type V3 = [number, number, number];

const STONES = 9;
const STONE_RING = 0.245; // the source ring, so the lit and the cold state swap 1:1

const STUBS = 4;
const STUB_RING = 0.15;
const STUB_R = 0.027;
const STUB_LEAN = 54; // degrees from vertical, aimed into the ash
const STUB_BASE_Y = 0.038;

/** Undo a rotation that applied X, then Y, then Z (degrees). */
function unrotate(v: V3, rx: number, ry: number, rz: number): V3 {
  const turn = (a: number, b: number, deg: number): [number, number] => {
    const t = (-deg * Math.PI) / 180;
    return [a * Math.cos(t) - b * Math.sin(t), a * Math.sin(t) + b * Math.cos(t)];
  };
  let [x, y, z] = v;
  [x, y] = turn(x, y, rz);
  [z, x] = turn(z, x, ry);
  [y, z] = turn(y, z, rx);
  return [x, y, z];
}

const dirAt = (azimuth: number, elevation: number): V3 => {
  const a = (azimuth * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
};

/** One field stone: the source lump and shoulder, hewn to flat faces inside the same extent. */
function stoneAt(i: number): { shape: Sdf; chip: V3 } {
  const a = ((i + 0.5) / STONES) * Math.PI * 2;
  const ring = STONE_RING + (noise.random(i, 1) - 0.5) * 0.03;
  const r: V3 = [0.056 + noise.random(i, 2) * 0.022, 0.036 + noise.random(i, 3) * 0.016, 0.052 + noise.random(i, 4) * 0.022];
  const off: V3 = [(noise.random(i, 5) - 0.5) * r[0] * 0.7, r[1] * 0.45, (noise.random(i, 6) - 0.5) * r[2] * 0.7];
  const rx = noise.random(i, 7) * 50 - 25;
  const ry = noise.random(i, 8) * 360;
  const rz = noise.random(i, 9) * 40 - 20;
  const c: V3 = [Math.cos(a) * ring, r[1] * 0.72, Math.sin(a) * ring];
  const lump = sdf.ellipsoid(r);
  const shoulder = sdf.ellipsoid([r[0] * 0.6, r[1] * 0.6, r[2] * 0.6]).at(...off);
  const source = lump.smoothUnion(0.018, shoulder).rotate(rx, ry, rz).at(...c);

  // Distance from the origin to the plane with normal n that touches the source stone.
  const support = (n: V3): number => {
    const l = unrotate(n, rx, ry, rz);
    const e = Math.hypot(l[0] * r[0], l[1] * r[1], l[2] * r[2]);
    const centre = n[0] * c[0] + n[1] * c[1] + n[2] * c[2];
    return centre + Math.max(e, l[0] * off[0] + l[1] * off[1] + l[2] * off[2] + 0.6 * e);
  };
  const rnd = (k: number): number => noise.random(i, k, 57);
  let stone = source.round(0.012);
  const cut = (n: V3, depth: number): void => {
    stone = stone.intersect(sdf.halfSpace(n, support(n) - depth));
  };
  // The four side planes and the top keep the source extent.
  for (const n of [[1, 0, 0], [-1, 0, 0]] as V3[]) cut(n, -0.0026);
  for (const n of [[0, 0, 1], [0, 0, -1]] as V3[]) cut(n, -0.001);
  cut([0, 1, 0], 0);
  const turn = rnd(0) * 360;
  for (let k = 0; k < 5; k++) cut(dirAt(turn + k * 72 + (rnd(k + 1) - 0.5) * 30, 30 + rnd(k + 8) * 22), 0.004 + rnd(k + 14) * 0.011);
  for (let k = 0; k < 5; k++) cut(dirAt(turn + 36 + k * 72 + (rnd(k + 20) - 0.5) * 30, (rnd(k + 26) - 0.5) * 24), 0.002 + rnd(k + 32) * 0.008);
  cut(dirAt(rnd(40) * 360, 70), 0.004 + rnd(41) * 0.006);

  // A broken corner on each stone.
  const chipDir = dirAt(rnd(42) * 360, 34);
  const reach = support(chipDir) - (chipDir[0] * c[0] + chipDir[1] * c[1] + chipDir[2] * c[2]);
  const chipAt: V3 = [c[0] + chipDir[0] * reach * 0.98, c[1] + chipDir[1] * reach * 0.98, c[2] + chipDir[2] * reach * 0.98];
  stone = stone.subtract(sdf.box([0.03, 0.03, 0.03]).rotate(35, rnd(43) * 90, 45).at(...chipAt));

  // An open crack over the top of every third stone, deeper than the mesh cell.
  if (i % 3 === 1) {
    const top = support([0, 1, 0]);
    const yaw = (-a * 180) / Math.PI + (rnd(44) - 0.5) * 40;
    const half = (s: number): Sdf =>
      sdf
        .box([0.07, 0.04, 0.009])
        .rotateY(s * 22)
        .at(s * 0.03, 0, s * 0.008)
        .rotateY(yaw)
        .at(c[0], top - 0.004, c[2]);
    stone = stone.subtract(sdf.union(half(-1), half(1)));
  }
  return { shape: stone, chip: chipAt };
}

interface Stub {
  readonly shape: Sdf;
  /** Position along the log (0 = buried end, 1 = broken end) and distance from its axis. */
  readonly local: (x: number, y: number, z: number) => { t: number; radial: number; angle: number };
}

/** A split, charred log on the source axis: cracked bark, one buried end, one broken hollow end. */
function stubAt(i: number): Stub {
  const a = (i / STUBS) * Math.PI * 2 + Math.PI / 4;
  const lean = STUB_LEAN + (noise.random(i, 21) - 0.5) * 8;
  const phi = (lean * Math.PI) / 180;
  const l = 0.1 + noise.random(i, 23) * 0.04;
  const d: V3 = [-Math.sin(phi) * Math.cos(a), Math.cos(phi), -Math.sin(phi) * Math.sin(a)];
  const ring = STUB_RING + (noise.random(i, 22) - 0.5) * 0.02;
  const base: V3 = [Math.cos(a) * ring, STUB_BASE_Y, Math.sin(a) * ring];
  const mid: V3 = [base[0] + (d[0] * l) / 2, base[1] + (d[1] * l) / 2, base[2] + (d[2] * l) / 2];

  const R = STUB_R * 1.08;
  const y0 = -l / 2 - STUB_R * 0.9;
  const y1 = l / 2 + STUB_R * 1.05;
  let log = sdf
    .cylinder(R, y1 - y0, 0.004)
    .at(0, (y0 + y1) / 2, 0)
    // The broken end: two slanted planes leave a splinter on one side.
    .intersect(sdf.halfSpace([0.55, 1, 0.15], (y1 - 0.004) / Math.hypot(0.55, 1, 0.15)))
    .intersect(sdf.halfSpace([-0.2, 1, -0.5], (y1 + 0.001) / Math.hypot(0.2, 1, 0.5)));
  const splits = [0, 1, 2, 3, 4].map((k) => {
    const deg = k * 72 + noise.random(i, k, 31) * 36;
    const len = (y1 - y0) * (0.45 + noise.random(i, k, 32) * 0.4);
    const at = k % 2 ? y1 - len * 0.4 : y0 + len * 0.6;
    return sdf.box([0.018, len, 0.0075], 0.002).at(R + 0.001, at, 0).rotateY(deg);
  });
  const crossBreaks = [0.12, -0.24].map((f, k) =>
    sdf
      .box([0.05, 0.007, 0.07])
      .at(R + 0.018, 0, 0)
      .rotateY(noise.random(i, k, 33) * 360)
      .at(0, f * l, 0),
  );
  const hollow = sdf.cylinder(0.012, 0.04, 0.003).at(-0.002, y1 - 0.006, 0.002);
  log = log.subtract(...splits, ...crossBreaks, hollow);

  const shape = log.rotateZ(lean).rotateY((-a * 180) / Math.PI).at(mid[0], mid[1], mid[2]);
  // Local frame of the placed log, for paint.
  const u: V3 = [Math.cos(a), 0, Math.sin(a)];
  const side: V3 = [u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]];
  const sl = Math.hypot(...side);
  const s: V3 = [side[0] / sl, side[1] / sl, side[2] / sl];
  const w: V3 = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
  return {
    shape,
    local: (x, y, z) => {
      const p: V3 = [x - mid[0], y - mid[1], z - mid[2]];
      const along = p[0] * d[0] + p[1] * d[1] + p[2] * d[2];
      const ps = p[0] * s[0] + p[1] * s[1] + p[2] * s[2];
      const pw = p[0] * w[0] + p[1] * w[1] + p[2] * w[2];
      return { t: (along - y0) / (y1 - y0), radial: Math.hypot(ps, pw), angle: Math.atan2(pw, ps) };
    },
  };
}

export default defineAsset({
  name: 'campfire-out',
  description:
    'Riven Lands burnt-out campfire: a ring of broken, sooty field stones around a scorched bed, a cold pale ash heap, and four split charred logs. No flame and no glow.',
  detail: 0.008,
  reference: 'packs/riven-lands/mockups/game-set/campfire-out.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ stone ring
    const stones = Array.from({ length: STONES }, (_, i) => stoneAt(i));
    const blocks = stones.map((s) => s.shape);
    const stoneShape = sdf.union(...blocks).intersect(sdf.halfSpace([0, -1, 0], 0));
    // One tone per stone, in ring order, so that neighbours always differ.
    const tones: Rgb[] = [
      STONE,
      STONE_PALE,
      STONE_DARK,
      mixRgb(STONE, STONE_PALE, 0.55),
      STONE_COOL,
      mixRgb(STONE_PALE, STONE_COOL, 0.3),
      mixRgb(STONE, STONE_DARK, 0.6),
      mixRgb(STONE, EARTH, 0.45),
      mixRgb(STONE_COOL, STONE_PALE, 0.5),
    ];
    const stonePaint = (x: number, y: number, z: number): Rgb => {
      let best = Infinity;
      let id = 0;
      for (let i = 0; i < blocks.length; i++) {
        const dist = blocks[i]!.dist(x, y, z);
        if (dist < best) {
          best = dist;
          id = i;
        }
      }
      let c = tones[id]!;
      const n = noise.fbm(x * 17, y * 17, z * 17, 3, 12);
      c = mixRgb(c, STONE_DARK, clamp01(-n * 1.5) * 0.45);
      c = mixRgb(c, STONE_PALE, clamp01(n * 1.6 - 0.2) * 0.4);
      // Lichen-pale tops and earth at the foot.
      c = mixRgb(c, STONE_PALE, smoothstep(0.045, 0.08, y) * 0.25);
      c = mixRgb(c, EARTH, smoothstep(0.028, 0.004, y) * 0.55);
      // Hewn faces: one small tone step per facet.
      const facet = (noise.worley(x * 21, y * 21, z * 21, 4).id % 101) / 100 - 0.5;
      c = mixRgb(c, facet > 0 ? STONE_PALE : STONE_DARK, Math.abs(facet) * 0.45);
      // The fresh break on each chipped corner.
      const [hx, hy, hz] = stones[id]!.chip;
      c = mixRgb(c, STONE_PALE, smoothstep(0.034, 0.022, Math.hypot(x - hx, y - hy, z - hz) + n * 0.008) * 0.85);
      // Soot on the fire side: a ragged front that climbs over the inner faces.
      const r = Math.hypot(x, z);
      const ragged = noise.fbm(x * 15, y * 15, z * 15, 3, 4);
      const soot = smoothstep(0.265, 0.205, r + ragged * 0.05);
      return mixRgb(c, SOOT, soot * 0.9);
    };
    k.body('stones', stoneShape.paintFn(stonePaint), {
      color: STONE,
      roughness: 0.92,
      metalness: 0,
      detail: 0.0075,
      maxError: 0.002,
      maxTriangles: 1550,
      paintWeight: 2,
      bump: (x, y, z) =>
        0.0022 * noise.fbm(x * 34, y * 34, z * 34, 3, 7) - 0.003 * smoothstep(0.12, 0.02, noise.worley(x * 24, y * 24, z * 24, 5).f1),
    });

    // ------------------------------------------------------------------ ash mound
    // The source dome, hewn into broad crust faces.
    const faces = Array.from({ length: 12 }, (_, i) => {
      const upper = i >= 7;
      const n = dirAt(
        (upper ? (i - 7) * 72 + 20 : i * 51.4) + noise.random(i, 71) * 24,
        (upper ? 60 : 30) + noise.random(i, 72) * 14,
      );
      const depth = 0.005 + noise.random(i, 73) * 0.01;
      const offset = n[1] * 0.002 + n[2] * 0.008 + Math.hypot(n[0] * 0.175, n[1] * 0.08225, n[2] * 0.175) - depth;
      return { n, offset };
    });
    const dome = faces.reduce<Sdf>(
      (shape, f) => shape.intersect(sdf.halfSpace(f.n, f.offset)),
      sdf.sphere(0.175).scale([1, 0.47, 1]).at(0, 0.002, 0.008),
    );
    const lobeA = sdf.ellipsoid([0.09, 0.02, 0.06]).at(0.03, 0.002, -0.14);
    const lobeB = sdf.ellipsoid([0.055, 0.016, 0.06]).at(-0.075, 0.002, 0.135);
    // The scorched bed: a thin ragged disc inside the ring.
    const bed = sdf
      .cylinder(0.205, 0.016, 0.006)
      .displace(0.006, (x, y, z) => noise.fbm(x * 21, y * 21, z * 21, 2, 33));
    // Burnt clumps that break the smooth dome.
    const clumps = (
      [
        [0.004, 0.086, 0.004, 0.036],
        [-0.056, 0.076, 0.034, 0.034],
        [0.062, 0.072, -0.018, 0.032],
        [0.022, 0.066, 0.074, 0.03],
        [-0.026, 0.066, -0.072, 0.032],
      ] as const
    ).map(([x, y, z, r], i) =>
      sdf
        .box([r * 1.5, r * 0.95, r * 1.35], 0.007)
        .rotate(noise.random(i, 61) * 30 - 15, noise.random(i, 62) * 90, noise.random(i, 63) * 30 - 15)
        .at(x, y - 0.004, z),
    );
    const mound = sdf
      .smoothUnion(0.012, dome.smoothUnion(0.03, lobeA).smoothUnion(0.03, lobeB), ...clumps)
      .displace(0.005, (x, y, z) => noise.fbm(x * 24, y * 24, z * 24, 2, 15))
      .smoothUnion(0.008, bed)
      .intersect(sdf.halfSpace([0, -1, 0], 0));
    const ashPaint = (x: number, y: number, z: number): Rgb => {
      const n = noise.fbm(x * 19, y * 19, z * 19, 3);
      const r = Math.hypot(x, z - 0.004);
      let c = mixRgb(ASH_GREY, ASH, smoothstep(0.025, 0.055, y + n * 0.014));
      c = mixRgb(c, ASH_PALE, smoothstep(0.055, 0.076, y + n * 0.022));
      c = mixRgb(c, ASH_GREY, clamp01(-n * 2) * 0.55);
      // The scorched bed around the heap.
      // One tone step on each broken face of the heap.
      let face = -1;
      let near = -0.006;
      faces.forEach((f, i) => {
        const h = f.n[0] * x + f.n[1] * y + f.n[2] * z - f.offset;
        if (h > near) {
          near = h;
          face = i;
        }
      });
      if (face >= 0) {
        const step = noise.random(face, 74);
        c = mixRgb(c, step > 0.5 ? ASH_PALE : SCORCH, step > 0.5 ? (step - 0.5) * 0.9 : (0.5 - step) * 0.6);
      }
      // The black bed around the heap: only the low, outer ground.
      c = mixRgb(c, SCORCH, smoothstep(0.105, 0.14, r + n * 0.03) * smoothstep(0.062, 0.036, y + n * 0.012));
      // A few large charcoal pieces in the ash.
      const lump = noise.worley(x * 27, y * 27, z * 27, 9);
      if (lump.id % 6 === 0) c = mixRgb(c, CHAR, smoothstep(0.55, 0.36, lump.f1) * 0.65);
      return c;
    };
    k.body('ash', mound.paintFn(ashPaint), {
      color: ASH,
      roughness: 0.96,
      metalness: 0,
      detail: 0.008,
      maxError: 0.0015,
      maxTriangles: 600,
      paintWeight: 2,
      bump: (x, y, z) =>
        0.003 * noise.fbm(x * 34, y * 34, z * 34, 3, 5) + 0.0012 * noise.fbm(x * 80, y * 80, z * 80, 2, 9),
    });

    // ------------------------------------------------------------------ charred logs
    const stubs = Array.from({ length: STUBS }, (_, i) => stubAt(i));
    const nuggetAt: readonly (readonly [V3, V3, number])[] = [
      [[0.161, 0.011, 0.135], [0.017, 0.012, 0.014], 24],
      [[-0.1, 0.01, -0.173], [0.014, 0.011, 0.016], -18],
      [[0.035, 0.012, -0.197], [0.016, 0.011, 0.013], 30],
    ];
    const nuggets = nuggetAt.map(([p, r, turn]) =>
      sdf
        .box([r[0] * 1.9, r[1] * 1.9, r[2] * 1.9], 0.003)
        .intersect(sdf.halfSpace([1, 1, 0.3], r[0] * 0.85))
        .intersect(sdf.halfSpace([-0.6, 1, -1], r[0] * 0.95))
        .rotateY(turn)
        .at(...p),
    );
    const stubShape = sdf
      .union(...stubs.map((s) => s.shape), ...nuggets)
      .intersect(sdf.halfSpace([0, -1, 0], 0));
    const stubPaint = (x: number, y: number, z: number): Rgb => {
      let best = Infinity;
      let id = -1;
      for (let i = 0; i < stubs.length; i++) {
        const dist = stubs[i]!.shape.dist(x, y, z);
        if (dist < best) {
          best = dist;
          id = i;
        }
      }
      const n = noise.fbm(x * 30, y * 30, z * 30, 3, 8);
      if (best > 0.006) return mixRgb(CHAR, SCORCH, clamp01(0.5 + n));
      const { t, radial, angle } = stubs[id]!.local(x, y, z);
      const R = STUB_R * 1.08;
      const streak = noise.fbm(Math.cos(angle) * 4 + id * 5, Math.sin(angle) * 4, t * 2.2, 3, 2);
      let c = mixRgb(BARK, BARK_DARK, clamp01(0.45 - streak * 1.6));
      c = mixRgb(c, HEARTWOOD, clamp01(streak * 2.4 - 0.55) * 0.6);
      // Burnt black toward the fire, in ragged tongues, and deep in every split.
      c = mixRgb(c, CHAR, smoothstep(0.44, 0.68, t + n * 0.28) * 0.94);
      c = mixRgb(c, CHAR, smoothstep(R * 0.93, R * 0.74, radial) * 0.9);
      // The broken end: a pale ring of wood around the burnt hollow.
      if (t > 0.86 && radial < R * 0.84 && radial > 0.0135) c = mixRgb(HEARTWOOD, BARK_DARK, clamp01(0.3 - n));
      // Cold ash settled on the upper faces of the burnt end.
      const dust = smoothstep(0.55, 0.85, t) * smoothstep(0.02, 0.35, n + (y - 0.09) * 6);
      return mixRgb(c, ASH_GREY, dust * 0.75);
    };
    k.body('stubs', stubShape.paintFn(stubPaint), {
      color: BARK_DARK,
      roughness: 0.9,
      metalness: 0,
      detail: 0.0055,
      maxError: 0.0015,
      maxTriangles: 760,
      paintWeight: 2,
      bump: (x, y, z) => 0.0022 * noise.fbm(x * 55, y * 55, z * 55, 3, 3),
    });
  },
});
