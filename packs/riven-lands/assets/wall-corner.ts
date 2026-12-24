import { defineAsset, noise, sdf, type Sdf } from '../../../src/index.js';
import {
  BED,
  MOSS,
  STONE,
  mossBump,
  roughen,
  stoneBump,
  tuft,
  type Stone,
} from './parts/hewn-stone.js';
import { bedPaint, masonryPaint, runBed, runStones, wallMossPaint } from './parts/wall-run.js';

/**
 * Design note - Riven Lands wall corner, from mockups/game-set/wall-corner.jpg.
 *
 * Role: modular dungeon masonry; a two-run L corner that tiles with the Riven wall.
 * Kept from the source (assets/wall-corner.ts): two 2 m runs on a 0.4 m footprint, the runs at
 *   x = 0.8 and z = 0.8, 1.2 m tall, the moss places, and the body names `joint-bed`,
 *   `blocks`, `moss`.
 * Riven surface: the hewn stones of the Riven wall in the same courses and cap, with
 *   interlocked quoin stones at the corner and dull olive moss. The grass of the mockup is not a source part.
 * Rig/animation: none (static architecture).
 */

const LEG = 0.8;
// Joints per course. A run that passes through the corner ends at 1; the other one ends at 0.6.
const COURSE_CUTS: readonly (readonly number[])[] = [
  [-1, -0.28],
  [-1, -0.6, 0.06],
  [-1, -0.14],
  [-1, -0.52, 0.1],
];
const stones: Stone[] = [];
const solids: Sdf[] = [];
COURSE_CUTS.forEach((cuts, course) => {
  const through = course % 2 === 0 ? 'x' : 'z';
  for (const axis of ['x', 'z'] as const) {
    // The run that stops short ends a whole joint before the quoin stone.
    const end = axis === through ? [0.6, 1] : [0.589];
    const run = runStones(axis, LEG, course, [...cuts, ...end], axis === 'x' ? 101 : 211);
    stones.push(...run.stones);
    solids.push(...run.solids);
  }
});
const blocks = roughen(sdf.union(...solids)).intersect(sdf.halfSpace([0, -1, 0], 0));

// ---------------------------------------------------------------- moss (source places)
const mossClumps = (): Sdf => {
  const clumps: Sdf[] = [];
  let seed = 0;
  const rnd = (): number => noise.random(seed++, 7, 3);
  for (const [fi, face] of [1.0, 0.6].entries()) {
    const xs = fi === 0 ? [-0.86, -0.42, -0.02, 0.37, 0.74] : [-0.72, -0.18, 0.33];
    for (const x of xs) {
      const s = 0.75 + 0.5 * rnd();
      clumps.push(tuft(x + 0.015, face, 0.105 * s, 0.038, seed, 0.085 * s));
    }
  }
  for (const [fi, face] of [1.0, 0.6].entries()) {
    const zs = fi === 0 ? [-0.82, -0.4, 0.0, 0.38, 0.72] : [-0.7, -0.16, 0.34];
    for (const z of zs) {
      const s = 0.75 + 0.5 * rnd();
      clumps.push(tuft(face, z + 0.015, 0.038, 0.105 * s, seed, 0.085 * s));
    }
  }
  return sdf.union(...clumps).intersect(sdf.halfSpace([0, -1, 0], 0));
};

export default defineAsset({
  name: 'wall-corner',
  description:
    'Riven Lands dungeon wall corner: two 2 m runs of hewn, chipped stone in four courses with interlocked quoins and dull moss at the foot.',
  reference: 'packs/riven-lands/mockups/game-set/wall-corner.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    // The beds stop short inside the corner, so they never show through a quoin face.
    const bed = sdf.union(runBed('x', LEG, -0.9937, 0.9637), runBed('z', LEG, -0.9937, 0.9637));
    k.body('joint-bed', bed.paintFn(bedPaint), {
      color: BED,
      roughness: 0.95,
      metalness: 0,
      detail: 0.02,
      maxError: 0.012,
      maxTriangles: 60,
    });

    k.body('blocks', blocks.paintFn(masonryPaint(stones)), {
      color: STONE,
      roughness: 0.93,
      metalness: 0,
      detail: 0.01,
      maxError: 0.0035,
      maxTriangles: 2720,
      textureDensity: 1.5,
      bump: stoneBump,
    });

    k.body('moss', mossClumps().paintFn(wallMossPaint), {
      color: MOSS,
      roughness: 0.96,
      metalness: 0,
      detail: 0.01,
      maxError: 0.01,
      maxTriangles: 320,
      textureDensity: 0.6,
      bump: mossBump,
    });
  },
});
