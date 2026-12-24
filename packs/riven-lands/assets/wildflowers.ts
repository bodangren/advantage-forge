import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb } from '../../../src/index.js';
import { add, bezier, clamp01, cross, frame, mul, smoothstep, Soup, sub, unit, type V3 } from './parts/foliage.js';

/**
 * Design note - Riven Lands wildflowers, from mockups/game-set/wildflowers.jpg.
 *
 * Role: meadow set dressing for the Riven fields; one airy clump that reads at 128 px.
 * Same body names as the Chibi Quest source: mound, stems, buds, leavesDark, leaves,
 * flowersRed, flowersWhite, flowersYellow; about 0.5 m tall on y = 0, facing +Z.
 * The one idea: thin-petalled daisies on tall fine stems, each head turned its own way.
 * Riven treatment: clay (#8a5a44), muted gold (#9a8a55) and weathered bone (#b5a98a) petals
 * with dark umber centers, deep forest (#39483a) and moss-green (#5a6b45) toothed leaves,
 * and a small low clump of dry earth-brown and dried-grass blades at the foot.
 * Foliage rule: every stem and leaf starts inside the dry clump.
 * Rig/animation: none (matches the Chibi Quest source).
 */

const EARTH = rgb('#6b5540');
const DRIED = rgb('#8a7a4a');
const STRAW = rgb('#a2915c');
const STEM = rgb('#46533a');
const LEAF_DEEP = rgb('#34432f');
const LEAF_MID = rgb('#4e5f3d');
const LEAF_LIT = rgb('#6b7a4c');
const UMBER = rgb('#3d3024');
const POLLEN = rgb('#8a6a3a');

type Tone = 'clay' | 'bone' | 'gold';

const TONES: Record<Tone, readonly [Rgb, Rgb]> = {
  clay: [rgb('#7d4a38'), rgb('#b07458')],
  bone: [rgb('#a89a80'), rgb('#dcd3bd')],
  gold: [rgb('#8f7c46'), rgb('#c4af6a')],
};

interface Flower {
  readonly head: V3;
  readonly r: number;
  readonly tone: Tone;
  /** Direction the face looks: compass turn (0 = front) and elevation above the horizon. */
  readonly turn: number;
  readonly up: number;
}

const FLOWERS: readonly Flower[] = [
  { head: [-0.04, 0.462, -0.09], r: 0.058, tone: 'clay', turn: -35, up: 62 },
  { head: [0.11, 0.452, -0.02], r: 0.056, tone: 'clay', turn: 55, up: 55 },
  { head: [-0.2, 0.385, 0.01], r: 0.06, tone: 'bone', turn: -20, up: 45 },
  { head: [0.23, 0.4, -0.09], r: 0.054, tone: 'gold', turn: 140, up: 58 },
  { head: [0.03, 0.31, 0.12], r: 0.062, tone: 'bone', turn: 8, up: 48 },
  { head: [-0.12, 0.29, 0.1], r: 0.055, tone: 'gold', turn: -55, up: 66 },
  { head: [0.17, 0.27, 0.09], r: 0.055, tone: 'gold', turn: 40, up: 50 },
  { head: [-0.14, 0.35, -0.14], r: 0.052, tone: 'clay', turn: -150, up: 52 },
  { head: [-0.25, 0.23, 0.08], r: 0.048, tone: 'clay', turn: -85, up: 44 },
];

/** Spread of the clump, so it keeps the footprint of the source. */
const spread = (p: V3): V3 => [p[0] * 1.22, p[1], p[2] * 1.6];

const faceOf = (f: Flower): V3 => {
  const t = (f.turn * Math.PI) / 180;
  const u = (f.up * Math.PI) / 180;
  return [Math.sin(t) * Math.cos(u), Math.sin(u), Math.cos(t) * Math.cos(u)];
};

/** A head of separate thin petals around a small raised center, on a green cup. */
function pushHead(soup: Soup, f: Flower, seed: number): void {
  const n = faceOf(f);
  const [x, y] = frame(n);
  const petals = 11 + (seed % 3);
  const [inner, outer] = TONES[f.tone];
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + noise.random(i, seed) * 0.12;
    const out = add(mul(x, Math.cos(a)), mul(y, Math.sin(a)));
    const across = cross(n, out);
    const length = f.r * (0.88 + 0.2 * noise.random(i, seed, 3));
    const half = f.r * 0.16;
    const lift = 0.1 + 0.16 * noise.random(i, seed, 5) + (i % 2) * 0.05;
    const at = (s: number, w: number, h: number): V3 =>
      add(add(add(f.head, mul(out, s * length)), mul(across, w * half)), mul(n, h * f.r));
    const root = soup.vert(at(0.12, 0, 0.02), inner);
    const left = soup.vert(at(0.62, 1, lift * 0.8), mixRgb(inner, outer, 0.6));
    const mid = soup.vert(at(0.6, 0, lift * 0.45), mixRgb(inner, outer, 0.35));
    const right = soup.vert(at(0.62, -1, lift * 0.8), mixRgb(inner, outer, 0.6));
    const tipL = soup.vert(at(0.98, 0.45, lift), outer);
    const tipR = soup.vert(at(0.98, -0.45, lift), outer);
    soup.tri(root, mid, left);
    soup.tri(root, right, mid);
    soup.quad(left, mid, tipR, tipL);
    soup.tri(mid, right, tipR);
  }
  // The center dome.
  const ring = (radius: number, height: number, color: Rgb): number[] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return soup.vert(
        add(f.head, add(add(mul(x, Math.cos(a) * radius), mul(y, Math.sin(a) * radius)), mul(n, height))),
        color,
      );
    });
  const low = ring(f.r * 0.26, f.r * 0.04, UMBER);
  const high = ring(f.r * 0.17, f.r * 0.19, mixRgb(UMBER, POLLEN, 0.55));
  const top = soup.vert(add(f.head, mul(n, f.r * 0.25)), UMBER);
  for (let i = 0; i < 8; i++) soup.quad(low[i]!, low[(i + 1) % 8]!, high[(i + 1) % 8]!, high[i]!);
  soup.fan(top, high);
  // The green cup under the petals.
  const cup = ring(f.r * 0.24, f.r * 0.01, STEM);
  const neck = soup.vert(add(f.head, mul(n, -f.r * 0.3)), STEM);
  for (let i = 0; i < 8; i++) soup.tri(neck, cup[(i + 1) % 8]!, cup[i]!);
}

/** A thin stem that bows outward and enters the head from behind. */
const stemPath = (foot: V3, head: V3, face: V3): V3[] => {
  const p1: V3 = [foot[0] + (head[0] - foot[0]) * 0.15, head[1] * 0.45, foot[2] + (head[2] - foot[2]) * 0.15];
  const p2 = add(head, mul(face, -0.11));
  return Array.from({ length: 8 }, (_, i) => bezier(foot, p1, p2, add(head, mul(face, -0.012)), i / 7));
};

/** A lance leaf with a toothed edge: a keeled spine with points on both sides. */
function pushLeaf(soup: Soup, base: V3, tip: V3, width: number, color: Rgb): void {
  const rise: V3 = [0, Math.abs(tip[1] - base[1]) * 0.35 + 0.015, 0];
  const p1 = add(add(base, mul(sub(tip, base), 0.3)), rise);
  const p2 = add(add(base, mul(sub(tip, base), 0.7)), rise);
  const steps = 10;
  let prev: number[] | null = null;
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const p = bezier(base, p1, p2, tip, s);
    const t = unit(sub(bezier(base, p1, p2, tip, s + 0.03), p));
    const side = unit(cross(t, [0, 1, 0]));
    const tooth = i % 2 === 1 ? 1 : 0.22;
    const w = width * Math.sin(Math.PI * clamp01(0.08 + s * 0.92)) * tooth;
    const forward = mul(t, tooth === 1 ? 0.016 : 0);
    const c = mixRgb(color, LEAF_LIT, smoothstep(0.4, 1, s) * 0.35);
    const row = [
      soup.vert(add(add(p, mul(side, w)), forward), c),
      soup.vert(sub(p, [0, w * 0.4, 0]), mixRgb(c, LEAF_DEEP, 0.4)),
      soup.vert(add(sub(p, mul(side, w)), forward), c),
    ];
    if (prev) {
      soup.quad(prev[0]!, row[0]!, row[1]!, prev[1]!);
      soup.quad(prev[1]!, row[1]!, row[2]!, prev[2]!);
    }
    prev = row;
  }
}

/** A dry grass blade: three short segments that bend outward to a point. */
function pushStraw(soup: Soup, i: number): void {
  const r = (s: number): number => noise.random(i, s, 137);
  const a = i * 2.39996323;
  const out: V3 = [Math.cos(a), 0, Math.sin(a)];
  const side: V3 = [-out[2], 0, out[0]];
  const from = 0.105 * Math.sqrt(r(1));
  const reach = from + 0.02 + 0.075 * r(2);
  const height = 0.035 + 0.1 * r(3) * (1 - from * 5);
  const p0 = mul(out, from);
  const p3 = add(mul(out, reach), [0, height * (0.45 + 0.55 * r(4)), 0]);
  const p1 = add(p0, [0, height * 0.7, 0]);
  const p2 = add(mul(out, (from + reach) / 2), [0, height * 1.1, 0]);
  const tone = mixRgb(mixRgb(EARTH, DRIED, r(5)), STRAW, r(6) > 0.7 ? 0.7 : 0);
  let prev: [number, number] | null = null;
  for (let j = 0; j < 3; j++) {
    const s = j / 3;
    const p = bezier(p0, p1, p2, p3, s);
    const w = 0.0042 * (1 - s * 0.6);
    const c = mixRgb(EARTH, tone, clamp01(0.3 + s * 1.4));
    const row: [number, number] = [soup.vert(add(p, mul(side, w)), c), soup.vert(sub(p, mul(side, w)), c)];
    if (prev) soup.quad(prev[0], row[0], row[1], prev[1]);
    prev = row;
  }
  soup.tri(prev![0], soup.vert(p3, tone), prev![1]);
}

interface LeafSpec {
  readonly base: V3;
  readonly tip: V3;
  readonly width: number;
}

const LEAVES_DARK: readonly LeafSpec[] = [
  { base: [0.0, 0.03, -0.03], tip: [-0.03, 0.27, -0.14], width: 0.022 },
  { base: [-0.03, 0.03, 0.0], tip: [-0.2, 0.2, -0.05], width: 0.022 },
  { base: [0.03, 0.03, 0.0], tip: [0.21, 0.21, -0.02], width: 0.022 },
  { base: [0.0, 0.03, 0.02], tip: [0.07, 0.19, 0.17], width: 0.021 },
  { base: [-0.02, 0.03, 0.02], tip: [-0.19, 0.11, 0.15], width: 0.02 },
  { base: [0.02, 0.03, -0.02], tip: [0.16, 0.14, -0.17], width: 0.02 },
];

const LEAVES_MID: readonly LeafSpec[] = [
  { base: [-0.02, 0.03, 0.02], tip: [-0.07, 0.24, 0.1], width: 0.019 },
  { base: [0.03, 0.03, 0.02], tip: [0.24, 0.1, 0.13], width: 0.019 },
  { base: [-0.03, 0.03, -0.02], tip: [-0.23, 0.12, -0.13], width: 0.019 },
  { base: [0.02, 0.03, -0.02], tip: [0.1, 0.3, -0.08], width: 0.018 },
  { base: [-0.02, 0.03, 0.0], tip: [-0.1, 0.33, 0.0], width: 0.017 },
  { base: [0.02, 0.03, 0.0], tip: [0.13, 0.32, 0.06], width: 0.017 },
];

interface Bud {
  readonly top: V3;
}

const BUDS: readonly Bud[] = [
  { top: [-0.26, 0.34, -0.06] },
  { top: [0.05, 0.4, 0.02] },
  { top: [0.27, 0.3, 0.02] },
  { top: [-0.07, 0.4, 0.04] },
];

const footOf = (p: V3, i: number): V3 => [p[0] * 0.18 + (noise.random(i, 9) - 0.5) * 0.04, 0.02, p[2] * 0.2];

export default defineAsset({
  name: 'wildflowers',
  description:
    'Riven Lands wildflower clump: thin-petalled clay, gold and bone daisies on fine stems with toothed leaves over a small tuft of dry grass.',
  reference: 'packs/riven-lands/mockups/game-set/wildflowers.jpg',
  detail: 0.005,
  texture: { size: 1024 },

  build(k) {
    // A low earth mound gives the textured SDF body the pack requires (FR-4).
    // The straw tuft mesh keeps the accepted grassy look on top.
    const moundBase = sdf
      .ellipsoid([0.22, 0.07, 0.18])
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .paintFn((x: number, y: number, z: number) =>
        mixRgb(mixRgb(EARTH, DRIED, smoothstep(0.0, 0.06, y)), STRAW, clamp01(noise.fbm(x * 8, y * 8, z * 8, 2, 31) * 0.3 + 0.15)));
    k.body('mound', moundBase, {
      color: '#6b5540',
      roughness: 0.92,
      detail: 0.008,
      textureDensity: 1.5,
      bump: (x: number, y: number, z: number) => 0.002 * noise.fbm(x * 20, y * 20, z * 20, 2, 7),
    });

    const mound = new Soup();
    for (let i = 0; i < 260; i++) pushStraw(mound, i);
    k.add('moundTufts', mound.mesh(0.92));

    const stems = new Soup();
    const buds = new Soup();
    const mid = new Soup();
    FLOWERS.forEach((f, i) => {
      const head = spread(f.head);
      const path = stemPath(footOf(head, i), head, faceOf(f));
      stems.tube(path, (j) => 0.0048 - j * 0.0002, 4, (j) => mixRgb(LEAF_DEEP, STEM, j / 4));
      // One small toothed leaf part way up each stem, on alternating sides.
      const node = path[2 + (i % 3)]!;
      const a = i * 2.39996323;
      pushLeaf(mid, node, add(node, [Math.cos(a) * 0.085, 0.035, Math.sin(a) * 0.085]), 0.015, i % 2 ? LEAF_MID : LEAF_DEEP);
    });
    BUDS.forEach((b, i) => {
      const top = spread(b.top);
      const path = stemPath(footOf(top, i + 20), top, [0, 1, 0]);
      stems.tube(path, () => 0.0035, 4, () => STEM);
      const radius = [0.004, 0.011, 0.01, 0.001];
      buds.tube(
        [-0.014, 0, 0.013, 0.03].map((h): V3 => add(top, [0, h, 0])),
        (j) => radius[j]!,
        6,
        (j) => (j < 2 ? STEM : mixRgb(TONES.clay[0], TONES.gold[1], i % 2)),
      );
    });
    k.add('stems', stems.mesh(0.85));
    k.add('buds', buds.mesh(0.82));

    const dark = new Soup();
    for (const l of LEAVES_DARK) pushLeaf(dark, l.base, spread(l.tip), l.width * 1.2, LEAF_DEEP);
    k.add('leavesDark', dark.mesh(0.85));
    for (const l of LEAVES_MID) pushLeaf(mid, l.base, spread(l.tip), l.width * 1.2, LEAF_MID);
    k.add('leaves', mid.mesh(0.85));

    const groups: readonly (readonly [string, Tone])[] = [
      ['flowersRed', 'clay'],
      ['flowersWhite', 'bone'],
      ['flowersYellow', 'gold'],
    ];
    for (const [name, tone] of groups) {
      const soup = new Soup();
      FLOWERS.forEach((f, i) => {
        if (f.tone === tone) pushHead(soup, { ...f, head: spread(f.head) }, i + 1);
      });
      k.add(name, soup.mesh(0.75));
    }
  },
});
