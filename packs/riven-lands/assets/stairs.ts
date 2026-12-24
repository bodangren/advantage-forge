import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';
import {
  BED,
  COURSES,
  EDGE,
  GAP,
  JOINT,
  MOSS,
  MOSS_DARK,
  STONE,
  STONE_COOL,
  STONE_DARK,
  STONE_LIGHT,
  hewnStone,
  mossBump,
  mossPaint,
  dressedPaint,
  rim,
  roughen,
  smoothstep,
  stoneAt,
  stoneBump,
  toneOf,
  tuft,
  type Span,
  type Stone,
} from './parts/hewn-stone.js';

/**
 * Design note - Riven Lands stairs, from mockups/game-set/stairs.jpg.
 *
 * Role: a dungeon stair flight the player climbs; steps and two masonry cheeks read at 128 px.
 * Kept from the source (assets/stairs.ts): 1.6 x 2.0 x 1.2 m, rises toward -Z, five steps of
 *   0.18 m rise and 0.4 m run, cheeks at |x| 0.5 to 0.8 that step from 0.6 to 1.2 m at z = -0.2,
 *   the moss places, and the body names `mortar`, `cheeks`, `treads`, `moss`.
 * Riven surface: the hewn stones of the Riven dungeon wall, a sloped buttress stone on each
 *   cheek, pale worn flagstones on the steps,
 *   dull olive moss. The grass and the front paving of the mockup are not source parts.
 * Rig/animation: none (static architecture).
 */

const STEP_HALF = 0.52;
const NSTEP = 5;
const RISE = 0.18;
const TREAD = 0.4;
const Z_FRONT = 1.0;
const Z_BACK = -1.0;

// ---------------------------------------------------------------- cheeks
const low = COURSES.slice(0, 2);
const high = COURSES.slice(2);
// Joints per course, along Z.
const CUTS: readonly (readonly number[])[] = [
  [-1.0, -0.38, 0.3, 1.0],
  [-1.0, -0.64, -0.2, 0.4, 1.0],
  [-1.0, -0.56, -0.2],
  [-1.0, -0.2],
];

const cheekStones: Stone[] = [];
const cheekSolids: Sdf[] = [];
let seed = 3;
for (const side of [1, -1] as const) {
  [...low, ...high].forEach(([y0, y1], course) => {
    const cuts = CUTS[course]!;
    for (let i = 0; i < cuts.length - 1; i++) {
      seed++;
      // The run ends stay flush with the source faces.
      const z: Span = [cuts[i]! + (i > 0 ? GAP / 2 : 0), cuts[i + 1]! - (cuts[i + 1]! < 1 ? GAP / 2 : 0)];
      // The bottom course stays flush, so the floor section is the source footprint.
      const jut = course > 0 && noise.random(seed, 7, 2) > 0.5 ? 0.024 : 0;
      const x: Span = side > 0 ? [0.5, 0.8 - jut] : [-0.8 + jut, -0.5];
      // Only an exposed top keeps the full course height; a covered one leaves a whole joint.
      const top = course === 3 || (course === 1 && cuts[i]! >= -0.2);
      const stone: Stone = {
        x,
        y: [y0 === 0 ? -0.012 : y0 + GAP / 2, top ? y1 : y1 - GAP / 2],
        z,
        tone: toneOf(seed + 2),
      };
      cheekStones.push(stone);
      cheekSolids.push(hewnStone(stone, seed, 2, (_x, y) => y > 0.09));
    }
  });
}
// A sloped buttress stone on each low cheek leans against the high one.
const WEDGE_FOOT = 0.17;
const WEDGE_HEAD = 0.95;
for (const side of [1, -1] as const) {
  const z0 = -0.2 + GAP / 2;
  const y0 = 0.6 + GAP / 4;
  // Profile X is -Z after the turn.
  const shape = profile.polygon([
    [-z0, y0],
    [-WEDGE_FOOT, y0],
    [-WEDGE_FOOT, y0 + 0.07],
    [-z0 - 0.07, WEDGE_HEAD],
    [-z0, WEDGE_HEAD],
  ]);
  cheekSolids.push(sdf.extrude(shape, 0.28, 0.016).rotateY(90).at(side * 0.65, 0, 0));
  const x: Span = side > 0 ? [0.51, 0.79] : [-0.79, -0.51];
  cheekStones.push({ x, y: [y0, WEDGE_HEAD], z: [z0, WEDGE_FOOT], tone: toneOf(side + 6) });
}
const cheekSolid = roughen(sdf.union(...cheekSolids)).intersect(sdf.halfSpace([0, -1, 0], 0));
const cheekTopAt = (_x: number, z: number): number => {
  if (z < -0.2) return 1.2;
  if (z > WEDGE_FOOT) return 0.6;
  return Math.min(WEDGE_HEAD, WEDGE_HEAD - ((z + 0.12) / 0.29) * 0.28);
};

// ---------------------------------------------------------------- treads
// Flagstone joints per step, along X, and the back face of the flight.
const FLAGS: readonly (readonly number[])[] = [
  [-0.52, -0.1, 0.52],
  [-0.52, 0.16, 0.52],
  [-0.52, -0.2, 0.52],
  [-0.52, 0.08, 0.52],
  [-0.52, -0.04, 0.52],
];

const flagStones: Stone[] = [];
const flagSolids: Sdf[] = [];
FLAGS.forEach((cuts, step) => {
  const h = (step + 1) * RISE;
  const zBack = Z_FRONT - (step + 1) * TREAD;
  const zFront = Z_FRONT - step * TREAD;
  for (let i = 0; i < cuts.length - 1; i++) {
    seed++;
    // The nosing is uneven; the first step keeps the source front face.
    const nose = step === 0 ? 0 : (noise.random(seed, 4, 9) - 0.6) * 0.035;
    const stone: Stone = {
      x: [cuts[i]! + (i > 0 ? GAP / 2 : 0), cuts[i + 1]! - (i + 2 < cuts.length ? GAP / 2 : 0)],
      y: [step === 0 ? -0.012 : h - RISE - 0.016, h],
      z: [step === NSTEP - 1 ? Z_BACK : zBack - 0.08, zFront + nose],
      tone: toneOf(seed),
    };
    flagStones.push(stone);
    flagSolids.push(
      hewnStone(stone, seed, 2, (x, y, z) => y > h - 0.02 && z > zBack + 0.08 && Math.abs(x) < 0.46, [0.06, 0.05]),
    );
  }
});
// The back of the flight is a short piece of wall under the top step.
const BACK: readonly (readonly [Span, readonly number[]])[] = [
  [[-0.012, 0.33 - GAP / 2], [-0.52, 0.04, 0.52]],
  [[0.33 + GAP / 2, 0.68], [-0.52, -0.18, 0.52]],
];
for (const [y, cuts] of BACK) {
  for (let i = 0; i < cuts.length - 1; i++) {
    seed++;
    const stone: Stone = {
      x: [cuts[i]! + (i > 0 ? GAP / 2 : 0), cuts[i + 1]! - (i + 2 < cuts.length ? GAP / 2 : 0)],
      y,
      z: [Z_BACK, Z_BACK + 0.09],
      tone: toneOf(seed),
    };
    flagStones.push(stone);
    flagSolids.push(sdf.box([stone.x[1] - stone.x[0], y[1] - y[0], 0.09], 0.012).at((stone.x[0] + stone.x[1]) / 2, (y[0] + y[1]) / 2, Z_BACK + 0.045));
  }
}
// A recessed core under the stones closes the joints. Its hidden faces stay off round numbers:
// a face on a grid plane inside another stone reads as zero and leaves a sheet in the mesh.
const core = sdf.union(
  ...Array.from({ length: NSTEP }, (_, step) => {
    const h = (step + 1) * RISE - 0.0317;
    const z1 = Z_FRONT - step * TREAD - 0.0533;
    const z0 = Math.max(Z_BACK + 0.0437, z1 - TREAD - 0.0211);
    return sdf.box([STEP_HALF * 2 - 0.0527, h, z1 - z0]).at(0, h / 2, (z0 + z1) / 2);
  }),
);
const treadSolid = sdf.union(core, ...flagSolids).intersect(sdf.halfSpace([0, -1, 0], 0));

const WORN = STONE_LIGHT;
const BONE = rgb('#9a917f');
const treadPaint = (x: number, y: number, z: number): Rgb => {
  const [stone, d] = stoneAt(flagStones, x, y, z);
  const joint = mixRgb(JOINT, MOSS_DARK, smoothstep(0.0, 0.3, noise.fbm(x * 8, y * 8, z * 8, 3, 6)) * 0.6);
  let c = mixRgb(mixRgb(stone.tone, WORN, 0.35), BONE, 0.55);
  const broad = noise.fbm(x * 7, y * 7, z * 7, 2, 14);
  c = mixRgb(c, STONE, smoothstep(-0.05, 0.45, broad) * 0.55);
  c = mixRgb(c, STONE_DARK, smoothstep(0.05, 0.45, -broad) * 0.35);
  // Pale walking surfaces, worn most in the middle of the flight.
  const surface = smoothstep(stone.y[1] - 0.035, stone.y[1] - 0.003, y);
  c = mixRgb(c, EDGE, surface * (0.5 + 0.3 * smoothstep(0.45, 0.1, Math.abs(x))));
  c = mixRgb(c, EDGE, rim(stone, x, y, z) * surface * 0.5);
  // Shade under each nosing and against the cheeks.
  c = mixRgb(c, STONE_DARK, (1 - surface) * 0.55 * smoothstep(Z_BACK + 0.08, Z_BACK + 0.18, z));
  c = mixRgb(c, STONE_DARK, smoothstep(0.4, 0.5, Math.abs(x)) * 0.45);
  c = mixRgb(c, EDGE, smoothstep(-0.7, 0.7, noise.noise3(x * 17, y * 17, z * 17, 9)) * 0.12);
  const m = noise.fbm(x * 9, y * 9, z * 9, 3, 33);
  c = mixRgb(c, MOSS, smoothstep(0.05, 0.4, m) * smoothstep(0.4, 0.05, y) * 0.6);
  // Moss grows in the crease at the back of each step.
  const run = (Z_FRONT - z) / TREAD;
  const back = run - Math.floor(run);
  // The ramp falls again before the next step, so the paint has no hard edge.
  const crease = smoothstep(0.72, 0.9, back) * smoothstep(1.0, 0.94, back) * surface;
  c = mixRgb(c, MOSS, crease * smoothstep(-0.35, 0.1, noise.fbm(x * 11, y * 11, z * 11, 2, 44)) * 0.9);
  return mixRgb(c, joint, smoothstep(0.0, 0.028, d));
};

// ---------------------------------------------------------------- moss (source places)
const CLUMPS: readonly (readonly [number, number, number])[] = [
  [0.82, 0.72, 0.09],
  [0.83, 0.16, 0.075],
  [0.82, -0.4, 0.08],
  [-0.82, 0.6, 0.085],
  [-0.83, -0.02, 0.07],
  [-0.82, -0.74, 0.08],
  [0.34, Z_FRONT + 0.015, 0.06],
  [-0.4, Z_FRONT + 0.01, 0.065],
];
const moss = sdf
  .union(...CLUMPS.map(([x, z, r], i) => tuft(x, z, r, r * 0.85, i + 2)))
  .intersect(sdf.halfSpace([0, -1, 0], 0));

export default defineAsset({
  name: 'stairs',
  description:
    'Riven Lands dungeon stairs: five worn flagstone steps between two cheeks of hewn, chipped stone, with dull moss at the foot.',
  reference: 'packs/riven-lands/mockups/game-set/stairs.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    // The joint bed sits inside the cheek stones and shows only through the joints.
    const plate = (y1: number, z0: number, z1: number): Sdf =>
      sdf.box([0.244, y1, z1 - z0], 0.008).at(0.6443, y1 / 2, (z0 + z1) / 2);
    const bed = sdf.union(plate(0.5713, -0.9707, 0.9703), plate(1.1617, -0.9621, -0.2317));
    k.body('mortar', sdf.union(bed, bed.mirror('x', 0)), {
      color: BED,
      roughness: 0.95,
      metalness: 0,
      detail: 0.02,
      maxError: 0.012,
      maxTriangles: 80,
    });

    k.body('cheeks', cheekSolid.paintFn(dressedPaint(cheekStones, cheekTopAt)), {
      color: STONE,
      roughness: 0.93,
      metalness: 0,
      detail: 0.01,
      maxError: 0.0035,
      maxTriangles: 1750,
      textureDensity: 1.6,
      bump: stoneBump,
    });

    k.body('treads', treadSolid.paintFn(treadPaint), {
      color: STONE_LIGHT,
      roughness: 0.92,
      metalness: 0,
      detail: 0.01,
      maxError: 0.0035,
      maxTriangles: 1350,
      textureDensity: 1.8,
      bump: stoneBump,
    });

    k.body('moss', moss.paintFn(mossPaint), {
      color: MOSS,
      roughness: 0.96,
      metalness: 0,
      detail: 0.01,
      maxError: 0.01,
      maxTriangles: 360,
      textureDensity: 0.6,
      bump: mossBump,
    });
  },
});
