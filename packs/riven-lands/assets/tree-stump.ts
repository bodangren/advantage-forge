import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';
import { add, clamp01, mul, smoothstep, Soup, type V3 } from './parts/foliage.js';

/**
 * Design note - Riven Lands tree stump, from mockups/game-set/tree-stump.jpg.
 *
 * Role: forest-floor prop beside the hamlet set; must read at 128 px sprite.
 * Same footprint and body names as the Chibi Quest source: about 0.9 m across the roots,
 * 0.50 m tall, standing on y = 0, facing +Z; bark, ring-0..ring-8 cut top, mushroom-stems,
 * mushroom-caps.
 * The one idea: a narrow, deeply furrowed trunk that stands on a full ring of roots.
 * Riven treatment: grey-brown weathered bark with sixteen deep vertical furrows and seven
 * roots, moss-green (#5a6b45) patches, a pale bone (#b5a98a) cut face with bronze growth rings
 * and two cracks, and three thin brown shelf fungi on the side of one root.
 * Rig/animation: none (static prop, matches the Chibi Quest source).
 */

const BARK = rgb('#4f4a42');
const BARK_DARK = rgb('#231f1a');
const BARK_LIGHT = rgb('#716a5c');
const MOSS = rgb('#56683f');
const MOSS_DEEP = rgb('#39483a');
const HEART = rgb('#6b5540');
const WOOD = rgb('#b5a98a');
const WOOD_OUT = rgb('#9c8c6c');
const RING = rgb('#8a6a3a');
const SHELF = rgb('#6e4a31');
const SHELF_EDGE = rgb('#a58358');
const SHELF_UNDER = rgb('#8a7458');

const TOP = 0.497;
const RADIUS = 0.268;
const FURROWS = 16;
const DEPTH = 0.024;

/** Bark relief: +1 in a narrow furrow (pressed in), -1 on a ridge crest (pushed out). */
const furrow = (x: number, y: number, z: number): number => {
  const a = Math.atan2(x, z);
  const wander = 1.6 * noise.fbm(x * 4, y * 3, z * 4, 2, 41);
  return 1 - 2 * Math.sqrt(Math.abs(Math.sin((a * FURROWS) / 2 + wander)));
};

/** Trunk radius at the cut, so the rings follow the furrowed outline. */
const rimAt = (a: number): number => RADIUS - DEPTH * furrow(Math.sin(a) * RADIUS, TOP, Math.cos(a) * RADIUS) * 0.85;

const ROOTS = 7;

function root(i: number): Sdf {
  const a = (i / ROOTS) * Math.PI * 2 + 0.35 + (noise.random(i, 2, 5) - 0.5) * 0.3;
  const len = 0.375 + 0.035 * noise.random(i, 8, 5);
  const bend = (noise.random(i, 4, 5) - 0.5) * 0.45;
  const at = (d: number, turn: number, y: number, r: number): [number, number, number, number] => [
    Math.sin(a + turn) * d,
    y,
    Math.cos(a + turn) * d,
    r,
  ];
  return sdf.chain([at(0.14, 0, 0.32, 0.125), at(0.29, bend * 0.3, 0.085, 0.07), at(len, bend, 0.022, 0.028)], 0.05);
}

/** One flat growth band of the cut face, from `from` to `to` of the outline radius. */
function ringMesh(i: number, from: number, to: number, color: Rgb): Soup {
  const soup = new Soup();
  const sides = 32;
  const edge = (f: number, j: number): V3 => {
    const a = (j / sides) * Math.PI * 2;
    const wobble = f > 0 && f < 1 ? 0.012 * noise.fbm(Math.sin(a) * 2, f * 3, Math.cos(a) * 2, 2, 7) : 0;
    const r = rimAt(a) * f + wobble;
    return [Math.sin(a) * r, TOP + 0.005 * (1 - f * f), Math.cos(a) * r];
  };
  const tint = (j: number): Rgb => {
    const m = noise.fbm(Math.sin(j * 0.4) * 3, i, Math.cos(j * 0.4) * 3, 2, 5);
    return m >= 0 ? mixRgb(color, RING, m * 0.2) : mixRgb(color, HEART, -m * 0.2);
  };
  if (from === 0) {
    const center = soup.vert([0, TOP + 0.005, 0], color);
    const rim = Array.from({ length: sides }, (_, j) => soup.vert(edge(to, j), tint(j)));
    soup.fan(center, rim);
    return soup;
  }
  const inner = Array.from({ length: sides }, (_, j) => soup.vert(edge(from, j), tint(j)));
  const outer = Array.from({ length: sides }, (_, j) => soup.vert(edge(to, j), tint(j)));
  for (let j = 0; j < sides; j++) soup.quad(inner[j]!, outer[j]!, outer[(j + 1) % sides]!, inner[(j + 1) % sides]!);
  return soup;
}

/** A drying crack from the heart to the rim: a thin dark wedge just above the rings. */
function crack(soup: Soup, a: number, width: number): void {
  const at = (f: number, side: number): V3 => {
    const turn = a + 0.1 * Math.sin(f * 7);
    const r = rimAt(a) * f;
    return [
      Math.sin(turn) * r + Math.cos(turn) * side,
      TOP + 0.0068 - 0.005 * f * f,
      Math.cos(turn) * r - Math.sin(turn) * side,
    ];
  };
  let prev: [number, number] | null = null;
  for (const f of [0.03, 0.35, 0.68, 0.98]) {
    const w = width * smoothstep(0, 1, f);
    const row: [number, number] = [soup.vert(at(f, w), BARK_DARK), soup.vert(at(f, -w), BARK_DARK)];
    if (prev) soup.quad(prev[0], row[0], row[1], prev[1]);
    prev = row;
  }
}

interface Shelf {
  /** Compass turn from +Z, radians. */
  readonly a: number;
  readonly y: number;
  /** Distance from the trunk axis of the shelf's back edge. */
  readonly d: number;
  readonly width: number;
}

// Stacked unevenly on one side, above a root, so the three never line up as features.
const SHELVES: readonly Shelf[] = [
  { a: 1.66, y: 0.262, d: 0.29, width: 0.095 },
  { a: 1.86, y: 0.192, d: 0.312, width: 0.115 },
  { a: 1.62, y: 0.118, d: 0.328, width: 0.08 },
];

function pushShelf(caps: Soup, stems: Soup, s: Shelf): void {
  const out: V3 = [Math.sin(s.a), 0, Math.cos(s.a)];
  const side: V3 = [out[2], 0, -out[0]];
  const back = add(mul(out, s.d - 0.012), [0, s.y, 0]);
  const steps = 10;
  const rim = Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * Math.PI;
    const ripple = 1 + 0.08 * Math.sin(i * 2.3 + s.y * 40);
    return add(back, add(mul(side, Math.cos(t) * s.width * ripple), mul(out, Math.sin(t) * s.width * 0.82 * ripple)));
  });
  const thick = 0.012;
  const top = caps.vert(add(back, [0, thick, 0]), SHELF);
  const under = caps.vert(add(back, [0, -thick * 1.4, 0]), SHELF_UNDER);
  const edge = rim.map((p) => caps.vert(p, SHELF_EDGE));
  const inner = rim.map((p) => caps.vert(add(add(back, mul(add(p, mul(back, -1)), 0.7)), [0, thick * 0.8, 0]), SHELF));
  for (let i = 0; i < steps; i++) {
    caps.tri(top, inner[i]!, inner[i + 1]!);
    caps.quad(inner[i]!, edge[i]!, edge[i + 1]!, inner[i + 1]!);
    caps.tri(under, edge[i + 1]!, edge[i]!);
  }
  stems.tube([add(back, mul(out, -0.035)), add(back, mul(out, 0.016))], () => 0.012, 4, () => SHELF_UNDER);
}

export default defineAsset({
  name: 'tree-stump',
  description:
    'Riven Lands tree stump: furrowed grey-brown bark on a ring of roots, a cracked pale cut top with bronze rings and three brown shelf fungi.',
  reference: 'packs/riven-lands/mockups/game-set/tree-stump.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ trunk and roots
    const trunk = sdf
      .cylinder(RADIUS, 0.62, 0.01)
      .at(0, TOP - 0.31, 0)
      .smoothUnion(0.06, sdf.cone([0, 0, 0], [0, 0.2, 0], 0.29, 0.235));
    const wood = sdf
      .smoothUnion(0.035, trunk, ...Array.from({ length: ROOTS }, (_, i) => root(i)))
      .displace(DEPTH, furrow, 1.6)
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .intersect(sdf.halfSpace([0, 1, 0], TOP - 0.002))
      .paintFn((x, y, z) => {
        const f = furrow(x, y, z);
        let c = mixRgb(BARK, BARK_DARK, clamp01(f * 1.3));
        c = mixRgb(c, BARK_LIGHT, clamp01(-f) * (0.35 + 0.45 * clamp01(y / TOP)));
        c = mixRgb(c, BARK_DARK, 0.45 * clamp01(1 - y / 0.07));
        // Two clear moss patches and a damp foot on the shaded side.
        const ragged = 0.05 * noise.fbm(x * 18, y * 18, z * 18, 2, 17);
        const patch = Math.max(
          0.11 - Math.hypot(x + 0.17, (y - 0.37) * 0.8, z - 0.24),
          0.1 - Math.hypot(x - 0.02, y - 0.1, z + 0.32),
        );
        const moss = smoothstep(-0.008, 0.008, patch + ragged);
        const speckle = 0.5 + 0.5 * noise.fbm(x * 70, y * 70, z * 70, 2, 3);
        return mixRgb(c, mixRgb(MOSS_DEEP, MOSS, speckle), moss);
      });
    k.body('bark', wood, {
      color: '#4f4a42',
      roughness: 0.93,
      detail: 0.012,
      textureDensity: 2,
      maxTriangles: 3000,
      bump: (x, y, z) => -0.004 * furrow(x, y, z) + 0.003 * noise.fbm(x * 45, y * 9, z * 45, 2, 9),
    });

    // ------------------------------------------------------------------ cut top
    const edges = [0, 0.11, 0.2, 0.34, 0.42, 0.57, 0.64, 0.78, 0.85, 1];
    const colors = [HEART, WOOD, RING, WOOD, RING, WOOD, RING, WOOD, WOOD_OUT];
    for (let i = 0; i < 9; i++) {
      const soup = ringMesh(i, edges[i]!, edges[i + 1]!, colors[i]!);
      if (i === 0) {
        crack(soup, 0.55, 0.008);
        crack(soup, 3.7, 0.006);
      }
      k.add(`ring-${i}`, soup.mesh(0.88));
    }

    // ------------------------------------------------------------------ shelf fungi
    const caps = new Soup();
    const stems = new Soup();
    for (const s of SHELVES) pushShelf(caps, stems, s);
    k.add('mushroom-stems', stems.mesh(0.82));
    k.add('mushroom-caps', caps.mesh(0.7));
  },
});
