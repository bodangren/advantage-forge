import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands bone-pile, from mockups/game-set/bone-pile.jpg.
 *
 * Same parts, places and footprint as Chibi Quest: four long bones, three ribs, two skulls,
 *   0.55 x 0.35 x 0.4 m on y = 0, +Z front.
 * One idea: a dry, old heap of real-shaped bones under two weathered skulls.
 * Detail: waisted shafts, ball-and-knuckle ends, chipped knobs, and a tone of its own for each bone.
 *   Teeth, cracks and dirt are paint, so they stay quiet at 128 px.
 */

const IVORY = rgb('#c4b18c');
const TAN = rgb('#9f8360');
const ASH = rgb('#a49b88');
const UMBER = rgb('#806448');
const SKULL_PALE = rgb('#d3c29d');
const SKULL_OLD = rgb('#b7a17c');
const MARROW = rgb('#7c5d3c');
const DIRT = rgb('#554130');
const SOCKET = rgb('#2b231d');

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Blotches and hairline cracks, in the frame of the bone so no two bones match. */
const age = (c: Rgb, x: number, y: number, z: number, seed: number): Rgb => {
  const blotch = noise.fbm(x * 17 + seed * 5.3, y * 17, z * 17, 3, seed);
  let out = mixRgb(c, UMBER, 0.55 * smooth(0.08, 0.32, blotch));
  out = mixRgb(out, SKULL_PALE, 0.35 * smooth(0.1, 0.35, -blotch));
  const crack = Math.abs(noise.fbm(x * 30, y * 7 + seed * 3.1, z * 30, 1, seed + 11));
  const where = smooth(0.3, 0.55, noise.noise3(x * 8, y * 8 + seed, z * 8));
  return mixRgb(out, DIRT, 0.45 * where * (1 - smooth(0.01, 0.028, crack)));
};

/** Soil on the low bones and in ragged patches just above the ground. */
const soil = (x: number, y: number, z: number, base: Rgb): Rgb => {
  const n = noise.fbm(x * 15, y * 15, z * 15, 3, 3);
  const low = 1 - smooth(0.035, 0.155, y + 0.06 * n);
  return mixRgb(base, DIRT, 0.72 * low);
};

/**
 * Long bone along local Y, ~0.4 m: a waisted shaft, a head on a neck beside a knob at the top, and
 * two knuckles at the bottom. `upper` and `lower` are the knob radii on local +X and -X: a ground
 * bone keeps a big -X knob to rest on, and a small +X one, so the end does not read as two balls.
 */
const longBone = (
  tone: Rgb,
  seed: number,
  [upper, lower]: [number, number],
  chips: [number, number, number, number][],
) => {
  const shaft = sdf.chain(
    [
      [0, -0.135, 0, 0.042],
      [0, -0.08, 0, 0.032],
      [0.004, 0.01, 0, 0.029],
      [0, 0.085, 0, 0.033],
      [-0.008, 0.135, 0, 0.044],
    ],
    0.012,
  );
  const head = sdf.smoothUnion(
    0.01,
    sdf.capsule([0, 0.1, 0], [upper * 0.68, 0.202 - upper, 0], 0.024),
    sdf.sphere(upper).at(upper * 0.68, 0.202 - upper, 0),
    sdf.ellipsoid([lower, lower + 0.006, lower]).at(-lower * 0.66, 0.197 - lower, 0),
  );
  const knuckles = sdf.union(
    sdf.sphere(upper * 0.97).at(upper * 0.66, upper - 0.198, 0),
    sdf.sphere(lower * 0.96).at(-lower * 0.66, lower * 0.96 - 0.198, 0),
  );
  const grooves = [
    sdf.capsule([0.002, -0.198, -0.07], [0.002, -0.198, 0.07], 0.019),
    sdf.capsule([-0.004, 0.206, -0.07], [-0.004, 0.206, 0.07], 0.022),
  ];
  let bone: Sdf = sdf.smoothUnion(0.014, shaft, head, knuckles).smoothSubtract(0.006, ...grooves);
  if (chips.length > 0) {
    bone = bone.smoothSubtract(0.004, ...chips.map(([x, y, z, r]) => sdf.sphere(r).at(x, y, z)));
  }
  return bone.paintFn((x, y, z) => {
    let c = mixRgb(tone, MARROW, 0.45 * smooth(0.11, 0.18, Math.abs(y)));
    c = age(c, x, y, z, seed);
    // The seams between head, knob and knuckles stay dark, so the ends read as joints.
    c = mixRgb(c, DIRT, 0.55 * smooth(0.011, 0.003, Math.abs(x)) * smooth(0.13, 0.17, Math.abs(y)));
    // Broken spots show the dark, porous inside.
    for (const [cx, cy, cz, r] of chips) {
      c = mixRgb(c, DIRT, 0.85 * smooth(r + 0.008, r, Math.hypot(x - cx, y - cy, z - cz)));
    }
    return c;
  });
};

/** A rib: thick at the spine end, drawn out to a thin tip. */
const rib = (tone: Rgb, seed: number) =>
  sdf
    .chain(
      [
        [-0.153, -0.045, 0, 0.022],
        [-0.135, -0.005, 0.004, 0.021],
        [-0.09, 0.045, 0.01, 0.023],
        [0, 0.077, 0.015, 0.022],
        [0.09, 0.046, 0.01, 0.02],
        [0.135, 0.0, 0.004, 0.018],
        [0.158, -0.045, 0, 0.014],
      ],
      0.012,
    )
    .paintFn((x, y, z) => age(mixRgb(tone, MARROW, 0.5 * smooth(0.11, 0.16, Math.abs(x))), x, y, z, seed));

/** A clean old skull, face toward +Z, cranium center at the origin. */
const skull = (tone: Rgb, seed: number, crack: [number, number][]) => {
  const cranium = sdf.ellipsoid([0.096, 0.088, 0.091]);
  const jaw = sdf.box([0.072, 0.056, 0.078], 0.02).at(0, -0.058, 0.048);
  const cheeks = sdf.capsule([0.028, -0.034, 0.064], [0.076, -0.022, 0.032], 0.017).mirror('x');
  const brow = sdf.capsule([0.008, 0.027, 0.076], [0.064, 0.025, 0.058], 0.015).mirror('x');
  const temples = sdf.sphere(0.042).at(0.114, -0.03, 0.05).mirror('x');
  const sockets = sdf
    .ellipsoid([0.027, 0.0215, 0.043])
    .rotateZ(-19)
    .at(0.036, -0.004, 0.084)
    .mirror('x');
  const nose = sdf
    .extrude(
      profile.polygon([
        [0, -0.02],
        [0.015, -0.049],
        [0, -0.044],
        [-0.015, -0.049],
      ]),
      0.05,
      0.002,
    )
    .at(0, 0, 0.087);
  const solid = sdf
    .smoothUnion(0.022, cranium, jaw, cheeks)
    .smoothUnion(0.01, brow)
    .smoothSubtract(0.014, temples)
    .smoothSubtract(0.006, sockets)
    .smoothSubtract(0.003, nose);

  const front = (shape: Sdf) => shape.intersect(sdf.box([0.3, 0.3, 0.1]).at(0, 0, 0.09));
  const gumLine = front(sdf.box([0.062, 0.0055, 0.2], 0.002).at(0, -0.064, 0.05));
  const gaps = front(
    sdf.union(...[-0.022, -0.0075, 0.0075, 0.022].map((x) => sdf.box([0.0045, 0.022, 0.2]).at(x, -0.077, 0.05))),
  );

  return solid
    .paintFn((x, y, z) => {
      let c = mixRgb(tone, MARROW, 0.35 * smooth(-0.02, -0.08, y));
      c = age(c, x, y, z, seed);
      // One crack runs down the crown.
      let near = 1;
      for (let i = 1; i < crack.length; i++) {
        const [ax, ay] = crack[i - 1]!;
        const [bx, by] = crack[i]!;
        const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
        near = Math.min(near, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
      }
      if (z > 0) c = mixRgb(c, DIRT, 0.72 * (1 - smooth(0.0018, 0.0048, near)));
      return c;
    })
    .paintWhere(sockets.round(0.007), MARROW, 0.006)
    .paintWhere(sockets.round(0.0025), SOCKET, 0.003)
    .paintWhere(nose.round(0.004), SOCKET, 0.002)
    .paintWhere(gumLine, DIRT, 0.001)
    .paintWhere(gaps, DIRT, 0.001);
};

export default defineAsset({
  name: 'bone-pile',
  description: 'A low heap of old, weathered bones and ribs with two skulls resting on top.',
  detail: 0.007,
  texture: { size: 1024 },

  build(k) {
    // Hard unions: a pile is separate bones that rest on each other.
    const femurs = sdf.union(
      longBone(TAN, 1, [0.037, 0.05], [[0.082, -0.145, 0.02, 0.022]]).rotateZ(84).rotateY(8).at(0, 0.1, 0.03),
      longBone(ASH, 2, [0.038, 0.05], [[-0.035, 0.19, 0.035, 0.022]]).rotateZ(96).rotateY(-14).at(0.01, 0.115, -0.05),
      longBone(IVORY, 3, [0.042, 0.043], [[0.02, 0.02, 0.028, 0.014]]).rotateZ(80).rotateX(24).rotateY(38).at(0, 0.175, 0.01),
      longBone(UMBER, 4, [0.041, 0.043], [[0.02, -0.18, 0.035, 0.022]]).rotateZ(100).rotateX(-18).rotateY(-42).at(-0.01, 0.17, 0),
    );

    const ribs = sdf.union(
      rib(IVORY, 5).rotateX(-32).rotateY(14).at(0.1, 0.15, 0.08),
      rib(TAN, 6).rotateX(-28).rotateY(-20).at(-0.1, 0.14, 0.07),
      rib(ASH, 7).rotateX(-38).rotateY(52).at(-0.02, 0.18, -0.08),
    );

    k.body('bones', sdf.union(femurs, ribs).paintFn(soil), {
      color: IVORY,
      roughness: 0.82,
      metalness: 0,
      detail: 0.0065,
      textureDensity: 1.4,
      maxTriangles: 1850,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 70, y * 70, z * 70, 2, 9),
    });

    const skullA = skull(SKULL_PALE, 8, [
      [0.012, 0.09],
      [0.03, 0.062],
      [0.018, 0.048],
      [0.034, 0.028],
    ])
      .rotateY(-12)
      .rotateX(8)
      .at(0.09, 0.27, 0.1);
    const skullB = skull(SKULL_OLD, 9, [
      [-0.045, 0.078],
      [-0.028, 0.058],
      [-0.04, 0.036],
    ])
      .scale(0.85)
      .rotateY(28)
      .rotateZ(-10)
      .at(-0.15, 0.22, -0.1);

    k.body('skulls', sdf.union(skullA, skullB).paintFn(soil), {
      color: SKULL_PALE,
      roughness: 0.72,
      metalness: 0,
      detail: 0.0055,
      textureDensity: 2,
      maxTriangles: 950,
      bump: (x, y, z) => 0.0008 * noise.fbm(x * 80, y * 80, z * 80, 2, 4),
    });
  },
});
