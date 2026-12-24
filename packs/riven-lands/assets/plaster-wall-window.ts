import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';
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
 * Design note - Riven Lands plaster wall with window, from mockups/game-set/plaster-wall-window.jpg.
 *
 * Role: 2 m wall module with a small shuttered window; the window variant of the Riven
 *   plaster-wall family. Sits flush with the plain wall and the door wall on the 2 m grid.
 * Kept from the source (assets/plaster-wall-window.ts): 2 x 1.5 m module with posts flush at
 *   x = ±1.0, the window opening 0.6 x 0.6 centered at y = 0.95, jamb posts and head, a chunky
 *   deep sill, the single brace of the plain wall split into two braces flanking the window,
 *   a recessed muntin cross, dark glass, two shutter leaves standing open on iron strap hinges,
 *   and the body names `plaster`, `timber`, `glass`, `shutters`, `iron`.
 * Riven surface: the shared hewn dark oak frame and muted lime plaster of the plain wall
 *   (parts/plaster-frame.ts), deep-water evening glass, weathered shutters with board grooves.
 * Rig/animation: none.
 */

const WIN_CY = 0.95;
const WIN_HALF = 0.3;
const JAMB_W = 0.08;
const JAMB_X = WIN_HALF + JAMB_W / 2; // 0.34
const SILL_TOP = 0.61;
const SILL_BOT = 0.53;
const HEAD_BOT = 1.29;

const SHUTTER_TILT = 14;
const SHUTTER_HINGE_Z = 0.0845;
const BOARD = 0.1;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
/** Smooth groove weight: 1 at a board edge, 0 at the board centre. */
const grooveAt = (f: number): number => Math.pow(0.5 + 0.5 * Math.cos(Math.PI * 2 * f), 3);

// ---------------------------------------------------------------- frame members
// The single brace of the plain wall splits into two that flank the window:
// low at the sill pockets, rising to the deep sill.
const BRACES = [
  { ax: -0.9, ay: 0.12, bx: -0.5, by: 0.6 },
  { ax: 0.9, ay: 0.12, bx: 0.5, by: 0.6 },
];
const braceClip = sdf.box([INNER_X * 2 + 0.06, 0.66, 0.4]).at(0, 0.4, 0);

// Jamb posts beside the opening, hewn like the end posts but shorter.
const JAMB_WAVE: P[] = [[0.12, 0], [0.3, 0.01], [0.55, 0.003], [0.8, 0.012], [1.0, 0]];
const jambEdge = (side: 1 | -1): P[] => [
  [side * (JAMB_X + JAMB_W / 2), SILL_TOP],
  [side * (JAMB_X - JAMB_W / 2), SILL_TOP],
  ...JAMB_WAVE.map(([t, w]): P => [side * (JAMB_X - JAMB_W / 2 - w), SILL_TOP + t * (HEAD_BOT - SILL_TOP)]),
  [side * (JAMB_X - JAMB_W / 2), HEAD_BOT],
  [side * (JAMB_X + JAMB_W / 2), HEAD_BOT],
];

const B = (w: number, h: number, d: number, r: number, x: number, y: number) =>
  sdf.box([w, h, d], r).at(x, y, 0);
const frameBoxes = sdf.union(
  // Jamb posts beside the opening and the head above it, stepping around the window.
  B(JAMB_W, HEAD_BOT - SILL_TOP, TIMBER_D, 0.012, -JAMB_X, (SILL_TOP + HEAD_BOT) / 2),
  B(JAMB_W, HEAD_BOT - SILL_TOP, TIMBER_D, 0.012, JAMB_X, (SILL_TOP + HEAD_BOT) / 2),
  B(JAMB_X * 2, 0.08, TIMBER_D, 0.012, 0, HEAD_BOT - 0.04),
  // Chunky deep sill, proud of the plaster on chunky ears.
  B(0.88, SILL_TOP - SILL_BOT, 0.215, 0.015, 0, (SILL_TOP + SILL_BOT) / 2).at(0, 0, 0.0525),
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

// Muntin cross, recessed into the opening.
const muntinH = B(0.58, 0.05, 0.05, 0.008, 0, WIN_CY).at(0, 0, -0.02);
const muntinV = B(0.05, 0.58, 0.05, 0.008, 0, WIN_CY).at(0, 0, -0.02);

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
    muntinH,
    muntinV,
  );


// ---------------------------------------------------------------- plaster
const HOLES: P[] = [
  [-0.71, 0.35],
  [0.71, 0.35],
];
const PATCHES: [P[], 1 | -1][] = [
  [[[0.55, 0.14], [0.86, 0.14], [0.85, 0.24], [0.76, 0.3], [0.68, 0.26], [0.6, 0.28], [0.55, 0.22]], 1],
  [[[-0.87, 1.05], [-0.79, 1.0], [-0.75, 0.92], [-0.78, 0.85], [-0.86, 0.82], [-0.88, 0.93]], 1],
  [[[-0.56, 1.36], [-0.17, 1.36], [-0.22, 1.28], [-0.31, 1.26], [-0.36, 1.2], [-0.45, 1.22], [-0.49, 1.29]], -1],
];
const wallHole = sdf.box([0.62, 0.62, 0.4], 0.012).at(0, WIN_CY, 0);
const plasterCuts = [wallHole];

// ---------------------------------------------------------------- glass
const GLASS = rgb('#34495a');

// ---------------------------------------------------------------- shutters
const SHUTTER = rgb('#4d3b2d');
const SHUTTER_LIGHT = rgb('#6e5944');
const SHUTTER_DARK = rgb('#33261d');
const boardF = (x: number): number => (Math.abs(x) - (WIN_HALF + JAMB_W)) / BOARD;
const shutterPaint = (x: number, y: number, z: number, base: Rgb): Rgb => {
  const f = boardF(x);
  const bi = Math.floor(f) + (x < 0 ? 11 : 0);
  const tint = noise.random(bi, 3, 5);
  let c = mixRgb(base, SHUTTER_LIGHT, 0.2 * tint);
  c = mixRgb(c, SHUTTER_DARK, 0.16 * (1 - tint));
  c = mixRgb(c, SHUTTER_DARK, 0.6 * grooveAt(f - Math.floor(f)));
  const grain = noise.fbm(x * 30, y * 4, z * 30, 2, 8);
  c = mixRgb(c, SHUTTER_DARK, clamp01(-grain) * 0.2);
  c = mixRgb(c, rgb('#5d5348'), noise.fbm(x * 6, y * 6, z * 6, 2, 15) * 0.2 + 0.1);
  return c;
};

const IRON = rgb('#3c3e42');
const IRON_DARK = rgb('#26272b');

export default defineAsset({
  name: 'plaster-wall-window',
  description:
    'Riven Lands wall module, 2 m: muted lime plaster in a hewn dark oak frame with a small ' +
    'deep-silled window, dark evening glass behind a muntin cross, and two weathered shutters standing open.',
  reference: 'packs/riven-lands/mockups/game-set/plaster-wall-window.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ timber
    k.body('timber', timberShape.paintFn(timberPaintFor(BRACES, PEGS)), {
      color: '#4d3b2d',
      roughness: 0.82,
      metalness: 0,
      detail: 0.012,
      maxError: 0.004,
      maxTriangles: 1700,
      paintWeight: 1,
      textureDensity: 1.4,
      bump: timberBumpFor(BRACES),
    });

    // ------------------------------------------------------------------ plaster
    k.body('plaster', plasterShape(...plasterCuts).paintFn(plasterPaintFor({ holes: HOLES, patches: PATCHES, depthDaub: false })), {
      color: '#c3bcab',
      roughness: 0.95,
      metalness: 0,
      detail: 0.013,
      maxError: 0.005,
      maxTriangles: 950,
      paintWeight: 1,
      bump: plasterBump,
    });

    // ------------------------------------------------------------------ glass
    const glass = sdf.box([0.615, 0.615, 0.055], 0.008).at(0, WIN_CY, -0.0275);
    k.body('glass', glass, {
      color: GLASS,
      roughness: 0.24,
      metalness: 0.05,
      detail: 0.016,
      maxError: 0.008,
      maxTriangles: 60,
    });

    // ------------------------------------------------------------------ shutters, standing open
    const shutterLeaf = (side: 1 | -1): Sdf =>
      sdf
        .box([0.3, 0.6, 0.045], 0.014)
        .at(side * 0.15, 0, 0)
        .rotateY(side * -SHUTTER_TILT)
        .at(side * (WIN_HALF + JAMB_W), WIN_CY + 0.01, SHUTTER_HINGE_Z);
    k.body('shutters', sdf.union(shutterLeaf(1), shutterLeaf(-1)).paintFn(shutterPaint), {
      color: SHUTTER,
      roughness: 0.82,
      metalness: 0,
      detail: 0.009,
      maxError: 0.003,
      maxTriangles: 420,
      paintWeight: 1,
      bump: (x, y, z) => {
        const f = boardF(x) - Math.floor(boardF(x));
        return -0.0035 * grooveAt(f) + 0.0012 * noise.fbm(x * 30, y * 4, z * 30, 2, 8);
      },
    });

    // ------------------------------------------------------------------ iron strap hinges
    const sinT = Math.sin((SHUTTER_TILT * Math.PI) / 180);
    const cosT = Math.cos((SHUTTER_TILT * Math.PI) / 180);
    const strapZ = SHUTTER_HINGE_Z + sinT * 0.1 + cosT * (0.0225 + 0.005);
    const knuckleZ = SHUTTER_HINGE_Z + cosT * 0.0225;
    const strap = (side: 1 | -1, hy: number): Sdf =>
      sdf
        .box([0.16, 0.036, 0.012], 0.005)
        .at(side * 0.1, 0, 0)
        .rotateY(side * -SHUTTER_TILT)
        .at(side * (WIN_HALF + JAMB_W), hy, strapZ)
        .union(sdf.cylinder(0.015, 0.06, 0.005).at(side * (WIN_HALF + JAMB_W), hy, knuckleZ));
    k.body(
      'iron',
      sdf.union(strap(1, 0.75), strap(1, 1.17), strap(-1, 0.75), strap(-1, 1.17)).paintFn((x, y, z, base) => {
        const n = noise.fbm(x * 60, y * 60, z * 60, 2, 9);
        let c = mixRgb(base, IRON_DARK, clamp01(-n) * 0.35);
        return mixRgb(c, rgb('#5a5c60'), clamp01(n) * 0.25);
      }),
      {
        color: IRON,
        roughness: 0.5,
        metalness: 0.7,
        detail: 0.007,
        maxError: 0.003,
        maxTriangles: 220,
      },
    );
  },
});
