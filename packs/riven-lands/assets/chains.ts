import { defineAsset, mixRgb, noise, rgb, sdf, type Sdf } from '../../../src/index.js';

/**
 * Riven Lands chains, from mockups/game-set/chains.jpg.
 *
 * Same envelope, pivot, and interaction points as the Chibi Quest source: about 0.84 x 0.69 x 0.73 m,
 * a wall stub at the back right, hanging chains at x = 0.17 and x = 0.39, and a floor pile at the
 * front left. One idea: a broken stone stub carries a thick split timber backing with two hammered
 * iron rings; one chain ends in a plain ring, the other in a pinned shackle.
 * Shape language: chipped horizontal slabs (primary), round rings (secondary), repeated links.
 * Palette: cool weathered stone, dark brown timber, black-grey wrought iron with rust.
 */

const IRON = rgb('#57544f');
const IRON_DARK = rgb('#313134');
const IRON_WORN = rgb('#aaa498');
const RUST = rgb('#8f644a');
const RUST_DARK = rgb('#5d453a');

const TIMBER = rgb('#998b7c');
const TIMBER_GREY = rgb('#b2ab9e');
const TIMBER_DARK = rgb('#6a5c4f');
const TIMBER_DEEP = rgb('#1d1915');
const TIMBER_WORN = rgb('#beb3a0');

const STONE = rgb('#9a9b92');
const STONE_DARK = rgb('#75786e');
const STONE_PALE = rgb('#bebbad');
const STONE_DEEP = rgb('#33342f');

const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rand = (a: number, b: number) => noise.random(a, b, 17);

// ------------------------------------------------------------------ chipped slabs
/** A rough-hewn slab between two corners with notches broken out of its front, top, and side edges. */
const slab = (
  seed: number,
  [x0, x1]: [number, number],
  [y0, y1]: [number, number],
  [z0, z1]: [number, number],
  chips: number,
  size: number,
): Sdf => {
  const w = x1 - x0;
  const h = y1 - y0;
  const body = sdf.box([w, h, z1 - z0], 0.004).at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const cuts = Array.from({ length: chips }, (_, i) => {
    const r = (n: number) => rand(seed * 31 + i, n);
    const s = size * (0.7 + 0.8 * r(1));
    const along = 0.08 + 0.84 * r(2);
    const low = r(3) < 0.5;
    if (i % 3 === 2) {
      // a corner or side edge of the front face
      return sdf
        .box([s, s * 2.2, s])
        .rotateY(45)
        .rotateZ((r(4) - 0.5) * 40)
        .at(low ? x0 : x1, y0 + h * along, z1);
    }
    return sdf
      .box([s * 2.4, s, s])
      .rotateX(45)
      .rotateZ((r(4) - 0.5) * 44)
      .at(x0 + w * along, low ? y0 : y1, z1);
  });
  return body.subtract(sdf.union(...cuts));
};

// ------------------------------------------------------------------ wall stub
const WZ0 = -0.4;
const WZ1 = -0.14;

const wallBlocks = sdf
  .union(
    // bottom course
    slab(1, [0.05, 0.3], [0, 0.205], [WZ0, WZ1 + 0.012], 8, 0.034),
    slab(2, [0.316, 0.51], [0, 0.19], [WZ0, WZ1], 7, 0.034),
    // middle course
    slab(3, [0.056, 0.19], [0.218, 0.41], [WZ0, WZ1 - 0.004], 6, 0.03),
    slab(4, [0.205, 0.405], [0.205, 0.415], [WZ0, WZ1 + 0.008], 8, 0.032),
    slab(5, [0.42, 0.505], [0.204, 0.4], [WZ0, WZ1 - 0.012], 4, 0.028),
    // broken top course
    slab(6, [0.062, 0.25], [0.428, 0.56], [WZ0 + 0.004, WZ1 - 0.012], 7, 0.032),
    slab(7, [0.264, 0.51], [0.428, 0.592], [WZ0, WZ1 - 0.006], 8, 0.032),
  )
  .subtract(
    sdf.union(
      sdf.box([0.16, 0.09, 0.4]).rotateZ(24).at(0.05, 0.575, -0.28),
      sdf.box([0.1, 0.05, 0.4]).rotateZ(-18).at(0.27, 0.585, -0.29),
      sdf.box([0.09, 0.06, 0.4]).rotateZ(-30).at(0.515, 0.6, -0.3),
    ),
  )
  .displace(0.006, (x, y, z) => noise.fbm(x * 13, y * 13, z * 13, 3), 2);

const wallCore = sdf.box([0.4, 0.5, 0.2], 0.008).at(0.28, 0.26, -0.27);

// ------------------------------------------------------------------ timber backing
const BEAM_Z0 = -0.23;
const FRONT = -0.092;
const SPLITS = [0.14, 0.29];

/** One broken section of the backing: three stacked ledges with different depths. */
const section = (
  seed: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  tilt: number,
): Sdf => {
  const h = y1 - y0;
  const cut1 = y0 + h * (0.27 + 0.1 * rand(seed, 3));
  const cut2 = y0 + h * (0.62 + 0.1 * rand(seed, 4));
  const rows: [number, number][] = [
    [y0, cut1 - 0.0035],
    [cut1 + 0.0035, cut2 - 0.0035],
    [cut2 + 0.0035, y1],
  ];
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return sdf
    .union(
      ...rows.map((row, i) => {
        const inset = 0.022 * rand(seed * 7 + i, 5);
        const inset2 = 0.022 * rand(seed * 7 + i, 6);
        const zf = FRONT - (i === 1 ? 0.012 : 0) - 0.008 * rand(seed * 7 + i, 8);
        return slab(seed * 10 + i, [x0 + inset, x1 - inset2], row, [BEAM_Z0, zf], 6, 0.028);
      }),
      sdf.box([x1 - x0 - 0.03, h - 0.03, 0.1]).at(cx, cy, -0.17),
    )
    .at(-cx, -cy, 0)
    .rotateZ(tilt)
    .at(cx, cy, 0);
};

// short grain splits cut into the ledges
const CHECKS = [
  { x: 0.04, y: 0.535, half: 0.035, tilt: 4 },
  { x: 0.235, y: 0.475, half: 0.04, tilt: -5 },
  { x: 0.25, y: 0.578, half: 0.028, tilt: 8 },
  { x: 0.455, y: 0.52, half: 0.045, tilt: -3 },
  { x: 0.055, y: 0.455, half: 0.026, tilt: -9 },
  { x: 0.36, y: 0.45, half: 0.022, tilt: 7 },
];

const beam = sdf
  .union(
    section(1, -0.026, SPLITS[0]! - 0.009, 0.414, 0.618, -2.2),
    section(2, SPLITS[0]! + 0.009, SPLITS[1]! - 0.01, 0.396, 0.606, 0.8),
    section(3, SPLITS[1]! + 0.01, 0.51, 0.41, 0.612, 2),
  )
  .subtract(
    sdf.union(
      ...CHECKS.map((c) =>
        sdf
          .capsule([-c.half, 0, 0], [c.half, 0, 0], 0.0058)
          .rotateZ(c.tilt)
          .at(c.x, c.y, FRONT - 0.006),
      ),
    ),
  )
  .displace(0.0038, (x, y, z) => noise.fbm(x * 9, y * 34, z * 14, 3), 2.6);

// ------------------------------------------------------------------ iron layout
const IRON_Z = -0.066;
const HANG_X = [0.17, 0.39] as const;
const RING_Y = 0.596;
const RING_R = 0.065;
const RING_T = 0.0235;

const LR = 0.0235;
const LT = 0.0098;
const LE = 0.012;
const PITCH = 0.051;
const CHAIN_TOP = 0.468;

const link = (lr = LR, lt = LT, le = LE): Sdf => sdf.torus(lr, lt).elongate(0, 0, le).rotateX(90);

const chain = (x: number, n: number): Sdf[] =>
  Array.from({ length: n }, (_, i) =>
    link()
      .rotateY(i % 2 === 0 ? 76 : -6)
      .rotateZ((i % 3) - 1)
      .at(x, CHAIN_TOP - i * PITCH, IRON_Z),
  );

// Thick forged eye wrapped round the bottom of each ring.
const collar = (x: number): Sdf =>
  sdf
    .torus(0.024, 0.0115)
    .elongate(0, 0, 0.013)
    .rotateX(90)
    .rotateY(90)
    .at(x, RING_Y - RING_R - 0.008, IRON_Z);

const staple = (x: number): Sdf =>
  sdf.cylinder(0.02, 0.07, 0.006).rotateX(90).at(x, RING_Y - RING_R - 0.008, -0.11);

const ring = (x: number, turn: number): Sdf =>
  sdf.torus(RING_R, RING_T).rotateX(90).rotateZ(turn).at(x, RING_Y, IRON_Z);

// Left chain end: a small forged loop at the source's end height.
const leftEnd = sdf
  .torus(0.031, 0.0122)
  .rotateX(90)
  .scale([0.9, 1.12, 1])
  .rotateZ(9)
  .at(HANG_X[0], 0.156, IRON_Z);

// Right chain end: a horseshoe shackle with two capped pins and forged collars.
const CUFF_R = 0.049;
const CUFF_T = 0.0148;
const CUFF_Y = 0.186;

const onCuff = (deg: number): [number, number] => [
  CUFF_R * Math.cos((deg * Math.PI) / 180),
  CUFF_R * Math.sin((deg * Math.PI) / 180),
];

/** A collar that wraps the cuff at one angle. */
const band = (deg: number): Sdf => {
  const [x, y] = onCuff(deg);
  return sdf.cylinder(CUFF_T * 1.4, 0.014, 0.003).rotateZ(deg).at(x, y, 0);
};

/** A pin that sticks out of the cuff along `dir` degrees, with a flat head. */
const pin = (deg: number, dir: number, len: number): Sdf => {
  const [x, y] = onCuff(deg);
  const dx = Math.cos((dir * Math.PI) / 180);
  const dy = Math.sin((dir * Math.PI) / 180);
  return sdf.union(
    sdf.capsule([x, y, 0], [x + dx * len, y + dy * len, 0], 0.0096),
    sdf
      .cylinder(0.021, 0.014, 0.003)
      .rotateZ(dir - 90)
      .at(x + dx * (len + 0.002), y + dy * (len + 0.002), 0),
  );
};

const shackle = sdf
  .union(
    sdf.torus(CUFF_R, CUFF_T).rotateX(90).scale([0.9, 1.13, 1]),
    band(155),
    band(20),
    band(292),
    pin(158, 176, 0.042),
    pin(312, 322, 0.052),
  )
  .at(HANG_X[1], CUFF_Y, IRON_Z);

// ------------------------------------------------------------------ floor pile
// Same coil and tail as the source.
const PCX = -0.17;
const PCZ = 0.14;
const PLR = 0.031;
const PLT = 0.0122;
const PLE = 0.012;

const lying = (turn: boolean): Sdf => {
  const l = link(PLR, PLT, PLE);
  return (turn ? l.rotateY(70) : l).rotateX(90);
};

const pile: Sdf[] = [];
const place = (l: Sdf, rx: number, ry: number, x: number, y: number, z: number) =>
  pile.push(l.rotateX(rx).rotateY(ry).at(x, y, z));

for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  const r = 0.1 + 0.015 * (i % 2);
  place(
    lying(i % 2 === 1),
    0,
    a * 57.3 + 90,
    PCX + Math.cos(a) * r,
    PLT + (i % 2) * 0.012,
    PCZ + Math.sin(a) * r,
  );
}
for (let i = 0; i < 4; i++) {
  const a = (i / 4) * Math.PI * 2 + 0.6;
  place(
    lying(i % 2 === 1),
    i % 2 ? 14 : -10,
    a * 57.3 + 50,
    PCX + Math.cos(a) * 0.045,
    0.04 + PLT,
    PCZ + Math.sin(a) * 0.045,
  );
}
place(lying(false), 12, 10, PCX - 0.02, 0.083, PCZ + 0.01);
place(lying(false), 0, 70, PCX + 0.17, PLT, PCZ + 0.11);
place(lying(true), 0, 70, PCX + 0.222, PLT + 0.012, PCZ + 0.158);

// ------------------------------------------------------------------ hammer dents
/** 1 at the middle of a hammer dent, 0 on the untouched surface: one jittered dent per cell. */
const dents = (x: number, y: number, z: number, cell: number): number => {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const gz = Math.floor(z / cell);
  let best = 0;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++) {
        const a = gx + i;
        const b = gy + j;
        const c = gz + k;
        const dx = x - (a + noise.random(a, b, c)) * cell;
        const dy = y - (b + noise.random(b, c, a)) * cell;
        const dz = z - (c + noise.random(c, a, b)) * cell;
        const q = 1 - (dx * dx + dy * dy + dz * dz) / (cell * cell * 0.42);
        if (q > best) best = q;
      }
  return best;
};

const rings = sdf
  .union(ring(HANG_X[0], 0), ring(HANG_X[1], 40))
  .displace(
    0.0062,
    (x, y, z) => dents(x, y, z, 0.027) - 0.25 + 0.3 * noise.fbm(x * 55, y * 55, z * 55, 2),
    1.8,
  );

const links = sdf
  .union(
    collar(HANG_X[0]),
    collar(HANG_X[1]),
    staple(HANG_X[0]),
    staple(HANG_X[1]),
    ...chain(HANG_X[0], 6),
    ...chain(HANG_X[1], 5),
    leftEnd,
    shackle,
    ...pile,
  )
  .displace(0.0024, (x, y, z) => 0.7 * (dents(x, y, z, 0.017) - 0.25), 1.4);

// ------------------------------------------------------------------ paint
const beamPaint = (x: number, y: number, z: number) => {
  const wob = 0.8 * noise.fbm(x * 4, y * 6, z * 4, 2);
  const grain = noise.fbm(x * 7 + wob, y * 75, z * 40, 3);
  const mottle = noise.fbm(x * 9 + 11, y * 11, z * 9, 3);
  let c = mixRgb(TIMBER, TIMBER_GREY, 0.75 * smooth(-0.05, 0.45, mottle));
  c = mixRgb(c, TIMBER_DARK, 0.6 * smooth(0.05, -0.4, mottle));
  c = mixRgb(c, TIMBER_DARK, 0.8 * smooth(0.05, 0.4, grain));
  c = mixRgb(c, TIMBER_DEEP, 0.6 * smooth(0.3, 0.6, grain));
  c = mixRgb(c, TIMBER_WORN, 0.55 * smooth(-0.15, -0.5, grain));
  c = mixRgb(c, RUST_DARK, 0.6 * smooth(0.2, 0.55, noise.fbm(x * 8 + 2, y * 8, z * 8, 3)));
  c = mixRgb(c, TIMBER_DEEP, 0.85 * smooth(FRONT - 0.035, FRONT - 0.08, z) * smooth(0.6, 0.59, y));
  return c;
};

const stonePaint = (x: number, y: number, z: number) => {
  const patch = noise.fbm(x * 8, y * 8, z * 8, 3);
  let c = mixRgb(STONE, STONE_DARK, 0.85 * smooth(0.05, -0.35, patch));
  c = mixRgb(c, STONE_PALE, 0.8 * smooth(0.1, 0.45, patch));
  const pit = noise.fbm(x * 42, y * 42, z * 42, 2);
  c = mixRgb(c, STONE_DEEP, 0.6 * smooth(0.28, 0.6, pit));
  const crack = Math.abs(noise.fbm(x * 7 + 3, y * 5, z * 7, 3));
  c = mixRgb(c, STONE_DEEP, 0.5 * (1 - smooth(0.008, 0.028, crack)));
  // shadow in the splits of the backing
  const split = Math.min(...SPLITS.map((s) => Math.abs(x - s)));
  c = mixRgb(c, STONE_DEEP, 0.9 * smooth(0.045, 0.015, split) * smooth(0.37, 0.41, y) * smooth(-0.2, -0.16, z));
  c = mixRgb(c, STONE_DEEP, 0.55 * smooth(0.07, 0, y));
  return c;
};

const ironPaint = (x: number, y: number, z: number) => {
  const patch = noise.fbm(x * 13 + 3, y * 13, z * 13, 3);
  let c = mixRgb(IRON_DARK, IRON, smooth(-0.35, 0.35, patch));
  const hammer = noise.fbm(x * 70, y * 70, z * 70, 2);
  c = mixRgb(c, IRON_DARK, 0.5 * smooth(0.15, 0.5, hammer));
  c = mixRgb(c, IRON_WORN, 0.55 * smooth(0.25, 0.6, -hammer));
  const blot = noise.fbm(x * 19 + 4, y * 19, z * 19, 3);
  const speck = noise.fbm(x * 80, y * 80, z * 80, 2);
  const rust = smooth(0.22, 0.46, blot + 0.35 * speck);
  c = mixRgb(c, RUST_DARK, 0.85 * rust);
  c = mixRgb(c, RUST, 0.7 * rust * smooth(-0.1, 0.35, speck));
  return c;
};

export default defineAsset({
  name: 'chains',
  description:
    'Riven Lands chains: a broken stone wall stub with a split timber backing, two hammered iron rings, hanging chains (a plain loop and a pinned shackle), and a coiled pile of links on the floor.',
  detail: 0.006,
  reference: 'packs/riven-lands/mockups/game-set/chains.jpg',
  texture: { size: 1024 },

  build(k) {
    k.body('wall-blocks', wallBlocks.paintFn(stonePaint), {
      color: '#9a9b92',
      roughness: 0.94,
      metalness: 0,
      detail: 0.007,
      paintWeight: 1,
      bump: (x, y, z) =>
        0.0028 * noise.fbm(x * 30, y * 30, z * 30, 3) + 0.0008 * noise.noise3(x * 75, y * 75, z * 75),
      maxTriangles: 1400,
    });
    k.body('wall-joints', wallCore.paint(STONE_DEEP), {
      color: '#33342f',
      roughness: 0.95,
      detail: 0.01,
      maxTriangles: 100,
    });

    k.body('beam', beam.paintFn(beamPaint), {
      color: '#998b7c',
      roughness: 0.9,
      metalness: 0,
      detail: 0.005,
      textureDensity: 1.6,
      paintWeight: 1,
      bump: (x, y, z) =>
        0.0028 * noise.fbm(x * 9, y * 80, z * 40, 3) + 0.001 * noise.fbm(x * 45, y * 45, z * 45, 2),
      maxTriangles: 2000,
    });

    const ironBump = (x: number, y: number, z: number) =>
      -0.0017 * dents(x, y, z, 0.011) + 0.0008 * noise.fbm(x * 90, y * 90, z * 90, 2);

    k.body('rings', rings.paintFn(ironPaint), {
      color: '#57544f',
      roughness: 0.62,
      metalness: 0.32,
      detail: 0.004,
      textureDensity: 1.4,
      paintWeight: 1,
      bump: ironBump,
      maxTriangles: 1300,
    });
    k.body('iron', links.paintFn(ironPaint), {
      color: '#57544f',
      roughness: 0.62,
      metalness: 0.32,
      detail: 0.0045,
      paintWeight: 1,
      bump: ironBump,
      maxTriangles: 5300,
    });
  },
});
