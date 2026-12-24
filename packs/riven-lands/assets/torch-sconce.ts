import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands torch sconce, from mockups/game-set/torch-sconce.jpg.
 *
 * Role: the wall light of the dungeon and vault kit; the warm point on a wall run.
 * Footprint: the same as the Chibi Quest source (assets/torch-sconce.ts): 0.413 m wide, 0.436 m
 *   deep, 1.204 m tall, on y = 0, facing +Z. The stone stub keeps its stepped top and its footing
 *   course. The plate stays at y = 0.72, the rim at y = 0.738, and the flame tip at y = 1.08.
 * One idea: a pitch-wrapped torch in a heavy forged ring, burning against rough hewn stone.
 * Shape language: irregular stone blocks with open joints, a round riveted iron plate, two thick
 *   bands, a knotted wooden stick, and thin separate flame tongues with a pale core.
 * Palette: warm grey stone, dark iron with rust and worn edges, brown wood, charred cloth, and an
 *   amber flame. Soot above the fire keeps the tongues clear against the wall.
 * Rig/animation: none (a static light prop).
 */

const STONE_DARK = '#4b4a45';
const STONE_MID = '#6f6b61';
const STONE_PALE = '#98907e';
const JOINT = '#211f1c';
const MOSS = '#555d36';
const SOOT = '#24201c';

const IRON = '#3a3634';
const IRON_DARK = '#1f1d1d';
const IRON_WORN = '#918a7e';
const RUST = '#77452c';
const PLATE = '#57382a';

const WOOD = '#76502f';
const WOOD_DARK = '#40291a';
const WOOD_PALE = '#a5774a';
const CLOTH = '#2b211a';
const CLOTH_WORN = '#5c4630';
const EMBER = '#c95a14';

const FLAME_CORE = '#ffec6a';
const FLAME_MID = '#ff8c08';
const FLAME_TIP = '#c73c08';

const sat = (t: number) => Math.min(1, Math.max(0, t));

// ---------------------------------------------------------------- torch axis
// The torch leans away from the wall, as in the source.
const TILT = 11.2;
const AXIS_Y0 = 0.71;
const AXIS_Z0 = 0.2426;
const AXIS_SLOPE = 0.19737; // tan(TILT)
const axisZ = (y: number) => AXIS_Z0 + (y - AXIS_Y0) * AXIS_SLOPE;

const FLAME_Y = 0.9;
const FLAME_Z = axisZ(FLAME_Y);

/** The warm pool that the flame throws on the stone and the iron. */
const glow = (x: number, y: number, z: number) => {
  const d = Math.hypot(x, y - 0.93, z - FLAME_Z);
  const t = sat(1 - (d - 0.15) / 0.3);
  return t * t;
};

// ---------------------------------------------------------------- stone blocks
// Each row: left, right, bottom, top, back, front. The top row steps down to the right.
type Block = readonly [number, number, number, number, number, number];
const BLOCKS: readonly Block[] = [
  // footing course, proud of the wall
  [-0.2074, -0.047, 0.001, 0.166, -0.1008, 0.095],
  [-0.035, 0.092, 0.001, 0.158, -0.098, 0.092],
  [0.104, 0.207, 0.001, 0.164, -0.1008, 0.095],
  // course 1
  [-0.2, -0.027, 0.176, 0.37, -0.074, 0.082],
  [-0.015, 0.199, 0.17, 0.362, -0.088, 0.075],
  // course 2
  [-0.197, -0.092, 0.382, 0.565, -0.075, 0.072],
  [-0.08, 0.077, 0.375, 0.57, -0.08, 0.083],
  [0.089, 0.2, 0.374, 0.556, -0.09, 0.073],
  // course 3
  [-0.2, 0.036, 0.578, 0.8, -0.073, 0.077],
  [0.048, 0.197, 0.57, 0.792, -0.088, 0.08],
  // course 4
  [-0.198, -0.072, 0.812, 0.99, -0.072, 0.081],
  [-0.06, 0.2, 0.806, 0.982, -0.082, 0.073],
  // broken top course
  [-0.2, -0.008, 1.002, 1.204, -0.07, 0.078],
  [0.004, 0.113, 0.996, 1.154, -0.08, 0.08],
  [0.125, 0.199, 0.994, 1.094, -0.086, 0.074],
];

/** The nearest block and the distance to it. Outside every block means inside an open joint. */
function nearestBlock(x: number, y: number, z: number) {
  let d = Infinity;
  let index = 0;
  BLOCKS.forEach(([x0, x1, y0, y1, z0, z1], i) => {
    const dist = Math.max(x0 - x, x - x1, y0 - y, y - y1, z0 - z, z - z1);
    if (dist < d) {
      d = dist;
      index = i;
    }
  });
  return { d, index };
}

export default defineAsset({
  name: 'torch-sconce',
  description:
    'Riven Lands wall torch: a pitch-wrapped stick in a forged iron ring holder on a rough hewn stone wall stub.',
  detail: 0.009,
  reference: 'packs/riven-lands/mockups/game-set/torch-sconce.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ stone
    const blocks = BLOCKS.map(([x0, x1, y0, y1, z0, z1], i) => {
      const w = x1 - x0;
      const h = y1 - y0;
      let b = sdf
        .box([w, h, z1 - z0], 0.014)
        .at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      // The footing keeps its full corners: they set the width and the depth.
      if (i > 2) {
        const side = i % 2 === 0 ? 1 : -1;
        const up = i % 3 === 0 ? -1 : 1;
        // One knocked-off front corner on each block.
        const len = Math.hypot(1, 1, 0.9);
        const cx = side > 0 ? x1 : x0;
        const cy = up > 0 ? y1 : y0;
        const cut = 0.022 + 0.016 * noise.random(i, 4, 2);
        const offset = (side * cx + up * cy + 0.9 * z1) / len - cut;
        b = b.intersect(sdf.halfSpace([side, up, 0.9], offset));
      }
      return b;
    });
    // A recessed core closes the bottom of each joint.
    const core = sdf.union(
      sdf.box([0.19, 1.14, 0.1], 0.01).at(-0.092, 0.59, 0.002),
      sdf.box([0.11, 1.1, 0.1], 0.01).at(0.055, 0.57, 0.002),
      sdf.box([0.07, 1.05, 0.1], 0.01).at(0.145, 0.545, 0),
    );
    // Forked cracks that start at a joint, and chips knocked out of the block edges.
    type P2 = readonly [number, number];
    const crack = (z: number, pts: readonly P2[]) =>
      sdf.union(
        ...pts.slice(1).map(([x, y], i) => {
          const [px, py] = pts[i] as P2;
          const r = 0.0085 - 0.0022 * i;
          return sdf.cone([px, py, z], [x, y, z], r, r - 0.0022);
        }),
      );
    const cracks = sdf.union(
      crack(0.082, [[-0.198, 0.935], [-0.158, 0.915], [-0.148, 0.875], [-0.118, 0.855]]),
      crack(0.076, [[0.198, 0.29], [0.158, 0.3], [0.135, 0.268], [0.105, 0.262]]),
      crack(0.083, [[-0.06, 0.566], [-0.038, 0.522], [-0.048, 0.49], [-0.022, 0.462]]),
      crack(-0.075, [[-0.197, 0.49], [-0.16, 0.48], [-0.14, 0.445], [-0.11, 0.44]]),
      ...(
        [
          [-0.2, 0.3, 0.082, 0.02],
          [-0.015, 0.25, 0.076, 0.017],
          [0.197, 0.71, 0.08, 0.022],
          [-0.06, 0.93, 0.074, 0.018],
          [-0.11, 1.204, 0.078, 0.022],
          [-0.197, 0.66, 0.077, 0.018],
        ] as const
      ).map(([x, y, z, r]) => sdf.sphere(r).at(x, y, z)),
    );
    const stonePaint = (x: number, y: number, z: number) => {
      const near = nearestBlock(x, y, z);
      const [, , y0, y1] = BLOCKS[near.index] as Block;
      const tone = noise.random(near.index, 7, 3);
      const mottle = 0.5 + 0.5 * noise.fbm(x * 11, y * 11, z * 11, 3);
      const grain = 0.5 + 0.5 * noise.fbm(x * 40, y * 40, z * 40, 2);
      const t = sat((y - y0) / (y1 - y0));
      let c = mixRgb(rgb(STONE_DARK), rgb(STONE_MID), sat(0.25 + 0.75 * tone));
      c = mixRgb(c, rgb(STONE_PALE), 0.55 * sat((t - 0.55) * 2) + 0.25 * sat(mottle * 2.4 - 1.3));
      c = mixRgb(c, rgb(STONE_DARK), 0.6 * sat(0.45 - t) + 0.3 * sat(grain * 3 - 1.9));
      const dry = sat((y - 0.3) / 0.7);
      c = [c[0] * (0.9 + 0.18 * dry), c[1] * (0.95 + 0.09 * dry), c[2] * (1.06 - 0.08 * dry)];
      const moss = sat(noise.fbm(x * 12, y * 10, z * 12, 3) * 3 - 0.5) * sat((0.34 - y) / 0.22);
      c = mixRgb(c, rgb(MOSS), 0.7 * moss);
      const light = glow(x, y, z);
      c = [c[0] * (1 + 0.95 * light), c[1] * (1 + 0.45 * light), c[2] * (1 + 0.05 * light)];
      // Soot that climbs the wall above the fire.
      const rise = sat((y - 0.9) / 0.14);
      const plume = sat(1 - Math.abs(x + 0.012 * Math.sin(y * 31)) / (0.07 + 0.2 * sat(y - 0.95)));
      c = mixRgb(c, rgb(SOOT), 0.72 * rise * sat(plume * 1.5) * sat(z / 0.03));
      return mixRgb(c, rgb(JOINT), sat((near.d - 0.002) / 0.006));
    };
    const stone = sdf.union(core, ...blocks).subtract(cracks).paintFn(stonePaint);
    k.body('stone', stone, {
      color: STONE_MID,
      roughness: 0.93,
      metalness: 0,
      detail: 0.0075,
      bump: (x, y, z) =>
        0.003 * noise.fbm(x * 24, y * 24, z * 24, 3) + 0.0009 * noise.fbm(x * 80, y * 80, z * 80, 2),
      maxTriangles: 1200,
      maxError: 0.0035,
    });

    // ------------------------------------------------------------------ iron
    // A round forged plate with a raised rim and a hub for the arm.
    const disc = sdf.cylinder(0.113, 0.028, 0.007).rotateX(90).scale([1, 1.1, 1]).at(0, 0.715, 0.088);
    const discRim = sdf.torus(0.098, 0.013).rotateX(90).scale([1, 1.1, 1]).at(0, 0.715, 0.1);
    const rivetAt: readonly (readonly [number, number])[] = [
      [-0.069, 0.787],
      [0.069, 0.787],
      [-0.069, 0.643],
      [0.069, 0.643],
    ];
    const rivets = sdf.union(...rivetAt.map(([x, y]) => sdf.sphere(0.0165).at(x, y, 0.104)));
    const cup = sdf.revolve(
      profile.polygon([
        [0, 0],
        [0.036, 0],
        [0.047, 0.016],
        [0.044, 0.044],
        [0.05, 0.078],
        [0.054, 0.1],
        [0, 0.1],
      ]),
    );
    /** A flat forged band around the torch axis. */
    const band = (y: number, inner: number, outer: number, half: number) =>
      sdf
        .revolve(
          profile.polygon([
            [inner, -half + 0.005],
            [inner + 0.005, -half],
            [outer - 0.006, -half],
            [outer, -half + 0.006],
            [outer, half - 0.006],
            [outer - 0.006, half],
            [inner + 0.005, half],
            [inner, half - 0.005],
          ]),
        )
        .rotateX(TILT)
        .at(0, y, axisZ(y));
    const metal = sdf.union(
      disc,
      discRim,
      rivets,
      sdf.sphere(0.036).at(0, 0.655, 0.1),
      sdf.cone([0, 0.635, 0.1], [0, 0.675, 0.21], 0.028, 0.024),
      sdf.cone([0, 0.815, 0.1], [0, 0.69, 0.19], 0.019, 0.017),
      cup.rotateX(TILT).at(0, 0.64, axisZ(0.64)),
      band(0.738, 0.04, 0.0866, 0.015),
      band(0.691, 0.038, 0.078, 0.012),
    );
    const ironPaint = (x: number, y: number, z: number) => {
      const patch = 0.5 + 0.5 * noise.fbm(x * 16, y * 16, z * 16, 3);
      const rust = sat(noise.fbm(x * 24 + 3, y * 19, z * 24, 3) * 3.4 - 0.7);
      let c = mixRgb(rgb(IRON), rgb(IRON_DARK), sat(patch * 1.7 - 0.4));
      c = mixRgb(c, rgb(RUST), 0.65 * rust);
      // The wall plate is browner than the holder, so the two shapes separate.
      const onPlate = sat((0.116 - z) / 0.006);
      c = mixRgb(c, rgb(PLATE), 0.75 * onPlate * (1 - 0.6 * rust));
      // Worn edges: the plate rim, the rivet heads, and the lips of both bands.
      const onRim =
        sat(1 - Math.abs(Math.hypot(x, (y - 0.715) / 1.1) - 0.099) / 0.01) * sat((z - 0.105) / 0.005);
      const onRivet = sat((z - 0.111) / 0.006) * sat((0.13 - z) / 0.006);
      const radial = Math.hypot(x, z - axisZ(y));
      const top = 0.753 - (z - axisZ(0.738)) * AXIS_SLOPE;
      const onBand = sat(1 - Math.abs(radial - 0.082) / 0.008) * sat(1 - Math.abs(y - top) / 0.012);
      c = mixRgb(c, rgb(IRON_WORN), Math.max(0.8 * onRim, 0.85 * onRivet, 0.8 * onBand));
      const light = glow(x, y, z);
      return [c[0] * (1 + 0.6 * light), c[1] * (1 + 0.25 * light), c[2]] as [number, number, number];
    };
    k.body('iron', metal.paintFn(ironPaint), {
      color: IRON,
      roughness: 0.52,
      metalness: 0.6,
      detail: 0.0065,
      bump: (x, y, z) =>
        0.0016 * noise.fbm(x * 34, y * 34, z * 34, 2) + 0.0004 * noise.fbm(x * 95, y * 95, z * 95, 2),
      maxTriangles: 800,
    });

    // ------------------------------------------------------------------ handle and fuel
    const onAxis = (y: number, dx = 0, dz = 0): [number, number, number] => [dx, y, axisZ(y) + dz];
    const stick = sdf.smoothUnion(
      0.008,
      sdf.cone(onAxis(0.677), onAxis(0.78, 0.004), 0.027, 0.033),
      sdf.cone(onAxis(0.78, 0.004), onAxis(0.88), 0.033, 0.035),
      sdf.sphere(0.014).at(...onAxis(0.805, 0.028, 0.01)),
    );
    // A split that runs up the grain.
    const split = sdf
      .box([0.009, 0.1, 0.022], 0.002)
      .rotateZ(5)
      .rotateX(TILT)
      .at(...onAxis(0.79, -0.008, 0.035));
    // Pitch-soaked cloth, wound in three turns: this is the fuel.
    const turns = [
      [0.852, 0.042, -4],
      [0.877, 0.047, 5],
      [0.902, 0.043, -3],
    ] as const;
    const wrap = sdf.union(
      ...turns.map(([y, r, roll]) =>
        sdf
          .cylinder(r, 0.025, 0.01)
          .rotateZ(roll)
          .rotateX(TILT)
          .at(...onAxis(y)),
      ),
      sdf.cylinder(0.034, 0.06, 0.008).rotateX(TILT).at(...onAxis(0.877)),
    );
    const handlePaint = (x: number, y: number, z: number) => {
      if (y > 0.838) {
        const fold = 0.5 + 0.5 * noise.fbm(x * 70, y * 90, z * 70, 2);
        let c = mixRgb(rgb(CLOTH), rgb(CLOTH_WORN), sat(fold * 2.2 - 0.8));
        const hot = sat((y - 0.868) / 0.035);
        c = mixRgb(c, rgb(EMBER), hot * sat(noise.fbm(x * 60, y * 60, z * 60, 2) * 3 + 0.2));
        return c;
      }
      const grain = 0.5 + 0.5 * noise.fbm(x * 62, y * 9, z * 62, 2);
      let c = mixRgb(rgb(WOOD_DARK), rgb(WOOD), sat(grain * 2.4 - 0.5));
      c = mixRgb(c, rgb(WOOD_PALE), sat(grain * 3 - 1.8));
      return mixRgb(c, rgb(CLOTH), sat((y - 0.815) / 0.025));
    };
    k.body('handle', stick.subtract(split).union(wrap).paintFn(handlePaint), {
      color: WOOD,
      roughness: 0.86,
      metalness: 0,
      detail: 0.005,
      bump: (x, y, z) => 0.0016 * noise.fbm(x * 60, y * 14, z * 60, 2),
      maxTriangles: 280,
    });

    // ------------------------------------------------------------------ flame
    // A tongue is [x, y, depth offset from the torch axis, radius] points, flattened front to back.
    type Point = [number, number, number, number];
    const tongue = (pts: readonly Point[], turn: number) => {
      const [x0, y0, dz0] = pts[0] as Point;
      const z0 = axisZ(y0) + dz0;
      return sdf
        .chain(
          pts.map(([x, y, dz, r]): Point => [x - x0, y - y0, axisZ(y) + dz - z0, r]),
          0.008,
        )
        .scale([1.05, 1, 0.74])
        .rotateY(turn)
        .at(x0, y0, z0);
    };
    const fleck = (x: number, y: number, r: number, lean: number) =>
      sdf.ellipsoid([r * 0.6, r * 1.7, r * 0.55]).rotateZ(lean).at(x, y, axisZ(y));
    const flames = sdf.union(
      // The tall tongue reaches the source flame height.
      tongue(
        [
          [0, 0.925, 0, 0.038],
          [0.018, 0.963, 0, 0.029],
          [-0.004, 1.004, 0, 0.018],
          [-0.012, 1.038, 0, 0.011],
          [0.008, 1.076, 0, 0.0045],
        ],
        -6,
      ),
      tongue(
        [
          [-0.025, 0.918, 0.002, 0.024],
          [-0.06, 0.945, 0.002, 0.016],
          [-0.056, 0.978, 0.002, 0.01],
          [-0.072, 1.012, 0.002, 0.004],
        ],
        18,
      ),
      tongue(
        [
          [0.028, 0.916, 0.004, 0.022],
          [0.058, 0.94, 0.004, 0.015],
          [0.052, 0.972, 0.004, 0.009],
          [0.07, 0.998, 0.004, 0.0038],
        ],
        -22,
      ),
      tongue(
        [
          [0.004, 0.914, 0.03, 0.018],
          [-0.012, 0.942, 0.042, 0.011],
          [0.004, 0.97, 0.04, 0.0042],
        ],
        0,
      ),
      fleck(0.048, 1.035, 0.008, -32),
      fleck(-0.042, 1.052, 0.007, 30),
    );
    const flamePaint = (x: number, y: number, z: number) => {
      // The core is pale low in the middle; the edges and tips turn amber, then deep orange.
      const heat = Math.hypot(x / 0.052, (y - 0.93) / 0.085, (z - axisZ(y)) / 0.09);
      const c =
        heat < 0.85
          ? mixRgb(rgb(FLAME_CORE), rgb(FLAME_MID), sat((heat - 0.45) / 0.4))
          : mixRgb(rgb(FLAME_MID), rgb(FLAME_TIP), sat((heat - 0.95) / 0.65));
      return mixRgb(c, rgb(FLAME_CORE), 0.2 * sat(noise.fbm(x * 30, y * 18, z * 30, 2) * 2.5));
    };
    k.body('flame', flames.paintFn(flamePaint), {
      color: FLAME_MID,
      roughness: 0.6,
      metalness: 0,
      emissive: '#ff8c0a',
      emissiveIntensity: 0.55,
      detail: 0.0045,
      paintWeight: 2,
      maxTriangles: 420,
    });
  },
});
