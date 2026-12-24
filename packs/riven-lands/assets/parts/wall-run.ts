import { mixRgb, noise, sdf, type Rgb, type Sdf } from '../../../../src/index.js';
import {
  COURSES,
  BED,
  EDGE,
  GAP,
  MOSS_LIGHT,
  STONE_WARM,
  dressedPaint,
  hewnStone,
  mossPaint,
  smoothstep,
  toneOf,
  type Span,
  type Stone,
} from './hewn-stone.js';

/**
 * One course of a 0.4 m thick dungeon wall run along X or Z. A stone that reaches a tiling end
 * (run coordinate -1 or 1) stays flush and unbroken there, so that two pieces meet.
 */

export const THICK = 0.4;
export const WALL_H = 1.2;

/** Extra joints of a cap row: each long run splits once, at another place in the other row. */
const capCuts = (cuts: readonly number[], row: number): number[] =>
  cuts.flatMap((a, i) => {
    const b = cuts[i + 1];
    if (b === undefined || b - a <= 0.49) return [a];
    return [a, (a + b) / 2 + (row === 0 ? -0.045 : 0.05)];
  });

export const runStones = (
  axis: 'x' | 'z',
  centre: number,
  course: number,
  cuts: readonly number[],
  seed: number,
): { stones: Stone[]; solids: Sdf[] } => {
  const [y0, y1] = COURSES[course]!;
  const stones: Stone[] = [];
  const solids: Sdf[] = [];
  const cap = y1 >= WALL_H;
  // The cap course is two rows of small stones; the other courses are one stone thick.
  const rows: readonly (readonly [number, number])[] = cap
    ? [
        [centre - THICK / 2, centre - GAP / 2],
        [centre + GAP / 2, centre + THICK / 2],
      ]
    : [[centre - THICK / 2, centre + THICK / 2]];
  rows.forEach(([near, far], row) => {
    const joints = cap ? capCuts(cuts, row) : cuts;
    for (let i = 0; i < joints.length - 1; i++) {
      const id = seed + course * 11 + i + row * 37;
      const a = joints[i]!;
      const b = joints[i + 1]!;
      const run: Span = [a + (a > -1 ? GAP / 2 : 0), b - (b < 1 ? GAP / 2 : 0)];
      const ends = a <= -1 || b >= 1;
      // The bottom course and the end stones stay flush with the source faces.
      const jut = (n: number): number => (ends || course === 0 || cap ? 0 : noise.random(id, n, 2) > 0.6 ? 0.022 : 0);
      const depth: Span = [near + jut(5), far - jut(7)];
      // Inner cap stones sit a little low, so the top line is broken.
      const sink = cap && !ends ? 0.028 * noise.random(id, 9, 3) : 0;
      const stone: Stone = {
        x: axis === 'x' ? run : depth,
        y: [y0 === 0 ? -0.012 : y0 + GAP / 2, cap ? y1 - sink : y1 - GAP / 2],
        z: axis === 'x' ? depth : run,
        tone: toneOf(id + 2),
      };
      stones.push(stone);
      solids.push(
        hewnStone(stone, id, cap ? 1 : 2, (x, y, z) => y > 0.09 && Math.abs(axis === 'x' ? x : z) < 0.9),
      );
    }
  });
  return { stones, solids };
};

/** The dark dungeon stone of the walls, the same as the stair cheeks, with a pale worn top. */
export const masonryPaint = (stones: readonly Stone[]): ((x: number, y: number, z: number) => Rgb) => {
  const base = dressedPaint(stones, () => WALL_H);
  return (x, y, z) => {
    let c = base(x, y, z);
    // The whole cap course is worn pale, as the light from above reads on a tile.
    c = mixRgb(c, EDGE, smoothstep(COURSES[3]![0] - 0.01, COURSES[3]![0] + 0.04, y) * 0.3);
    return mixRgb(c, EDGE, smoothstep(WALL_H - 0.06, WALL_H - 0.01, y) * 0.5);
  };
};

export const wallMossPaint = (x: number, y: number, z: number): Rgb => mixRgb(mossPaint(x, y, z), MOSS_LIGHT, 0.45);

/** The joint bed: dark mortar, with moss caught in the top joints. */
export const bedPaint = (x: number, y: number, z: number): Rgb => {
  const m = noise.fbm(x * 6, y * 6, z * 6, 2, 71);
  return mixRgb(mixRgb(BED, STONE_WARM, 0.45), MOSS_LIGHT, smoothstep(-0.05, 0.2, m) * smoothstep(WALL_H - 0.12, WALL_H - 0.05, y));
};

/** The recessed joint bed of a run, inside the stones. */
export const runBed = (axis: 'x' | 'z', centre: number, from: number, to: number): Sdf => {
  const len = to - from;
  const h = WALL_H - 0.0353;
  const d = THICK - 0.0637;
  return axis === 'x'
    ? sdf.box([len, h, d], 0.008).at((from + to) / 2, h / 2, centre)
    : sdf.box([d, h, len], 0.008).at(centre, h / 2, (from + to) / 2);
};
