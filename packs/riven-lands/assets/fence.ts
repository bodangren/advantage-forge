import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands fence segment (port of assets/fence.ts).
 *
 * Kept from the source: post centers at x = -0.9 and +0.9, height 1.1 m, two rails at
 * y = 0.34 and 0.8, three pickets at x = -0.45, 0, 0.45 (0.16 to 1.0 m), body name `wood`.
 * Riven surface: stacked slate footing posts with a log-end cap, squared split timber rails,
 * pointed weathered planks, iron nail heads.
 * Tiling: both posts are one local shape, so the shared post of two copies matches exactly.
 */

const HALF = 0.9;
const RAIL_Y = [0.34, 0.8];
const PICKET_X = [-0.45, 0, 0.45];
const PICKET_Z = 0.045;
const PICKET_D = 0.058;

const CAP_R = 0.066;
const CAP_Y = 1.1 - CAP_R;

const STONE = rgb('#565a5e');
const STONE_LIGHT = rgb('#858783');
const STONE_DARK = rgb('#383a40');
const PLANK = rgb('#7c6450');
const PLANK_LIGHT = rgb('#ab9172');
const PLANK_DARK = rgb('#4a3a30');
const RAIL = rgb('#594536');
const RAIL_LIGHT = rgb('#8c7258');
const CAP_FACE = rgb('#b39066');
const CAP_BARK = rgb('#57412f');
const CAP_RING = rgb('#7d6046');

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const step = (a: number, b: number, v: number) => clamp01((v - a) / (b - a));

// x relative to the post center, so both posts paint alike
const local = (x: number) => (x < 0 ? x + HALF : x - HALF);

// ------------------------------------------------------------------ stone posts
type Course = { y0: number; y1: number; half: number; axis: 'x' | 'z'; split: number; slope: number };

const COURSES: Course[] = [
  { y0: 0, y1: 0.165, half: 0.065, axis: 'x', split: 0.014, slope: 0 },
  { y0: 0.175, y1: 0.36, half: 0.06, axis: 'z', split: -0.012, slope: 0.16 },
  { y0: 0.37, y1: 0.555, half: 0.061, axis: 'x', split: -0.02, slope: -0.18 },
  { y0: 0.565, y1: 0.775, half: 0.059, axis: 'z', split: 0.016, slope: -0.14 },
  { y0: 0.785, y1: 0.985, half: 0.061, axis: 'x', split: 0.014, slope: 0.17 },
];

// eight flat faces that follow the source's round post: copies overlap at 1.9 m pitch,
// so a square end would show. The capsule keeps the source's rounded toe.
const ENVELOPE = sdf.intersect(
  sdf.capsule([0, 0.068, 0], [0, 1.034, 0], 0.068),
  sdf.box([0.129, 2.4, 0.129]).rotateY(45),
);

const stone = (c: Course, side: -1 | 1) => {
  const gap = 0.01;
  const h = c.y1 - c.y0;
  const yc = c.y0 + h / 2;
  // the upright joint leans, so the masonry does not read as stacked blocks
  const normal: [number, number, number] = c.axis === 'x' ? [1, -c.slope, 0] : [0, -c.slope, 1];
  const len = Math.hypot(1, c.slope);
  const offset = (c.split - c.slope * yc) / len;
  const cut = sdf.halfSpace(
    [(-side * normal[0]) / len, (-side * normal[1]) / len, (-side * normal[2]) / len],
    -side * offset - gap / 2,
  );
  const tone = noise.random(Math.round(c.y0 * 100), side + 2, c.axis === 'x' ? 1 : 2);
  const base = tone < 0.5 ? mixRgb(STONE, STONE_DARK, 0.8 * (0.5 - tone)) : mixRgb(STONE, STONE_LIGHT, (tone - 0.5) * 0.4);
  return sdf
    .box([2 * c.half, h, 2 * c.half], 0.014)
    .at(0, yc, 0)
    .smoothIntersect(0.008, cut)
    .intersect(ENVELOPE)
    .paintFn((_x, y) => {
      const lip = step(c.y1 - 0.024, c.y1 - 0.006, y);
      const foot = 1 - step(0.02, 0.34, y);
      return mixRgb(mixRgb(base, STONE_LIGHT, 0.7 * lip), STONE_DARK, 0.65 * foot);
    });
};

const onePost = sdf.union(
  // inset from the envelope, so the joints stay recessed on every face
  sdf.box([0.11, 0.97, 0.11], 0.008).at(0, 0.495, 0).intersect(ENVELOPE.round(-0.008)).paint(STONE_DARK),
  ...COURSES.flatMap((c) => [stone(c, -1), stone(c, 1)]),
);
const stones = sdf.union(onePost.at(-HALF, 0, 0), onePost.at(HALF, 0, 0));

// ------------------------------------------------------------------ log-end caps
const capSlot = (z: number, x: number, y: number, length: number, angle: number) =>
  sdf.box([0.011, length, 0.028], 0.003).rotateZ(angle).at(x, y, z);

const oneCap = sdf
  .union(
    sdf
      .cylinder(CAP_R, 0.11, 0.009)
      .rotateX(90)
      .at(0, CAP_Y, 0)
      .paintFn((_x, y) => mixRgb(CAP_BARK, CAP_RING, step(CAP_Y + 0.02, CAP_Y + 0.06, y))),
    sdf
      .cylinder(0.05, 2 * CAP_R, 0.006)
      .rotateX(90)
      .at(0, CAP_Y, 0)
      .paint(CAP_FACE),
  )
  .subtract(
    capSlot(CAP_R, 0.012, CAP_Y + 0.03, 0.05, -30),
    capSlot(-CAP_R, -0.012, CAP_Y + 0.03, 0.05, 30),
  );
const caps = sdf.union(oneCap.at(-HALF, 0, 0), oneCap.at(HALF, 0, 0));

// ------------------------------------------------------------------ rails
// a tapered crack with one kink, cut into a face
const slot = (x: number, y: number, z: number, length: number, angle: number) =>
  sdf
    .extrude(
      profile.polygon([
        [-length / 2, 0],
        [-length * 0.12, -0.008],
        [length / 2, 0.003],
        [-length * 0.04, 0.008],
      ]),
      0.028,
    )
    .rotateZ(angle)
    .at(x, y, z);

const railAt = (yc: number, i: number) => {
  const s = i === 0 ? 1 : -1;
  const outline = profile.polygon([
    [-0.95, yc - 0.042],
    [-0.62, yc - 0.043],
    [-0.3, yc - 0.035],
    [0.16 * s, yc - 0.043],
    [0.62, yc - 0.037],
    [0.95, yc - 0.043],
    [0.95, yc + 0.042],
    [0.66, yc + 0.043],
    [0.27 * s, yc + 0.035],
    [-0.14, yc + 0.043],
    [-0.66, yc + 0.037],
    [-0.95, yc + 0.043],
  ]);
  return sdf
    .extrude(outline, 0.082, 0.011)
    .subtract(
      slot(-0.68 * s, yc + 0.006, 0.041, 0.2, 2.5),
      slot(0.23 * s, yc - 0.009, 0.041, 0.15, -3),
      slot(0.6 * s, yc + 0.008, -0.041, 0.22, -2),
      slot(-0.24 * s, yc - 0.006, -0.041, 0.18, 3),
    )
    .paintFn((x, y, z) => {
      const grain = noise.fbm(x * 2.5, y * 70, z * 40, 2);
      const lip = step(yc + 0.018, yc + 0.036, y);
      const under = 1 - step(yc - 0.038, yc - 0.012, y);
      const base = mixRgb(RAIL, PLANK_DARK, clamp01(grain * 0.6));
      return mixRgb(mixRgb(base, RAIL_LIGHT, lip), PLANK_DARK, 0.6 * under);
    });
};

// ------------------------------------------------------------------ pickets
// outline as [dx, y], counterclockwise from the lower left corner
const PLANKS: [number, number][][] = [
  [
    [-0.047, 0.16], [-0.012, 0.165], [-0.006, 0.235], [0.002, 0.168], [0.049, 0.172],
    [0.05, 0.47], [0.04, 0.55], [0.049, 0.62], [0.046, 0.9], [0.05, 0.912],
    [-0.008, 1.0], [-0.05, 0.93], [-0.045, 0.7], [-0.05, 0.4],
  ],
  [
    [-0.05, 0.17], [0.044, 0.16], [0.05, 0.3], [0.045, 0.68], [0.05, 0.9],
    [0.008, 1.0], [-0.004, 0.99], [-0.05, 0.915], [-0.048, 0.66], [-0.037, 0.585],
    [-0.05, 0.52],
  ],
  [
    [-0.048, 0.172], [0.01, 0.16], [0.047, 0.165], [0.05, 0.55], [0.045, 0.74],
    [0.05, 0.935], [0.014, 1.0], [-0.016, 0.958], [-0.02, 0.87], [-0.028, 0.95],
    [-0.05, 0.915], [-0.045, 0.5], [-0.05, 0.3],
  ],
];

const picketAt = (px: number, i: number) => {
  const s = i === 1 ? -1 : 1;
  const outline = profile.polygon((PLANKS[i] ?? []).map(([dx, y]): [number, number] => [px + dx, y]));
  return sdf
    .extrude(outline, PICKET_D, 0.009)
    .at(0, 0, PICKET_Z)
    .subtract(
      slot(px + 0.012 * s, 0.6 - 0.02 * i, PICKET_Z + PICKET_D / 2, 0.17, 87),
      slot(px - 0.014 * s, 0.24 + 0.015 * i, PICKET_Z + PICKET_D / 2, 0.14, 94),
      slot(px - 0.01 * s, 0.57, PICKET_Z - PICKET_D / 2, 0.22, 92),
    )
    .paintFn((x, y, z) => {
      const dx = x - px;
      const grain = noise.fbm(x * 60 + i * 7, y * 3, z * 30, 2);
      const edge = Math.max(step(0.026, 0.044, Math.abs(dx)), step(0.91, 0.97, y));
      const foot = 1 - step(0.16, 0.46, y);
      const base = mixRgb(PLANK, PLANK_DARK, clamp01(grain * 0.5));
      return mixRgb(mixRgb(base, PLANK_LIGHT, 0.8 * edge), PLANK_DARK, 0.7 * foot);
    });
};

const nails = sdf.union(
  ...PICKET_X.flatMap((px, i) =>
    RAIL_Y.map((y) =>
      sdf
        .cylinder(0.015, 0.014, 0.005)
        .rotateX(90)
        .at(px + (i - 1) * 0.006, y, 0.071),
    ),
  ),
);

export default defineAsset({
  name: 'fence',
  description: 'Repeatable Riven Lands fence segment: two slate posts with log caps, two timber rails, three planks.',
  detail: 0.0055,
  texture: { size: 1024 },

  build(k) {
    k.body('wood', sdf.union(caps, ...RAIL_Y.map(railAt), ...PICKET_X.map(picketAt)), {
      color: '#7c6450',
      roughness: 0.85,
      metalness: 0,
      detail: 0.0055,
      paintWeight: 1,
      maxTriangles: 2900,
      maxError: 0.0015,
      bump: (x, y, z) => {
        const rail = z < 0.015 || RAIL_Y.some((r) => Math.abs(y - r) < 0.044 && z < 0.043);
        const fibre = rail ? noise.fbm(x * 9, y * 90, z * 90, 2) : noise.fbm(x * 90, y * 9, z * 90, 2);
        return 0.0018 * fibre;
      },
    });

    k.body('stone', stones, {
      color: '#565a5e',
      roughness: 0.93,
      metalness: 0,
      detail: 0.0055,
      paintWeight: 1,
      maxTriangles: 2000,
      maxError: 0.0015,
      bump: (x, y, z) => 0.0028 * noise.fbm(local(x) * 30, y * 30, z * 30, 3),
    });

    k.body('iron', nails, {
      color: '#25262a',
      roughness: 0.55,
      metalness: 0.7,
      detail: 0.0035,
      maxTriangles: 216,
    });
  },
});
