import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';
import {
  BED,
  COURSES,
  EDGE,
  GAP,
  hewnStone,
  mossPaint,
  STONE_WARM,
  stoneBump,
  toneOf,
  tuft,
  type Stone,
} from './parts/hewn-stone.js';

/**
 * Design note - Riven Lands cell bars, from mockups/game-set/cell-bars.jpg.
 *
 * Role: a 2 m frontage of a dungeon prison cell; tiles visually with the Riven dungeon wall
 *   runs on the 2 m grid.
 * Kept from the source (assets/cell-bars.ts): 2 m frontage with post outer faces flush at
 *   x = ±1.0, posts 0.3 x 0.4 at x = ±0.85, a low curb, seven iron bars at x = -0.6..0.6
 *   (the bar at +0.4 bows outward +Z), bars buried into the curb and ending under the top
 *   member, collar rings where the bars meet the curb, and the body names `stone` and `iron`.
 * Riven surface: the dungeon masonry language of the Riven wall — hewn stones in courses
 *   over a dark joint bed with pale worn caps — plus a stone lintel across the tops of the
 *   posts (the mockup's top member) in place of the source's iron rail, a dark timber sill
 *   board over the curb, worn charcoal iron with rust blooms low down, and dull moss tufts.
 * Rig/animation: none (static architecture).
 */

const IRON = rgb('#4b4b4f');
const IRON_DARK = rgb('#26262a');
const RUST = rgb('#7a4a34');
const RUST_DARK = rgb('#54301f');
const WORN = rgb('#9a8a55');
const TIMBER = rgb('#4e3826');
const TIMBER_DARK = rgb('#33241a');

// Posts: outer faces flush at x = ±1.0 so the piece fills a 2 m frontage.
const POST_W = 0.3;
const POST_D = 0.4;
const POST_X = 0.85;
const CAP_TOP = 1.52;
const WALL_H = COURSES[COURSES.length - 1]![1]; // 1.2

// Curb between the posts; bars bury into it.
const CURB_TOP = 0.28;
const CURB_D = 0.26;
const SILL_TOP = 0.33;

// Bars.
const BAR_R = 0.037;
const BAR_BOT = 0.22;
const BAR_TOP = 1.38;
const BAR_XS = [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6];
const BENT_I = 5;
const BENT_Z = 0.09;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

// ---------------------------------------------------------------- masonry
// Posts, lintel, and curb as courses of hewn stones over a dark joint bed, like the Riven wall.
const stones: Stone[] = [];
const solids: Sdf[] = [];

/** One stone of a stack, with the course joints and the jutting face of a free stone. */
const stackStone = (
  x: readonly [number, number],
  y: readonly [number, number],
  z: readonly [number, number],
  id: number,
  chips: number,
): void => {
  const stone: Stone = { x, y, z, tone: toneOf(id + 2) };
  stones.push(stone);
  solids.push(
    hewnStone(stone, id, chips, (px, py, pz) => {
      // Keep the tiling outer ends (x = ±1.0) and the floor section exact.
      if (Math.abs(px) > 0.97 || py < 0.09) return false;
      // Keep faces that meet another member flush.
      if (py > 1.44 && Math.abs(px) > 0.62) return false;
      return true;
    }),
  );
};

// Two posts: each course is one stone across the 0.3 m width; the two middle courses split
// into front and back rows so the stack reads as pillow stones from every side.
for (const side of [-1, 1] as const) {
  const x: readonly [number, number] = [side * POST_X - POST_W / 2, side * POST_X + POST_W / 2];
  COURSES.forEach(([y0, y1], course) => {
    const ya = y0 === 0 ? -0.012 : y0 + GAP / 2;
    const yb = y1 - GAP / 2;
    const rows: readonly (readonly [number, number])[] =
      course === 1 || course === 2
        ? [
            [-POST_D / 2, -GAP / 2],
            [GAP / 2, POST_D / 2],
          ]
        : [[-POST_D / 2, POST_D / 2]];
    rows.forEach(([z0, z1], row) => {
      const id = 17 + (side + 1) * 3 + course * 11 + row * 37;
      const jut = course === 0 ? 0 : noise.random(id, 5, 2) > 0.55 ? 0.02 : 0;
      stackStone(
        x,
        [ya, yb],
        [z0 + (z0 > -POST_D / 2 + 0.001 ? jut : 0), z1 - (z1 < POST_D / 2 - 0.001 ? jut : 0)],
        id,
        2,
      );
    });
  });
  // Cap slab: two stones side by side, proud of the shaft.
  const capY: readonly [number, number] = [WALL_H + GAP / 2, CAP_TOP - GAP / 2];
  stackStone([side * POST_X - 0.2, side * POST_X], capY, [-0.25, 0.25], 91 + side, 2);
  stackStone([side * POST_X, side * POST_X + 0.2], capY, [-0.25, 0.25], 93 + side, 2);
}

// Lintel: two rows of two stones across the opening, under the cap tops.
{
  const y: readonly [number, number] = [WALL_H + GAP / 2, CAP_TOP - GAP / 2];
  const rows: readonly (readonly [number, number])[] = [
    [-0.17, -GAP / 2],
    [GAP / 2, 0.17],
  ];
  rows.forEach(([z0, z1], row) => {
    stackStone([-POST_X + POST_W / 2, -0.03], y, [z0, z1], 131 + row, 1);
    stackStone([0.03, POST_X - POST_W / 2], y, [z0, z1], 137 + row, 1);
  });
}

// Curb: two stones along its length, one row deep.
{
  const y: readonly [number, number] = [-0.012, CURB_TOP - GAP / 2];
  stackStone([-0.75, -0.04], y, [-CURB_D / 2, CURB_D / 2], 151, 2);
  stackStone([0.04, 0.75], y, [-CURB_D / 2, CURB_D / 2], 157, 2);
}

const masonry = sdf.union(...solids).intersect(sdf.halfSpace([0, -1, 0], 0));

/** The joint bed behind the stones: dark mortar that shows in every gap. */
const bed = sdf.union(
  sdf.box([POST_W - 0.06, CAP_TOP - 0.1, POST_D - 0.06], 0.008).at(-POST_X, (CAP_TOP - 0.1) / 2 + 0.05, 0),
  sdf.box([POST_W - 0.06, CAP_TOP - 0.1, POST_D - 0.06], 0.008).at(POST_X, (CAP_TOP - 0.1) / 2 + 0.05, 0),
  sdf.box([POST_X * 2 - POST_W - 0.06, CAP_TOP - WALL_H - 0.04, 0.28], 0.008).at(0, (CAP_TOP + WALL_H) / 2, 0),
  sdf.box([1.44, CURB_TOP - 0.04, CURB_D - 0.06], 0.008).at(0, CURB_TOP / 2 + 0.01, 0),
);

const bedPaint = (x: number, y: number, z: number): Rgb => {
  const m = noise.fbm(x * 6, y * 6, z * 6, 2, 71);
  return mixRgb(mixRgb(BED, STONE_WARM, 0.45), rgb('#62693a'), clamp01(m * 2) * clamp01((0.2 - y) / 0.2) * 0.5);
};

// The dressed dungeon stone paint: per-stone tone, chipped arrises, moss at the foot, pale top.
const masonryPaint = (x: number, y: number, z: number): Rgb => {
  let best = stones[0]!;
  let bestD = Infinity;
  for (const s of stones) {
    const d = Math.max(s.x[0] - x, x - s.x[1], s.y[0] - y, y - s.y[1], s.z[0] - z, z - s.z[1]);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  const stone = best;
  const broad = noise.fbm(x * 6, y * 5, z * 6, 2, 4);
  let c = mixRgb(stone.tone, rgb('#323339'), clamp01(broad * 0.5 + 0.2) * 0.45);
  c = mixRgb(c, rgb('#737069'), clamp01(-broad) * 0.35);
  // The cell mockup reads cooler than the wall: pull the masonry toward slate blue.
  c = mixRgb(c, rgb('#4a5560'), 0.22);
  // Pale worn top faces, strongest on the caps and lintel.
  c = mixRgb(c, EDGE, clamp01((y - (CAP_TOP - 0.12)) / 0.12) * 0.55);
  // Each stone darkens toward its foot so the courses separate.
  c = mixRgb(c, rgb('#323339'), clamp01((stone.y[0] + 0.14 - y) / 0.14) * 0.3);
  // Moss climbs the foot of the posts and curb.
  const m = noise.fbm(x * 4.5, y * 6, z * 4.5, 2, 37);
  c = mixRgb(c, rgb('#4c5531'), clamp01(m) * clamp01((0.3 - y) / 0.26) * 0.7);
  return c;
};

export default defineAsset({
  name: 'cell-bars',
  description:
    'Riven Lands dungeon cell frontage: seven worn iron bars (one bowed outward) between a stone curb, a stone lintel, and two stacked hewn-stone posts with pale caps; 2 m wide, tiles on the dungeon grid.',
  reference: 'packs/riven-lands/mockups/game-set/cell-bars.jpg',
  detail: 0.012,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ masonry
    k.body('stones', masonry.paintFn(masonryPaint), {
      color: '#54545a',
      roughness: 0.9,
      metalness: 0,
      detail: 0.012,
      maxError: 0.0025,
      maxTriangles: 3000,
      paintWeight: 1,
      bump: stoneBump,
    });

    k.body('joint-bed', bed.paintFn(bedPaint), {
      color: BED,
      roughness: 0.95,
      metalness: 0,
      detail: 0.014,
      maxTriangles: 300,
    });

    // ------------------------------------------------------------------ timber sill
    const sill = sdf.box([1.56, SILL_TOP - CURB_TOP, 0.2], 0.012).at(0, (SILL_TOP + CURB_TOP) / 2, 0.01);
    k.body(
      'sill',
      sill.paintFn((x, y, z) => {
        const grain = noise.fbm(x * 40, y * 6, z * 40, 3, 17);
        let c = mixRgb(TIMBER, TIMBER_DARK, 0.3 + 0.4 * Math.max(0, -grain));
        c = mixRgb(c, rgb('#6a4f38'), Math.max(0, grain) * 0.3);
        // Peg heads at the ends, like the mockup's bolts.
        for (const px of [-0.68, 0.68]) {
          const d = Math.hypot(x - px, y - (SILL_TOP + CURB_TOP) / 2);
          if (d < 0.02) c = mixRgb(c, TIMBER_DARK, 1 - Math.min(1, d / 0.02));
        }
        return c;
      }),
      { color: TIMBER, roughness: 0.85, metalness: 0, detail: 0.008, maxTriangles: 200, textureDensity: 1.2 },
    );

    // ------------------------------------------------------------------ iron
    const bars = BAR_XS.map((x, i) => {
      if (i === BENT_I) {
        const mid = (BAR_BOT + BAR_TOP) / 2;
        return sdf.chain(
          [
            [x, BAR_BOT, 0, BAR_R],
            [x, mid - 0.3, BENT_Z * 0.55, BAR_R],
            [x, mid, BENT_Z, BAR_R],
            [x, mid + 0.3, BENT_Z * 0.55, BAR_R],
            [x, BAR_TOP, 0, BAR_R],
          ],
          0.03,
        );
      }
      return sdf.capsule([x, BAR_BOT, 0], [x, BAR_TOP, 0], BAR_R);
    });
    const collars = BAR_XS.map((x, i) =>
      sdf.torus(BAR_R + 0.008, 0.014).rotateX(90).at(x, SILL_TOP + 0.005, i === BENT_I ? BENT_Z * 0.12 : 0),
    );
    const ironGeo = sdf.union(...bars, ...collars);

    const ironPaint = (x: number, y: number, z: number, base: Rgb): Rgb => {
      const patch = noise.fbm(x * 9, y * 9, z * 9, 3, 12);
      let c = mixRgb(base, IRON_DARK, 0.3 + 0.4 * Math.max(0, -patch));
      // Rust blooms: broad warm patches plus fine speckle, stronger low down.
      const low = clamp01((0.9 - y) / 0.9);
      const rustAmt = clamp01((patch - 0.05) * 1.8) * (0.35 + 0.65 * low);
      c = mixRgb(c, RUST_DARK, rustAmt * 0.6);
      const speck = noise.fbm(x * 30 + 7, y * 30, z * 30, 2, 6);
      c = mixRgb(c, RUST, rustAmt * clamp01(0.3 + speck) * 0.7);
      // Worn crown where the bars meet the lintel.
      c = mixRgb(c, WORN, clamp01((y - 1.28) / 0.12) * 0.2);
      return c;
    };

    k.body('iron', ironGeo.paintFn(ironPaint), {
      color: IRON,
      roughness: 0.55,
      metalness: 0.75,
      detail: 0.009,
      maxTriangles: 1500,
      paintWeight: 1,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 40, y * 40, z * 40, 2, 8),
    });

    // ------------------------------------------------------------------ moss
    const moss = sdf
      .union(tuft(-0.62, 0.16, 0.2, 0.11, 5), tuft(0.58, 0.14, 0.18, 0.1, 9), tuft(-0.2, -0.16, 0.16, 0.09, 13))
      .intersect(sdf.halfSpace([0, -1, 0], 0));
    k.body('moss', moss.paintFn(mossPaint), {
      color: '#4c5531',
      roughness: 0.95,
      metalness: 0,
      detail: 0.01,
      maxTriangles: 400,
    });
  },
});
