import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands pillar, from mockups/game-set/pillar.jpg.
 *
 * Role: free-standing modular dungeon column; must read at 128 px as an old, heavy stone pillar.
 * Footprint: the same as the Chibi Quest source (assets/pillar.ts): 0.6 m square shaft, two
 *   courses on a two-step plinth under a two-step capital, top seat at y = 1.43, moss at the base.
 * One idea: a column of hewn stones, broken at the arrises and split by a few old cracks.
 * Shape language: square dominant, cut joints, chipped edges, no soft pillow bevels.
 * Palette: dark grey stone with warm and cool blocks, pale worn top, dull olive moss.
 * Rig/animation: none (a static prop).
 */

const STONE = rgb('#54545a');
const STONE_COOL = rgb('#4c4e54');
const STONE_WARM = rgb('#5d5852');
const STONE_LIGHT = rgb('#737069');
const STONE_DARK = rgb('#323339');
const EDGE = rgb('#928e85');
const JOINT = rgb('#222126');
const BED = rgb('#46444a');
const MOSS = rgb('#4c5531');
const MOSS_LIGHT = rgb('#62693a');
const MOSS_DARK = rgb('#2f3625');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

const S = 0.6;
const GAP = 0.028;
const BLOCK_H = 0.575;
const PITCH = 0.6;
const JOINT_DEPTH = 0.03;
const PLINTH_H = 0.12;
const CAP_H = 0.12;
const SHAFT_Y0 = PLINTH_H - 0.01;
const SHAFT_TOP = SHAFT_Y0 + PITCH * 2;
const TOP = SHAFT_TOP + CAP_H;

type Stone = {
  readonly x: readonly [number, number];
  readonly y: readonly [number, number];
  readonly z: readonly [number, number];
  readonly tone: Rgb;
};

// Bottom course: full faces on +Z/-Z, two halves on +X/-X. The top course turns a quarter.
const H = S / 2;
const G = GAP / 2;
const A: readonly [number, number] = [SHAFT_Y0, SHAFT_Y0 + BLOCK_H];
const B: readonly [number, number] = [SHAFT_Y0 + PITCH, SHAFT_Y0 + PITCH + BLOCK_H];
const STONES: readonly Stone[] = [
  { x: [-H, H], y: A, z: [G, H], tone: STONE_WARM },
  { x: [-H, H], y: A, z: [-H, -G], tone: STONE_COOL },
  { x: [G, H], y: B, z: [-H, H], tone: STONE_LIGHT },
  { x: [-H, -G], y: B, z: [-H, H], tone: STONE },
];

const boxOf = (s: Stone): Sdf =>
  sdf
    .box([s.x[1] - s.x[0], s.y[1] - s.y[0], s.z[1] - s.z[0]], 0.011)
    .at((s.x[0] + s.x[1]) / 2, (s.y[0] + s.y[1]) / 2, (s.z[0] + s.z[1]) / 2);

/** An angular broken piece, used as a cutter. */
const chip = (x: number, y: number, z: number, s: number, turn = 0): Sdf =>
  sdf
    .box([s, s, s])
    .rotate(35 + turn * 7, 45 + turn * 13, 35)
    .at(x, y, z);

type Face = 0 | 1 | 2 | 3;

/** A cut segment on one face (0 = +Z, 1 = +X, 2 = -Z, 3 = -X): u along the face, y up. */
const stroke = (face: Face, half: number, u0: number, y0: number, u1: number, y1: number, w: number): Sdf =>
  sdf
    .box([Math.hypot(u1 - u0, y1 - y0) + w, w, 0.04])
    .rotateZ((Math.atan2(y1 - y0, u1 - u0) * 180) / Math.PI)
    .at((u0 + u1) / 2, (y0 + y1) / 2, half)
    .rotateY(face * 90);

// A crack runs from a broken edge and narrows toward its tip.
const crack = (face: Face, points: readonly (readonly [number, number])[]): Sdf =>
  sdf.union(
    ...points.slice(1).map(([u, y], i) => {
      const w = 0.02 - 0.008 * (i / Math.max(1, points.length - 2));
      return stroke(face, H + 0.002, points[i]![0], points[i]![1], u, y, w);
    }),
  );

/** A hewn facet on a vertical corner; the tilt makes the cut taper. */
const corner = (sx: number, sz: number, y: number, len: number, s: number, tilt: number): Sdf =>
  sdf
    .box([s, len, s])
    .rotateY(45)
    .rotateX(tilt * sz)
    .rotateZ(-tilt * sx)
    .at(sx * H, y, sz * H);

/** A hewn facet on a horizontal edge of one face. */
const lip = (face: Face, u: number, y: number, len: number, s: number, turn: number): Sdf =>
  sdf.box([len, s, s]).rotateX(45).rotateY(turn).at(u, y, H).rotateY(face * 90);

/** How sharply the surface turns outward at a point, in [0, 1]. */
const arris = (shape: Sdf, x: number, y: number, z: number, r = 0.016): number => {
  const mean =
    (shape.dist(x + r, y, z) +
      shape.dist(x - r, y, z) +
      shape.dist(x, y + r, z) +
      shape.dist(x, y - r, z) +
      shape.dist(x, y, z + r) +
      shape.dist(x, y, z - r)) /
    6;
  return clamp01(((mean - shape.dist(x, y, z)) / r - 0.07) * 5);
};

/** Shared stone surface: broad stains, grain, worn arrises, and moss low on the column. */
const weather = (base: Rgb, shape: Sdf, x: number, y: number, z: number): Rgb => {
  const broad = noise.fbm(x * 6, y * 5, z * 6, 3, 4);
  let c = mixRgb(base, STONE_DARK, clamp01(broad * 1.8) * 0.5);
  c = mixRgb(c, STONE_LIGHT, clamp01(-broad * 1.8 - 0.15) * 0.4);
  const grain = noise.fbm(x * 36, y * 36, z * 36, 2, 9);
  c = mixRgb(c, grain > 0 ? STONE_DARK : STONE_LIGHT, clamp01(Math.abs(grain) * 1.4) * 0.22);
  c = mixRgb(c, EDGE, arris(shape, x, y, z) * 0.5);
  const m = noise.fbm(x * 7, y * 8, z * 7, 4, 29);
  return mixRgb(c, MOSS, smoothstep(0.08, 0.34, m) * smoothstep(0.34, 0.06, y) * 0.65);
};

// The floor and top-seat sections of the source, as a chamfer on the outer step.
const seat = (foot: readonly (readonly [number, number])[]): Sdf => {
  const right = foot.map(([y, h]): [number, number] => [h, y]);
  const left = right.map(([h, y]): [number, number] => [-h, y]).reverse();
  const side = sdf.extrude(profile.polygon([...right, ...left]), 1);
  return side.intersect(side.rotateY(90));
};
const envelope = seat([
  [0, 0.3362],
  [0.005, 0.3392],
  [0.022, 0.3565],
  [TOP - 0.022, 0.3565],
  [TOP - 0.005, 0.3395],
  [TOP, 0.3362],
]);

/** A two-step trim course with stones cut into both steps. */
const trim = (
  wide: readonly [number, number],
  narrow: readonly [number, number],
  wideJoints: readonly (readonly number[])[],
  narrowJoints: readonly (readonly number[])[],
): Sdf => {
  const step = ([y0, y1]: readonly [number, number], half: number): Sdf =>
    sdf.box([half * 2, y1 - y0, half * 2], 0.01).at(0, (y0 + y1) / 2, 0);
  const cuts = (
    joints: readonly (readonly number[])[],
    half: number,
    [y0, y1]: readonly [number, number],
  ): Sdf[] =>
    joints.flatMap((us, face) =>
      us.map((u) =>
        sdf
          .box([0.017, y1 - y0, 0.11])
          .at(u, (y0 + y1) / 2, half + 0.03)
          .rotateY(face * 90),
      ),
    );
  // Grooves stop above the floor section and below the top seat.
  const span: [number, number] = [Math.max(wide[0], 0.013), Math.min(wide[1], TOP - 0.013)];
  return sdf
    .union(step(wide, 0.3565), step(narrow, 0.318))
    .subtract(...cuts(wideJoints, 0.3565, span), ...cuts(narrowJoints, 0.318, narrow))
    .intersect(envelope);
};

// --------------------------------------------------------------- moss clumps (source places)
const squareR = (a: number, half: number): number =>
  half / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
const mossClumps = (): Sdf => {
  const clumps: Sdf[] = [];
  let seed = 0;
  const rnd = (): number => noise.random(seed++, 5, 3);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.36;
    const rr = squareR(a, 0.36);
    const s = 0.7 + 0.5 * rnd();
    clumps.push(
      sdf.ellipsoid([0.075 * s, 0.02 * s, 0.058 * s]).at(Math.cos(a) * rr, 0.008 * s + 0.008, Math.sin(a) * rr),
    );
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.9;
    const rr = squareR(a, 0.3);
    const s = 0.7 + 0.4 * rnd();
    clumps.push(
      sdf
        .ellipsoid([0.05 * s, 0.02 * s, 0.04 * s])
        .at(Math.cos(a) * rr, SHAFT_Y0 + 0.018 + 0.01 * s, Math.sin(a) * rr),
    );
  }
  return sdf.union(...clumps).intersect(sdf.halfSpace([0, -1, 0], 0));
};

export default defineAsset({
  name: 'pillar',
  description:
    'Riven Lands dungeon pillar: two courses of hewn, chipped and cracked stone on a jointed two-step plinth, a worn capital, and dull moss at the base.',
  reference: 'packs/riven-lands/mockups/game-set/pillar.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    const coreH = SHAFT_TOP - SHAFT_Y0;
    k.body(
      'joint-bed',
      sdf.box([S - 2 * JOINT_DEPTH, coreH, S - 2 * JOINT_DEPTH], 0.01).at(0, SHAFT_Y0 + coreH / 2, 0),
      { color: BED, roughness: 0.95, metalness: 0, detail: 0.02, maxError: 0.01 },
    );

    // ------------------------------------------------------------------ shaft
    const chips = sdf.union(
      chip(H, A[0] + 0.02, H, 0.1),
      chip(-H, A[1], H, 0.11, 1),
      chip(H, A[1] - 0.2, -H, 0.085, 2),
      chip(-H, A[0] + 0.24, -H, 0.075, 3),
      chip(H, B[1], H, 0.105, 4),
      chip(-H, B[0] + 0.21, H, 0.09, 5),
      chip(H, B[0], -H, 0.1, 6),
      chip(-H, B[1] - 0.03, -H, 0.095, 7),
      chip(0.07, A[1], H, 0.065, 8),
      chip(-0.14, B[0], H, 0.06, 9),
      chip(H, A[1], -0.11, 0.06, 10),
      chip(H, B[0], 0.15, 0.055, 11),
      chip(-0.1, B[1], -H, 0.065, 12),
      chip(-H, A[0], 0.12, 0.06, 13),
    );
    const cracks = sdf.union(
      crack(0, [[0.085, A[1] + 0.01], [0.055, 0.6], [0.09, 0.555], [0.07, 0.48], [0.085, 0.43]]),
      crack(1, [[-0.3, 1.04], [-0.23, 1.0], [-0.2, 1.015], [-0.13, 0.94], [-0.12, 0.89]]),
      crack(2, [[-0.05, A[0]], [-0.015, 0.2], [-0.045, 0.245], [-0.02, 0.32]]),
      crack(3, [[0.3, 0.53], [0.23, 0.485], [0.2, 0.5], [0.14, 0.42]]),
    );
    const facets = sdf.union(
      corner(1, 1, 0.3, 0.3, 0.05, 4),
      corner(-1, 1, 0.98, 0.34, 0.055, -4),
      corner(1, -1, 1.1, 0.26, 0.06, 5),
      corner(-1, -1, 0.5, 0.3, 0.048, -5),
      corner(1, 1, 1.2, 0.12, 0.045, 8),
      lip(0, -0.16, A[1], 0.2, 0.045, 5),
      lip(0, 0.18, B[0], 0.17, 0.04, -6),
      lip(1, 0.13, A[1], 0.19, 0.042, -5),
      lip(1, -0.12, B[0], 0.21, 0.038, 4),
      lip(2, 0.1, B[1], 0.22, 0.045, 5),
      lip(3, -0.11, A[1], 0.2, 0.045, -5),
      lip(3, 0.14, B[1], 0.17, 0.038, 6),
    );
    // Small broken pockets in the faces: [face, u, y, size].
    const pits = sdf.union(
      ...(
        [
          [0, -0.17, 0.5, 0.034],
          [0, 0.15, 1.08, 0.028],
          [1, 0.14, 0.29, 0.03],
          [1, 0.08, 0.82, 0.032],
          [2, 0.16, 0.56, 0.03],
          [2, -0.13, 1.13, 0.034],
          [3, -0.17, 0.33, 0.028],
          [3, -0.08, 0.93, 0.032],
        ] as const
      ).map(([face, u, y, s], i) => chip(u, y, H + s * 0.45, s, i).rotateY(face * 90)),
    );
    const solid = sdf.union(...STONES.map(boxOf)).subtract(chips, cracks, facets, pits);
    const blockPaint = (x: number, y: number, z: number): Rgb => {
      let best = STONES[0]!;
      let bestD = Infinity;
      for (const s of STONES) {
        const d = Math.max(s.x[0] - x, x - s.x[1], s.y[0] - y, y - s.y[1], s.z[0] - z, z - s.z[1]);
        if (d < bestD) {
          bestD = d;
          best = s;
        }
      }
      let c = weather(best.tone, solid, x, y, z);
      // Each stone is darker toward its foot, so the two courses separate without a hard line.
      c = mixRgb(c, STONE_DARK, smoothstep(best.y[0] + 0.3, best.y[0], y) * 0.3);
      c = mixRgb(c, STONE_LIGHT, smoothstep(best.y[1] - 0.09, best.y[1], y) * 0.25);
      c = mixRgb(c, JOINT, smoothstep(SHAFT_TOP - 0.1, SHAFT_TOP - 0.02, y) * 0.3);
      if (chips.dist(x, y, z) < 0.005 || facets.dist(x, y, z) < 0.005) return mixRgb(c, STONE_LIGHT, 0.24);
      if (pits.dist(x, y, z) < 0.004) return mixRgb(c, STONE_DARK, 0.35);
      if (cracks.dist(x, y, z) < 0.004) return mixRgb(c, JOINT, 0.45);
      return c;
    };
    k.body('blocks', solid.paintFn(blockPaint), {
      color: STONE,
      roughness: 0.93,
      metalness: 0,
      detail: 0.0095,
      maxError: 0.006,
      bump: (x, y, z) =>
        0.0035 * noise.fbm(x * 17, y * 17, z * 17, 3, 21) + 0.0009 * noise.noise3(x * 75, y * 75, z * 75, 7),
    });

    // ------------------------------------------------------------------ plinth and capital
    const trimPaint =
      (shape: Sdf, row: number) =>
      (x: number, y: number, z: number): Rgb => {
        // One tone per quarter turn, broken at the joints of the wide step.
        const quarter = Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : z > 0 ? 0 : 2;
        const along = [x, -z, -x, z][quarter]!;
        const t = noise.random(quarter * 3 + (along > 0.03 ? 1 : 0), row, 47);
        let tone = t > 0.66 ? STONE_WARM : t > 0.33 ? STONE : STONE_COOL;
        if (noise.random(quarter, row + (along > 0.03 ? 5 : 9), 3) > 0.6) tone = mixRgb(tone, STONE_LIGHT, 0.6);
        return weather(tone, shape, x, y, z);
      };

    const plinth = trim([0, 0.08], [0.06, PLINTH_H], [[0.09], [-0.12], [-0.05], [0.13]], [[-0.1], [0.07], [0.12], [-0.07]]);
    const plinthPaint = trimPaint(plinth, 1);
    k.body(
      'plinth',
      plinth.paintFn((x, y, z) => {
        const c = plinthPaint(x, y, z);
        return mixRgb(c, STONE_LIGHT, smoothstep(0.07, 0.078, y) * 0.22);
      }),
      {
        color: STONE,
        roughness: 0.93,
        metalness: 0,
        detail: 0.0085,
        maxError: 0.005,
        maxTriangles: 430,
        bump: (x, y, z) => 0.0032 * noise.fbm(x * 18, y * 18, z * 18, 3, 8),
      },
    );

    const capital = trim(
      [SHAFT_TOP + 0.04, TOP],
      [SHAFT_TOP, SHAFT_TOP + 0.06],
      [[-0.08], [0.1], [-0.12], [-0.13]],
      [[0.11], [-0.06], [-0.11], [0.08]],
    ).subtract(
      chip(0.355, TOP, 0.355, 0.04),
      chip(-0.355, SHAFT_TOP + 0.04, 0.355, 0.075, 2),
      chip(0.355, SHAFT_TOP + 0.04, -0.355, 0.065, 5),
      chip(-0.12, TOP, 0.36, 0.035, 3),
      // Shallow bed joints of the top stones, laid in a running bond.
      sdf.box([0.76, 0.024, 0.016]).rotateY(-2.4).at(0, TOP, -0.115),
      sdf.box([0.016, 0.024, 0.48]).at(-0.08, TOP, 0.125),
      sdf.box([0.016, 0.024, 0.27]).at(0.12, TOP, -0.245),
    );
    const capitalPaint = trimPaint(capital, 2);
    k.body(
      'capital',
      capital.paintFn((x, y, z) => {
        let c = capitalPaint(x, y, z);
        // The pale worn top is the brightest value of the pillar and reads from above.
        c = mixRgb(c, EDGE, smoothstep(TOP - 0.022, TOP - 0.004, y) * 0.55);
        return mixRgb(c, JOINT, smoothstep(SHAFT_TOP + 0.04, SHAFT_TOP, y) * 0.4);
      }),
      {
        color: STONE,
        roughness: 0.93,
        metalness: 0,
        detail: 0.0085,
        maxError: 0.005,
        maxTriangles: 540,
        bump: (x, y, z) => 0.0032 * noise.fbm(x * 18, y * 18, z * 18, 3, 16),
      },
    );

    // ------------------------------------------------------------------ moss
    const moss = mossClumps().paintFn((x, y, z) => {
      const n = noise.fbm(x * 22, y * 22, z * 22, 3, 5);
      const c = mixRgb(MOSS, n > 0 ? MOSS_LIGHT : MOSS_DARK, clamp01(Math.abs(n) * 2.2));
      return mixRgb(c, MOSS_DARK, clamp01(0.6 - y * 14) * 0.6);
    });
    k.body('moss', moss, {
      color: MOSS,
      roughness: 0.96,
      metalness: 0,
      detail: 0.01,
      maxError: 0.0042,
      bump: (x, y, z) => 0.005 * noise.fbm(x * 30, y * 30, z * 30, 2),
    });
  },
});
