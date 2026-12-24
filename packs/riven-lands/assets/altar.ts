import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands altar, from mockups/game-set/altar.jpg.
 *
 * Role: ritual altar landmark for a dungeon room; must read at 128 px as a heavy stepped altar.
 * Footprint: the same as the Chibi Quest source (assets/altar.ts): 1.2 x 0.8 m slab on a
 *   1.08 x 0.72 m base, stone 0.9 m tall, flame tips near 1.03 m, faces +Z, stands on y = 0.
 * One idea: an old stepped block of hewn stones under thick capstones with a sunk mark band.
 * Shape language: square dominant, cut joints, chipped arrises, no smooth bevels.
 * Palette: dark brown-grey stone, warm worn top, dim verdigris marks, clay lamps, warm flame.
 * Marks: invented strokes; no real religious symbol.
 * Rig/animation: none (a static prop).
 */

const STONE = rgb('#57524c');
const STONE_LIGHT = rgb('#7a7164');
const STONE_DARK = rgb('#323236');
const STONE_WARM = rgb('#665443');
const EDGE = rgb('#998c74');
const JOINT = rgb('#1b1a1c');
const MOSS = rgb('#59663a');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

const TOP_Y = 0.9;
const GAP = 0.022;
const CANDLE_X = 0.42;
const CANDLE_Z = 0.1;
const H_A = 0.055;
const H_B = 0.04;

type Stone = {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly z0: number;
  readonly z1: number;
  readonly round: number;
};

type Course = {
  readonly hx: number;
  readonly hz: number;
  readonly y0: number;
  readonly y1: number;
  readonly round: number;
  readonly jitter: number;
  /** Rows from front to back: the near z of each row and the x joints inside it. */
  readonly rows: readonly (readonly [z0: number, cuts: readonly number[]])[];
};

const COURSES: readonly Course[] = [
  { hx: 0.54, hz: 0.36, y0: 0, y1: 0.18, round: 0.005, jitter: 0.012, rows: [[0.03, [-0.29, 0.03, 0.31]], [-0.36, [-0.18, 0.24]]] },
  { hx: 0.47, hz: 0.3, y0: 0.18, y1: 0.34, round: 0.005, jitter: 0.008, rows: [[-0.05, [-0.13, 0.21]], [-0.3, [-0.23, 0.11]]] },
  { hx: 0.42, hz: 0.25, y0: 0.34, y1: 0.52, round: 0.005, jitter: 0.008, rows: [[0.05, [0.07]], [-0.25, [-0.11]]] },
  { hx: 0.42, hz: 0.25, y0: 0.52, y1: 0.7, round: 0.005, jitter: 0.008, rows: [[-0.05, [-0.14]], [-0.25, [0.13]]] },
  {
    hx: 0.6,
    hz: 0.4,
    y0: 0.7,
    y1: TOP_Y,
    round: 0.016,
    jitter: 0,
    rows: [
      [0.19, [-0.525, 0.525]],
      [-0.18, [-0.2, 0.2]],
      [-0.4, [-0.37, 0.03, 0.37]],
    ],
  },
];

const STONES: readonly Stone[] = COURSES.flatMap((c, ci) =>
  c.rows.flatMap(([z0, cuts], ri) => {
    const zFar = ri === 0 ? c.hz : c.rows[ri - 1]![0];
    const xs = [-c.hx, ...cuts, c.hx];
    return xs.slice(1).map((right, i) => {
      const left = xs[i]!;
      const corner = i === 0 || i === xs.length - 2;
      const inset = corner ? 0 : noise.random(ci * 7 + ri, i, 5) * c.jitter;
      const front = ri === 0;
      const back = ri === c.rows.length - 1;
      return {
        x0: i === 0 ? left : left + GAP / 2,
        x1: i === xs.length - 2 ? right : right - GAP / 2,
        y0: c.y0 === 0 ? 0 : c.y0 + GAP / 2,
        y1: c.y1 === TOP_Y ? TOP_Y : c.y1 - GAP / 2,
        z0: back ? z0 + inset : z0 + GAP / 2,
        z1: front ? zFar - inset : zFar - GAP / 2,
        round: c.round,
      };
    });
  }),
);

const boxOf = (s: Stone): Sdf =>
  sdf
    .box([s.x1 - s.x0, s.y1 - s.y0, s.z1 - s.z0], s.round)
    .at((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.z0 + s.z1) / 2);

/** The stone under a surface point, for one tone per block. */
const stoneAt = (x: number, y: number, z: number): number => {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < STONES.length; i++) {
    const s = STONES[i]!;
    const d = Math.max(s.x0 - x, x - s.x1, s.y0 - y, y - s.y1, s.z0 - z, z - s.z1);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
};

/** An angular broken piece, used as a cutter. */
const chip = (x: number, y: number, z: number, s: number, turn = 0): Sdf =>
  sdf
    .box([s, s, s])
    .rotate(35 + turn * 7, 45 + turn * 13, 35)
    .at(x, y, z);

/** How sharply the surface turns outward at a point, in [0, 1]. */
const arris = (shape: Sdf, x: number, y: number, z: number, r = 0.014): number => {
  const mean =
    (shape.dist(x + r, y, z) +
      shape.dist(x - r, y, z) +
      shape.dist(x, y + r, z) +
      shape.dist(x, y - r, z) +
      shape.dist(x, y, z + r) +
      shape.dist(x, y, z - r)) /
    6;
  return clamp01(((mean - shape.dist(x, y, z)) / r - 0.07) * 5);
};

export default defineAsset({
  name: 'altar',
  description:
    'Riven Lands stone altar: stepped courses of hewn blocks, thick capstones with a sunk band of dim invented marks, and two clay lamps with flames.',
  reference: 'packs/riven-lands/mockups/game-set/altar.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ stone
    const panel = sdf.box([1.02, 0.14, 0.1], 0.008).at(0, 0.8, 0.405);
    // The lower bevel of the first course: the floor section of the source, as [height, half width].
    const bevel = (side: readonly (readonly [number, number])[]): Sdf => {
      const right = side.map(([y, h]): [number, number] => [h, y]);
      const left = right.map(([h, y]): [number, number] => [-h, y]).reverse();
      return sdf.extrude(profile.polygon([...right, [0.7, 0.07], [0.7, 1.2], [-0.7, 1.2], [-0.7, 0.07], ...left]), 2);
    };
    const footing = bevel([
      [0, 0.488],
      [0.005, 0.513],
      [0.01, 0.533],
      [0.03, 0.535],
      [0.06, 0.541],
    ]).intersect(
      bevel([
        [0, 0.317],
        [0.005, 0.346],
        [0.01, 0.3485],
        [0.03, 0.356],
        [0.06, 0.361],
      ]).rotateY(90),
    );
    const envelope = sdf
      .union(...COURSES.map((c) => sdf.box([c.hx * 2, c.y1 - c.y0, c.hz * 2]).at(0, (c.y0 + c.y1) / 2, 0)))
      .subtract(panel)
      .intersect(footing);
    // The dark heart behind the blocks: the floor of every cut joint.
    const core = sdf.union(
      ...COURSES.flatMap((c, i) => {
        const slab = (hx: number, hz: number, low: number, high: number): Sdf =>
          sdf.box([hx * 2 - 0.05, high - low, hz * 2 - 0.05]).at(0, (low + high) / 2, 0);
        const own = slab(c.hx, c.hz, i === 0 ? 0 : c.y0 + 0.014, c.y1 - 0.012);
        const next = COURSES[i + 1];
        if (!next) return [own];
        // The tie through the bed joint keeps to the narrower course, so nothing hangs under a ledge.
        return [own, slab(Math.min(c.hx, next.hx), Math.min(c.hz, next.hz), c.y1 - 0.03, c.y1 + 0.03)];
      }),
    );
    const chips = sdf.union(
      chip(-0.6, 0.9, 0.4, 0.085),
      chip(0.6, 0.71, 0.4, 0.07, 1),
      chip(0.6, 0.9, -0.4, 0.08, 2),
      chip(-0.6, 0.7, -0.4, 0.065, 3),
      chip(0.31, 0.9, 0.4, 0.045, 4),
      chip(-0.33, 0.9, -0.4, 0.05, 5),
      chip(-0.6, 0.9, -0.18, 0.04, 6),
      chip(0.54, 0.18, 0.36, 0.075, 7),
      chip(-0.54, 0.18, -0.36, 0.065, 8),
      chip(-0.29, 0.18, 0.36, 0.05, 9),
      chip(0.03, 0.01, 0.36, 0.055, 10),
      chip(0.47, 0.34, -0.3, 0.06, 11),
      chip(-0.47, 0.34, 0.3, 0.055, 12),
      chip(0.42, 0.46, 0.25, 0.055, 13),
      chip(-0.42, 0.59, 0.25, 0.05, 14),
      chip(-0.19, 0.57, 0.25, 0.04, 15),
      chip(0.42, 0.7, -0.25, 0.045, 16),
      chip(0.54, 0.18, -0.05, 0.05, 17),
    );
    const solid = sdf.union(core, ...STONES.map(boxOf)).subtract(panel, chips).intersect(footing);

    const paint = (x: number, y: number, z: number): Rgb => {
      const i = stoneAt(x, y, z);
      const tone = noise.random(i, 3, 91);
      const warm = noise.random(i, 7, 17);
      let c = mixRgb(STONE, STONE_WARM, clamp01((warm - 0.4) * 1.8));
      c = tone > 0.5 ? mixRgb(c, STONE_LIGHT, (tone - 0.5) * 1.3) : mixRgb(c, STONE_DARK, (0.5 - tone) * 1.7);
      const broad = noise.fbm(x * 5, y * 7, z * 5, 3, 4);
      c = mixRgb(c, STONE_DARK, clamp01(broad * 1.8) * 0.55);
      c = mixRgb(c, STONE_LIGHT, clamp01(-broad * 1.8 - 0.15) * 0.45);
      const grain = noise.fbm(x * 38, y * 38, z * 38, 2, 9);
      c = mixRgb(c, grain > 0 ? STONE_DARK : STONE_LIGHT, clamp01(Math.abs(grain) * 1.4) * 0.25);
      // Darker toward the ground, so the steps and the capstones separate.
      c = mixRgb(c, STONE_DARK, smoothstep(0.6, 0.05, y) * 0.3);
      // The worn, lit top of each step and of the slab.
      const flat = Math.max(...[0.172, 0.332, TOP_Y].map((t) => smoothstep(0.014, 0.003, Math.abs(y - t))));
      c = mixRgb(c, STONE_LIGHT, flat * 0.45);
      c = mixRgb(c, STONE_WARM, smoothstep(0.885, 0.897, y) * 0.5);
      c = mixRgb(c, EDGE, arris(solid, x, y, z) * 0.55);
      const m = noise.fbm(x * 8, y * 9, z * 8, 4, 29);
      c = mixRgb(c, MOSS, smoothstep(0.16, 0.42, m) * smoothstep(0.3, 0.02, y) * 0.55);
      // Cut joints and the sunk band.
      const depth = -envelope.dist(x, y, z);
      if (chips.dist(x, y, z) < 0.006) c = mixRgb(c, STONE_LIGHT, 0.25);
      else c = mixRgb(c, JOINT, smoothstep(0.006, 0.018, depth) * 0.88);
      if (Math.abs(x) < 0.512 && Math.abs(y - 0.8) < 0.072 && z > 0.34 && z < 0.39) c = mixRgb(c, JOINT, 0.55);
      // Deep shadow under the overhang of the capstones.
      c = mixRgb(c, JOINT, smoothstep(0.62, 0.7, y) * smoothstep(0.708, 0.69, y) * 0.5);
      // Warm lamp light on the stone around the two flames.
      let glow = 0;
      for (const sx of [-CANDLE_X, CANDLE_X]) {
        const d = Math.hypot(x - sx, (y - 0.97) * 1.3, z - CANDLE_Z);
        glow += clamp01(1 - (d - 0.07) / 0.3) ** 2;
      }
      const g = Math.min(1, glow);
      return [c[0] * (1 + 1.5 * g), c[1] * (1 + 0.75 * g), c[2] * (1 + 0.15 * g)];
    };

    k.body('stone', solid.paintFn(paint), {
      color: STONE,
      roughness: 0.93,
      metalness: 0,
      detail: 0.0095,
      maxError: 0.005,
      bump: (x, y, z) =>
        0.003 * noise.fbm(x * 20, y * 20, z * 20, 3, 21) + 0.0009 * noise.noise3(x * 75, y * 75, z * 75, 7),
    });

    // ------------------------------------------------------------------ marks
    type Seg = readonly [number, number, number, number];
    const strokes = (gx: number, segs: readonly Seg[]): Sdf =>
      sdf.union(
        ...segs.map(([x1, y1, x2, y2]) =>
          sdf
            .box([Math.hypot(x2 - x1, y2 - y1) + 0.016, 0.021, 0.028])
            .rotateZ((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI)
            .at(gx + (x1 + x2) / 2, 0.8 + (y1 + y2) / 2, 0.362),
        ),
      );
    const dot = (x: number, y: number, r: number): Sdf => sdf.cylinder(r, 0.028).rotateX(90).at(x, 0.8 + y, 0.362);
    const ringDot = (gx: number): Sdf =>
      sdf.union(sdf.torus(0.039, 0.011).rotateX(90).at(gx, 0.8, 0.362), dot(gx, 0, 0.013));
    const threeDots = (gx: number): Sdf =>
      sdf.union(dot(gx, 0.025, 0.017), dot(gx - 0.03, -0.022, 0.017), dot(gx + 0.03, -0.022, 0.017));
    const marks = sdf.union(
      strokes(-0.4, [
        [-0.03, -0.043, -0.03, 0.043],
        [-0.03, 0.043, 0.035, 0],
        [0.035, 0, -0.03, -0.043],
      ]),
      dot(-0.2, 0, 0.038),
      ringDot(0),
      threeDots(0.2),
      strokes(0.4, [
        [0.03, -0.043, 0.03, 0.043],
        [0.03, 0.043, -0.035, 0],
        [-0.035, 0, 0.03, -0.043],
      ]),
    );
    k.body('runes', marks, {
      color: '#4d6b60',
      roughness: 0.6,
      metalness: 0,
      detail: 0.0065,
      maxError: 0.0022,
      maxTriangles: 640,
      textureDensity: 1.5,
      emissive: '#284e45',
      emissiveIntensity: 0.28,
    });

    // ------------------------------------------------------------------ lamps
    const lamp = (x: number, h: number): Sdf => {
      const cup = sdf
        .revolve(
          profile.polygon([
            [0, 0],
            [0.044, 0],
            [0.066, h * 0.45],
            [0.067, h],
            [0, h],
          ]),
        )
        .subtract(sdf.cylinder(0.052, 0.03).at(0, h + 0.003, 0))
        .at(x, TOP_Y, CANDLE_Z);
      return cup.paintFn((px, y, pz) => {
        const inner = Math.hypot(px - x, pz - CANDLE_Z) < 0.053 && y > TOP_Y + h - 0.02;
        if (inner) return rgb('#e0b877');
        const lit = clamp01((y - TOP_Y) / h);
        const c = mixRgb(rgb('#4f2f22'), rgb('#9a6040'), lit);
        return mixRgb(c, rgb('#3a241c'), clamp01(noise.fbm(px * 40, y * 40, pz * 40, 2, 6) * 2) * 0.5);
      });
    };
    k.body('candles', sdf.union(lamp(-CANDLE_X, H_A), lamp(CANDLE_X, H_B)), {
      color: '#8a5438',
      roughness: 0.7,
      metalness: 0,
      detail: 0.006,
      maxError: 0.0024,
      textureDensity: 2,
    });

    // ------------------------------------------------------------------ flames
    const flameProfile = profile.polygon(
      [
        [0, 0.091],
        [0.006, 0.068],
        [0.014, 0.048],
        [0.021, 0.029],
        [0.023, 0.012],
        [0.02, -0.006],
        [0.013, -0.02],
        [0, -0.023],
      ],
      { smooth: true, samples: 4 },
    );
    const flames = sdf
      .union(
        sdf.revolve(flameProfile).at(-CANDLE_X, TOP_Y + H_A - 0.015, CANDLE_Z),
        sdf.revolve(flameProfile).at(CANDLE_X, TOP_Y + H_B - 0.015, CANDLE_Z),
      )
      .paintFn((_x, y) => mixRgb(rgb('#e8b430'), rgb('#b0560a'), clamp01((y - 0.955) / 0.07)));
    k.body('flames', flames, {
      color: '#ffd862',
      roughness: 0.5,
      metalness: 0,
      detail: 0.008,
      maxTriangles: 260,
      textureDensity: 2,
      emissive: '#ffc21c',
      emissiveIntensity: 1.1,
    });
  },
});
