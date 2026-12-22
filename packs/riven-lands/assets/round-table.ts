import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands round tavern table, from mockups/game-set/round-table.jpg.
 *
 * Same footprint as Chibi Quest: 1.05 m across, top surface at y = 0.6 (the interaction point),
 * stands on y = 0, three splayed feet at 0, 120 and 240 degrees, one turned column with a foot
 * boss, three moulding bands and a flared head.
 * One idea: a pale, scarred plank wheel over a near-black joiner's pedestal.
 * Detail: six planks with open joints, an inlaid ring groove, rim chips and splits, a dark apron,
 * bracket feet with two rolled mouldings on a chamfered sole.
 */

const PLANKS = ['#76502f', '#9a7044', '#805833', '#a67c4c', '#6d4a2c', '#8d663d'].map((c) => rgb(c));
const TOP_PALE = rgb('#bd9867');
const TOP_DEEP = rgb('#523621');
const CRACK = rgb('#24170e');

const WOOD = rgb('#2c1f18');
const WOOD_LIT = rgb('#402f22');
const WOOD_WORN = rgb('#76603f');
const WOOD_DEEP = rgb('#17110d');

const TOP_R = 0.525;
const TOP_Y = 0.6;
const PLANK = 0.18;
const RING_R = 0.4;
const JOINTS = [-0.36, -0.18, 0, 0.18, 0.36];

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const blob = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) =>
  smooth(1, 0.25, Math.hypot((x - cx) / rx, (z - cz) / rz) + 0.25 * noise.fbm(x * 14, 2, z * 14, 2));

// ---------------------------------------------------------------------------- top

// A pointed split that runs along the grain, cut into the top face.
const topSplit = (x0: number, z0: number, x1: number, z1: number, w: number) => {
  const mx = (x0 + x1) / 2;
  const mz = (z0 + z1) / 2;
  return sdf
    .extrude(
      profile.polygon([
        [x0, -z0],
        [mx - 0.01, -mz + w / 2],
        [x1, -z1],
        [mx + 0.02, -mz - w / 2],
      ]),
      0.028,
      0.001,
    )
    .rotateX(-90)
    .at(0, TOP_Y, 0);
};

// A chip knocked out of the rim at `deg`; `edge` is the height of the rim edge it breaks.
const chip = (deg: number, edge: number, size: number) =>
  sdf
    .box([size, size * 0.7, size * 1.5], 0.002)
    .rotateZ(38)
    .rotateX(24)
    .at(TOP_R + size * 0.22, edge, 0)
    .rotateY(deg);

const cutters = [
  // Open plank joints across the top, carried down through the rim.
  ...JOINTS.map((z) => sdf.box([1.2, 0.022, 0.011], 0.002).at(0, TOP_Y, z)),
  ...JOINTS.flatMap((z) => {
    const x = Math.sqrt(TOP_R * TOP_R - z * z);
    return [-x, x].map((ex) => sdf.box([0.016, 0.09, 0.008], 0.001).at(ex, 0.565, z));
  }),
  sdf.torus(RING_R, 0.0095).at(0, TOP_Y, 0),
  chip(17, 0.6, 0.042),
  chip(62, 0.53, 0.03),
  chip(108, 0.6, 0.028),
  chip(151, 0.6, 0.05),
  chip(203, 0.6, 0.024),
  chip(232, 0.53, 0.04),
  chip(248, 0.6, 0.034),
  chip(289, 0.6, 0.052),
  chip(336, 0.6, 0.026),
  topSplit(-0.54, 0.09, -0.3, 0.078, 0.022),
  topSplit(0.53, -0.1, 0.31, -0.085, 0.02),
  topSplit(-0.02, 0.45, 0.2, 0.44, 0.016),
  topSplit(-0.22, -0.27, 0.02, -0.262, 0.016),
];

const topShape = sdf.subtract(sdf.cylinder(TOP_R, 0.07, 0.009).at(0, 0.565, 0), ...cutters);

const plankTone = (x: number, z: number) => {
  const at = (z + 3 * PLANK) / PLANK;
  const i = Math.max(0, Math.min(5, Math.floor(at)));
  const next = Math.max(0, Math.min(5, Math.floor(at + 0.04)));
  const prev = Math.max(0, Math.min(5, Math.floor(at - 0.04)));
  let c = PLANKS[i]!;
  c = mixRgb(c, PLANKS[next]!, 0.5 * smooth(0.96, 1, at - Math.floor(at)));
  c = mixRgb(c, PLANKS[prev]!, 0.5 * smooth(0.04, 0, at - Math.floor(at)));
  return c;
};

const topPaint = (x: number, y: number, z: number) => {
  const r = Math.hypot(x, z);
  const lane = Math.floor((z + 3) / PLANK);
  const mottle = noise.fbm(x * 4.2 + lane * 3.7, 1.3, z * 7, 3);
  const grain = noise.fbm(x * 2.5 + lane, y * 12, z * 30, 2);
  let c = plankTone(x, z);
  c = mixRgb(c, TOP_PALE, 0.5 * smooth(0.02, 0.5, mottle));
  c = mixRgb(c, TOP_DEEP, 0.6 * smooth(0.02, 0.5, -mottle));
  c = mixRgb(c, TOP_DEEP, 0.45 * smooth(0.08, 0.45, grain));
  c = mixRgb(c, TOP_PALE, 0.22 * smooth(0.12, 0.5, -grain));
  // Spilled ale and candle soot.
  c = mixRgb(c, TOP_DEEP, 0.65 * blob(x, z, -0.2, 0.14, 0.17, 0.13));
  c = mixRgb(c, TOP_DEEP, 0.55 * blob(x, z, 0.3, -0.24, 0.15, 0.1));
  c = mixRgb(c, CRACK, 0.45 * blob(x, z, 0.29, 0.27, 0.075, 0.06));
  // Knots.
  c = mixRgb(c, CRACK, 0.75 * blob(x, z, -0.12, -0.08, 0.035, 0.018));
  c = mixRgb(c, CRACK, 0.75 * blob(x, z, 0.21, 0.09, 0.028, 0.016));
  c = mixRgb(c, CRACK, 0.7 * blob(x, z, -0.33, -0.3, 0.026, 0.017));
  // One cup ring: a tavern has been here.
  const ring = smooth(0.016, 0.004, Math.abs(Math.hypot(x - 0.16, z + 0.075) - 0.05));
  c = mixRgb(c, CRACK, 0.45 * ring);
  // Hands and mugs have rubbed the rim pale; grime sits under it.
  const patch = smooth(-0.25, 0.3, noise.fbm(x * 8, 4, z * 8, 2));
  c = mixRgb(c, TOP_PALE, 0.45 * smooth(0.48, 0.522, r) * smooth(0.578, 0.6, y) * patch);
  const edgeGrain = noise.fbm(x * 14, y * 110, z * 14, 2);
  c = mixRgb(c, TOP_DEEP, 0.55 * smooth(0.0, 0.35, edgeGrain) * smooth(0.505, 0.522, r) * smooth(0.592, 0.578, y));
  c = mixRgb(c, TOP_DEEP, 0.55 * smooth(0.568, 0.536, y));
  // Dirt in the joints, the ring groove and the splits. Soft edges: a hard step folds the mesh.
  const jointD = Math.min(...JOINTS.map((j) => Math.abs(z - j)));
  const below = smooth(0.602, 0.588, y) * (1 - 0.55 * smooth(0.575, 0.555, y));
  c = mixRgb(c, CRACK, 0.8 * smooth(0.02, 0.003, jointD) * below);
  c = mixRgb(c, CRACK, 0.75 * smooth(0.024, 0.005, Math.abs(r - RING_R)) * below);
  return c;
};

// ----------------------------------------------------------------------- pedestal

// Turned column: foot boss, three crisp moulding bands, a flared head under the apron.
const column = sdf.revolve(
  profile.polygon([
    [0, 0],
    [0.121, 0],
    [0.13, 0.016],
    [0.13, 0.056],
    [0.088, 0.072],
    [0.084, 0.155],
    [0.112, 0.165],
    [0.112, 0.207],
    [0.084, 0.218],
    [0.082, 0.29],
    [0.104, 0.297],
    [0.104, 0.331],
    [0.082, 0.34],
    [0.08, 0.41],
    [0.104, 0.418],
    [0.104, 0.452],
    [0.215, 0.515],
    [0.215, 0.545],
    [0, 0.545],
  ]),
);

// Dark apron ring that carries the planks.
const apron = sdf.cylinder(0.45, 0.034, 0.006).at(0, 0.517, 0);

// One bracket foot, drawn as (distance out, height) and turned to run along +Z.
const plate = (points: [number, number][], width: number) =>
  sdf.extrude(profile.polygon(points), width, 0.005).rotateY(-90);

// The ground contact copies the source toes: pads out to 305 mm, 55 mm to each side, and an
// arch where the source feet do not touch the floor.
const solePlan = sdf
  .extrude(
    profile.polygon([
      [-0.055, -0.05],
      [0.055, -0.05],
      [0.0545, -0.265],
      [0.039, -0.285],
      [0.009, -0.305],
      [-0.009, -0.305],
      [-0.039, -0.285],
      [-0.0545, -0.265],
    ]),
    0.2,
    0.001,
  )
  .rotateX(-90);
const sole = sdf
  .extrude(
    profile.polygon([
      [0.05, 0],
      [0.112, 0],
      [0.126, 0.016],
      [0.166, 0.016],
      [0.18, 0],
      [0.305, 0],
      [0.305, 0.032],
      [0.27, 0.06],
      [0.05, 0.06],
    ]),
    0.128,
    0.001,
  )
  .rotateY(-90)
  .intersect(solePlan);
const bracket = plate(
  [
    [0.05, 0.05],
    [0.295, 0.05],
    [0.25, 0.105],
    [0.212, 0.18],
    [0.19, 0.26],
    [0.182, 0.322],
    [0.204, 0.334],
    [0.204, 0.368],
    [0.162, 0.386],
    [0.15, 0.475],
    [0.05, 0.475],
  ],
  0.088,
);
const roll = (z: number, y: number) => sdf.cylinder(0.026, 0.106, 0.006).rotateZ(90).at(0, y, z);
const foot = sdf.union(sole, bracket, roll(0.248, 0.096), roll(0.206, 0.17));

// Splits and a knocked toe on one foot (+Z before the turn).
const footSplits = sdf.union(
  sdf.box([0.034, 0.14, 0.01], 0.001).rotateX(-16).at(0.045, 0.27, 0.12),
  sdf.box([0.01, 0.024, 0.11]).rotateY(6).at(0.012, 0.062, 0.285),
  sdf.box([0.034, 0.034, 0.034]).rotateY(45).rotateZ(35).at(0.056, 0.058, 0.292),
);

const turned = [0, 120, 240];
const pedestalShape = sdf
  .union(column, apron, ...turned.map((a) => foot.rotateY(a)))
  .subtract(
    ...turned.map((a) => footSplits.rotateY(a)),
    // Long checks in the shaft, between the feet.
    ...[55, 180, 300].map((a, i) =>
      sdf.box([0.009, 0.1 + 0.02 * i, 0.03], 0.001).at(0, 0.25 + 0.05 * i, 0.094).rotateY(a),
    ),
    // Old knocks on the apron edge.
    ...[97, 305].map((a) =>
      sdf.box([0.034, 0.026, 0.05]).rotateZ(40).at(0.455, 0.501, 0).rotateY(a),
    ),
  )
  .intersect(sdf.halfSpace([0, -1, 0], 0));

const pedestalPaint = (x: number, y: number, z: number) => {
  const r = Math.hypot(x, z);
  const mottle = noise.fbm(x * 9, y * 6, z * 9, 3);
  const grain = noise.fbm(x * 40, y * 5, z * 40, 3);
  let c = mixRgb(WOOD, WOOD_LIT, smooth(-0.05, 0.45, mottle));
  c = mixRgb(c, WOOD_DEEP, 0.75 * smooth(0.0, 0.45, -mottle));
  c = mixRgb(c, WOOD_DEEP, 0.4 * smooth(0.08, 0.45, grain));
  // Boots have worn the toes and rolls pale; the moulding bands catch the light.
  const scuff = 0.7 + 0.3 * smooth(-0.3, 0.3, noise.fbm(x * 9, y * 9, z * 9, 2));
  c = mixRgb(c, WOOD_WORN, 0.55 * smooth(0.17, 0.28, r) * smooth(0.2, 0.07, y) * scuff);
  const band = Math.max(
    smooth(0.03, 0.012, Math.abs(y - 0.186)),
    smooth(0.024, 0.01, Math.abs(y - 0.313)),
    smooth(0.022, 0.01, Math.abs(y - 0.431)),
  );
  c = mixRgb(c, WOOD_WORN, 0.3 * band * scuff * smooth(0.09, 0.104, r));
  // Floor grime and the shadow under the top.
  c = mixRgb(c, WOOD_DEEP, 0.55 * smooth(0.04, 0.004, y));
  c = mixRgb(c, WOOD_DEEP, 0.35 * smooth(0.45, 0.5, y));
  c = mixRgb(c, WOOD_LIT, 0.4 * smooth(0.41, 0.445, r) * smooth(0.5, 0.52, y));
  return c;
};

export default defineAsset({
  name: 'round-table',
  description: 'Riven Lands round table: a scarred plank wheel on a dark joiner\'s pedestal with three bracket feet.',
  detail: 0.007,
  reference: 'packs/riven-lands/mockups/game-set/round-table.jpg',

  build(k) {
    k.body('top', topShape.paintFn(topPaint), {
      color: '#805833',
      roughness: 0.76,
      metalness: 0,
      detail: 0.006,
      textureDensity: 1.5,
      maxTriangles: 2700,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 4, y * 20, z * 60, 3),
    });

    k.body('pedestal', pedestalShape.paintFn(pedestalPaint), {
      color: '#48321f',
      roughness: 0.82,
      metalness: 0,
      detail: 0.007,
      maxTriangles: 3600,
      bump: (x, y, z) => 0.0014 * noise.fbm(x * 45, y * 6, z * 45, 2),
    });
  },
});
