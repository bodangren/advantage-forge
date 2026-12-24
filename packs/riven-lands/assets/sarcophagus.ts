import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands sarcophagus, from mockups/game-set/sarcophagus.jpg.
 *
 * Role: dungeon landmark prop; must read at 128 px as an old stone coffin with an open lid.
 * Footprint: the same as the Chibi Quest source (assets/sarcophagus.ts): 2.07 x 0.76 m, 0.81 m
 *   tall, head at -X, faces +Z, stands on y = 0. Every source part stays in its place.
 * One idea: a heavy lid slid toward the foot and tipped up at the head over a dark opening.
 * Shape language: hewn blocks, crisp chipped edges, cut joints, carved crosses in the panels.
 * Palette: weathered grey-brown stone, pale worn arrises, dark joints, olive moss at the head.
 * Rig/animation: none (a static prop).
 */

const STONE = rgb('#66665e');
const STONE_LIGHT = rgb('#929080');
const STONE_DARK = rgb('#43464a');
const STONE_WARM = rgb('#776a58');
const EDGE = rgb('#b4ae96');
const JOINT = rgb('#232427');
const INSIDE = rgb('#131316');
const MOSS = rgb('#66743a');
const MOSS_DARK = rgb('#475530');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

const plan = profile.polygon([
  [-0.95, -0.24],
  [-0.55, -0.35],
  [0.45, -0.3],
  [0.95, -0.17],
  [0.95, 0.17],
  [0.45, 0.3],
  [-0.55, 0.35],
  [-0.95, 0.24],
]);

const PLINTH_TOP = 0.13;
const BOX_Y0 = 0.11;
const BOX_Y1 = 0.59;

/** The coffin plan grown by `o`, between two heights. */
const prism = (o: number, y0: number, y1: number, r = 0.006): Sdf =>
  sdf
    .extrude(o === 0 ? plan : profile.offsetProfile(plan, o), y1 - y0, r)
    .rotateX(-90)
    .at(0, (y0 + y1) / 2, 0);

/** An angular broken piece, used as a cutter. */
const chip = (x: number, y: number, z: number, s: number, turn = 0): Sdf =>
  sdf
    .box([s, s, s])
    .rotate(35 + turn * 7, 45 + turn * 13, 35)
    .at(x, y, z);

/** How sharply the surface turns outward at a point, in [0, 1]. */
const arris = (shape: Sdf, x: number, y: number, z: number, r = 0.011): number => {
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

/** Weathered stone: one tone per slab, broad mottling, pits, moss low down and at the head. */
const weathered = (x: number, y: number, z: number, slab: number, seed: number): Rgb => {
  const tone = noise.random(slab, seed, 91);
  const warm = noise.random(slab, seed, 17);
  let c = mixRgb(STONE, STONE_WARM, clamp01((warm - 0.45) * 1.8));
  c = tone > 0.5 ? mixRgb(c, STONE_LIGHT, (tone - 0.5) * 1.5) : mixRgb(c, STONE_DARK, (0.5 - tone) * 1.6);
  const broad = noise.fbm(x * 4.5, y * 6, z * 4.5, 3, seed);
  c = mixRgb(c, STONE_DARK, clamp01(broad * 1.9) * 0.6);
  c = mixRgb(c, STONE_LIGHT, clamp01(-broad * 1.9 - 0.15) * 0.5);
  const grain = noise.fbm(x * 40, y * 40, z * 40, 2, seed + 5);
  c = mixRgb(c, grain > 0 ? STONE_DARK : STONE_LIGHT, clamp01(Math.abs(grain) * 1.4) * 0.3);
  return c;
};

const mossy = (c: Rgb, x: number, y: number, z: number, amount: number): Rgb => {
  const m = noise.fbm(x * 9, y * 9, z * 9, 4, 29);
  const patch = smoothstep(0.5 - amount * 0.55, 0.62 - amount * 0.4, m) * clamp01(amount * 2.2);
  const tint = mixRgb(MOSS_DARK, MOSS, clamp01(0.5 + 2 * noise.fbm(x * 38, y * 38, z * 38, 2, 8)));
  return mixRgb(c, tint, patch * 0.92);
};

const stoneBump = (x: number, y: number, z: number): number =>
  0.0028 * noise.fbm(x * 22, y * 22, z * 22, 3, 21) + 0.0009 * noise.noise3(x * 80, y * 80, z * 80, 7);

export default defineAsset({
  name: 'sarcophagus',
  description:
    'Riven Lands stone sarcophagus: a tapered hollow coffin of weathered slabs on two plinths, carved side panels, a skull crest, and a heavy cracked lid with an inset long diamond, slid ajar.',
  detail: 0.012,
  reference: 'packs/riven-lands/mockups/game-set/sarcophagus.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ plinths
    const slice = (cx: number): Sdf => sdf.box([0.5, PLINTH_TOP, 0.76], 0.008).at(cx, PLINTH_TOP / 2, 0);
    const plinthSolid = sdf.union(slice(-0.56), slice(0.56));
    // Each footing is laid from two stones: a cut joint runs over the top and down both ends.
    const footJoint = (cx: number, z: number): Sdf =>
      sdf
        .box([0.6, 0.3, 0.018])
        .at(cx, PLINTH_TOP / 2, z)
        .subtract(sdf.box([0.46, 0.22, 1]).at(cx, 0, z));
    const plinthChips = sdf.union(
      chip(-0.81, 0.13, 0.38, 0.07),
      chip(-0.31, 0.13, 0.2, 0.045, 1),
      chip(-0.62, 0.13, -0.38, 0.05, 2),
      chip(-0.81, 0.02, -0.38, 0.05, 3),
      chip(0.81, 0.13, 0.38, 0.055, 4),
      chip(0.81, 0.13, -0.12, 0.06, 5),
      chip(0.43, 0.13, 0.38, 0.04, 6),
      chip(0.31, 0.0, 0.38, 0.05, 7),
      chip(0.31, 0.13, -0.38, 0.06, 8),
    );
    const plinthShape = plinthSolid.subtract(footJoint(-0.56, 0.11), footJoint(0.56, -0.09), plinthChips);
    const plinthPaint = (x: number, y: number, z: number): Rgb => {
      const slab = (x < 0 ? 0 : 2) + (z > (x < 0 ? 0.11 : -0.09) ? 1 : 0);
      let c = mixRgb(weathered(x, y, z, slab, 4), STONE_DARK, 0.25);
      c = mixRgb(c, EDGE, arris(plinthShape, x, y, z) * 0.6);
      c = mossy(c, x, y, z, 0.3 + 0.45 * clamp01(-x * 1.6) - y);
      c = mixRgb(c, JOINT, smoothstep(0.07, 0, y) * 0.45);
      return mixRgb(c, JOINT, smoothstep(0.005, 0.012, -plinthSolid.dist(x, y, z)) * (plinthChips.dist(x, y, z) < 0.006 ? 0.15 : 0.9));
    };
    k.body('plinth', plinthShape.paintFn(plinthPaint), {
      color: STONE,
      roughness: 0.93,
      metalness: 0,
      detail: 0.01,
      maxError: 0.006,
      maxTriangles: 1100,
      paintWeight: 3,
      bump: stoneBump,
    });

    // ------------------------------------------------------------------ coffin box
    const cavity = sdf
      .extrude(profile.offsetProfile(plan, -0.06), 0.6, 0.012)
      .rotateX(-90)
      .at(0, 0.47, 0);

    const wall = prism(0, BOX_Y0, BOX_Y1);
    const molding = (y: number, h: number): Sdf => prism(0.018, y - h / 2, y + h / 2, 0.006);
    const baseMold = molding(0.15, 0.06);
    const rimMold = molding(0.555, 0.06);
    const edgeZ = (x: number): number => 0.35 - (0.05 * (x + 0.55)) / 1.0;

    // Two raised panels on each long side, each with a carved cross brace.
    const panelAt = (s: Sdf, x: number, sgn: number): Sdf =>
      s.rotateY(sgn * 2.9).at(x, 0.35, sgn * (edgeZ(x) - 0.02));
    const panelSlots = [-0.42, 0.42].flatMap((x) => [
      [x, 1],
      [x, -1],
    ]) as [number, number][];
    const panels = sdf.union(...panelSlots.map(([x, s]) => panelAt(sdf.box([0.4, 0.22, 0.07], 0.006), x, s)));
    const braces = sdf.union(
      ...panelSlots.flatMap(([x, s]) =>
        [-1, 1].map((d) =>
          panelAt(
            sdf.box([0.36, 0.024, 0.04]).rotateZ(d * 25.5).intersect(sdf.box([0.34, 0.16, 0.05])).at(0, 0, s * 0.037),
            x,
            s,
          ),
        ),
      ),
    );

    // Skull crest centered on the front (+Z) long side between the panels.
    const skull = sdf
      .ellipsoid([0.078, 0.082, 0.048])
      .at(0, 0.372, edgeZ(0) - 0.008)
      .union(sdf.box([0.084, 0.056, 0.064], 0.006).at(0, 0.292, edgeZ(0) - 0.012))
      .subtract(
        sdf.sphere(0.024).at(-0.032, 0.374, edgeZ(0) + 0.036),
        sdf.sphere(0.024).at(0.032, 0.374, edgeZ(0) + 0.036),
        sdf.box([0.018, 0.028, 0.05], 0.003).at(0, 0.328, edgeZ(0) + 0.036),
        sdf.box([0.011, 0.028, 0.04]).at(-0.015, 0.272, edgeZ(0) + 0.024),
        sdf.box([0.011, 0.028, 0.04]).at(0.015, 0.272, edgeZ(0) + 0.024),
      );

    // The two band lines of the source, cut into the walls.
    const bandCut = sdf
      .union(sdf.box([3, 0.02, 3]).at(0, 0.232, 0), sdf.box([3, 0.02, 3]).at(0, 0.472, 0))
      .subtract(prism(-0.016, 0, 1));
    // Upright joints: each course is laid from its own slabs.
    const slot = (x: number, y0: number, y1: number): Sdf => sdf.box([0.017, y1 - y0, 0.9]).at(x, (y0 + y1) / 2, 0);
    const endSlot = (x: number, y0: number, y1: number, z: number): Sdf =>
      sdf.box([0.12, y1 - y0, 0.017]).at(x, (y0 + y1) / 2, z);
    const WALL_JOINTS = [-0.68, -0.17, 0.17, 0.68];
    const BASE_JOINTS = [-0.52, 0.04, 0.6];
    const RIM_JOINTS = [-0.66, -0.14, 0.34, 0.72];
    const wallCut = sdf.union(...WALL_JOINTS.map((x) => slot(x, 0.18, 0.525))).subtract(prism(-0.018, 0, 1));
    const moldCut = sdf
      .union(
        ...BASE_JOINTS.map((x) => slot(x, 0.1, 0.182)),
        ...RIM_JOINTS.map((x) => slot(x, 0.522, 0.62)),
        endSlot(-0.95, 0.1, 0.182, 0.07),
        endSlot(0.95, 0.1, 0.182, -0.03),
        endSlot(-0.95, 0.522, 0.62, -0.06),
        endSlot(0.95, 0.522, 0.62, 0.04),
      )
      .subtract(prism(-0.002, 0, 1));

    const boxChips = sdf.union(
      chip(-0.968, 0.18, 0.246, 0.055),
      chip(-0.968, 0.525, -0.246, 0.05, 1),
      chip(-0.56, 0.59, 0.368, 0.06, 2),
      chip(0.04, 0.585, 0.342, 0.032, 3),
      chip(0.97, 0.585, 0.17, 0.055, 4),
      chip(0.97, 0.18, -0.175, 0.05, 5),
      chip(0.3, 0.125, 0.33, 0.045, 6),
      chip(-0.28, 0.18, 0.352, 0.035, 7),
      chip(0.5, 0.525, 0.318, 0.035, 8),
      chip(-0.2, 0.59, -0.352, 0.05, 9),
      chip(0.62, 0.125, -0.31, 0.04, 10),
      chip(-0.95, 0.36, 0.24, 0.045, 11),
      chip(0.95, 0.4, -0.17, 0.05, 12),
    );

    const boxSolid = sdf.union(wall, baseMold, rimMold, panels, skull).subtract(cavity);
    const boxShape = sdf
      .union(
        wall.subtract(bandCut, wallCut),
        sdf.union(baseMold, rimMold).subtract(moldCut),
        panels.subtract(braces),
        skull,
      )
      .subtract(cavity, boxChips);

    const slabOf = (x: number, joints: readonly number[]): number => joints.filter((j) => x > j).length;
    const boxPaint = (x: number, y: number, z: number): Rgb => {
      const side = z > 0 ? 0 : 6;
      const onSkull = skull.dist(x, y, z) < 0.004;
      const onPanel = panels.dist(x, y, z) < 0.004;
      let c: Rgb;
      if (onSkull) {
        c = mixRgb(weathered(x, y, z, 1, 13), EDGE, 0.55);
        const hollow = skull.dist(x, y, z) > -0.004 ? smoothstep(edgeZ(0) + 0.028, edgeZ(0) + 0.012, z) : 0;
        if (Math.hypot(Math.abs(x) - 0.032, y - 0.374) < 0.026 || (Math.abs(x) < 0.012 && Math.abs(y - 0.328) < 0.018))
          c = mixRgb(c, JOINT, 0.9);
        else c = mixRgb(c, JOINT, hollow * 0.25);
      } else if (onPanel) {
        c = mixRgb(weathered(x, y, z, side + (x > 0 ? 1 : 0), 23), STONE_LIGHT, 0.2);
      } else if (y < 0.181) {
        c = weathered(x, y, z, side + slabOf(x, BASE_JOINTS), 31);
      } else if (y > 0.524) {
        c = mixRgb(weathered(x, y, z, side + slabOf(x, RIM_JOINTS), 37), STONE_LIGHT, 0.12);
      } else {
        c = mixRgb(weathered(x, y, z, side + slabOf(x, WALL_JOINTS), 11), STONE_DARK, 0.45);
      }
      c = mixRgb(c, EDGE, arris(boxShape, x, y, z) * 0.7);
      c = mossy(c, x, y, z, 0.55 * clamp01((-x - 0.35) * 2.2) + 0.28 * smoothstep(0.3, 0.11, y));
      // Grime low down, and the bottom of every cut.
      c = mixRgb(c, STONE_DARK, smoothstep(0.34, 0.12, y) * 0.3);
      const depth = -boxSolid.dist(x, y, z);
      if (boxChips.dist(x, y, z) < 0.006) c = mixRgb(c, STONE_LIGHT, 0.3);
      else c = mixRgb(c, JOINT, smoothstep(0.004, 0.011, depth) * 0.88);
      // Deep shadow under the lifted head end, and the dark inside of the coffin.
      c = mixRgb(c, INSIDE, smoothstep(-0.28, -0.6, x) * smoothstep(0.55, 0.6, y) * 0.55);
      const inner = cavity.dist(x, y, z);
      return mixRgb(c, INSIDE, smoothstep(0.009, 0.002, inner) * smoothstep(0.592, 0.565, y));
    };
    k.body('coffin', boxShape.paintFn(boxPaint), {
      color: STONE,
      roughness: 0.92,
      metalness: 0,
      detail: 0.0085,
      maxError: 0.006,
      maxTriangles: 5200,
      paintWeight: 3,
      bump: stoneBump,
    });

    // ------------------------------------------------------------------ lid
    const lidSlab = prism(0, -0.05, 0.05, 0.01);
    const lidPlateau = prism(-0.1, 0.02, 0.12, 0.012);
    const lidSolid = sdf.union(lidSlab, lidPlateau);
    // A long diamond cut into the plateau top.
    const inset = sdf
      .extrude(
        profile.polygon([
          [-0.27, 0],
          [0, -0.11],
          [0.27, 0],
          [0, 0.11],
        ]),
        0.036,
      )
      .rotateX(-90)
      .at(-0.08, 0.12, 0);

    // A carved frame line around the plateau.
    const frameLine = prism(-0.135, 0.103, 0.14, 0).subtract(prism(-0.155, 0, 0.3, 0));
    // The crack of the source, now a jagged cut through the top and down both sides.
    const crackLine: [number, number][] = [
      [0.66, -0.4],
      [0.57, -0.2],
      [0.6, -0.11],
      [0.47, 0.01],
      [0.49, 0.1],
      [0.35, 0.19],
      [0.28, 0.4],
    ];
    const crack = sdf
      .union(
        ...crackLine.slice(1).map(([x1, z1], i) => {
          const [x0, z0] = crackLine[i]!;
          return sdf
            .box([Math.hypot(x1 - x0, z1 - z0) + 0.01, 0.3, 0.015])
            .rotateY((-Math.atan2(z1 - z0, x1 - x0) * 180) / Math.PI)
            .at((x0 + x1) / 2, 0.08, (z0 + z1) / 2);
        }),
      )
      .subtract(sdf.union(prism(-0.02, -0.3, 0.02, 0), prism(-0.118, -0.3, 0.098, 0)));
    // Notches that divide the lid edge into worked lengths.
    const edgeCut = sdf
      .union(
        ...[-0.6, -0.08, 0.66].map((x) => sdf.box([0.016, 0.2, 0.9]).at(x, 0, 0)),
      )
      .subtract(prism(-0.016, -0.3, 0.3, 0));
    const lidChips = sdf.union(
      chip(0.95, 0.04, 0.17, 0.07),
      chip(-0.95, 0.04, -0.24, 0.065, 1),
      chip(-0.5, 0.05, 0.352, 0.055, 2),
      chip(-0.95, -0.05, 0.24, 0.05, 3),
      chip(0.95, -0.05, -0.17, 0.055, 4),
      chip(0.12, 0.05, 0.318, 0.035, 5),
      chip(0.45, -0.05, 0.3, 0.045, 6),
      chip(0.2, 0.05, -0.316, 0.045, 7),
      chip(-0.32, -0.05, -0.34, 0.035, 8),
      chip(-0.72, 0.12, 0.2, 0.05, 9),
      chip(0.68, 0.12, -0.13, 0.04, 10),
    );
    const lidShape = lidSolid.subtract(lidChips, frameLine, crack, edgeCut, inset);

    const lidPaint = (x: number, y: number, z: number): Rgb => {
      const onInset = inset.dist(x, y, z) < 0.004 && y > 0.095;
      const top = y > 0.106;
      const slab = slabOf(x, [-0.6, -0.08, 0.66]) + (z > 0 ? 0 : 5);
      let c: Rgb;
      if (onInset) c = mixRgb(weathered(x, y, z, 1, 41), EDGE, 0.75);
      else if (top) c = mixRgb(weathered(x, y, z, x > 0.45 - z ? 1 : 2, 43), STONE_LIGHT, 0.45);
      else c = mixRgb(weathered(x, y, z, slab, 47), STONE_DARK, 0.1);
      c = mixRgb(c, EDGE, arris(lidShape, x, y, z) * 0.75);
      c = mossy(c, x, y, z, 0.6 * clamp01((-x - 0.4) * 2.1));
      const depth = -lidSolid.dist(x, y, z);
      if (lidChips.dist(x, y, z) < 0.006) c = mixRgb(c, STONE_LIGHT, 0.3);
      else if (!onInset) c = mixRgb(c, JOINT, smoothstep(0.003, 0.009, depth) * 0.85);
      return y < -0.04 ? mixRgb(c, INSIDE, 0.5) : c;
    };

    const TILT = -2;
    const YAW = 1.5;
    const SLIDE_X = 0.15;
    const sinT = Math.sin((TILT * Math.PI) / 180);
    const LID_Y = BOX_Y1 - 0.003 - ((0.95 - SLIDE_X) * sinT - 0.05);

    k.body('lid', lidShape.paintFn(lidPaint).rotate(0, YAW, TILT).at(SLIDE_X, LID_Y, 0.012), {
      color: STONE,
      roughness: 0.91,
      metalness: 0,
      detail: 0.0085,
      maxError: 0.006,
      maxTriangles: 2700,
      paintWeight: 3,
      bump: stoneBump,
    });
  },
});
