import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands bottle shelf, from mockups/game-set/shelf.jpg.
 *
 * Same footprint as Chibi Quest: 1.38 m wide over the top board (X), 1.5 m tall, -0.01 to 0.33
 * deep (Z), stands on y = 0, front faces +Z. Three boards with front lips at y 0.45, 0.78 and
 * 1.09 (the places of the bottles and mugs). Built empty.
 * One idea: scrollsawn smoke-dark timber sides that swell at each board, under a heavy split
 * top beam, against cold slate plaster with two timber rails.
 * Detail: ogee sides, peg ends on the outer faces, a chipped top beam, lipped boards, the
 * recessed plinth and foot trim of the source; plank back on the rear face.
 * Wear reads at 128 px: broad mottling, board-to-board tone, grey-worn arrises, floor grime,
 * chips, and pointed splits cut 14 mm into the wood.
 */

const WOOD = rgb('#584537');
const WOOD_LIT = rgb('#80695a');
const WOOD_DEEP = rgb('#2e221c');
const BOARD = rgb('#705640');
const BOARD_LIT = rgb('#a18468');
const BOARD_DEEP = rgb('#422f23');
const SLATE = rgb('#4b4a47');
const SLATE_LIT = rgb('#64625d');
const SLATE_DEEP = rgb('#2f2e2d');
const STAIN = rgb('#261d17');
const CRACK = rgb('#23190f');

// ---------------------------------------------------------------- layout (the source's)
const W = 1.3;
const H = 1.5;
const D = 0.3;
const SIDE_T = 0.06;
const SIDE_X = W / 2 - SIDE_T / 2;
const INNER_W = W - 2 * SIDE_T;
const TOP_T = 0.07;
const TOP_Y = H - TOP_T / 2;
const TOP_FRONT = D + 0.03;
const PLINTH_H = 0.14;
const BACK_T = 0.03;
const SHELF_T = 0.045;
const SHELF_Y = [0.45, 0.78, 1.09] as const;
const SHELF_D = 0.25;
const SHELF_Z = BACK_T + SHELF_D / 2;
const SHELF_FRONT = BACK_T + SHELF_D;
const LIP_H = 0.035;
const LIP_D = 0.025;
const RAIL_Y = [0.62, 1.27] as const;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type Split = [number, number, number, number, number];

const splitOutline = ([u0, v0, u1, v1, w]: Split, seed: number) => {
  const len = Math.hypot(u1 - u0, v1 - v0);
  const nu = -(v1 - v0) / len;
  const nv = (u1 - u0) / len;
  const at = (t: number, off: number): [number, number] => [
    u0 + (u1 - u0) * t + nu * off,
    v0 + (v1 - v0) * t + nv * off,
  ];
  // A zigzag run: it widens in the middle third and pinches out at both ends.
  const jag = (i: number) => (i % 2 ? 1 : -1) * w * (0.4 + 0.5 * noise.random(seed, i, 2));
  return profile.polygon([
    at(0, 0),
    at(0.3, jag(1) + w * 0.5),
    at(0.55, jag(2) + w * 0.42),
    at(1, jag(3) * 0.5),
    at(0.55, jag(2) - w * 0.42),
    at(0.3, jag(1) - w * 0.5),
  ]);
};

/** A split in a face that looks along Z (u = x, v = y). */
const zSplit = (c: Split, z: number, seed: number) =>
  sdf.extrude(splitOutline(c, seed), 0.03, 0.001).at(0, 0, z);

/** A split in a face that looks along X (u = z, v = y). */
const xSplit = (c: Split, x: number, seed: number) =>
  sdf.extrude(splitOutline(c, seed), 0.03, 0.001).rotateY(-90).at(x, 0, 0);

// The side board outline as [z, y]: a foot, then a swell at each board and a waist between.
const sideProfile = profile.polygon([
  [0, -0.004],
  [0.3, -0.004],
  [0.3, 0.085],
  [0.262, 0.1],
  [0.262, 0.15],
  [0.3, 0.185],
  [0.3, 0.235],
  [0.232, 0.31],
  [0.232, 0.36],
  [0.3, 0.42],
  [0.3, 0.52],
  [0.248, 0.555],
  [0.218, 0.625],
  [0.234, 0.685],
  [0.3, 0.75],
  [0.3, 0.85],
  [0.248, 0.885],
  [0.218, 0.955],
  [0.234, 1.0],
  [0.3, 1.065],
  [0.3, 1.155],
  [0.248, 1.19],
  [0.218, 1.26],
  [0.236, 1.315],
  [0.3, 1.37],
  [0.3, 1.445],
  [0, 1.445],
]);

const wood = (x: number, y: number, z: number, grain: number) => {
  const mottle = 0.5 + 0.5 * noise.fbm(x * 3.2, y * 2.6, z * 3.6, 3);
  let c = mixRgb(WOOD, WOOD_LIT, 0.55 * smooth(0.55, 0.2, mottle));
  c = mixRgb(c, WOOD_DEEP, 0.72 * smooth(0.48, 0.82, mottle));
  c = mixRgb(c, WOOD_LIT, 0.55 * smooth(0.1, 0.45, -grain));
  return mixRgb(c, WOOD_DEEP, 0.6 * smooth(0.12, 0.45, grain));
};

const framePaint = (x: number, y: number, z: number) => {
  // Grain runs up the sides and along the top beam.
  const beam = smooth(1.41, 1.435, y);
  const up = noise.fbm(x * 40, y * 4.5, z * 40, 3);
  const along = noise.fbm(x * 3.5, y * 46, z * 40, 3);
  let c = wood(x, y, z, up * (1 - beam) + along * beam);
  // Grey wear on the front arrises of the sides and of the beam.
  const worn = 0.5 + 0.5 * noise.fbm(x * 9, y * 7, z * 9, 2);
  c = mixRgb(c, WOOD_LIT, 0.55 * smooth(0.283, 0.299, z) * (1 - beam) * smooth(0.3, 0.6, worn));
  c = mixRgb(c, WOOD_LIT, 0.6 * beam * smooth(1.482, 1.497, y) * (0.4 + 0.6 * worn));
  // Shade under the beam, soot on its ends, grime at the floor.
  c = mixRgb(c, STAIN, 0.6 * smooth(1.36, 1.425, y) * (1 - beam));
  c = mixRgb(c, STAIN, 0.55 * beam * smooth(0.42, 0.66, Math.abs(x)) * worn);
  return mixRgb(c, STAIN, 0.7 * smooth(0.24, 0.02, y) * (0.45 + 0.55 * worn));
};

const boardPaint = (x: number, y: number, z: number) => {
  // The boards are far apart, so each one takes its own tone.
  const i = y < 0.615 ? 0 : y < 0.935 ? 1 : 2;
  const tone = [0.0, 0.34, 0.12][i]!;
  const mottle = 0.5 + 0.5 * noise.fbm(x * 3.4 + i * 7, y * 5, z * 6, 3);
  let c = mixRgb(BOARD, BOARD_DEEP, tone);
  c = mixRgb(c, BOARD_LIT, 0.55 * smooth(0.55, 0.22, mottle));
  c = mixRgb(c, BOARD_DEEP, 0.75 * smooth(0.5, 0.82, mottle));
  const grain = noise.fbm(x * 3.2 + i * 3, y * 60, z * 42, 3);
  c = mixRgb(c, BOARD_LIT, 0.55 * smooth(0.1, 0.45, -grain));
  c = mixRgb(c, BOARD_DEEP, 0.6 * smooth(0.12, 0.45, grain));
  // Pale rub on the lips, dark under each board, grime in the corners.
  const lipTop = SHELF_Y[i]! + SHELF_T / 2 + LIP_H - 0.005;
  const rub = smooth(lipTop - 0.022, lipTop - 0.004, y) * smooth(0.245, 0.27, z);
  c = mixRgb(c, BOARD_LIT, 0.65 * rub * smooth(0.75, 0.35, mottle));
  c = mixRgb(c, STAIN, 0.55 * smooth(SHELF_Y[i]!, SHELF_Y[i]! - 0.022, y));
  return mixRgb(c, STAIN, 0.6 * smooth(0.46, 0.59, Math.abs(x)));
};

const backPaint = (x: number, y: number, z: number) => {
  // Front: cold slate plaster. Rear: the source's nine dark planks.
  const front = smooth(0.008, 0.022, z);
  const blotch = 0.5 + 0.5 * noise.fbm(x * 3, y * 3, 0.4, 3);
  const speck = noise.fbm(x * 34, y * 34, 0.7, 2);
  let plaster = mixRgb(SLATE, SLATE_LIT, 0.85 * smooth(0.55, 0.2, blotch));
  plaster = mixRgb(plaster, SLATE_DEEP, 0.75 * smooth(0.5, 0.82, blotch));
  plaster = mixRgb(plaster, SLATE_DEEP, 0.45 * smooth(0.2, 0.5, speck));
  // Shade under each board, rail and the beam.
  for (const s of [...SHELF_Y, ...RAIL_Y, 1.455])
    plaster = mixRgb(plaster, SLATE_DEEP, 0.7 * smooth(s - 0.17, s - 0.04, y) * smooth(s, s - 0.03, y));
  const u = ((x + INNER_W / 2) / INNER_W) * 9;
  const f = u - Math.floor(u);
  let planks = wood(x, y, z, noise.fbm(x * 40, y * 4.5, z * 40, 3));
  planks = mixRgb(planks, CRACK, 0.75 * smooth(0.09, 0.02, Math.min(f, 1 - f)));
  return mixRgb(planks, plaster, front);
};

const railPaint = (x: number, y: number, z: number) => {
  const c = wood(x * 0.8, y * 2, z, noise.fbm(x * 3.2, y * 60, z * 40, 3));
  return mixRgb(c, STAIN, 0.5 * smooth(0.46, 0.59, Math.abs(x)));
};

export default defineAsset({
  name: 'shelf',
  description:
    'Riven Lands bottle shelf: scrollsawn dark timber sides, a split top beam, three lipped boards and a slate plaster back with timber rails. Built empty.',
  detail: 0.007,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ frame
    const side = sdf.extrude(sideProfile, SIDE_T, 0.004).rotateY(-90).at(SIDE_X, 0, 0);
    const sideCuts = [
      // Outer face.
      xSplit([0.09, 1.32, 0.115, 0.88, 0.015], W / 2, 3),
      xSplit([0.17, 0.66, 0.15, 0.2, 0.016], W / 2, 5),
      // Front face, on the swells.
      zSplit([0.615, 0.92, 0.626, 0.7, 0.011], D, 7),
      zSplit([0.628, 0.55, 0.616, 0.37, 0.011], D, 9),
    ];
    // Peg ends of the board tenons on each outer face.
    const pegs = sdf.union(
      sdf.box([0.034, 0.17, 0.052], 0.004).at(W / 2 + 0.008, 1.02, 0.055),
      sdf.box([0.034, 0.17, 0.052], 0.004).at(W / 2 + 0.008, 0.41, 0.055),
    );
    const sides = side.subtract(...sideCuts).union(pegs).mirror('x');

    const beamCuts = [
      zSplit([-0.645, 1.474, -0.2, 1.459, 0.012], TOP_FRONT, 11),
      zSplit([0.02, 1.452, 0.47, 1.474, 0.013], TOP_FRONT, 13),
      zSplit([0.46, 1.447, 0.7, 1.456, 0.011], TOP_FRONT, 15),
    ];
    const notch = (x: number, y: number, z: number, w: number, yaw: number, roll: number) =>
      sdf.box([w, w, w], 0.001).rotateY(45 + yaw).rotateZ(roll).at(x, y, z);
    const beam = sdf
      .box([W + 0.08, TOP_T, D + 0.04], 0.006)
      .at(0, TOP_Y, D / 2 + 0.01)
      .subtract(
        ...beamCuts,
        notch(-0.42, H, TOP_FRONT, 0.042, 8, 40),
        notch(0.31, H - TOP_T, TOP_FRONT, 0.046, -10, 45),
        notch(-0.69, H - TOP_T, TOP_FRONT, 0.075, 12, 35),
        notch(0.69, H, TOP_FRONT, 0.06, -8, 45),
      );

    // The source's recessed plinth and proud foot trim.
    const plinth = sdf.box([INNER_W + 0.01, PLINTH_H, 0.27], 0.005).at(0, PLINTH_H / 2, 0.135);
    const foot = sdf.box([W - 0.008, 0.064, D - 0.001], 0.005).at(0, 0.028, D / 2);

    const darkCuts = sdf.union(...sideCuts.map((c) => c.round(0.003)), ...beamCuts.map((c) => c.round(0.003)));
    const frame = sdf.union(sides, beam, plinth, foot);
    k.body('frame', frame.paintFn(framePaint).paintWhere(darkCuts.union(darkCuts.mirror('x')), CRACK, 0.003), {
      color: '#584537',
      roughness: 0.82,
      metalness: 0,
      detail: 0.007,
      textureDensity: 1.2,
      maxTriangles: 790,
      bump: (x, y, z) =>
        y > 1.42
          ? 0.0016 * noise.fbm(x * 5, y * 46, z * 40, 2)
          : 0.0016 * noise.fbm(x * 40, y * 5, z * 40, 2),
    });

    // ------------------------------------------------------------------ shelves
    const boardCuts = [
      zSplit([-0.59, 0.455, -0.2, 0.468, 0.01], SHELF_FRONT, 21),
      zSplit([0.16, 0.8, 0.59, 0.786, 0.01], SHELF_FRONT, 23),
      zSplit([-0.14, 1.092, 0.24, 1.108, 0.01], SHELF_FRONT, 25),
    ];
    const chips: [number, number, number][] = [
      [0.33, 0, 0.042],
      [-0.27, 1, 0.038],
      [-0.4, 2, 0.034],
    ];
    const boards = SHELF_Y.map((y) => {
      const board = sdf.box([INNER_W, SHELF_T, SHELF_D], 0.004).at(0, y, SHELF_Z);
      const lipTop = y + SHELF_T / 2;
      const lip = sdf
        .box([INNER_W, LIP_H, LIP_D], 0.004)
        .at(0, lipTop - 0.005 + LIP_H / 2, SHELF_FRONT - LIP_D / 2);
      return board.union(lip);
    });
    const shelves = sdf.union(...boards).subtract(
      ...boardCuts,
      ...chips.map(([x, i, w]) => notch(x, SHELF_Y[i]! + SHELF_T / 2 + LIP_H - 0.005, SHELF_FRONT, w, 6, 42)),
    );
    const boardDark = sdf.union(...boardCuts.map((c) => c.round(0.003)));
    k.body('shelves', shelves.paintFn(boardPaint).paintWhere(boardDark, CRACK, 0.003), {
      color: '#705640',
      roughness: 0.78,
      metalness: 0,
      detail: 0.006,
      textureDensity: 1.3,
      maxTriangles: 400,
      bump: (x, y, z) => 0.0014 * noise.fbm(x * 5, y * 60, z * 40, 2),
    });

    // ------------------------------------------------------------------ back
    const BACK_Y1 = H - TOP_T + 0.005;
    const panel = sdf
      .box([INNER_W + 0.01, BACK_Y1 - PLINTH_H, BACK_T], 0.004)
      .at(0, (PLINTH_H + BACK_Y1) / 2, BACK_T / 2);
    const rails = sdf.union(
      ...RAIL_Y.map((y) => sdf.box([INNER_W + 0.01, 0.11, 0.024], 0.004).at(0, y, BACK_T + 0.008)),
    );
    k.body('back', panel.paintFn(backPaint).union(rails.paintFn(railPaint)), {
      color: '#4b4a47',
      roughness: 0.9,
      metalness: 0,
      detail: 0.007,
      textureDensity: 1.1,
      maxTriangles: 110,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 26, y * 26, z * 26, 2),
    });
  },
});
