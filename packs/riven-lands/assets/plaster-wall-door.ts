import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb } from '../../../src/index.js';
import {
  baseFrame,
  braceEdge,
  hewn,
  H,
  holeCuts,
  INNER_X,
  LEN,
  patchCuts,
  plasterBump,
  plasterPaintFor,
  plasterShape,
  POST_W,
  postEdge,
  railEdge,
  seam,
  SILL_H,
  sillEdge,
  split,
  RAIL_Y,
  timberBumpFor,
  timberPaintFor,
  TIMBER_D,
  type P,
} from './parts/plaster-frame.js';

/**
 * Design note - Riven Lands plaster wall with doorway, from mockups/game-set/plaster-wall-door.jpg.
 *
 * Role: 2 m wall module with a closed plank door; the door variant of the Riven plaster-wall
 *   family. Sits flush with the plain wall and the window wall on the 2 m grid.
 * Kept from the source (assets/plaster-wall-door.ts): 2 x 1.5 x 0.12 m module, the doorway
 *   opening 0.85 x 1.2 with jamb posts, lintel, sill beams, threshold and top rail stepping
 *   around it, two diagonal braces flanking the doorway, a closed plank door leaf on two strap
 *   hinges with a ring handle, and the body names `plaster`, `timber`, `door-leaf`,
 *   `door-hinges`, `door-handle`.
 * Riven surface: the shared hewn dark oak frame and muted lime plaster of the plain wall
 *   (parts/plaster-frame.ts), a pale weathered plank leaf with dark gaps, worn iron hinges,
 *   and rough stone foot blocks at the threshold like the mockup.
 * Rig/animation: none — the leaf is a separate body held in a closed pose.
 */

// ---------------------------------------------------------------- layout
const OPEN_W = 0.85;
const OPEN_H = 1.2;
const OPEN_X = OPEN_W / 2; // 0.425

const JAMB_W = 0.12;
const JAMB_IN = OPEN_X - 0.02; // 0.405
const JAMB_OUT = JAMB_IN + JAMB_W; // 0.525
const LINTEL_BOT = 1.18;
const LINTEL_TOP = 1.34;
const RAIL_BOT = 1.4;
const SILL_TOP = 0.15;
const END_X = LEN / 2 - POST_W / 2; // end post center, 0.92

const LEAF_W = 0.78;
const LEAF_BOT = 0.055;
const LEAF_TOP = LINTEL_BOT - 0.015;
const LEAF_T = 0.05;
const PLANK_W = 0.13;
const HINGE_X = -(JAMB_IN - 0.015);
const STRAP_YS = [0.3, 0.94];
const HANDLE_X = 0.66;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/** Plank cell coordinate of a point on the leaf: boundaries at k + 0.5, edges mid-plank. */
const plankCell = (x: number): number => (x + PLANK_W / 2) / PLANK_W;
/** 1 inside a plank gap, 0 mid plank. */
const plankGap = (x: number): number => {
  const f = plankCell(x) - Math.floor(plankCell(x));
  return smoothstep(0.1, 0.025, Math.min(f, 1 - f));
};

// ---------------------------------------------------------------- frame members
// Diagonal braces flank the doorway: low at the end posts, rising to the jambs.
const BRACES = [
  { ax: -0.9, ay: 0.12, bx: -0.47, by: 0.72 },
  { ax: 0.9, ay: 0.12, bx: 0.47, by: 0.72 },
];
const braceClip = sdf.box([INNER_X * 2 + 0.06, 0.78, 0.4]).at(0, 0.44, 0);

// Jamb posts as hewn outlines with their own small wave.
const JAMB_WAVE: P[] = [[0.18, 0], [0.4, 0.012], [0.72, 0.004], [1.02, 0.014], [1.16, 0.002], [1.3, 0]];
const jambEdge = (side: 1 | -1): P[] => [
  [side * JAMB_OUT, SILL_TOP],
  [side * JAMB_IN, SILL_TOP],
  ...JAMB_WAVE.map(([y, w]): P => [side * (JAMB_IN - w), SILL_TOP + y * (LINTEL_TOP - SILL_TOP)]),
  [side * JAMB_IN, LINTEL_TOP],
  [side * JAMB_OUT, LINTEL_TOP],
];

const B = (w: number, h: number, d: number, r: number, x: number, y: number) =>
  sdf.box([w, h, d], r).at(x, y, 0);
const frameBoxes = sdf.union(
  B(JAMB_W, LINTEL_TOP + 0.01 - SILL_TOP, TIMBER_D, 0.015, -(JAMB_IN + JAMB_W / 2), (LINTEL_TOP + 0.01 + SILL_TOP) / 2),
  B(JAMB_W, LINTEL_TOP + 0.01 - SILL_TOP, TIMBER_D, 0.015, JAMB_IN + JAMB_W / 2, (LINTEL_TOP + 0.01 + SILL_TOP) / 2),
  B(JAMB_OUT * 2, LINTEL_TOP - LINTEL_BOT, TIMBER_D, 0.015, 0, (LINTEL_BOT + LINTEL_TOP) / 2),
  B((LEN / 2 - POST_W) * 2, H - RAIL_BOT, TIMBER_D, 0.015, 0, (RAIL_BOT + H) / 2),
  B(END_X - JAMB_OUT, SILL_TOP, TIMBER_D, 0.015, -(END_X + JAMB_OUT) / 2, SILL_TOP / 2),
  B(END_X - JAMB_OUT, SILL_TOP, TIMBER_D, 0.015, (END_X + JAMB_OUT) / 2, SILL_TOP / 2),
  B(JAMB_IN * 2, 0.045, TIMBER_D, 0.012, 0, 0.0225),
);

const PEGS: P[] = [
  [-0.92, 0.095],
  [0.92, 0.095],
  [-0.92, 1.345],
  [0.92, 1.345],
  ...BRACES.flatMap((b) => [
    [b.ax + (b.bx - b.ax) * 0.14, b.ay + (b.by - b.ay) * 0.14] as P,
    [b.ax + (b.bx - b.ax) * 0.86, b.ay + (b.by - b.ay) * 0.86] as P,
  ]),
];

const seamCuts = [
  ...seam([-INNER_X, 0.035], [-INNER_X, SILL_H]),
  ...seam([INNER_X, 0.035], [INNER_X, SILL_H]),
  ...seam([-INNER_X, RAIL_Y], [-INNER_X, 1.475]),
  ...seam([INNER_X, RAIL_Y], [INNER_X, 1.475]),
  // The foot block and the cap block of each end post.
  ...seam([-INNER_X, SILL_H], [-0.982, SILL_H]),
  ...seam([INNER_X, SILL_H], [0.982, SILL_H]),
  ...seam([-INNER_X, 1.425], [-0.982, 1.425]),
  ...seam([INNER_X, 1.425], [0.982, 1.425]),
  // Jamb foot and cap cuts.
  ...seam([-JAMB_IN, SILL_TOP], [-JAMB_IN, SILL_TOP + 0.05]),
  ...seam([JAMB_IN, SILL_TOP], [JAMB_IN, SILL_TOP + 0.05]),
  ...seam([-JAMB_IN, LINTEL_BOT], [-JAMB_IN, LINTEL_TOP]),
  ...seam([JAMB_IN, LINTEL_BOT], [JAMB_IN, LINTEL_TOP]),
  // Joint lines where the braces land.
  ...seam([-0.56, SILL_H], [-0.72, SILL_H]),
  ...seam([0.56, SILL_H], [0.72, SILL_H]),
];

const splits = [
  split(-0.925, 0.56, 1, 0.42, 88),
  split(-0.895, 1.08, 1, 0.26, 93),
  split(0.93, 0.86, 1, 0.5, 91),
  split(0.89, 0.32, 1, 0.2, 84),
  split(-0.28, 1.43, 1, 0.46, 1.5),
  split(0.69, 1.39, 1, 0.24, -2),
  split(0.28, 0.085, 1, 0.5, -1),
  split(-0.56, 0.115, 1, 0.22, 3),
  split(-0.48, 0.5, 1, 0.3, 52),
  split(0.5, 0.42, 1, 0.26, 128),
  split(0.92, 0.66, -1, 0.44, 92),
  split(-0.93, 0.95, -1, 0.5, 89),
  split(-0.9, 0.34, -1, 0.2, 95),
  split(0.3, 1.42, -1, 0.48, -1),
  split(-0.63, 1.38, -1, 0.22, 2),
  split(-0.24, 0.09, -1, 0.52, 1),
  split(0.6, 0.11, -1, 0.24, -3),
  split(-0.47, 0.55, -1, 0.28, 52),
  split(0.52, 0.6, -1, 0.24, 128),
];

const timberShape = sdf
  .union(
    baseFrame(),
    frameBoxes,
    postEdge(-1),
    postEdge(1),
    sillEdge(),
    railEdge(),
    hewn(jambEdge(-1)),
    hewn(jambEdge(1)),
    ...BRACES.map((b) => braceEdge(b.ax, b.ay, b.bx, b.by, 0.1, braceClip)),
  )
  .subtract(sdf.union(...seamCuts, ...splits));

// ---------------------------------------------------------------- plaster
const HOLES: P[] = [
  [-0.71, 1.17],
  [0.71, 1.17],
];
const PATCHES: [P[], 1 | -1][] = [
  [[[0.45, 0.14], [0.83, 0.14], [0.82, 0.22], [0.74, 0.27], [0.71, 0.34], [0.62, 0.36], [0.57, 0.3], [0.49, 0.27]], 1],
  [[[-0.87, 0.81], [-0.79, 0.77], [-0.74, 0.69], [-0.75, 0.61], [-0.81, 0.58], [-0.79, 0.51], [-0.87, 0.48]], 1],
  [[[-0.56, 1.36], [-0.17, 1.36], [-0.22, 1.28], [-0.31, 1.26], [-0.36, 1.2], [-0.45, 1.22], [-0.49, 1.29]], -1],
];
const opening = sdf.box([OPEN_W, OPEN_H + 0.12, 0.4]).at(0, OPEN_H - (OPEN_H + 0.12) / 2, 0);
const plasterCuts = [opening, ...patchCuts(PATCHES), ...holeCuts(HOLES)];

// ---------------------------------------------------------------- door leaf
const LEAF = rgb('#9a8663');
const LEAF_PLANK = rgb('#8a7355');
const LEAF_DARK = rgb('#4a3a28');
const LEAF_LIGHT = rgb('#b09d78');
const IRON = rgb('#3c3e42');
const IRON_DARK = rgb('#26272b');
const IRON_LIGHT = rgb('#5a5c60');

const oakPaint = (x: number, y: number, z: number, _base: Rgb): Rgb => {
  const i = Math.floor(plankCell(x));
  const tint = noise.random(i, 9, 4);
  let c = mixRgb(LEAF, LEAF_PLANK, 0.1 + 0.3 * tint);
  c = mixRgb(c, LEAF_LIGHT, 0.3 * Math.max(0, tint - 0.62));
  const grain = noise.fbm(x * 40, y * 4, z * 40, 3, 8);
  c = mixRgb(c, LEAF_DARK, clamp01(-grain) * 0.28);
  c = mixRgb(c, LEAF_LIGHT, clamp01(grain) * 0.2);
  c = mixRgb(c, LEAF_DARK, plankGap(x) * 0.85);
  // Weathered grey lift, like the frame oak.
  c = mixRgb(c, rgb('#7d7466'), noise.fbm(x * 6, y * 6, z * 6, 2, 21) * 0.2 + 0.12);
  return c;
};

const RIVETS: P[] = STRAP_YS.flatMap((sy) => [0.05, 0.14, 0.23].map((rx) => [rx, sy] as P));
const hingePaint = (x: number, y: number, z: number, base: Rgb): Rgb => {
  const n = noise.fbm(x * 60, y * 60, z * 60, 2, 9);
  let c = mixRgb(base, IRON_DARK, clamp01(-n) * 0.35);
  c = mixRgb(c, IRON_LIGHT, clamp01(n) * 0.25);
  for (const [rx, ry] of RIVETS) {
    const d = Math.hypot(x - rx, y - ry);
    if (d < 0.01) {
      c = mixRgb(c, IRON_DARK, smoothstep(0.01, 0.005, d) * 0.8);
      break;
    }
  }
  return c;
};

const STONE_FOOT = rgb('#5d5852');
const STONE_DARK = rgb('#323339');

export default defineAsset({
  name: 'plaster-wall-door',
  description:
    'Riven Lands wall module, 2 m: muted lime plaster in a hewn dark oak frame with a closed ' +
    'pale plank door on worn iron strap hinges; braces flank the doorway, rough stone feet sit at the threshold.',
  reference: 'packs/riven-lands/mockups/game-set/plaster-wall-door.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ timber
    k.body('timber', timberShape.paintFn(timberPaintFor(BRACES, PEGS)), {
      color: '#4d3b2d',
      roughness: 0.82,
      metalness: 0,
      detail: 0.0095,
      maxError: 0.002,
      maxTriangles: 4300,
      paintWeight: 1,
      textureDensity: 1.4,
      bump: timberBumpFor(BRACES),
    });

    // ------------------------------------------------------------------ plaster
    k.body('plaster', plasterShape(...plasterCuts).paintFn(plasterPaintFor({ holes: HOLES, patches: PATCHES })), {
      color: '#c3bcab',
      roughness: 0.95,
      metalness: 0,
      detail: 0.008,
      maxError: 0.002,
      maxTriangles: 1150,
      paintWeight: 1,
      bump: plasterBump,
    });

    // ------------------------------------------------------------------ stone feet
    // Two rough stone blocks at the threshold, from the mockup.
    // Flat-front rounded box: front face near z=0.084, inside source footprint (±0.085 m).
    const foot = (side: 1 | -1) =>
      sdf
        .box([0.2, 0.2, 0.06], 0.012)
        .at(side * (JAMB_OUT + 0.07), 0.08, 0.049)
        .displace(0.005, (x, y, z) => noise.fbm(x * 14, y * 14, z * 14, 2, 33))
        .intersect(sdf.halfSpace([0, -1, 0], 0));
    const footPaint = (x: number, y: number, z: number, base: Rgb): Rgb => {
      let c = mixRgb(base, STONE_DARK, clamp01((0.1 - y) / 0.12) * 0.4);
      const patch = noise.fbm(x * 8, y * 8, z * 8, 2, 41);
      c = mixRgb(c, STONE_DARK, clamp01(-patch) * 0.3);
      c = mixRgb(c, rgb('#7d7a72'), clamp01((y - 0.12) / 0.1) * 0.4);
      return c;
    };
    k.body('stone-feet', sdf.union(foot(-1), foot(1)).paintFn(footPaint), {
      color: STONE_FOOT,
      roughness: 0.9,
      metalness: 0,
      detail: 0.01,
      maxTriangles: 500,
      bump: (x, y, z) => 0.002 * noise.fbm(x * 30, y * 30, z * 30, 2, 7),
    });

    // ------------------------------------------------------------------ closed door leaf
    k.group('door', { at: [HINGE_X, 0, 0], rotate: [0, 0, 0] }, (g) => {
      const leaf = sdf
        .box([LEAF_W, LEAF_TOP - LEAF_BOT, LEAF_T], 0.012)
        .at(LEAF_W / 2, (LEAF_TOP + LEAF_BOT) / 2, 0);
      g.body('door-leaf', leaf.paintFn(oakPaint), {
        color: LEAF,
        roughness: 0.8,
        detail: 0.012,
        maxError: 0.002,
        maxTriangles: 600,
        textureDensity: 2,
        paintWeight: 1,
        bump: (x, y, z) => -0.0022 * plankGap(x) + 0.0009 * noise.fbm(x * 50, y * 5, z * 50, 3, 12),
      });

      const strap = (sy: number) =>
        sdf
          .extrude(
            profile.polygon([
              [0, -0.034],
              [0.3, -0.011],
              [0.3, 0.011],
              [0, 0.034],
            ]),
            0.014,
            0.004,
          )
          .at(0.01, sy, LEAF_T / 2 + 0.004);
      const barrel = (sy: number) => sdf.cylinder(0.018, 0.1, 0.005).at(0.012, sy, 0.012);
      g.body('door-hinges', sdf.union(...STRAP_YS.map(strap), ...STRAP_YS.map(barrel)).paintFn(hingePaint), {
        color: IRON,
        roughness: 0.55,
        metalness: 0.7,
        detail: 0.006,
        maxError: 0.001,
        maxTriangles: 350,
      });

      const handle = sdf.union(
        sdf.cylinder(0.017, 0.014).rotateX(90).at(HANDLE_X, 0.72, LEAF_T / 2 + 0.006),
        sdf.torus(0.034, 0.009).rotateX(90).at(HANDLE_X, 0.676, LEAF_T / 2 + 0.015),
      );
      g.body('door-handle', handle.paintFn(hingePaint), {
        color: IRON,
        roughness: 0.5,
        metalness: 0.7,
        detail: 0.006,
        maxError: 0.001,
        maxTriangles: 350,
      });
    });
  },
});
