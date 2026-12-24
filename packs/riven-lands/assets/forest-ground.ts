import { defineAsset, mixRgb, noise, profile, rgb, Sdf, sdf, type Rgb } from '../../../src/index.js';

/**
 * forest-ground (Riven Lands) — a 2 x 2 m modular forest-floor tile.
 *
 * Same footprint, pivot, body names and part positions as the Chibi Quest source: a 0.3 m slab
 *   with its top at y = 0, the fallen leaves, three twigs and one small mushroom.
 * Surface: dark loam broken by soft moss beds, dull autumn leaves, weathered twigs, and a moss
 *   lip over dark soil with bedded stones on the sides.
 * The ground paint uses lattice noise that wraps at 2 m, so copies join without a seam.
 */

const loam = rgb('#4e4030');
const loamDeep = rgb('#423729');
const earth = rgb('#665640');
const moss = rgb('#4b5432');
const mossDeep = rgb('#3d462b');
const mossLight = rgb('#5e683a');

const leafPale = rgb('#93783f');
const leafBrown = rgb('#7b492d');
const leafDeep = rgb('#503422');

const twigBark = rgb('#80684a');
const twigDeep = rgb('#42301f');
const cutWood = rgb('#a48c66');
const capBrown = rgb('#80503a');
const capDeep = rgb('#4e3022');
const stemPale = rgb('#b0a086');

const SLAB = 0.3;
const SLAB_CELL = 0.01999999999;
const soil = rgb('#3b2d21');
const root = rgb('#6e573c');
const strata = rgb('#261d16');
const stone = rgb('#575243');
const stoneDeep = rgb('#39362b');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (from: number, to: number, v: number): number => {
  const t = clamp01((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// ------------------------------------------------------------------ tiling noise
/** Value noise in [-1, 1] on a lattice of `cells` cells that wraps at the 2 m tile edge. */
function tile(x: number, z: number, cells: number, seed: number): number {
  const u = (x + 1) * 0.5 * cells;
  const v = (z + 1) * 0.5 * cells;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = smooth(0, 1, u - i);
  const fv = smooth(0, 1, v - j);
  const at = (a: number, b: number) => noise.random(((a % cells) + cells) % cells, ((b % cells) + cells) % cells, seed);
  return lerp(lerp(at(i, j), at(i + 1, j), fu), lerp(at(i, j + 1), at(i + 1, j + 1), fu), fv) * 2 - 1;
}

// ------------------------------------------------------------------ side paint
const STONES: ReadonlyArray<readonly [along: number, y: number, rx: number, ry: number]> = [
  [-0.74, -0.19, 0.085, 0.045],
  [-0.35, -0.25, 0.05, 0.028],
  [0.08, -0.17, 0.065, 0.038],
  [0.47, -0.23, 0.1, 0.048],
  [0.8, -0.14, 0.045, 0.026],
];

function sideColorAt(x: number, y: number, z: number): Rgb {
  const along = Math.abs(x) > Math.abs(z) ? z : x;
  const drip = 0.06 + 0.02 * Math.sin(along * Math.PI * 3 + 0.7) + 0.015 * Math.sin(along * Math.PI * 7 + 2.1);
  if (y > -drip) return mixRgb(groundColorAt(x, 0, z), mossDeep, 0.8 * clamp01(-y / drip));

  let c = mixRgb(soil, strata, 0.1 + (-y / SLAB) * 0.55);
  const band = Math.sin((y + 0.02 * Math.sin(along * Math.PI * 2)) * 70);
  c = mixRgb(c, strata, Math.max(0, band - 0.6) * 0.8);
  const n = noise.fbm(along * 9, y * 9, 3.1, 2);
  if (n > 0.4) c = mixRgb(c, root, Math.min(1, (n - 0.4) * 6) * 0.7);
  for (const [sa, sy, rx, ry] of STONES) {
    const d =
      (Math.abs((along - sa) / rx) ** 3 + Math.abs((y - sy) / ry) ** 3) ** (1 / 3) +
      0.3 * noise.fbm(along * 30, y * 30, sa * 7, 2);
    if (d < 1.25) {
      const face = mixRgb(stone, stoneDeep, smooth(sy + ry * 0.4, sy - ry * 0.8, y));
      c = mixRgb(mixRgb(c, strata, smooth(1.25, 1.05, d) * 0.7), face, smooth(1.05, 0.9, d));
    }
  }
  return c;
}

// ------------------------------------------------------------------ ground paint
function groundColorAt(x: number, y: number, z: number): Rgb {
  if (y < -0.01) return sideColorAt(x, y, z);

  const wx = x + 0.05 * tile(x, z, 9, 61) + 0.035 * tile(x, z, 23, 62);
  const wz = z + 0.05 * tile(x, z, 9, 63) + 0.035 * tile(x, z, 23, 64);
  const bed = tile(wx, wz, 6, 3) * 0.5 + tile(wx, wz, 12, 17) * 0.6;
  const tone = tile(wx, wz, 6, 29);
  const grain = tile(x, z, 34, 41);

  let c = mixRgb(loam, loamDeep, smooth(0.05, 0.6, -tone));
  c = mixRgb(c, earth, smooth(0.15, 0.7, tone) * 0.6);

  const clump = tile(wx, wz, 27, 75);
  const cover = smooth(0.0, 0.14, bed + 0.12 * clump);
  let green = mixRgb(moss, mossDeep, smooth(0.0, 0.55, -tile(wx, wz, 11, 71)));
  green = mixRgb(green, mossLight, smooth(0.25, 0.6, bed) * smooth(-0.3, 0.5, tile(wx, wz, 13, 73)));
  green = mixRgb(green, clump > 0 ? mossLight : mossDeep, Math.abs(clump) * 0.45);
  c = mixRgb(c, green, cover * 0.92);

  c = mixRgb(c, loamDeep, smooth(0.3, 0.75, tile(wx, wz, 17, 83)) * (1 - cover) * 0.55);
  c = mixRgb(c, leafDeep, smooth(0.42, 0.72, tile(wx, wz, 21, 123)) * 0.45);
  return mixRgb(c, grain > 0 ? mossLight : loamDeep, Math.abs(grain) * 0.12);
}

// The surface mesher cuts a box edge off unless each face lies just outside a grid plane.
function squareSlab(): Sdf {
  const box = sdf.box([2, SLAB, 2]).at(0, -SLAB / 2, 0);
  const inset = (size: number) => (size - Math.floor(size / SLAB_CELL) * SLAB_CELL) / 2;
  const side = 1 - inset(2);
  const cap = inset(SLAB);
  return new Sdf(box.dist, { min: [-side, -SLAB + cap, -side], max: [side, -cap, side] }, box.color, box.tags);
}

const slab = squareSlab();

// Near the top the bake uses a flat plane, so the side faces do not tilt the normals at a tile joint.
const groundBump = (x: number, y: number, z: number): number =>
  y > -0.008
    ? slab.dist(x, y, z) - y + 0.0022 * tile(x, z, 36, 91) + 0.0012 * tile(x, z, 80, 92)
    : 0.003 * noise.fbm(x * 22, y * 30, z * 22, 2, 7);

// ------------------------------------------------------------------ leaves
interface LeafSpec {
  readonly x: number;
  readonly z: number;
  readonly rot: number;
  readonly len: number;
  readonly wid: number;
  readonly h: number;
  readonly color: Rgb;
}

const LEAVES: LeafSpec[] = (() => {
  const out: LeafSpec[] = [];
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      if (noise.random(i, j, 5) < 0.06) continue;
      const rx = noise.random(i, j, 11);
      const rz = noise.random(i, j, 17);
      const rr = noise.random(i, j, 23);
      const rs = noise.random(i, j, 31);
      const rc = noise.random(i, j, 37);
      out.push({
        x: -0.72 + i * 0.36 + (rx - 0.5) * 0.26,
        z: -0.72 + j * 0.36 + (rz - 0.5) * 0.26,
        rot: rr * Math.PI,
        len: 0.048 + rs * 0.028,
        wid: 0.034 + rs * 0.016,
        h: 0.013 + rr * 0.005,
        color: rc < 0.46 ? leafPale : rc < 0.8 ? leafBrown : leafDeep,
      });
    }
  }
  return out;
})();

/** A pointed leaf outline over a low dome, with the length and width of the source leaf. */
function leafShape(l: LeafSpec) {
  const outline = profile.polygon(
    (
      [
        [1, 0],
        [0.55, 0.68],
        [0, 1],
        [-0.6, 0.82],
        [-1, 0],
        [-0.6, -0.82],
        [0, -1],
        [0.55, -0.68],
      ] as const
    ).map(([a, b]): [number, number] => [a * l.len, b * l.wid]),
  );
  return sdf
    .extrude(outline, 0.08)
    .rotateX(90)
    .intersect(sdf.ellipsoid([l.len * 1.3, l.h, l.wid * 1.4]))
    .rotateY((l.rot * 180) / Math.PI)
    .at(l.x, 0.002, l.z);
}

function leafColorAt(x: number, y: number, z: number): Rgb {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < LEAVES.length; i++) {
    const l = LEAVES[i]!;
    const d = (x - l.x) * (x - l.x) + (z - l.z) * (z - l.z);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const l = LEAVES[best]!;
  let c = mixRgb(l.color, leafDeep, noise.random(best, 3, 9) * 0.2);
  const across = Math.abs((x - l.x) * Math.sin(l.rot) + (z - l.z) * Math.cos(l.rot));
  c = mixRgb(c, leafDeep, smooth(0.008, 0.002, across) * 0.6);
  if (y < 0.006) c = mixRgb(c, leafDeep, clamp01((0.006 - y) / 0.01) * 0.4);
  return c;
}

// ------------------------------------------------------------------ twigs
interface TwigSpec {
  readonly a: [number, number, number];
  readonly b: [number, number, number];
  readonly c: [number, number, number];
}

const TWIG_SINK = 0.0028;

function twig(cx: number, cz: number, angleDeg: number, length: number, r: number, farDrop = 0): { spec: TwigSpec; r: number } {
  const a = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(a) * length * 0.5;
  const dz = Math.sin(a) * length * 0.5;
  return {
    spec: {
      a: [cx - dx, r * 0.6 - TWIG_SINK, cz - dz],
      b: [cx, r - TWIG_SINK, cz],
      c: [cx + dx, r * 0.5 - TWIG_SINK - farDrop, cz + dz],
    },
    r,
  };
}

const TWIGS = [
  twig(-0.46, 0.22, 38, 0.27, 0.0085),
  twig(0.36, -0.4, -24, 0.23, 0.0075),
  twig(0.6, 0.44, 112, 0.2, 0.0065, 0.0025),
];

const twigShape = () =>
  sdf.union(
    ...TWIGS.map(({ spec, r }) =>
      sdf.chain(
        [
          [...spec.a, r * 0.6],
          [...spec.b, r],
          [...spec.c, r * 0.5],
        ],
        0.004,
      ),
    ),
  );

function twigColorAt(x: number, y: number, z: number): Rgb {
  let tip = Infinity;
  for (const { spec } of TWIGS) {
    tip = Math.min(
      tip,
      Math.hypot(x - spec.a[0], y - spec.a[1], z - spec.a[2]),
      Math.hypot(x - spec.c[0], y - spec.c[1], z - spec.c[2]),
    );
  }
  let c = mixRgb(twigBark, twigDeep, clamp01(0.4 + noise.fbm(x * 30, y * 20, z * 30, 2, 5) * 0.6) * 0.5);
  c = mixRgb(c, cutWood, clamp01((0.026 - tip) / 0.02) * 0.6);
  return mixRgb(c, twigDeep, clamp01((0.004 - y) / 0.012) * 0.45);
}

// ------------------------------------------------------------------ mushroom
const MUSHROOM_X = 0.5;
const MUSHROOM_Z = -0.06;

function mushroomShape() {
  const stem = sdf.cylinder(0.012, 0.028, 0.004).at(MUSHROOM_X, 0.008, MUSHROOM_Z);
  const cap = sdf.ellipsoid([0.033, 0.013, 0.033]).at(MUSHROOM_X, 0.017, MUSHROOM_Z);
  return stem.smoothUnion(0.006, cap);
}

function mushroomColorAt(x: number, y: number, z: number): Rgb {
  const d = Math.hypot(x - MUSHROOM_X, z - MUSHROOM_Z);
  let top = mixRgb(capBrown, capDeep, clamp01((d - 0.016) / 0.018) * 0.7);
  top = mixRgb(top, capDeep, clamp01((0.018 - y) / 0.016) * 0.5);
  return mixRgb(stemPale, top, clamp01((y - 0.009) / 0.008));
}

const mushroomBump = (x: number, y: number, z: number): number => 0.0006 * noise.fbm(x * 90, y * 90, z * 90, 2, 13);

// ------------------------------------------------------------------ asset
export default defineAsset({
  name: 'forest-ground',
  description:
    'A 2 m square modular forest-floor tile, a 0.3 m slab with its top at y = 0: dark loam and moss beds scattered with dull autumn leaves, three small twigs and a small mushroom, over dark soil sides with bedded stones.',
  detail: 0.02,
  texture: { size: 1024 },

  build(k) {
    k.body('ground', slab.paintFn(groundColorAt), {
      color: '#4c5930',
      roughness: 0.95,
      metalness: 0,
      detail: SLAB_CELL,
      maxTriangles: 4000,
      textureDensity: 2,
      bump: groundBump,
    });

    k.body('leaves', sdf.union(...LEAVES.map(leafShape)).paintFn(leafColorAt), {
      color: '#a5843f',
      roughness: 0.9,
      metalness: 0,
      detail: 0.01,
      maxTriangles: 1370,
      maxError: 0.004,
      paintWeight: 2,
    });

    k.body('twigs', twigShape().paintFn(twigColorAt), {
      color: '#80684a',
      roughness: 0.9,
      metalness: 0,
      detail: 0.006,
      maxTriangles: 250,
    });

    k.body('mushroom', mushroomShape().paintFn(mushroomColorAt), {
      color: '#80503a',
      roughness: 0.85,
      metalness: 0,
      detail: 0.007,
      maxTriangles: 240,
      bump: mushroomBump,
    });
  },
});
