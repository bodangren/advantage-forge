import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Riven Lands workbench. Same parts, places, footprint and 0.85 m working height
 * as the Chibi Quest source. Surface: a thick scarred three-board oak slab on
 * dark weathered legs with iron shoes and one black iron vice.
 */

const OAK_A = rgb('#8f6d47');
const OAK_B = rgb('#ab8757');
const OAK_C = rgb('#9a7248');
const OAK_PALE = rgb('#c2a374');
const OAK_DEEP = rgb('#6a4a2c');
const OAK_END = rgb('#6f4e31');
const STAIN = rgb('#3e2a1b');
const LEG_BASE = rgb('#5a5149');
const LEG_DEEP = rgb('#332d29');
const LEG_PALE = rgb('#82776a');
const SHELF_WOOD = rgb('#8e6a45');
const SHELF_DEEP = rgb('#503722');
const IRON = rgb('#474b4f');
const IRON_DEEP = rgb('#2b2e32');
const IRON_LIGHT = rgb('#9a9d9f');
const RUST = rgb('#6b4632');

const LEG = 0.11;
const LEG_X = 0.465;
const LEG_Z = 0.2;
const STRETCH_Y = 0.11;
const TY = 0.85;
const SHOE_H = 0.085;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const segment = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax;
  const dz = bz - az;
  const h = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - ax - dx * h, z - az - dz * h);
};

const KNIFE: [number, number, number, number][] = [
  [-0.52, -0.02, -0.43, -0.07],
  [-0.5, 0.02, -0.46, -0.02],
  [-0.16, 0.22, 0.02, 0.2],
  [0.17, 0.02, 0.24, 0.14],
  [0.4, -0.04, 0.54, -0.02],
  [-0.3, -0.25, -0.18, -0.23],
];

const topPaint = (x: number, y: number, z: number) => {
  const board = z < -0.1 ? OAK_A : z < 0.1 ? OAK_B : OAK_C;
  const row = z < -0.1 ? 0 : z < 0.1 ? 1 : 2;
  let c = board;
  const mottle = noise.fbm(x * 7 + row * 9, y * 14, z * 13, 3);
  c = mixRgb(c, OAK_DEEP, 0.6 * clamp01(mottle * 2.2));
  c = mixRgb(c, OAK_PALE, 0.55 * clamp01(-mottle * 2.2));
  const grain = noise.fbm(x * 3 + row * 4, y * 55, z * 55, 2);
  c = mixRgb(c, OAK_DEEP, 0.4 * clamp01(grain * 2.5));

  const top = clamp01((y - 0.838) / 0.006);
  const rim = 1 - clamp01(Math.min(0.6 - Math.abs(x), 0.3 - Math.abs(z)) / 0.022);
  c = mixRgb(c, OAK_PALE, 0.75 * rim * top);
  c = mixRgb(c, OAK_DEEP, 0.3 * clamp01((0.832 - y) / 0.02));
  c = mixRgb(c, STAIN, 0.3 * clamp01((0.785 - y) / 0.02));

  const end = clamp01((Math.abs(x) - 0.578) / 0.006) * (1 - top);
  if (end > 0) {
    const ring = Math.hypot((z - (row - 1) * 0.2 - 0.03) * 1.1, y - 0.74);
    const band = 0.5 + 0.5 * Math.sin(ring * 260 + noise.fbm(y * 30, z * 30, 1, 2) * 4);
    c = mixRgb(c, mixRgb(OAK_END, STAIN, 0.45 * band), end);
  }

  for (const [kx, ky, rx, ry] of [
    [0.13, 0.806, 0.03, 0.015],
    [-0.36, 0.8, 0.017, 0.01],
  ] as const) {
    if (z > 0.27) {
      const d = Math.hypot((x - kx) / rx, (y - ky) / ry);
      c = mixRgb(c, STAIN, 0.6 * clamp01((1.1 - d) * 3));
      c = mixRgb(c, OAK_DEEP, 0.6 * clamp01(1 - Math.abs(d - 1.7) * 2.5));
    }
  }

  if (y > 0.836) {
    const wob = 0.45 * noise.fbm(x * 26, z * 26, 5, 3);
    const s1 = Math.hypot((x + 0.05) / 0.14, (z - 0.02) / 0.075) + wob;
    const s2 = Math.hypot((x - 0.32) / 0.09, (z + 0.17) / 0.065) + wob;
    const s3 = Math.hypot((x + 0.4) / 0.07, (z - 0.2) / 0.05) + wob;
    c = mixRgb(c, STAIN, 0.65 * clamp01((1 - s1) * 3));
    c = mixRgb(c, STAIN, 0.7 * clamp01((1 - s2) * 3));
    c = mixRgb(c, STAIN, 0.4 * clamp01((1 - s3) * 3));
    for (const [ax, az, bx, bz] of KNIFE) {
      const d = segment(x, z, ax, az, bx, bz);
      c = mixRgb(c, STAIN, 0.65 * clamp01((0.0045 - d) / 0.002));
    }
  }
  return c;
};

const legPaint = (x: number, y: number, z: number) => {
  let c = LEG_BASE;
  const grain = noise.fbm(x * 34, y * 5, z * 34, 3);
  c = mixRgb(c, LEG_DEEP, 0.7 * clamp01(grain * 2));
  c = mixRgb(c, LEG_PALE, 0.65 * clamp01(-grain * 2));
  c = mixRgb(c, LEG_DEEP, 0.55 * clamp01((y - 0.66) / 0.1));
  c = mixRgb(c, LEG_DEEP, 0.45 * clamp01((0.22 - y) / 0.14));
  return c;
};

const woodPaint = (x: number, y: number, z: number) => {
  const row = z < -0.02 ? 0 : z < 0.02 ? 1 : 2;
  const rail = Math.abs(z) > 0.178 || Math.abs(x) > 0.432;
  let c = rail ? mixRgb(SHELF_WOOD, OAK_B, 0.5) : mixRgb(SHELF_WOOD, SHELF_DEEP, row === 2 ? 0.1 : 0.45);
  const mottle = noise.fbm(x * 9 + row * 7, y * 20, z * 16, 3);
  c = mixRgb(c, SHELF_DEEP, 0.7 * clamp01(mottle * 2.2));
  c = mixRgb(c, OAK_PALE, 0.45 * clamp01(-mottle * 2.2));
  const grain = noise.fbm(x * 4, y * 70, z * 60, 2);
  c = mixRgb(c, SHELF_DEEP, 0.35 * clamp01(grain * 2.5));
  return c;
};

const ironPaint = (x: number, y: number, z: number) => {
  const n = noise.fbm(x * 30, y * 30, z * 30, 3);
  let c = IRON;
  c = mixRgb(c, IRON_DEEP, 0.7 * clamp01(n * 2));
  c = mixRgb(c, IRON_LIGHT, 0.35 * clamp01(-n * 2));
  const r = noise.fbm(x * 17 + 3, y * 17, z * 17, 2);
  c = mixRgb(c, RUST, 0.75 * clamp01((r - 0.18) * 4));
  return c;
};

const vicePaint = (x: number, y: number, z: number) => {
  let c = ironPaint(x, y, z);
  c = mixRgb(c, IRON_LIGHT, 0.65 * clamp01((y - 0.962) / 0.006));
  c = mixRgb(c, IRON_LIGHT, 0.5 * clamp01((0.162 - Math.abs(z - 0.21) - 0.085) / 0.004) * clamp01((y - 0.93) / 0.01));
  return c;
};

const wedge = (points: [number, number][]) => sdf.extrude(profile.polygon(points), 0.16).rotateX(90);

export default defineAsset({
  name: 'workbench',
  description:
    'Scarred oak smithy workbench with a thick three-board top, four dark tapered legs in iron shoes, a low stretcher shelf, and a black iron vice at the front-right end.',
  detail: 0.006,
  reference: 'packs/riven-lands/mockups/game-set/workbench.jpg',
  texture: { size: 1024 },

  build(k) {
    const slab = sdf.union(
      sdf.box([1.194, 0.085, 0.196], 0.01).at(0.003, 0.8055, -0.202),
      sdf.box([1.195, 0.087, 0.2], 0.01).at(-0.0025, 0.8065, 0),
      sdf.box([1.188, 0.085, 0.196], 0.01).at(0.004, 0.807, 0.202),
      sdf.box([1.15, 0.07, 0.56], 0.006).at(0, 0.8, 0),
    );
    const chips = sdf.union(
      sdf.box([0.07, 0.035, 0.035], 0.003).rotate(45, 0, 12).at(-0.29, 0.858, 0.308),
      sdf.box([0.038, 0.03, 0.03], 0.003).rotate(45, 0, -20).at(-0.22, 0.856, 0.308),
      sdf.box([0.11, 0.034, 0.034], 0.003).rotate(45, 0, -5).at(0.17, 0.765, 0.31),
      sdf.box([0.05, 0.05, 0.045], 0.003).rotate(15, 45, 30).at(-0.6, 0.85, 0.3),
      sdf.box([0.06, 0.032, 0.032], 0.003).rotate(45, 0, 8).at(0.31, 0.852, -0.31),
      sdf.box([0.032, 0.032, 0.07], 0.003).rotate(10, -8, 45).at(-0.608, 0.854, -0.16),
      sdf.box([0.034, 0.075, 0.034], 0.003).rotate(12, 45, 0).at(0.61, 0.79, -0.21),
      wedge([[-0.63, 0.075], [-0.47, 0.052], [-0.63, 0.049]]).at(0, 0.83, 0),
      wedge([[-0.63, -0.155], [-0.53, -0.172], [-0.63, -0.183]]).at(0, 0.81, 0),
      wedge([[0.63, -0.03], [0.505, -0.052], [0.63, -0.058]]).at(0, 0.82, 0),
    );
    const seams = sdf.union(
      sdf.box([1.3, 0.024, 0.009], 0.001).rotateY(0.25).at(0, 0.85, -0.1),
      sdf.box([1.3, 0.024, 0.009], 0.001).rotateY(-0.3).at(0, 0.85, 0.101),
      sdf.box([0.009, 0.1, 0.024], 0.001).rotateZ(12).at(-0.6, 0.79, 0.1),
    );
    const cracks = sdf.union(
      sdf.chain([[-0.13, 0.792, 0.303, 0.007], [-0.04, 0.8, 0.303, 0.0075], [0.03, 0.79, 0.303, 0.006]], 0.004),
      sdf.chain([[-0.6, 0.817, 0.303, 0.0075], [-0.49, 0.808, 0.303, 0.006]], 0.004),
      sdf.chain([[0.6, 0.806, -0.303, 0.0075], [0.47, 0.815, -0.303, 0.0065], [0.41, 0.806, -0.303, 0.0055]], 0.004),
    );
    const top = slab.subtract(chips, seams, cracks).paintWhere(chips.round(0.002), mixRgb(OAK_DEEP, OAK_B, 0.35), 0.003)
      .paintWhere(cracks.round(0.0015), OAK_DEEP, 0.002);
    k.body('top', top.paintFn((x, y, z, base) => mixRgb(base, topPaint(x, y, z), base[0] < 0.2 ? 0.15 : 1)), {
      color: '#ab8757',
      roughness: 0.82,
      metalness: 0,
      detail: 0.005,
      textureDensity: 2,
      paintWeight: 2,
      bump: (x, y, z) =>
        0.0014 * noise.fbm(x * 8, y * 70, z * 70, 2) + 0.0008 * noise.fbm(x * 40, y * 40, z * 40, 2),
      maxTriangles: 1250,
      maxError: 0.003,
    });

    const taper = profile.polygon([
      [-0.055, 0.06],
      [0.055, 0.06],
      [0.047, 0.79],
      [-0.047, 0.79],
    ]);
    const post = sdf.extrude(taper, 0.12, 0.006).intersect(sdf.extrude(taper, 0.12, 0.006).rotateY(90));
    const leg = (sx: number, sz: number) => post.at(sx * LEG_X, 0, sz * LEG_Z);
    const splits = sdf.union(
      sdf.chain([[-0.482, 0.64, 0.249, 0.0045], [-0.47, 0.53, 0.251, 0.007], [-0.476, 0.45, 0.253, 0.006], [-0.462, 0.33, 0.255, 0.0035]], 0.002),
      sdf.chain([[0.455, 0.3, 0.256, 0.0035], [0.466, 0.22, 0.256, 0.0065], [0.459, 0.12, 0.257, 0.005]], 0.002),
    );
    const nicks = sdf.union(
      sdf.box([0.028, 0.09, 0.028], 0.002).rotate(8, 45, 0).at(0.514, 0.47, 0.249),
      sdf.box([0.024, 0.055, 0.024], 0.002).rotate(-12, 45, 0).at(-0.413, 0.64, 0.247),
      sdf.box([0.026, 0.07, 0.026], 0.002).rotate(-6, 45, 0).at(-0.52, 0.24, 0.253),
    );
    const frame = sdf
      .union(leg(1, 1), leg(-1, 1), leg(1, -1), leg(-1, -1))
      .subtract(splits, nicks)
      .paintFn(legPaint)
      .paintWhere(splits.round(0.0015), LEG_DEEP, 0.002)
      .paintWhere(nicks.round(0.002), LEG_PALE, 0.002);
    k.body('frame', frame, {
      color: '#5a5149',
      roughness: 0.88,
      metalness: 0,
      detail: 0.005,
      paintWeight: 2,
      bump: (x, y, z) => 0.0018 * noise.fbm(x * 40, y * 7, z * 40, 2),
      maxTriangles: 700,
    });

    const rails = sdf.union(
      sdf.box([0.86, 0.064, 0.06], 0.008).at(0, STRETCH_Y, LEG_Z),
      sdf.box([0.86, 0.06, 0.06], 0.008).at(0, STRETCH_Y, -LEG_Z),
      sdf.box([0.06, 0.06, 0.32], 0.008).at(LEG_X, STRETCH_Y, 0),
      sdf.box([0.06, 0.06, 0.32], 0.008).at(-LEG_X, STRETCH_Y, 0),
    );
    const railCuts = sdf.union(
      sdf.box([0.05, 0.026, 0.026], 0.002).rotate(45, 0, 18).at(-0.2, 0.146, 0.234),
      sdf.box([0.08, 0.022, 0.022], 0.002).rotate(45, 0, -7).at(0.19, 0.076, 0.233),
    );
    const boards = sdf.union(
      sdf.box([0.76, 0.03, 0.158], 0.006).at(0, 0.155, 0.1),
      sdf.box([0.74, 0.03, 0.156], 0.006).at(0.008, 0.155, -0.1),
      sdf.box([0.56, 0.032, 0.15], 0.006).at(0.05, 0.185, 0.1).rotateY(3),
    );
    k.body('shelf', rails.union(boards).subtract(railCuts).paintFn(woodPaint).paintWhere(railCuts.round(0.002), mixRgb(SHELF_DEEP, SHELF_WOOD, 0.4), 0.002), {
      color: '#8e6a45',
      roughness: 0.86,
      metalness: 0,
      detail: 0.005,
      paintWeight: 2,
      bump: (x, y, z) => 0.0014 * noise.fbm(x * 8, y * 60, z * 60, 2),
      maxTriangles: 550,
    });

    const boxLid = sdf
      .box([0.24, 0.01, 0.19], 0.001)
      .subtract(sdf.box([0.2, 0.1, 0.15], 0.001))
      .at(-0.22, 0.258, -0.1);
    k.body(
      'shelf-box',
      sdf.box([0.22, 0.12, 0.17], 0.01).at(-0.22, 0.23, -0.1).subtract(boxLid)
        .paintFn((x, y, z) => mixRgb(woodPaint(x, y, z), STAIN, y < 0.255 ? 0.45 : 0.2)),
      { color: '#6a4a30', roughness: 0.86, metalness: 0, detail: 0.005, maxTriangles: 220, maxError: 0.002 },
    );

    const shoes: ReturnType<typeof sdf.box>[] = [];
    const bolts: ReturnType<typeof sdf.sphere>[] = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * LEG_X;
        const z = sz * LEG_Z;
        shoes.push(
          sdf.box([LEG, SHOE_H, LEG], 0.012).at(x, SHOE_H / 2, z),
          sdf.box([0.118, 0.036, 0.118], 0.006).at(x, 0.752, z),
        );
        bolts.push(
          sdf.sphere(0.014).at(x + 0.018 * sx, 0.043, z + sz * 0.054),
          sdf.sphere(0.014).at(x + sx * 0.054, 0.043, z - 0.012 * sz),
        );
      }
    }
    const apron = sdf.box([0.175, 0.072, 0.012], 0.003).at(0.495, 0.812, 0.294);
    k.body('fittings', sdf.union(...shoes, ...bolts, apron, sdf.sphere(0.009).at(0.438, 0.81, 0.295), sdf.sphere(0.009).at(0.552, 0.81, 0.295)).paintFn(ironPaint), {
      color: '#474b4f',
      roughness: 0.55,
      metalness: 0.65,
      detail: 0.005,
      paintWeight: 2,
      maxTriangles: 820,
      maxError: 0.002,
    });

    const vice = sdf.union(
      sdf.box([0.165, 0.022, 0.16], 0.004).at(0.502, 0.86, 0.21),
      sdf.box([0.032, 0.11, 0.11], 0.005).at(0.565, 0.915, 0.21),
      sdf.box([0.046, 0.045, 0.16], 0.008).at(0.565, 0.9675, 0.21),
      sdf.box([0.032, 0.1, 0.11], 0.005).at(0.45, 0.91, 0.21),
      sdf.box([0.046, 0.04, 0.16], 0.008).at(0.45, 0.952, 0.21),
      sdf.cylinder(0.016, 0.27, 0.003).rotateZ(90).at(0.49, 0.883, 0.21),
      sdf.cylinder(0.025, 0.022, 0.004).rotateZ(90).at(0.589, 0.883, 0.21),
      sdf.cylinder(0.009, 0.15, 0.002).rotateX(90).at(0.63, 0.875, 0.21),
      sdf.sphere(0.0125).at(0.627, 0.875, 0.138),
      sdf.sphere(0.0125).at(0.627, 0.875, 0.282),
      sdf.sphere(0.012).at(0.515, 0.87, 0.272),
      sdf.sphere(0.012).at(0.515, 0.87, 0.148),
    );
    k.body('vice', vice.paintFn(vicePaint), {
      color: '#474b4f',
      roughness: 0.5,
      metalness: 0.7,
      detail: 0.0045,
      paintWeight: 2,
      maxTriangles: 850,
      maxError: 0.0015,
    });

    const handles = sdf.union(
      sdf.capsule([-0.44, TY + 0.016, 0.12], [-0.2, TY + 0.016, 0.12], 0.017),
      sdf.capsule([-0.1, TY + 0.02, -0.04], [-0.02, TY + 0.02, -0.06], 0.021),
      sdf.box([0.07, 0.048, 0.038], 0.012).at(-0.36, TY + 0.025, -0.17).rotateY(8),
    );
    const block = sdf.box([0.13, 0.07, 0.085], 0.008).at(0.16, TY + 0.035, -0.12).rotateY(-12);
    const shavings = sdf.union(
      sdf.torus(0.022, 0.008).rotateX(70).at(0.05, TY + 0.02, 0.1),
      sdf.torus(0.018, 0.007).rotateX(20).rotateY(40).at(0.12, TY + 0.018, 0.04),
      sdf.torus(0.024, 0.008).rotateX(80).rotateY(70).at(-0.05, TY + 0.02, 0.17),
      sdf.torus(0.016, 0.007).rotateX(50).at(0.25, TY + 0.016, 0.08),
    );
    const woodTool = handles
      .paint('#5a3b24')
      .union(block.paint('#b69766'), shavings.paint('#c6ab7c'))
      .paintFn((x, y, z, base) => mixRgb(base, STAIN, 0.4 * clamp01(noise.fbm(x * 30, y * 30, z * 30, 2) * 2)));
    k.body('tools-wood', woodTool, {
      color: '#b69766',
      roughness: 0.82,
      metalness: 0,
      detail: 0.004,
      paintWeight: 2,
      maxTriangles: 700,
      maxError: 0.0015,
    });

    const hammerChisel = sdf.union(
      sdf.box([0.05, 0.05, 0.075], 0.008).at(-0.19, TY + 0.028, 0.12),
      sdf.box([0.03, 0.03, 0.032], 0.006).at(-0.19, TY + 0.028, 0.166),
      sdf.capsule([-0.02, TY + 0.02, -0.06], [0.11, TY + 0.02, -0.085], 0.013),
    );
    const blade = sdf.box([0.26, 0.042, 0.012], 0.003).at(-0.15, TY + 0.03, -0.17).rotateY(8);
    k.body(
      'tools-iron',
      hammerChisel.paintFn(ironPaint).union(blade.paintFn((x, y, z) => mixRgb(IRON_LIGHT, RUST, clamp01(noise.fbm(x * 25, y * 25, z * 25, 2) * 2.5)))),
      { color: '#474b4f', roughness: 0.45, metalness: 0.7, detail: 0.0035, maxTriangles: 320 },
    );
  },
});
