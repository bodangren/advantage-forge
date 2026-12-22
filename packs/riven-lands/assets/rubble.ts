import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb, type Sdf, type Vec3 } from '../../../src/index.js';

/**
 * Design note - Riven Lands rubble, from mockups/game-set/rubble.jpg.
 *
 * Role: floor dressing beside walls and doorways; must read as "collapsed wall" at 128 px.
 * Footprint: the same as the Chibi Quest source (assets/rubble.ts): 0.832 x 0.756 m, 0.423 m tall,
 *   on y = 0, +Z front. The anchor block, the top, left and front blocks, the chunk, the propped
 *   slab, the four pebbles and the three moss patches keep their source places. Each stone part is
 *   held inside the measured extent of its source part.
 * One idea: separate blocks of broken wall with flat faces and dark seams between them.
 * Shape language: hewn boxes, knocked-off corners, cracks cut open, angular pebbles.
 * Palette: cool and warm slate greys, pale worn arrises, dark seams, dull olive moss.
 * Rig/animation: none (a static prop).
 */

const STONE = rgb('#575b61');
const STONE_PALE = rgb('#7d7d79');
const STONE_COOL = rgb('#454e59');
const STONE_WARM = rgb('#625e59');
const STONE_DARK = rgb('#34383e');
const EDGE = rgb('#9c9b94');
const SEAM = rgb('#1f2023');
const EARTH = rgb('#4b4135');
const MOSS = rgb('#5d6839');
const MOSS_DARK = rgb('#39442a');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/** A knocked-off corner or edge: direction in the block frame, and the depth of the cut. */
type Cut = readonly [Vec3, number];
/** An open crack: a polyline on one face. `axis` is the face normal, `side` picks the face. */
interface Crack {
  readonly axis: 0 | 1 | 2;
  readonly side: 1 | -1;
  readonly points: readonly (readonly [number, number])[];
}

/** A broken block in its own frame: a sharp box, cut by planes and split by cracks. */
function hewn(size: Vec3, cuts: readonly Cut[], cracks: readonly Crack[] = []): Sdf {
  const half: Vec3 = [size[0] / 2, size[1] / 2, size[2] / 2];
  let block = sdf.box(size, 0.004);
  for (const [n, depth] of cuts) {
    const len = Math.hypot(...n);
    const support = (Math.abs(n[0]) * half[0] + Math.abs(n[1]) * half[1] + Math.abs(n[2]) * half[2]) / len;
    block = block.intersect(sdf.halfSpace(n, support - depth));
  }
  for (const { axis, side, points } of cracks) {
    const u = axis === 0 ? 2 : 0;
    const v = axis === 1 ? 2 : 1;
    const at = (p: readonly [number, number]): Vec3 => {
      const out: [number, number, number] = [0, 0, 0];
      out[axis] = side * (half[axis] + 0.001);
      out[u] = p[0];
      out[v] = p[1];
      return out;
    };
    const runs = points.slice(1).map((p, i) => sdf.cone(at(points[i]!), at(p), 0.0095 - i * 0.0012, 0.0083 - i * 0.0012));
    block = block.subtract(sdf.union(...runs));
  }
  return block;
}

/** The measured extent of a source part, so that a sharp block ends where the soft one did. */
const extent = (min: Vec3, max: Vec3): Sdf =>
  sdf
    .box([max[0] - min[0], max[1] - min[1], max[2] - min[2]])
    .at((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);

const anchor = hewn(
  [0.4, 0.26, 0.28],
  [
    [[1, 1, 1], 0.05],
    [[-1, 1, 0.3], 0.028],
    [[1, -0.2, -1], 0.04],
    [[-1, 0, 1], 0.022],
    [[0, 1, -1], 0.025],
  ],
  [
    { axis: 2, side: 1, points: [[0.05, 0.14], [0.02, 0.05], [0.055, -0.01], [0.035, -0.07]] },
    { axis: 2, side: -1, points: [[-0.07, 0.14], [-0.04, 0.04], [-0.08, -0.05]] },
    { axis: 1, side: 1, points: [[0.04, 0.14], [0.085, 0.04], [0.07, -0.03]] },
  ],
)
  .rotateY(18)
  .rotateX(-7)
  .rotateZ(8)
  .at(0.05, 0.16, -0.05)
  .intersect(extent([-0.179, 0.003, -0.241], [0.279, 0.315, 0.139]));

const top = hewn(
  [0.18, 0.13, 0.16],
  [
    [[-1, 1, 1], 0.035],
    [[1, -1, 1], 0.022],
    [[1, 1, -1], 0.018],
    [[-1, 0, -1], 0.014],
  ],
  [{ axis: 2, side: 1, points: [[0.03, 0.07], [0.005, 0.015], [0.03, -0.025]] }],
)
  .rotateY(-12)
  .rotateZ(12)
  .at(-0.06, 0.345, 0.03)
  .intersect(extent([-0.157, 0.271, -0.058], [0.043, 0.421, 0.122]));

const left = hewn(
  [0.24, 0.2, 0.22],
  [
    [[-1, 1, 1], 0.05],
    [[1, 0, 1], 0.02],
    [[-1, 1, -1], 0.022],
    [[1, 1, 0], 0.016],
  ],
  [
    { axis: 2, side: 1, points: [[-0.04, 0.11], [-0.01, 0.035], [-0.04, -0.02]] },
    { axis: 0, side: -1, points: [[0.01, 0.11], [-0.025, 0.02], [0.005, -0.05]] },
  ],
)
  .rotateY(-24)
  .rotateX(6)
  .rotateZ(-6)
  .at(-0.22, 0.11, 0.05)
  .intersect(extent([-0.365, 0, -0.088], [-0.075, 0.223, 0.187]));

const front = hewn(
  [0.26, 0.16, 0.22],
  [
    [[1, 1, 1], 0.03],
    [[-1, 1, 0], 0.028],
    [[-1, 0, 1], 0.016],
    [[1, 1, -1], 0.04],
  ],
  [{ axis: 1, side: 1, points: [[-0.02, 0.11], [0.015, 0.035], [-0.01, -0.02], [0.02, -0.06]] },
    { axis: 2, side: 1, points: [[0.015, 0.08], [-0.015, 0.02], [0.005, -0.02]] }],
)
  .rotateY(30)
  .rotateX(2)
  .at(0.17, 0.075, 0.19)
  .intersect(extent([0.018, 0, 0.043], [0.321, 0.158, 0.336]));

const chunk = hewn(
  [0.15, 0.11, 0.14],
  [
    [[-1, 1, 1], 0.03],
    [[1, 1, 0], 0.018],
    [[-1, -1, -1], 0.02],
  ],
)
  .rotateY(8)
  .rotateZ(-14)
  .at(-0.1, 0.2, -0.04)
  .intersect(extent([-0.184, 0.132, -0.114], [-0.016, 0.265, 0.034]));

const slab = hewn(
  [0.28, 0.07, 0.24],
  [
    [[1, 0, -1], 0.04],
    [[-1, 0, 1], 0.03],
    [[1, 1, 1], 0.012],
  ],
  [
    { axis: 1, side: 1, points: [[0.01, 0.12], [-0.02, 0.04], [0.02, -0.03], [-0.005, -0.12]] },
    { axis: 1, side: -1, points: [[-0.08, -0.12], [-0.05, -0.03], [-0.09, 0.03]] },
  ],
)
  .rotateX(-34)
  .rotateZ(4)
  .at(-0.03, 0.07, -0.26)
  .intersect(extent([-0.173, 0, -0.371], [0.112, 0.165, -0.148]));

/** An angular stone: a lump filling its source extent, hewn to a few flat faces. */
function pebble(min: Vec3, max: Vec3, seed: number): Sdf {
  const c: Vec3 = [(min[0] + max[0]) / 2, (max[1] - 0.012) / 2, (min[2] + max[2]) / 2];
  const r: Vec3 = [(max[0] - min[0]) / 2, (max[1] + 0.012) / 2, (max[2] - min[2]) / 2];
  let stone = sdf.box([r[0] * 2, r[1] * 2, r[2] * 2], 0.004);
  for (let i = 0; i < 6; i++) {
    const a = ((i + noise.random(seed, i, 3) * 0.6) / 6) * Math.PI * 2;
    const up = i % 2 ? 0.9 : 0.15;
    const n: Vec3 = [Math.cos(a), up, Math.sin(a)];
    const len = Math.hypot(...n);
    const reach = Math.hypot((n[0] / len) * r[0], (n[1] / len) * r[1], (n[2] / len) * r[2]);
    stone = stone.intersect(sdf.halfSpace(n, reach * (1 + noise.random(seed, i, 5) * 0.1)));
  }
  return stone.at(...c);
}

const pebbles = [
  pebble([-0.413, 0, -0.192], [-0.305, 0.068, -0.09], 11),
  pebble([0.32, 0, 0.037], [0.418, 0.06, 0.125], 12),
  pebble([0.019, 0, 0.298], [0.101, 0.05, 0.383], 13),
  pebble([-0.337, 0, 0.184], [-0.26, 0.045, 0.256], 14),
];

const big = [anchor, top, left, front, chunk, slab];
const parts = [...big, ...pebbles];

/** V grooves where two blocks meet, so that each block keeps its own outline. */
const seams = big.flatMap((a, i) => big.slice(i + 1).map((b) => a.shell(0.017).intersect(b.shell(0.017))));

const heap = sdf.union(...parts);
const stone = heap.subtract(sdf.union(...seams)).intersect(sdf.halfSpace([0, -1, 0], 0));

/** One tone per part, so that neighbours differ. */
const TONES: readonly Rgb[] = [
  STONE,
  STONE_PALE,
  STONE_COOL,
  STONE_WARM,
  STONE_DARK,
  mixRgb(STONE_COOL, STONE_PALE, 0.35),
  STONE_PALE,
  STONE,
  STONE_WARM,
  STONE_COOL,
];

const stonePaint = (x: number, y: number, z: number): Rgb => {
  let id = 0;
  let own = Infinity;
  let next = Infinity;
  parts.forEach((p, i) => {
    const d = Math.abs(p.dist(x, y, z));
    if (d < own) {
      next = own;
      own = d;
      id = i;
    } else if (d < next) next = d;
  });
  const part = parts[id]!;
  const e = 0.009;
  const around =
    (part.dist(x + e, y, z) +
      part.dist(x - e, y, z) +
      part.dist(x, y + e, z) +
      part.dist(x, y - e, z) +
      part.dist(x, y, z + e) +
      part.dist(x, y, z - e)) /
    6;
  const bend = (around - part.dist(x, y, z)) / e;
  const up = (part.dist(x, y + 0.003, z) - part.dist(x, y - 0.003, z)) / 0.006;

  let c = TONES[id]!;
  const broad = noise.fbm(x * 7, y * 7, z * 7, 3, 3 + id);
  c = mixRgb(c, STONE_DARK, clamp01(broad * 1.8) * 0.4);
  c = mixRgb(c, STONE_PALE, clamp01(-broad * 1.8) * 0.3);
  c = mixRgb(c, STONE_PALE, smoothstep(0.4, 0.95, up) * 0.45);
  c = mixRgb(c, EDGE, smoothstep(0.09, 0.2, bend) * 0.6);
  // Contact shade next to another block, and soil at the floor.
  c = mixRgb(c, SEAM, (1 - smoothstep(0.004, 0.024, next)) * 0.75);
  // The inside of a crack or a groove lies under the hewn faces.
  c = mixRgb(c, SEAM, smoothstep(0.002, 0.006, own) * 0.6);
  c = mixRgb(c, EARTH, (1 - smoothstep(0.006, 0.05, y + broad * 0.02)) * 0.55);
  return c;
};

/** A thin mat of moss that follows the stone surface inside one ragged plan outline. */
const mat = (at: Vec3, size: Vec3, seed: number): Sdf =>
  heap
    .round(0.007)
    .subtract(heap.round(-0.008))
    .intersect(
      sdf.union(
        sdf.ellipsoid(size).at(...at),
        sdf.ellipsoid([size[0] * 0.55, size[1], size[2] * 0.55]).at(at[0] + size[0] * 0.7, at[1], at[2] + size[2] * (seed % 2 ? 0.5 : -0.4)),
        sdf.ellipsoid([size[0] * 0.45, size[1], size[2] * 0.5]).at(at[0] - size[0] * 0.55, at[1], at[2] + size[2] * 0.65),
      ),
    );

export default defineAsset({
  name: 'rubble',
  description:
    'Riven Lands rubble: broken grey wall blocks with flat faces and open cracks, a propped floor slab, angular pebbles, and dull moss on the shaded side.',
  detail: 0.007,
  reference: 'packs/riven-lands/mockups/game-set/rubble.jpg',
  texture: { size: 1024 },

  build(k) {
    k.body('stone', stone.paintFn(stonePaint), {
      color: STONE,
      roughness: 0.92,
      metalness: 0,
      detail: 0.0065,
      maxTriangles: 2700,
      paintWeight: 2,
      bump: (x, y, z) =>
        0.0016 * noise.fbm(x * 45, y * 45, z * 45, 2, 8) + 0.0006 * noise.noise3(x * 100, y * 100, z * 100, 4),
    });

    const moss = sdf.union(
      mat([-0.26, 0.205, 0.04], [0.09, 0.05, 0.07], 2),
      mat([-0.075, 0.29, -0.075], [0.085, 0.045, 0.06], 5),
      mat([-0.05, 0.14, -0.235], [0.07, 0.055, 0.065], 8),
    );
    const mossPainted = moss.paintFn((x, y, z) => {
      const n = noise.fbm(x * 22, y * 22, z * 22, 3, 21);
      return mixRgb(MOSS_DARK, MOSS, clamp01(n * 1.3 + 0.5));
    });
    k.body('moss', mossPainted, {
      color: MOSS,
      roughness: 0.95,
      metalness: 0,
      detail: 0.0055,
      maxTriangles: 550,
      paintWeight: 1,
      bump: (x, y, z) => 0.0014 * noise.fbm(x * 90, y * 90, z * 90, 2, 6),
    });
  },
});
