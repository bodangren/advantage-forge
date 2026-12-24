import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Sdf } from '../../../src/index.js';

/**
 * Riven Lands hanging-cage, from mockups/game-set/hanging-cage.jpg.
 *
 * Same envelope, footprint, hanging point, parts, and body names as the Chibi Quest source. One
 * idea: a tall domed wrought-iron cage with strap bands, a tiered cap, and a heavy tray.
 */

const IRON = rgb('#55524c');
const IRON_DARK = rgb('#3f3e3f');
const IRON_WORN = rgb('#a29a87');
const RUST = rgb('#7a5a44');
const RUST_DARK = rgb('#584439');
const INTERIOR = '#0c0b0e';

const BOT = 1.0;
const BAR_BOT = 1.05;
const MID = 1.28;
const BAR_TOP = 1.48;
const BELLY_R = 0.2;
const FOOT_R = 0.188;
const TOP_R = 0.075;
const BAR_R = 0.0155;

const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Near-straight wall to the belly band, then an elliptical dome into the cap.
const barPath = (a: number): [number, number, number, number][] => {
  const at = (y: number, r: number): [number, number, number, number] => [
    Math.cos(a) * r,
    y,
    Math.sin(a) * r,
    BAR_R,
  ];
  const wall = [0, 0.33, 0.66].map((t) =>
    at(BAR_BOT + (MID - BAR_BOT) * t, FOOT_R + (BELLY_R - FOOT_R) * Math.sin((t * Math.PI) / 2)),
  );
  const dome = [0, 18, 36, 54, 72, 90].map((deg) => {
    const q = (deg * Math.PI) / 180;
    return at(MID + (BAR_TOP - MID) * Math.sin(q), TOP_R + (BELLY_R - TOP_R) * Math.cos(q));
  });
  return [...wall, ...dome];
};

// Index 2 is the missing bar, as in the source.
const bars = [0, 1, 3, 4, 5, 6, 7].map((i) =>
  sdf.chain(barPath((i / 8) * Math.PI * 2 + Math.PI / 2), 0.002),
);

const strap = (outer: number, width: number, height: number, y: number): Sdf =>
  sdf
    .cylinder(outer, height, 0.011)
    .subtract(sdf.cylinder(outer - width, height * 3))
    .at(0, y, 0);

// Tray: a heavy rim band over a narrower floor, so the joint is a real step.
const tray = sdf.union(
  sdf.cylinder(0.185, 0.044, 0.01).at(0, BOT + 0.022, 0),
  sdf.cylinder(0.2025, 0.032, 0.006).at(0, BAR_BOT + 0.004, 0),
);
const finial = sdf.revolve(
  profile.polygon([
    [0.001, 0.971],
    [0.017, 0.983],
    [0.046, 1.0],
    [0.046, 1.012],
    [0.001, 1.012],
  ]),
);

// Domed cap with a ball that carries the hanging ring. Its lip is the crown rim.
const cap = sdf.union(
  sdf.revolve(
    profile.polygon([
      [0.001, 1.463],
      [0.108, 1.463],
      [0.108, 1.497],
      [0.082, 1.502],
      [0.072, 1.53],
      [0.054, 1.536],
      [0.044, 1.556],
      [0.015, 1.572],
      [0.001, 1.574],
    ]),
  ),
  sdf.sphere(0.025).at(0, 1.58, 0),
);
const ring = sdf.torus(0.032, 0.01).rotateX(90).at(0, BAR_TOP + 0.16, 0);

const links = Array.from({ length: 5 }, (_, i) => {
  const link = sdf.torus(0.024, 0.01);
  return (i % 2 === 0 ? link.rotateX(90) : link.rotateZ(90))
    .elongate(0, 0.004, 0)
    .at(0, 1.7 + i * 0.052, 0);
});

// Ajar door, built about its hinge line, then swung out.
const hinge: [number, number, number] = [0.134, 0, 0.134];
const door = sdf
  .union(
    ...[-0.125, -0.0725, -0.02].map((x) => sdf.capsule([x, 1.09, 0], [x, 1.24, 0], 0.0105)),
    sdf.box([0.15, 0.025, 0.025], 0.01).at(-0.0725, 1.1, 0),
    sdf.box([0.15, 0.025, 0.025], 0.01).at(-0.0725, 1.23, 0),
    sdf.sphere(0.014).at(-0.135, 1.165, 0.012),
  )
  .rotateY(45)
  .at(...hinge);
const rivets = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2;
  return sdf.sphere(0.0125).at(Math.cos(a) * 0.2025, MID, Math.sin(a) * 0.2025);
});

// Calm dark iron, rust gathered low, and pale wear on the edges that stick out.
const ironPaint = (x: number, y: number, z: number) => {
  const r = Math.hypot(x, z);
  const patch = noise.fbm(x * 9 + 3, y * 9, z * 9, 3);
  let c = mixRgb(IRON_DARK, IRON, smooth(-0.3, 0.3, patch));
  const low = smooth(1.16, 1.04, y);
  const rust = low * smooth(-0.35, 0.25, noise.fbm(x * 7 + 7, y * 7, z * 7, 2));
  c = mixRgb(c, RUST_DARK, 0.75 * rust);
  c = mixRgb(c, RUST, 0.5 * rust * smooth(1.08, 1.03, y));
  // Wide ramps keep the wear soft, so the vertex-color build cuts no paint seams.
  const edge = (at: number, from: number) =>
    smooth(0.018, 0.002, Math.abs(y - at)) * smooth(from - 0.03, from, r);
  const door = smooth(0.18, 0.21, r) * smooth(0.09, 0.15, z);
  const wear = Math.max(
    edge(1.07, 0.19),
    edge(MID + 0.016, 0.19),
    edge(1.497, 0.092),
    smooth(1.585, 1.605, y) * smooth(0.04, 0.0, r),
    door * Math.max(smooth(0.022, 0.004, Math.abs(y - 1.243)), smooth(0.022, 0.004, Math.abs(y - 1.112))),
  );
  const broken = 0.65 + 0.35 * smooth(-0.3, 0.2, noise.fbm(x * 30, y * 30, z * 30, 2));
  return mixRgb(c, IRON_WORN, 0.55 * wear * broken);
};

export default defineAsset({
  name: 'hanging-cage',
  description:
    'Riven Lands hanging cage: a domed dark wrought-iron cage with strap bands, an ajar door, a tiered cap, and a short chain.',
  detail: 0.005,
  reference: 'packs/riven-lands/mockups/game-set/hanging-cage.jpg',
  texture: { size: 1024 },

  build(k) {
    const iron = sdf
      .union(
        ...bars,
        tray,
        finial,
        strap(0.2145, 0.026, 0.032, MID),
        cap,
        ring,
        ...links,
        door,
        ...rivets,
      )
      .paintFn(ironPaint);
    k.body('iron', iron, {
      color: '#55524c',
      roughness: 0.56,
      metalness: 0.28,
      detail: 0.005,
      maxError: 0.002,
      maxTriangles: 3160,
      bump: (x, y, z) =>
        0.0011 * noise.fbm(x * 55, y * 55, z * 55, 2) + 0.0005 * noise.noise3(x * 110, y * 110, z * 110),
    });

    const core = sdf.revolve(
      profile.polygon(
        [
          [0.001, 1.06],
          [0.14, 1.06],
          [0.163, 1.16],
          [0.17, 1.28],
          [0.135, 1.39],
          [0.055, 1.46],
          [0.001, 1.47],
        ],
        { smooth: true, samples: 12 },
      ),
    );
    k.body('shadow', core, {
      color: INTERIOR,
      roughness: 0.96,
      metalness: 0,
      detail: 0.008,
      maxTriangles: 240,
    });
  },
});
