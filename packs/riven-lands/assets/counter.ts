import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands tavern counter, from mockups/game-set/counter.jpg.
 *
 * Same footprint as Chibi Quest: 2.0 m long (X), 0.60 m deep (Z), 0.75 m tall, stands on y = 0,
 * counter top at y = 0.75 (the interaction point), front faces +Z. Bounds 2.002 x 0.751 x 0.601 m
 * against the source 2.0 x 0.75 x 0.603 m.
 * One idea: a pale worn slab over a near-black plank front, framed by proud rails and
 * corbelled corner posts.
 * Detail: seven proud planks with wide splits and per-plank tone, a proud sill and apron,
 * posts cut from one crisp prism with chips knocked out of their corners, and notches and
 * end splits in the slab rim. No brass rail.
 * Wear reads at 128 px: broad mottling, plank-to-plank tone, stains and splits of 30 mm or more.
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

const TOP_Y = 0.712;
const TOP_H = 0.076;
const TOP_Z = 0.005;
// Slab depth 0.60 m keeps the bounds depth within 5% of the Chibi Quest source (0.603 m).
const FRONT = TOP_Z + 0.3;
const BACK = TOP_Z - 0.3;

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

type Stroke = [number, number, number, number, number];

const jag = (v: number) => 0.012 * noise.fbm(v * 26, 3.7, 1.3, 2);

const stroke = (list: Stroke[], u: number, v: number) => {
  let best = 9;
  for (const [u0, v0, u1, v1, w] of list) {
    const du = u1 - u0;
    const dv = v1 - v0;
    const t = clamp(((u - u0) * du + (v - v0) * dv) / (du * du + dv * dv));
    const taper = w * (0.3 + 0.7 * Math.sin(Math.PI * (0.1 + 0.8 * t)));
    best = Math.min(best, Math.hypot(u - u0 - du * t, v - v0 - dv * t) / taper);
  }
  return 1 - smooth(0.3, 1.6, best);
};

const blob = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) =>
  smooth(1, 0.15, Math.hypot((x - cx) / rx, (z - cz) / rz));

// Splits on the slab top: 30 to 44 mm wide, readable at 128 px.
const TOP_SPLITS: Stroke[] = [
  [-0.97, 0.05, -0.56, 0.01, 0.04],
  [-0.63, -0.13, -0.19, -0.15, 0.036],
  [0.08, -0.06, 0.5, -0.02, 0.034],
  [0.44, 0.13, 0.9, 0.1, 0.04],
  [-0.16, 0.2, 0.21, 0.21, 0.032],
];
// Splits along the slab front face (u = x, v = y).
const TOP_EDGE: Stroke[] = [
  [-0.86, 0.744, -0.8, 0.7, 0.034],
  [-0.4, 0.69, -0.33, 0.738, 0.038],
  [0.16, 0.742, 0.24, 0.696, 0.036],
  [0.6, 0.688, 0.68, 0.74, 0.04],
  [0.9, 0.736, 0.95, 0.7, 0.032],
];
// Vertical splits down the planks (u = x, v = y).
const PLANK_SPLITS: Stroke[] = [
  [-0.66, 0.56, -0.64, 0.19, 0.038],
  [-0.6, 0.18, -0.58, 0.46, 0.032],
  [-0.45, 0.58, -0.44, 0.3, 0.036],
  [-0.36, 0.2, -0.35, 0.5, 0.04],
  [-0.2, 0.53, -0.21, 0.22, 0.034],
  [-0.05, 0.19, -0.06, 0.49, 0.038],
  [0.14, 0.57, 0.15, 0.26, 0.036],
  [0.24, 0.2, 0.25, 0.45, 0.032],
  [0.4, 0.51, 0.39, 0.2, 0.04],
  [0.56, 0.22, 0.57, 0.56, 0.036],
  [0.66, 0.5, 0.65, 0.27, 0.034],
];

const plankIndex = (u: number) => Math.max(0, Math.min(6, Math.floor((u - P0) / PITCH)));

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
  // Wide splits on the top face, wrapping onto the rim.
  const split = Math.max(
    stroke(TOP_SPLITS, x, z - TOP_Z + jag(x)) * (1 - side),
    stroke(TOP_EDGE, x, y + jag(x)) * side,
  );
  return mixRgb(c, TOP_CRACK, 0.9 * split);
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
  // Wide vertical splits, a dark open joint at each plank side, and a worn arris inside it.
  c = mixRgb(c, CRACK, 0.92 * stroke(PLANK_SPLITS, x + jag(y), y));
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
  // Block joints under the cap and above the foot, plus scuffs near the floor.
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
  // Long splits along the sill and the apron, and grime at the floor.
  c = mixRgb(c, CRACK, 0.8 * stroke(RAIL_SPLITS, x + jag(y), y));
  c = mixRgb(c, STAIN, 0.55 * smooth(0.15, 0.02, y) * (0.4 + 0.6 * noise.fbm(x * 2.4, 2, z * 3, 2)));
  return mixRgb(c, CRACK, 0.7 * apronF * (1 - smooth(0.006, 0.03, Math.abs(y - 0.605))));
};

const RAIL_SPLITS: Stroke[] = [
  [-0.62, 0.06, -0.3, 0.075, 0.026],
  [-0.1, 0.05, 0.24, 0.062, 0.024],
  [0.4, 0.07, 0.66, 0.058, 0.026],
  [-0.5, 0.645, -0.16, 0.655, 0.024],
  [0.2, 0.65, 0.55, 0.642, 0.026],
];

export default defineAsset({
  name: 'counter',
  description:
    'Riven Lands tavern counter: a chipped pale timber slab over a near-black plank front with proud rails and corbelled corner posts.',
  detail: 0.007,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ top
    const notch = (x: number, z: number, w: number, d: number, yaw: number) =>
      sdf.box([w, 0.26, w], 0.001).rotateY(45).scale([1, 1, d / w]).rotateY(yaw).at(x, TOP_Y, z);
    const slab = sdf
      .box([2.0, TOP_H, 0.6], 0.006)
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
        sdf.box([0.1, 0.28, 0.07], 0.002).rotateY(18).at(-1.0, TOP_Y, 0.26),
        sdf.box([0.08, 0.28, 0.08], 0.002).rotateY(-14).at(1.0, TOP_Y, -0.22),
        sdf.box([0.03, 0.28, 0.22], 0.002).rotateY(2).at(-1.0, TOP_Y, -0.04),
        sdf.box([0.028, 0.28, 0.16], 0.002).rotateY(-3).at(1.0, TOP_Y, 0.06),
      );
    k.body('top', slab.paintFn(topPaint), {
      color: '#b8904f',
      roughness: 0.8,
      metalness: 0,
      detail: 0.006,
      textureDensity: 1.4,
      maxTriangles: 900,
      bump: (x, y, z) => {
        const side = 1 - smooth(0.716, 0.748, y);
        const split = Math.max(
          stroke(TOP_SPLITS, x, z - TOP_Z + jag(x)) * (1 - side),
          stroke(TOP_EDGE, x, y + jag(x)) * side,
        );
        return 0.0012 * noise.fbm(x * 6, y * 40, z * 34, 2) - 0.0026 * split;
      },
    });

    // --------------------------------------------------------------- planks
    const carcass = sdf.box([1.5, 0.5, 0.3], 0.004).at(0, 0.39, 0);
    const planks = [];
    for (let i = 0; i < 7; i++) {
      const x0 = P0 + i * PITCH;
      const z = 0.196 + (noise.random(i, 7, 3) - 0.5) * 0.012;
      const p = sdf
        .box([PW, PLANK_TOP - PLANK_BOTTOM, z - CARRIAGE_Z], 0.004)
        .at(x0 + PW / 2, (PLANK_TOP + PLANK_BOTTOM) / 2, (z + CARRIAGE_Z) / 2);
      planks.push(p, p.rotateY(180));
    }
    k.body('boards', sdf.union(carcass, ...planks).paintFn(boardPaint), {
      color: '#38312d',
      roughness: 0.85,
      metalness: 0,
      detail: 0.007,
      textureDensity: 1.3,
      maxTriangles: 1000,
      bump: (x, y, z) =>
        0.0012 * noise.fbm(x * 34, y * 5, z * 34, 2) -
        0.003 * stroke(PLANK_SPLITS, x + jag(y), y),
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
    const post = sdf
      .extrude(postProfile, 0.146, 0.004)
      .at(0, 0, 0.193)
      .subtract(
        // Chips at the cap corner, the foot corner and the shaft arris.
        sdf.box([0.05, 0.06, 0.2], 0.001).rotateY(24).at(0.9, 0.646, 0.2),
        sdf.box([0.04, 0.05, 0.18], 0.001).rotateY(-18).at(0.9, 0.0, 0.25),
        sdf.box([0.03, 0.07, 0.16], 0.001).rotateY(8).at(0.84, 0.42, 0.22),
      )
      .mirror('x')
      .mirror('z');
    k.body('posts', post.paintFn(postPaint), {
      color: '#403934',
      roughness: 0.85,
      metalness: 0,
      detail: 0.006,
      textureDensity: 1.3,
      maxTriangles: 1000,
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
      maxTriangles: 500,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 26, y * 30, z * 8, 2),
    });

    // ------------------------------------------------------- sill and apron
    const rails = sdf
      .union(
        sdf.box([1.46, 0.142, 0.104], 0.005).at(0, 0.071, 0.198),
        sdf.box([1.58, 0.085, 0.1], 0.005).at(0, 0.6475, 0.196),
      )
      .mirror('z');
    k.body('rails', rails.paintFn(railPaint), {
      color: '#403934',
      roughness: 0.85,
      metalness: 0,
      detail: 0.007,
      textureDensity: 1.2,
      maxTriangles: 600,
      bump: (x, y, z) =>
        0.0012 * noise.fbm(x * 30, y * 14, z * 30, 2) -
        0.0026 * stroke(RAIL_SPLITS, x + jag(y), y),
    });
  },
});
