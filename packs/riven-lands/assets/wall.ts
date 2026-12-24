import { defineAsset, sdf, type Sdf } from '../../../src/index.js';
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
 * Design note - Riven Lands wall, from mockups/game-set/wall.jpg.
 *
 * Role: 2 m modular dungeon wall; reads at 128 px and from the top-down tile camera.
 * Kept from the source (assets/wall.ts): 2.0 x 1.2 x 0.4 m centred on the origin, flat ends at
 *   x = ±1 that tile on a 2 m grid, the moss places, and the body names `blocks`, `grout`, `moss`.
 * Riven surface: hewn, rough-faced stones in three courses under a pale cap of small stones two
 *   deep, with dull olive moss at the foot and in the top joints.
 *   The corner and the stairs use the same stones and course heights. The grass of the mockup
 *   is not a source part.
 * Rig/animation: none (static architecture).
 */

const COURSE_CUTS: readonly (readonly number[])[] = [
  [-1, -0.48, 0.08, 0.6, 1],
  [-1, -0.7, -0.14, 0.38, 1],
  [-1, -0.44, 0.14, 0.64, 1],
  [-1, -0.66, -0.08, 0.5, 1],
];
const stones: Stone[] = [];
const solids: Sdf[] = [];
COURSE_CUTS.forEach((cuts, course) => {
  const run = runStones('x', 0, course, cuts, 307);
  stones.push(...run.stones);
  solids.push(...run.solids);
});
const blocks = roughen(sdf.union(...solids)).intersect(sdf.halfSpace([0, -1, 0], 0));

/** The source moss places: [x, z, half length, height]. */
const CLUMPS: readonly (readonly [number, number, number, number])[] = [
  [-0.66, 0.188, 0.121, 0.05],
  [-0.34, 0.192, 0.083, 0.034],
  [0.02, 0.19, 0.099, 0.04],
  [0.4, 0.192, 0.077, 0.032],
  [0.72, 0.188, 0.094, 0.038],
  [-0.5, -0.188, 0.088, 0.036],
  [0.24, -0.19, 0.094, 0.038],
];
const moss = sdf
  .union(...CLUMPS.map(([x, z, rx, ry], i) => tuft(x, z, rx, 0.03, i + 3, ry * 1.7)))
  .intersect(sdf.halfSpace([0, -1, 0], 0));

export default defineAsset({
  name: 'wall',
  description:
    'Riven Lands dungeon wall segment: four courses of hewn, chipped stone with a pale worn top and dull moss at the foot; 2 m, tiles on a 2 m grid.',
  reference: 'packs/riven-lands/mockups/game-set/wall.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    k.body('blocks', blocks.paintFn(masonryPaint(stones)), {
      color: STONE,
      roughness: 0.93,
      metalness: 0,
      detail: 0.01,
      maxError: 0.0035,
      maxTriangles: 2890,
      textureDensity: 1.5,
      bump: stoneBump,
    });

    k.body('grout', runBed('x', 0, -0.9937, 0.9937).paintFn(bedPaint), {
      color: BED,
      roughness: 0.97,
      metalness: 0,
      detail: 0.02,
      maxError: 0.012,
      maxTriangles: 60,
    });

    k.body('moss', moss.paintFn(wallMossPaint), {
      color: MOSS,
      roughness: 0.98,
      metalness: 0,
      detail: 0.008,
      maxError: 0.008,
      maxTriangles: 450,
      textureDensity: 0.6,
      bump: mossBump,
    });
  },
});
