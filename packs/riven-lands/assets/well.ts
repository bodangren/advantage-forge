import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';
import {
  EDGE,
  JOINT,
  MOSS,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  STONE_WARM,
  clamp01,
  smoothstep,
  toneOf,
} from './parts/hewn-stone.js';

/**
 * Design note - Riven Lands well, from mockups/game-set/well.jpg.
 *
 * Role: hamlet landmark; must read at 128 px as a stone well under a small dark roof.
 * Kept from the source (assets/well.ts): the ring profile (1.44 m across, 0.78 m), the water
 *   level, two posts at x = ±0.6, the tie beam, the ridge along X at 2.65 m, the roof size, the
 *   windlass axle at 1.56 m, the crank at +X, the rope, the bucket place, and all body names.
 * Riven surface: coursed fieldstone with a jointed coping, weathered dark timber with tapered
 *   post feet, square braces and gable boards, dark slate with ragged courses, black iron. The paving and grass of the
 *   mockup are not source parts.
 * Rig/animation: none.
 */

const RING_TOP = 0.78;
const EAVE = 2.0;
const RIDGE = 2.58;
const RUN = 0.92;
const POST_X = 0.6;
const AXLE_Y = 1.56;
const BUCKET_Y = 0.92;
const BUCKET_W = 1.22;

const TIMBER = rgb('#35302c');
const TIMBER_DARK = rgb('#1f1c1a');
const TIMBER_LIFT = rgb('#55504a');
const SLATE = rgb('#34373d');
const SLATE_DARK = rgb('#22242a');
const SLATE_LIGHT = rgb('#4a4f58');
const IRON = rgb('#34343a');
const RUST = rgb('#6a4634');
const ROPE = rgb('#9c875f');
const ROPE_DARK = rgb('#665536');
const STAVE = rgb('#4e3826');
const STAVE_DARK = rgb('#261a12');

/** Weathered timber; the grain runs along the given axis. */
const timber = (axis: 'x' | 'y' | 'z') => (x: number, y: number, z: number): Rgb => {
  const along = axis === 'x' ? x : axis === 'y' ? y : z;
  const a = axis === 'x' ? y : x;
  const b = axis === 'z' ? y : z;
  const grain = noise.noise3(a * 22, along * 2.5, b * 22, 7);
  let c = mixRgb(TIMBER, TIMBER_DARK, smoothstep(-0.2, 0.8, grain) * 0.8);
  c = mixRgb(c, TIMBER_LIFT, smoothstep(-0.2, 0.8, -grain) * 0.7);
  const weather = noise.fbm(x * 4, y * 4, z * 4, 2, 11);
  return mixRgb(c, STONE_WARM, smoothstep(-0.1, 0.5, weather) * 0.2);
};
const timberBump = (x: number, y: number, z: number): number => 0.0025 * noise.fbm(x * 45, y * 8, z * 45, 3, 7);
const ironPaint = (x: number, y: number, z: number): Rgb =>
  mixRgb(IRON, RUST, smoothstep(0.05, 0.35, noise.fbm(x * 18, y * 18, z * 18, 3, 3)) * 0.75);

// ---------------------------------------------------------------- stone ring
const ringProfile = profile.polygon(
  [
    [0.5, 0.04],
    [0.707, 0.0],
    [0.72, 0.025],
    [0.72, 0.08],
    [0.71, 0.66],
    [0.69, RING_TOP],
    [0.52, RING_TOP - 0.02],
    [0.5, 0.6],
  ],
  { smooth: false },
);
// Courses of the wall under the coping, and the stones per course.
const COURSES: readonly (readonly [number, number, number, number])[] = [
  // y0, y1, stones, phase (turns)
  [0, 0.24, 11, 0],
  [0.24, 0.46, 10, 0.045],
  [0.46, 0.67, 11, 0.02],
  [0.67, RING_TOP + 0.02, 14, 0.035],
];
const turnOf = (x: number, z: number): number => Math.atan2(x, z) / (Math.PI * 2);
const courseAt = (y: number): number => (y < 0.24 ? 0 : y < 0.46 ? 1 : y < 0.67 ? 2 : 3);
/** Index of a stone in its course, and the arc distance to its nearest joint. */
const stoneIndex = (x: number, y: number, z: number): [number, number] => {
  const [, , count, phase] = COURSES[courseAt(y)]!;
  const jitter = (i: number): number => (noise.random(i, count, 8) - 0.5) * 0.3;
  const s = ((turnOf(x, z) - phase + 2) % 1) * count;
  let index = 0;
  let near = Infinity;
  for (let i = 0; i <= count; i++) {
    const edge = i === count ? count + jitter(0) : i + jitter(i);
    if (s >= edge) index = i % count;
    near = Math.min(near, Math.abs(s - edge));
  }
  if (s < jitter(0)) index = count - 1;
  return [index, (near / count) * Math.PI * 2 * Math.max(0.5, Math.hypot(x, z))];
};

const verticalJoints: Sdf[] = COURSES.flatMap(([y0, y1, count, phase], course) =>
  Array.from({ length: count }, (_, i) => {
    const turn = phase + (i + (noise.random(i, count, 8) - 0.5) * 0.3) / count;
    const box =
      course === 3
        ? sdf.box([0.023, 0.05, 0.3]).at(0, RING_TOP, 0.62)
        : sdf.box([0.022, y1 - y0, 0.09]).at(0, (y0 + y1) / 2, 0.73);
    return box.rotateY(turn * 360);
  }),
);
/** A groove around the outer face between two courses. */
const bedJoint = (y: number, h: number): Sdf =>
  sdf.cylinder(0.9, h).subtract(sdf.cylinder(0.692, h + 0.1)).at(0, y, 0);
const ringSolid = sdf
  .revolve(ringProfile)
  .displace(0.009, (x, y, z) => smoothstep(0.02, 0.07, y) * noise.fbm(x * 9, y * 9, z * 9, 2, 17))
  .subtract(...verticalJoints, bedJoint(0.24, 0.024), bedJoint(0.46, 0.024), bedJoint(0.665, 0.03))
  .intersect(sdf.halfSpace([0, -1, 0], 0));

const ringPaint = (x: number, y: number, z: number): Rgb => {
  const r = Math.hypot(x, z);
  const course = courseAt(y);
  const [index, arc] = stoneIndex(x, y, z);
  let c = mixRgb(toneOf(course * 31 + index + 5), STONE_DARK, 0.3);
  if (noise.random(index, course, 19) > 0.7) c = mixRgb(c, rgb('#8b8371'), 0.3);
  const broad = noise.fbm(x * 8, y * 8, z * 8, 2, 4);
  c = mixRgb(c, STONE_DARK, smoothstep(-0.05, 0.45, broad) * 0.45);
  c = mixRgb(c, EDGE, smoothstep(-0.7, 0.7, noise.noise3(x * 17, y * 17, z * 17, 9)) * 0.14);
  const bed = Math.min(Math.abs(y - 0.24), Math.abs(y - 0.46), Math.abs(y - 0.665));
  // Pale broken arrises beside each joint and along the rim of the coping.
  c = mixRgb(c, EDGE, Math.max(smoothstep(0.055, 0.015, bed), smoothstep(0.055, 0.015, arc)) * 0.3);
  c = mixRgb(c, EDGE, smoothstep(RING_TOP - 0.05, RING_TOP - 0.008, y) * 0.45);
  const outer = smoothstep(0.64, 0.69, r);
  const groove = Math.max(
    smoothstep(0.028, 0.006, bed) * outer,
    smoothstep(0.026, 0.004, arc) * Math.max(outer, course === 3 ? 1 : 0),
  );
  c = mixRgb(c, JOINT, groove * 0.8);
  c = mixRgb(c, STONE_DARK, smoothstep(0.24, 0.0, y) * 0.45);
  const m = noise.fbm(x * 5, y * 7, z * 5, 3, 29);
  const north = smoothstep(0.0, 0.3, -z) * 0.1;
  c = mixRgb(c, MOSS, smoothstep(0.0, 0.34, m) * smoothstep(0.34, 0.03, y - north) * 0.8);
  // The inner wall below the rim is dark and damp, so the opening reads deep.
  const inside = smoothstep(0.545, 0.515, r) * smoothstep(0.7, 0.62, y);
  return mixRgb(c, mixRgb(STONE_DARK, JOINT, smoothstep(0.66, 0.54, y)), inside);
};
const ringBump = (x: number, y: number, z: number): number =>
  0.0045 * noise.fbm(x * 16, y * 16, z * 16, 3, 21) + 0.0009 * noise.noise3(x * 75, y * 75, z * 75, 7);

// ---------------------------------------------------------------- slate roof
const APEX = RIDGE + 0.05;
const SLOPE = Math.atan2(APEX - (EAVE - 0.14), RUN + 0.02);
const SLOPE_DEG = (SLOPE * 180) / Math.PI;
const SLOPE_LEN = (RUN + 0.02) / Math.cos(SLOPE);
const HALF_ROOF = 0.95;
const ROWS = 7;
const ROW = SLOPE_LEN / ROWS;
const SLATE_W = 0.172;
const jointX = (row: number, i: number): number =>
  -HALF_ROOF + (i + (row % 2) * 0.5 + (noise.random(row, i, 11) - 0.5) * 0.3) * SLATE_W;

/** A point `v` down the slope and `lift` out of it, as [distance from the ridge, height]. */
const onSlope = (v: number, lift: number): [number, number] => [
  v * Math.cos(SLOPE) + lift * Math.sin(SLOPE),
  APEX - 0.012 - v * Math.sin(SLOPE) + lift * Math.cos(SLOPE),
];
// One solid stepped section: each course of slates rises toward its lower edge. Overlapping
// plates would leave gaps thinner than a mesh cell.
const courses = Array.from({ length: ROWS }, (_, row) => [
  onSlope(row * ROW + (row === 0 ? 0 : 0.004), 0),
  onSlope((row + 1) * ROW, 0.026),
]).flat();
const roofSection = sdf
  .extrude(
    profile.polygon([
      [0, APEX - 0.004],
      ...courses,
      [RUN, EAVE - 0.24],
      [0, RIDGE - 0.09],
      [-RUN, EAVE - 0.24],
      ...[...courses].reverse().map(([z, y]): [number, number] => [-z, y]),
    ]),
    HALF_ROOF * 2,
    0.006,
  )
  .rotateY(90);
/** A cut on one slope; `length` runs down the slope and `depth` across it. */
const roofCut = (x: number, v: number, lift: number, side: 1 | -1, w: number, length: number, depth: number): Sdf => {
  const [z, y] = onSlope(v, lift);
  return sdf.box([w, length, depth]).rotateX(side * (90 + SLOPE_DEG)).at(x, y, side * z);
};
const slateCuts: Sdf[] = ([1, -1] as const).flatMap((side) =>
  Array.from({ length: ROWS }, (_, row) => row).flatMap((row) =>
    Array.from({ length: 12 }, (_, i) => i).flatMap((i) => {
      const x = jointX(row, i);
      if (x < -HALF_ROOF + 0.05 || x > HALF_ROOF - 0.05) return [];
      const joint = roofCut(x, (row + 0.68) * ROW, 0.018, side, 0.022, ROW * 0.72, 0.038);
      // Some slates are broken short at the lower edge.
      if (noise.random(row * 3 + side, i, 5) < 0.66) return [joint];
      return [joint, roofCut(x + SLATE_W / 2, (row + 1) * ROW, 0.034, side, SLATE_W * 0.8, 0.052, 0.048)];
    }),
  ),
);
const roofSolid = roofSection.subtract(...slateCuts);
const roofPaint = (x: number, y: number, z: number): Rgb => {
  const v = (APEX - y) * Math.sin(SLOPE) + Math.abs(z) * Math.cos(SLOPE);
  const lift = (y - APEX) * Math.cos(SLOPE) + Math.abs(z) * Math.sin(SLOPE);
  // Under the roof: dark planks.
  const planks = mixRgb(TIMBER_DARK, TIMBER, smoothstep(0, 0.3, noise.fbm(x * 30, y * 3, z * 3, 2, 8)));
  const row = Math.max(0, Math.min(ROWS - 1, Math.floor((v - 0.02) / ROW)));
  let i = 0;
  while (i < 14 && x > jointX(row, i + 1)) i++;
  const t = noise.random(row * 2 + (z > 0 ? 1 : 0), i, 23);
  let c = t > 0.66 ? mixRgb(SLATE, SLATE_LIGHT, 0.55) : t > 0.3 ? SLATE : mixRgb(SLATE, SLATE_DARK, 0.7);
  const stain = noise.fbm(x * 5, y * 5, z * 5, 3, 2);
  c = mixRgb(c, STONE_WARM, smoothstep(0.1, 0.4, stain) * 0.4);
  c = mixRgb(c, MOSS, smoothstep(0.16, 0.42, noise.fbm(x * 4, y * 4, z * 4, 4, 31)) * 0.5);
  // The exposed lower edge of each slate is pale, and the slate above shades its top.
  const f = (v - row * ROW) / ROW;
  c = mixRgb(c, SLATE_DARK, smoothstep(0.35, 0.1, f) * 0.6);
  c = mixRgb(c, SLATE_LIGHT, smoothstep(0.82, 1.0, f) * 0.6);
  return mixRgb(c, planks, smoothstep(-0.03, -0.05, lift));
};

// ---------------------------------------------------------------- timber
const post = sdf
  .box([0.14, 1.35, 0.14], 0.014)
  .subtract(sdf.box([0.018, 0.6, 0.03]).at(0.012, 0.2, 0.072), sdf.box([0.018, 0.45, 0.03]).at(-0.02, -0.15, -0.072))
  .rotateZ(1.5)
  .at(POST_X, 0.72 + 1.35 / 2 - 0.06, 0);
/** A heavy square brace in the plane across the well (Z and Y), from the post up to the eave. */
const crossBrace = (side: 1 | -1): Sdf =>
  sdf
    .box([0.07, 0.56, 0.075], 0.012)
    .rotateX(side * 45)
    .at(POST_X, 1.93, side * 0.21);
const brace = sdf
  .box([0.085, 0.54, 0.08], 0.012)
  .rotateZ(42)
  .at(POST_X - 0.19, 1.81, 0);
// The foot of each post flares out against the stone ring, with an iron-dark peg.
const footShape = profile.polygon([
  [POST_X + 0.02, 0],
  [0.9, 0],
  [0.79, 0.8],
  [POST_X + 0.02, 0.86],
]);
const foot = sdf
  .extrude(footShape, 0.22, 0.016)
  .subtract(sdf.box([0.4, 1.0, 0.016]).at(0.92, 0.3, 0.035));
const collar = sdf.box([0.2, 0.075, 0.25], 0.012).at(0.72, 0.83, 0);
const posts = sdf.union(post, brace, crossBrace(1), crossBrace(-1), foot, collar).mirror('x', 0);

const gable = sdf.union(
  sdf.box([0.08, 0.46, 0.09], 0.01).at(0.6, 2.27, 0),
  sdf.box([0.06, 0.07, 1.04], 0.01).at(0.6, 2.16, 0),
);
const tieBeam = sdf.union(sdf.box([1.36, 0.1, 0.12], 0.012).at(0, 2.02, 0), gable.mirror('x', 0));

/** The barge board on one gable slope, along the edge of the slates. */
const barge = (x: number, side: 1 | -1): Sdf =>
  sdf
    .box([0.05, SLOPE_LEN, 0.075], 0.01)
    .at(0, SLOPE_LEN / 2, 0)
    .rotateX(side * (90 + SLOPE_DEG))
    .at(x, APEX - 0.055, 0);
const ridgeCap = sdf.union(
  sdf.capsule([-0.98, RIDGE + 0.02, 0], [0.98, RIDGE + 0.02, 0], 0.05),
  ...([-0.94, 0.94] as const).flatMap((x) => [barge(x, 1), barge(x, -1)]),
);

export default defineAsset({
  name: 'well',
  description:
    'Riven Lands village well: a coursed fieldstone ring with dark water, braced dark timber posts, a steep slate roof, a windlass with an iron crank, rope, and a banded bucket.',
  reference: 'packs/riven-lands/mockups/game-set/well.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    k.body('ring', ringSolid.paintFn(ringPaint), {
      color: STONE,
      roughness: 0.93,
      metalness: 0,
      detail: 0.011,
      maxError: 0.006,
      maxTriangles: 6600,
      textureDensity: 1.4,
      bump: ringBump,
    });

    k.body('water', sdf.cylinder(0.5, 0.04).at(0, 0.52, 0), {
      color: '#111c20',
      roughness: 0.55,
      metalness: 0,
      detail: 0.014,
      maxTriangles: 200,
      textureDensity: 0.4,
      bump: (x, _y, z) => 0.002 * noise.fbm(x * 12, 0, z * 12, 2, 5),
    });

    k.body('posts', posts.paintFn(timber('y')), {
      color: TIMBER,
      roughness: 0.88,
      detail: 0.0075,
      maxTriangles: 2600,
      bump: timberBump,
    });
    k.body('tie-beam', tieBeam.paintFn(timber('x')), {
      color: TIMBER,
      roughness: 0.88,
      detail: 0.008,
      maxTriangles: 700,
      bump: timberBump,
    });

    k.body('roof', roofSolid.paintFn(roofPaint), {
      color: SLATE,
      roughness: 0.82,
      detail: 0.0085,
      maxError: 0.004,
      maxTriangles: 7600,
      textureDensity: 1.2,
      bump: (x, y, z) => 0.0028 * noise.fbm(x * 18, y * 18, z * 18, 3, 6),
    });
    k.body('ridge-cap', ridgeCap.paintFn(timber('x')), {
      color: TIMBER,
      roughness: 0.88,
      detail: 0.008,
      maxTriangles: 800,
      bump: timberBump,
    });

    // ------------------------------------------------------------- windlass, crank, rope
    const windlass = sdf.capsule([-0.72, AXLE_Y, 0], [0.72, AXLE_Y, 0], 0.055);
    const crankArm = sdf.capsule([0.7, AXLE_Y, 0], [0.7, AXLE_Y - 0.15, 0.16], 0.022);
    const grip = sdf.capsule([0.58, AXLE_Y - 0.15, 0.16], [0.84, AXLE_Y - 0.15, 0.16], 0.026);
    k.body(
      'windlass',
      sdf.union(windlass.paintFn(timber('x')), crankArm.paintFn(ironPaint), grip.paintFn(ironPaint)),
      { color: TIMBER, roughness: 0.75, detail: 0.006, maxTriangles: 800, bump: timberBump },
    );
    const collar = (x: number): Sdf => sdf.cylinder(0.072, 0.035).rotateZ(90).at(x, AXLE_Y, 0);
    k.body('crank-pin', sdf.union(collar(0.68), collar(-0.68), collar(0.24), collar(-0.24)).paintFn(ironPaint), {
      color: IRON,
      roughness: 0.55,
      metalness: 0.75,
      detail: 0.005,
      maxTriangles: 500,
    });

    const coil = sdf.union(
      ...Array.from({ length: 9 }, (_, i) =>
        sdf.torus(0.059, 0.017).rotateZ(90 + (i % 2) * 6).at(-0.128 + i * 0.032, AXLE_Y, 0),
      ),
    );
    const drop = sdf.cylinder(0.018, 0.29).at(0, 1.36, 0);
    k.body(
      'rope',
      sdf
        .union(coil, drop)
        .paintFn((x, y, z) =>
          mixRgb(ROPE, ROPE_DARK, smoothstep(-0.8, 0.8, noise.noise3(x * 30, y * 20, z * 30))),
        ),
      { color: ROPE, roughness: 0.95, detail: 0.005, maxTriangles: 1500 },
    );

    // ------------------------------------------------------------- bucket with iron bands
    const bucketProfile = profile.polygon([
      [0, 0.005],
      [0.125, 0.0],
      [0.14, 0.02],
      [0.172, 0.27],
      [0.15, 0.28],
      [0.132, 0.24],
      [0.11, 0.045],
      [0, 0.04],
    ]);
    const staveSlots = Array.from({ length: 12 }, (_, i) =>
      sdf.box([0.013, 0.34, 0.03]).at(0, 0.14, 0.168).rotateY(i * 30),
    );
    const bucket = sdf
      .revolve(bucketProfile)
      .subtract(...staveSlots)
      .scale([BUCKET_W, 1, BUCKET_W])
      .at(0, BUCKET_Y, 0)
      .paintFn((x, y, z) => {
        const a = (Math.atan2(x, z) / (Math.PI * 2) + 1) % 1;
        const stave = Math.floor(a * 12);
        const grain = 0.5 + 0.5 * noise.noise3(x * 30, y * 6, z * 30);
        const c = mixRgb(STAVE, STAVE_DARK, 0.1 + 0.5 * noise.random(stave, 5) + 0.3 * grain);
        return Math.hypot(x, z) < 0.13 * BUCKET_W && y > BUCKET_Y + 0.03 ? mixRgb(c, STAVE_DARK, 0.6) : c;
      });
    k.body('bucket', bucket, {
      color: STAVE,
      roughness: 0.85,
      detail: 0.006,
      maxTriangles: 1400,
      bump: timberBump,
    });
    const bandLow = sdf.torus(0.142 * BUCKET_W, 0.016).at(0, BUCKET_Y + 0.055, 0);
    const bandHigh = sdf.torus(0.166 * BUCKET_W, 0.016).at(0, BUCKET_Y + 0.215, 0);
    const handle = sdf.torus(0.055, 0.013).rotateY(90).at(0, BUCKET_Y + 0.31, 0);
    const bail = sdf.union(
      sdf.capsule([-0.165 * BUCKET_W, BUCKET_Y + 0.24, 0], [-0.045, BUCKET_Y + 0.34, 0], 0.011),
      sdf.capsule([0.165 * BUCKET_W, BUCKET_Y + 0.24, 0], [0.045, BUCKET_Y + 0.34, 0], 0.011),
      sdf.capsule([-0.05, BUCKET_Y + 0.34, 0], [0.05, BUCKET_Y + 0.34, 0], 0.009),
    );
    k.body('bucket-iron', sdf.union(bandLow, bandHigh, handle, bail).paintFn(ironPaint), {
      color: IRON,
      roughness: 0.55,
      metalness: 0.75,
      detail: 0.005,
      maxTriangles: 1100,
    });
  },
});
