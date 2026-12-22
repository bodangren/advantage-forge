import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands tavern counter, from mockups/game-set/counter.jpg.
 *
 * Same footprint as Chibi Quest: 2.0 m long (X), 0.603 m deep (Z, -0.275 to 0.328), 0.75 m tall,
 * stands on y = 0, counter top at y = 0.75 (the interaction point), front faces +Z. The source's
 * raised foot rail keeps its place and sets the front limit.
 * One idea: a pale worn slab over a near-black plank front, framed by proud rails and
 * corbelled corner posts.
 * Detail: seven proud planks with per-plank tone, a proud sill and apron, posts cut from one
 * crisp prism with block joints and chips, a notched slab rim, and a muted iron foot rail.
 * Wear reads at 128 px: broad mottling, plank-to-plank tone, stains, and pointed splits cut
 * 14 mm or deeper into the wood.
 */

const TOP_PALE = rgb('#cfae75');
const TOP_WOOD = rgb('#b8904f');
const TOP_WARM = rgb('#96703f');
const TOP_DEEP = rgb('#6b4d2e');
const TOP_CRACK = rgb('#3a2a1d');

const BOARD = rgb('#38312d');
const BOARD_LIT = rgb('#4e443d');
const BOARD_DEEP = rgb('#1f1b19');
const FRAME = rgb('#403934');
const FRAME_LIT = rgb('#564c44');
const FRAME_DEEP = rgb('#241f1d');
const STAIN = rgb('#2a231d');
const CRACK = rgb('#141110');
const IRON = rgb('#6f6a65');
const IRON_LIT = rgb('#928b83');
const IRON_DEEP = rgb('#47413d');

const TOP_Y = 0.712;
const TOP_H = 0.076;
const TOP_Z = 0.005;
// The slab spans the source's z range, so the foot rail alone sets the front limit.
const FRONT = TOP_Z + 0.28;
const BACK = TOP_Z - 0.28;

// Seven proud planks with open joints: 184 mm wide, 23 mm gaps, proud of the carcass face.
const PW = 0.184;
const PGAP = 0.023;
const P0 = -0.713;
const PITCH = PW + PGAP;
const PLANK_TOP = 0.615;
const PLANK_BOTTOM = 0.14;
const CARRIAGE_Z = 0.12;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type Split = [number, number, number, number, number];

// A pointed, irregular split outline from one end to the other, `w` at its widest.
const splitOutline = ([u0, v0, u1, v1, w]: Split, seed: number) => {
  const len = Math.hypot(u1 - u0, v1 - v0);
  const nu = -(v1 - v0) / len;
  const nv = (u1 - u0) / len;
  const at = (t: number, off: number): [number, number] => [
    u0 + (u1 - u0) * t + nu * off,
    v0 + (v1 - v0) * t + nv * off,
  ];
  const bend = (i: number) => (noise.random(seed, i, 2) - 0.5) * w * 0.9;
  const half = (k: number) => (w / 2) * k;
  return profile.polygon([
    at(0, 0),
    at(0.3, bend(1) + half(0.75)),
    at(0.52, bend(2) + half(1)),
    at(0.76, bend(3) + half(0.55)),
    at(1, 0),
    at(0.74, bend(3) - half(0.4)),
    at(0.46, bend(2) - half(0.9)),
    at(0.22, bend(1) - half(0.55)),
  ]);
};

// Cutters for splits in a face that looks along Z (u = x, v = y), `depth` deep on each side.
const faceSplits = (list: Split[], z: number, depth: number) =>
  list.map((c, i) => sdf.extrude(splitOutline(c, i + 3), depth * 2, 0.001).at(0, 0, z));

// Cutters for splits in the slab top (u = x, v = -z).
const topSplits = (list: Split[], depth: number) =>
  list.map((c, i) =>
    sdf
      .extrude(splitOutline(c, i + 17), depth * 2, 0.001)
      .rotateX(-90)
      .at(0, TOP_Y + TOP_H / 2, 0),
  );

const blob = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) =>
  smooth(1, 0.15, Math.hypot((x - cx) / rx, (z - cz) / rz));

// Splits in the slab top.
const TOP_SPLITS: Split[] = [
  [-0.99, -0.05, -0.62, -0.035, 0.026],
  [-0.66, 0.12, -0.36, 0.11, 0.02],
  [0.06, 0.04, 0.44, 0.052, 0.024],
  [0.5, -0.14, 0.86, -0.128, 0.024],
  [-0.2, -0.19, 0.08, -0.198, 0.02],
  [0.72, 0.1, 0.99, 0.09, 0.022],
];
// Splits in the slab front and back faces.
const TOP_EDGE: Split[] = [
  [-0.88, 0.752, -0.79, 0.702, 0.03],
  [-0.52, 0.694, -0.34, 0.722, 0.028],
  [0.02, 0.718, 0.14, 0.712, 0.018],
  [0.33, 0.712, 0.53, 0.684, 0.032],
  [0.74, 0.722, 0.83, 0.73, 0.018],
  [0.86, 0.682, 0.97, 0.708, 0.024],
];
// Splits in the front planks, plank by plank: long and short, some open at a plank end.
const PLANK_SPLITS: Split[][] = [
  [
    [-0.66, 0.63, -0.645, 0.47, 0.028],
    [-0.6, 0.13, -0.59, 0.36, 0.026],
  ],
  [
    [-0.45, 0.52, -0.438, 0.37, 0.026],
    [-0.37, 0.31, -0.366, 0.19, 0.022],
  ],
  [
    [-0.2, 0.63, -0.212, 0.42, 0.03],
    [-0.245, 0.13, -0.232, 0.27, 0.024],
  ],
  [
    [0.035, 0.52, 0.02, 0.35, 0.026],
    [-0.055, 0.34, -0.05, 0.13, 0.028],
  ],
  [
    [0.2, 0.46, 0.21, 0.24, 0.028],
    [0.275, 0.63, 0.268, 0.51, 0.022],
  ],
  [
    [0.44, 0.63, 0.425, 0.45, 0.028],
    [0.38, 0.33, 0.39, 0.13, 0.024],
  ],
  [
    [0.615, 0.55, 0.628, 0.36, 0.03],
    [0.665, 0.29, 0.66, 0.17, 0.022],
  ],
];
const BACK_SPLITS: Split[] = [
  [-0.63, 0.55, -0.62, 0.32, 0.028],
  [-0.22, 0.13, -0.21, 0.34, 0.026],
  [0.22, 0.63, 0.208, 0.44, 0.028],
  [0.62, 0.42, 0.63, 0.22, 0.026],
];
const SILL_SPLITS: Split[] = [
  [-0.6, 0.07, -0.33, 0.082, 0.03],
  [-0.12, 0.092, 0.06, 0.078, 0.026],
  [0.05, 0.036, 0.2, 0.044, 0.022],
  [0.38, 0.064, 0.66, 0.072, 0.03],
];
// Splits in the post faces (+x side; the mirror copies them).
const POST_SPLITS: Split[] = [
  [0.815, 0.004, 0.828, 0.095, 0.022],
  [0.775, 0.36, 0.766, 0.19, 0.024],
  [0.83, 0.6, 0.818, 0.5, 0.02],
];

const plankIndex = (u: number) => Math.max(0, Math.min(6, Math.floor((u - P0) / PITCH)));
const plankZ = (i: number) => 0.196 + (noise.random(i, 7, 3) - 0.5) * 0.012;

// Paint must stay continuous: hard steps get cut into mesh seams, and the seam mesh then folds
// under triangle reduction. No coordinate branches, no floor steps, transitions over 15 mm or more.

const topPaint = (x: number, y: number, z: number) => {
  // 1 on the slab sides, 0 on the top face; a smooth blend, never a branch.
  const side = 1 - smooth(0.716, 0.748, y);
  const mottle = 0.5 + 0.5 * noise.fbm(x * 1.7, 3.1, z * 3.6, 3);
  const grain = noise.fbm(x * 2.4, y * 40, z * 30, 3);
  let c = mixRgb(TOP_WOOD, TOP_PALE, 0.3 + 0.4 * mottle);
  c = mixRgb(c, TOP_WARM, 0.5 * smooth(0.3, 0.85, mottle));
  c = mixRgb(c, TOP_WARM, 0.4 * smooth(0.05, 0.5, grain));
  c = mixRgb(c, TOP_PALE, 0.4 * smooth(0.1, 0.5, -grain));
  // Two broad stains, 0.5 m across, a grimy back edge, and warmer ends.
  c = mixRgb(c, TOP_DEEP, 0.38 * blob(x, z, -0.5, 0.05, 0.42, 0.26));
  c = mixRgb(c, TOP_DEEP, 0.3 * blob(x, z, 0.44, -0.1, 0.34, 0.2));
  c = mixRgb(c, TOP_DEEP, 0.4 * smooth(0.26, 0.1, z - BACK));
  c = mixRgb(c, TOP_WARM, 0.3 * smooth(0.55, 1, Math.abs(x)));
  // Sides are warmer and darker toward the lower edge.
  c = mixRgb(c, TOP_WARM, 0.35 * side);
  c = mixRgb(c, TOP_DEEP, 0.5 * side * (1 - smooth(0.678, 0.706, y)));
  // Soft board divisions across the depth.
  const phase = (z - BACK) / 0.19;
  const seamD = Math.abs(phase - Math.round(phase)) * 0.19;
  c = mixRgb(c, TOP_DEEP, 0.45 * (1 - smooth(0.0, 0.022, seamD)));
  return c;
};

const boardPaint = (x: number, y: number, z: number) => {
  // Plank boundaries are symmetric about x = 0, so the same index works on the front and the back.
  const i = plankIndex(x);
  const x0 = P0 + i * PITCH;
  const edge = Math.min(x - x0, x0 + PW - x);
  // Tone varies from plank to plank through a smooth plank-scale field: no step at the joints.
  const tint = smooth(0.3, 0.7, 0.5 + 0.5 * noise.fbm(x * 4.4, 0.7, 0, 2));
  let c = mixRgb(BOARD_DEEP, BOARD_LIT, 0.15 + 0.75 * tint);
  const mottle = 0.5 + 0.5 * noise.fbm(x * 2.1, y * 2.4, z * 3.2, 3);
  c = mixRgb(c, BOARD, 0.45 * mottle);
  c = mixRgb(c, BOARD_DEEP, 0.65 * smooth(0.45, 0.95, mottle));
  const grain = noise.fbm(x * 36, y * 5, z * 36, 3);
  c = mixRgb(c, BOARD_LIT, 0.4 * smooth(0.1, 0.5, -grain));
  c = mixRgb(c, BOARD_DEEP, 0.45 * smooth(0.15, 0.55, grain));
  // Water stain along the foot and a broad patch mid height.
  c = mixRgb(c, STAIN, 0.6 * smooth(0.4, 0.16, y) * (0.45 + 0.55 * noise.fbm(x * 2.6, 1, z * 3, 2)));
  c = mixRgb(c, STAIN, 0.45 * blob(x, z, -0.3, 0, 0.3, 0.2));
  // A dark open joint at each plank side and a worn arris inside it.
  c = mixRgb(c, CRACK, 0.85 * (1 - smooth(0.0, 0.016, edge)));
  c = mixRgb(c, BOARD_LIT, 0.5 * (smooth(0.01, 0.02, edge) * (1 - smooth(0.02, 0.045, edge))));
  return c;
};

const postPaint = (x: number, y: number, z: number) => {
  const mottle = 0.5 + 0.5 * noise.fbm(x * 3.4, y * 2.2, z * 3.4, 3);
  let c = mixRgb(FRAME, FRAME_LIT, 0.42 * mottle);
  c = mixRgb(c, FRAME_DEEP, 0.7 * smooth(0.45, 0.95, mottle));
  const grain = noise.fbm(x * 30, y * 6, z * 30, 3);
  c = mixRgb(c, FRAME_LIT, 0.4 * smooth(0.1, 0.5, -grain));
  c = mixRgb(c, FRAME_DEEP, 0.45 * smooth(0.15, 0.55, grain));
  // Shade in the cut block joints, plus scuffs near the floor.
  c = mixRgb(c, CRACK, 0.85 * (1 - smooth(0.006, 0.02, Math.abs(y - 0.103))));
  c = mixRgb(c, CRACK, 0.8 * (1 - smooth(0.006, 0.02, Math.abs(y - 0.44))));
  c = mixRgb(c, STAIN, 0.5 * smooth(0.14, 0.02, y) * (0.4 + 0.6 * noise.fbm(x * 6, 2, z * 6, 2)));
  c = mixRgb(c, FRAME_DEEP, 0.45 * (1 - smooth(0.0, 0.05, y)));
  // Worn light arris on the outer corner.
  return mixRgb(c, FRAME_LIT, 0.5 * smooth(0.86, 0.9, Math.abs(x)));
};

const endPaint = (x: number, y: number, z: number) => {
  const mottle = 0.5 + 0.5 * noise.fbm(x * 3, y * 2.6, z * 4, 3);
  let c = mixRgb(FRAME, FRAME_LIT, 0.4 * mottle);
  c = mixRgb(c, FRAME_DEEP, 0.68 * smooth(0.45, 0.95, mottle));
  const grain = noise.fbm(x * 8, y * 34, z * 34, 3);
  c = mixRgb(c, FRAME_LIT, 0.35 * smooth(0.1, 0.5, -grain));
  c = mixRgb(c, FRAME_DEEP, 0.4 * smooth(0.15, 0.55, grain));
  c = mixRgb(c, CRACK, 0.7 * (1 - smooth(0.008, 0.026, Math.abs(y - 0.142))));
  c = mixRgb(c, CRACK, 0.65 * (1 - smooth(0.008, 0.026, Math.abs(y - 0.59))));
  return mixRgb(c, STAIN, 0.5 * smooth(0.16, 0.03, y));
};

const railPaint = (x: number, y: number, z: number) => {
  // The sill grain and the apron grain blend over 0.15 m instead of switching at a line.
  const apronF = smooth(0.35, 0.5, y);
  const gSill = noise.fbm(x * 30, y * 8, z * 30, 3);
  const gApron = noise.fbm(x * 2.6, y * 30, z * 30, 3);
  const grain = gSill * (1 - apronF) + gApron * apronF;
  const mottle = 0.5 + 0.5 * noise.fbm(x * 1.6, y * 3, z * 4.5, 3);
  let c = mixRgb(FRAME, FRAME_LIT, 0.42 * mottle);
  c = mixRgb(c, FRAME_DEEP, 0.68 * smooth(0.45, 0.95, mottle));
  c = mixRgb(c, FRAME_LIT, 0.4 * smooth(0.1, 0.5, -grain));
  c = mixRgb(c, FRAME_DEEP, 0.45 * smooth(0.15, 0.55, grain));
  // Grime at the floor.
  c = mixRgb(c, STAIN, 0.55 * smooth(0.15, 0.02, y) * (0.4 + 0.6 * noise.fbm(x * 2.4, 2, z * 3, 2)));
  return mixRgb(c, CRACK, 0.7 * apronF * (1 - smooth(0.006, 0.03, Math.abs(y - 0.605))));
};

const ironPaint = (x: number, y: number, z: number) => {
  const mottle = 0.5 + 0.5 * noise.fbm(x * 9, y * 40, z * 40, 3);
  let c = mixRgb(IRON, IRON_DEEP, 0.75 * smooth(0.45, 0.85, mottle));
  c = mixRgb(c, IRON_LIT, 0.6 * smooth(0.165, 0.178, y) * (1 - smooth(0.4, 0.7, mottle)));
  return mixRgb(c, IRON_DEEP, 0.6 * (1 - smooth(0.146, 0.16, y)));
};

export default defineAsset({
  name: 'counter',
  description:
    'Riven Lands tavern counter: a split pale timber slab over a near-black plank front with corbelled corner posts and a muted iron foot rail.',
  detail: 0.007,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ top
    const notch = (x: number, z: number, w: number, d: number, yaw: number) =>
      sdf.box([w, 0.26, w], 0.001).rotateY(45).scale([1, 1, d / w]).rotateY(yaw).at(x, TOP_Y, z);
    const slab = sdf
      .box([2.0, TOP_H, 0.56], 0.006)
      .at(0, TOP_Y, TOP_Z)
      .displace(0.003, (x, y, z) => noise.fbm(x * 5, y * 10, z * 6, 2), 2)
      .subtract(
        // Chips knocked out of the front and back rim.
        notch(-0.84, FRONT, 0.05, 0.03, 14),
        notch(-0.36, FRONT, 0.036, 0.026, -9),
        notch(0.24, FRONT, 0.058, 0.03, 4),
        notch(0.87, FRONT, 0.042, 0.028, 22),
        notch(-0.58, BACK, 0.046, 0.026, -13),
        notch(0.52, BACK, 0.04, 0.026, 7),
        // Corner chips and end-grain splits.
        sdf.box([0.1, 0.28, 0.07], 0.002).rotateY(18).at(-1.0, TOP_Y, 0.24),
        sdf.box([0.08, 0.28, 0.08], 0.002).rotateY(-14).at(1.0, TOP_Y, -0.2),
        sdf.box([0.03, 0.28, 0.22], 0.002).rotateY(2).at(-1.0, TOP_Y, -0.04),
        sdf.box([0.028, 0.28, 0.16], 0.002).rotateY(-3).at(1.0, TOP_Y, 0.06),
      );
    const slabCuts = sdf.union(
      ...topSplits(TOP_SPLITS, 0.014),
      ...faceSplits(TOP_EDGE, FRONT, 0.016),
      ...faceSplits(TOP_EDGE, BACK, 0.016),
    );
    const top = slab.subtract(slabCuts).paintFn(topPaint).paintWhere(slabCuts.round(0.003), TOP_CRACK, 0.003);
    k.body('top', top, {
      color: '#b8904f',
      roughness: 0.8,
      metalness: 0,
      detail: 0.006,
      textureDensity: 1.4,
      maxTriangles: 1150,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 6, y * 40, z * 34, 2),
    });

    // --------------------------------------------------------------- planks
    const carcass = sdf.box([1.5, 0.5, 0.3], 0.004).at(0, 0.39, 0);
    const planks = [];
    for (let i = 0; i < 7; i++) {
      const x0 = P0 + i * PITCH;
      const z = plankZ(i);
      const p = sdf
        .box([PW, PLANK_TOP - PLANK_BOTTOM, z - CARRIAGE_Z], 0.004)
        .at(x0 + PW / 2, (PLANK_TOP + PLANK_BOTTOM) / 2, (z + CARRIAGE_Z) / 2);
      planks.push(p, p.rotateY(180));
    }
    const boardCuts = sdf.union(
      ...PLANK_SPLITS.flatMap((list, i) => faceSplits(list, plankZ(i), 0.018)),
      // Back planks are the front ones turned round, so x maps to the plank of -x.
      ...BACK_SPLITS.flatMap((c) => faceSplits([c], -plankZ(plankIndex(-c[0])), 0.018)),
    );
    const boards = sdf
      .union(carcass, ...planks)
      .subtract(boardCuts)
      .paintFn(boardPaint)
      .paintWhere(boardCuts.round(0.003), CRACK, 0.003);
    k.body('boards', boards, {
      color: '#38312d',
      roughness: 0.85,
      metalness: 0,
      detail: 0.007,
      textureDensity: 1.3,
      maxTriangles: 1550,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 34, y * 5, z * 34, 2),
    });

    // ---------------------------------------------------------------- posts
    // One crisp prism per corner: foot, shaft, corbel flare and cap in a single profile.
    const postProfile = profile.polygon([
      [0.71, 0],
      [0.902, 0],
      [0.902, 0.1],
      [0.864, 0.106],
      [0.858, 0.152],
      [0.84, 0.198],
      [0.834, 0.252],
      [0.834, 0.418],
      [0.842, 0.468],
      [0.858, 0.514],
      [0.88, 0.556],
      [0.906, 0.594],
      [0.906, 0.644],
      [0.71, 0.644],
    ]);
    const postCuts = sdf.union(
      ...faceSplits(POST_SPLITS, 0.266, 0.016),
      // Block joints above the foot and under the corbel.
      sdf.box([0.3, 0.014, 0.03], 0.001).at(0.81, 0.103, 0.266),
      sdf.box([0.3, 0.014, 0.03], 0.001).at(0.81, 0.44, 0.266),
    );
    const post = sdf
      .extrude(postProfile, 0.146, 0.004)
      .at(0, 0, 0.193)
      .subtract(
        postCuts,
        // Chips at the cap corner, the foot corner and the shaft arris.
        sdf.box([0.05, 0.06, 0.2], 0.001).rotateY(24).at(0.9, 0.646, 0.2),
        sdf.box([0.04, 0.05, 0.18], 0.001).rotateY(-18).at(0.9, 0.0, 0.25),
        sdf.box([0.03, 0.07, 0.16], 0.001).rotateY(8).at(0.84, 0.42, 0.22),
      )
      .mirror('x')
      .mirror('z');
    const postDark = postCuts.round(0.003).mirror('x').mirror('z');
    k.body('posts', post.paintFn(postPaint).paintWhere(postDark, CRACK, 0.003), {
      color: '#403934',
      roughness: 0.85,
      metalness: 0,
      detail: 0.006,
      textureDensity: 1.3,
      maxTriangles: 1100,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 26, y * 12, z * 26, 2),
    });

    // ------------------------------------------------------------ end panels
    // Three stacked rails that share one back plane and one z span: no sub-cell steps.
    const ends = sdf
      .union(
        sdf.box([0.084, 0.142, 0.3], 0.004).at(0.758, 0.071, 0),
        sdf.box([0.046, 0.448, 0.3], 0.004).at(0.739, 0.366, 0),
        sdf.box([0.059, 0.09, 0.3], 0.004).at(0.7455, 0.635, 0),
      )
      .mirror('x');
    k.body('ends', ends.paintFn(endPaint), {
      color: '#403934',
      roughness: 0.85,
      metalness: 0,
      detail: 0.007,
      textureDensity: 1.2,
      maxTriangles: 200,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 26, y * 30, z * 8, 2),
    });

    // ------------------------------------------------------- sill and apron
    const rails = sdf
      .union(
        sdf.box([1.46, 0.142, 0.104], 0.005).at(0, 0.071, 0.198),
        sdf.box([1.58, 0.085, 0.1], 0.005).at(0, 0.6475, 0.196),
      )
      .mirror('z');
    const sillCuts = sdf.union(...faceSplits(SILL_SPLITS, 0.25, 0.016));
    const sillDark = sillCuts.round(0.003);
    const sills = rails.subtract(sillCuts).paintFn(railPaint).paintWhere(sillDark, CRACK, 0.003);
    k.body('rails', sills, {
      color: '#403934',
      roughness: 0.85,
      metalness: 0,
      detail: 0.007,
      textureDensity: 1.2,
      maxTriangles: 450,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 30, y * 14, z * 30, 2),
    });

    // ------------------------------------------------------------ foot rail
    // The source's raised rail on its three brackets, in muted iron. The brackets sit on the
    // sill and run back to the planks.
    const bar = sdf.cylinder(0.018, 1.7, 0.006).rotateZ(90).at(0, 0.16, 0.31);
    const bracketAt = (x: number) => sdf.box([0.035, 0.035, 0.133], 0.006).at(x, 0.158, 0.2485);
    k.body('rail', sdf.union(bar, bracketAt(-0.7), bracketAt(0), bracketAt(0.7)).paintFn(ironPaint), {
      color: '#6f6a65',
      roughness: 0.55,
      metalness: 0.65,
      detail: 0.005,
      textureDensity: 1.2,
      maxTriangles: 270,
    });
  },
});
