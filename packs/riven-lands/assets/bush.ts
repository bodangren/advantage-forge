import { defineAsset, mixRgb, noise, rgb, sdf, THREE, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands bush, from mockups/game-set/bush.jpg (fix round 4).
 *
 * Role: hamlet and forest-edge dressing; the silhouette must read at the 128 px sprite size.
 * Round-4 rewrite (review-batch12-r3, 5.4 -> bar 7.0): the round-3 leaves floated above a bare
 * smooth dome, and many leaves had torn edges and rows of holes. The leaf plates were thinner
 * than one mesh cell, and their roots sat 3 to 6 cm off the core. The reference is a dense
 * clover ball: round five-lobed leaves overlap in every direction and no core shows anywhere.
 * Build: a dark core of twelve overlapping clumps, so no smooth ball can show between them;
 * each leaf is hand-built clover geometry (k.add, two faces visible) with a shallow cup,
 * placed exactly on the clump surface with its root sunk into the core, then turned by a
 * random roll and tilt. Three passes of mixed sizes plus a floor skirt give about two layers
 * of cover. Only leaves form the outline.
 * Rig/animation: none.
 */

type V3 = [number, number, number];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l < 1e-9 ? [0, 1, 0] : [a[0] / l, a[1] / l, a[2] / l];
};
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const gapDark = rgb('#161d13'); // shadow between leaves
const leafDeep = rgb('#2c3823'); // deep forest
const leafMoss = rgb('#4d6236'); // moss green
const leafSun = rgb('#7f9452'); // sunlit moss
const leafDry = rgb('#6b6238'); // muted gold, a few dry leaves

// ------------------------------------------------------------------ the clumpy core

const CENTER: V3 = [0, 0.3, 0];

interface Clump {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
}

// Twelve overlapping clumps: a crown, an upper ring, a waist, and a low skirt that reaches the
// floor. Their union is the core; no single smooth dome can show between them.
const clumps: readonly Clump[] = [
  { x: 0.0, y: 0.5, z: 0.0, r: 0.17 },
  { x: 0.0, y: 0.38, z: 0.245, r: 0.15 },
  { x: 0.225, y: 0.4, z: -0.08, r: 0.15 },
  { x: -0.225, y: 0.4, z: -0.08, r: 0.15 },
  { x: 0.0, y: 0.34, z: -0.25, r: 0.14 },
  { x: 0.275, y: 0.21, z: 0.09, r: 0.13 },
  { x: -0.275, y: 0.21, z: 0.09, r: 0.13 },
  { x: 0.14, y: 0.18, z: -0.25, r: 0.13 },
  { x: -0.14, y: 0.18, z: -0.25, r: 0.13 },
  { x: 0.0, y: 0.13, z: 0.14, r: 0.155 },
  { x: 0.22, y: 0.1, z: 0.0, r: 0.11 },
  { x: -0.22, y: 0.1, z: 0.0, r: 0.11 },
];

const nearestClump = (x: number, y: number, z: number): Clump => {
  let best = clumps[0]!;
  let bestD = Infinity;
  for (const c of clumps) {
    const d = (x - c.x) ** 2 + ((y - c.y) * 1.2) ** 2 + (z - c.z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
};

const coreShape = (): Sdf =>
  sdf
    .smoothUnion(
      0.1,
      ...clumps.map((c) => sdf.ellipsoid([c.r * 1.05, c.r * 0.92, c.r * 1.03]).at(c.x, c.y, c.z)),
    )
    .displace(0.014, (x, y, z) => noise.fbm(x * 14, y * 14, z * 14, 2))
    .intersect(sdf.halfSpace([0, -1, 0], 0));

/**
 * Per-clump light plus a leaf-scale mosaic: the core reads as shadowed foliage in every gap,
 * never as a smooth ball.
 */
const corePaint = (x: number, y: number, z: number): Rgb => {
  const c = nearestClump(x, y, z);
  const local = clamp01(((y - c.y) / c.r) * 0.55 + 0.45);
  const patch = 0.5 + 0.5 * noise.fbm(x * 6, y * 6, z * 6, 2);
  const band = smoothstep(0.25, 0.85, local + (patch - 0.5) * 0.3);
  const mosaic = clamp01(0.5 + 0.6 * noise.fbm(x * 16, y * 16, z * 16, 2) + 0.3 * noise.fbm(x * 31 + 5, y * 31, z * 31, 2));
  const lit = mixRgb(leafDeep, leafMoss, band * 0.4 + mosaic * 0.5);
  return mixRgb(gapDark, lit, 0.12 + 0.2 * band + 0.28 * mosaic);
};

// ------------------------------------------------------------------ leaf outline

const LOBES = 5;
const PER_LOBE = 8;
const RIM = LOBES * PER_LOBE; // 40 rim points, one exactly in each notch
const NOTCH = 0.4; // how far a notch cuts toward the center

/** Rim radius: a round lobe between two notches, each a narrow V about three points wide. */
const rimRadius = (i: number): number => {
  const a = (i / RIM) * Math.PI * 2;
  const d = Math.abs(Math.sin((LOBES * a) / 2)); // 0 at a lobe center, 1 at a notch
  return 1 - NOTCH * Math.exp(-((d / 0.45) ** 2) * 4);
};

// ------------------------------------------------------------------ leaf mesh

interface LeafSpec {
  readonly center: V3;
  readonly x: V3;
  readonly y: V3;
  readonly z: V3;
  readonly s: number;
  readonly tint: Rgb;
}

const positions: number[] = [];
const colors: number[] = [];
const indices: number[] = [];

const floorClamp = (p: V3): V3 => [p[0], Math.max(p[1], 0.002), p[2]];

/** One leaf: a raised center vertex and the lobed rim, in the leaf's own frame. */
const pushLeaf = (l: LeafSpec): void => {
  const base = positions.length / 3;
  const at = (u: number, v: number, w: number): V3 =>
    floorClamp(add(add(add(l.center, mul(l.x, u)), mul(l.y, v)), mul(l.z, w)));
  const cup = 0.16 * l.s;
  positions.push(...at(0, 0, cup));
  colors.push(...mixRgb(l.tint, leafSun, 0.3));
  for (let i = 0; i < RIM; i++) {
    const a = (i / RIM) * Math.PI * 2;
    const r = rimRadius(i);
    positions.push(...at(r * Math.cos(a) * l.s, r * Math.sin(a) * l.s, 0));
    const notch = 0.5 - 0.5 * Math.cos(LOBES * a);
    colors.push(...mixRgb(l.tint, gapDark, 0.38 + 0.22 * notch));
  }
  for (let i = 0; i < RIM; i++) indices.push(base, base + 1 + i, base + 1 + ((i + 1) % RIM));
};

// ------------------------------------------------------------------ leaf placement

const fibDir = (i: number, n: number, spin: number): V3 => {
  const y = 1 - (2 * (i + 0.5)) / n;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const a = i * 2.39996323 + spin;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
};

interface Hit {
  readonly p: V3;
  readonly n: V3;
}

/** First surface crossing of a ray from outside toward the bush center, with its normal. */
const surfaceHit = (dir: V3, dist: (x: number, y: number, z: number) => number): Hit | null => {
  let outside = 0.7;
  let inside = -1;
  for (let t = 0.7; t >= -0.1; t -= 0.01) {
    const p = add(CENTER, mul(dir, t));
    if (dist(p[0], p[1], p[2]) < 0) {
      inside = t;
      break;
    }
    outside = t;
  }
  if (inside < 0) return null;
  let lo = outside;
  let hi = inside;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const p = add(CENTER, mul(dir, mid));
    if (dist(p[0], p[1], p[2]) < 0) hi = mid;
    else lo = mid;
  }
  const p = add(CENTER, mul(dir, (lo + hi) / 2));
  const h = 0.004;
  const n = unit([
    dist(p[0] + h, p[1], p[2]) - dist(p[0] - h, p[1], p[2]),
    dist(p[0], p[1] + h, p[2]) - dist(p[0], p[1] - h, p[2]),
    dist(p[0], p[1], p[2] + h) - dist(p[0], p[1], p[2] - h),
  ]);
  return { p, n };
};

interface Pass {
  readonly n: number;
  readonly s0: number;
  readonly s1: number;
  readonly spin: number;
  readonly seed: number;
}

// Six passes of mixed sizes and offset directions. Each hit places a rosette of two leaves with
// a small in-plane offset, so the cover is dense and overlapping: no gap opens through them.
const passes: readonly Pass[] = [
  { n: 46, s0: 0.072, s1: 0.098, spin: 0, seed: 100 },
  { n: 46, s0: 0.068, s1: 0.092, spin: 0.9, seed: 200 },
  { n: 46, s0: 0.063, s1: 0.086, spin: 1.8, seed: 300 },
  { n: 46, s0: 0.058, s1: 0.08, spin: 2.7, seed: 400 },
  { n: 46, s0: 0.053, s1: 0.074, spin: 3.6, seed: 500 },
  { n: 46, s0: 0.048, s1: 0.068, spin: 4.5, seed: 600 },
];
const ROSETTE = 2;

export default defineAsset({
  name: 'bush',
  description:
    'Riven Lands clover bush: twelve overlapping leafy clumps under dense round five-lobed clover leaves in mixed sizes and directions.',
  reference: 'packs/riven-lands/mockups/game-set/bush.jpg',
  detail: 0.008,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ core
    const core = coreShape();
    k.body('core', core.paintFn(corePaint), {
      color: gapDark,
      roughness: 0.9,
      detail: 0.014,
      maxTriangles: 3600,
      paintWeight: 2,
      bump: (x, y, z) => 0.004 * noise.fbm(x * 40, y * 40, z * 40, 2),
    });

    // ------------------------------------------------------------------ leaves
    for (const pass of passes) {
      for (let i = 0; i < pass.n; i++) {
        const jitter: V3 = [
          noise.random(i, pass.seed, 1) - 0.5,
          noise.random(i, pass.seed, 2) - 0.5,
          noise.random(i, pass.seed, 3) - 0.5,
        ];
        const dir = unit(add(fibDir(i, pass.n, pass.spin), mul(jitter, 0.3)));
        const hit = surfaceHit(dir, core.dist);
        if (!hit) continue;
        let p = hit.p;
        let n = hit.n;
        if (n[1] < -0.5) {
          // The flat bottom: stand the leaf up at the rim as part of the floor skirt.
          const radial = unit([p[0], 0, p[2]]);
          if (Math.hypot(p[0], p[2]) < 0.04) continue;
          n = unit(add(radial, [0, 0.55, 0]));
          p = add(p, [0, 0.012, 0]);
        }
        const helper: V3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
        const x0 = unit(cross(helper, n));
        const y0 = cross(n, x0);
        const up = clamp01(0.5 + 0.6 * n[1]);
        for (let q = 0; q < ROSETTE; q++) {
          const seed = pass.seed + i * 7 + q * 3;
          const s = pass.s0 + (pass.s1 - pass.s0) * noise.random(seed, 10);
          const sink = 0.004 + 0.006 * noise.random(seed, 40); // root inside the core
          const roll = noise.random(seed, 20) * Math.PI * 2;
          const tilt = (0.15 + 0.7 * noise.random(seed, 30)) * (noise.random(seed, 70) < 0.5 ? -1 : 1);
          const x = add(mul(x0, Math.cos(roll)), mul(y0, Math.sin(roll)));
          const y1 = add(mul(y0, Math.cos(roll)), mul(x0, -Math.sin(roll)));
          const ct = Math.cos(tilt);
          const st = Math.sin(tilt);
          const y = add(mul(y1, ct), mul(n, -st));
          const z = unit(add(mul(n, ct), mul(y1, st)));
          const vary = noise.random(seed, 50);
          let tint = mixRgb(leafMoss, leafSun, up * 0.35 + vary * 0.45);
          tint = mixRgb(tint, leafDeep, (1 - up) * 0.35 + (1 - vary) * 0.25);
          if (noise.random(seed, 60) > 0.97) tint = mixRgb(tint, leafDry, 0.35);
          const slide = add(
            mul(x0, (noise.random(seed, 80) - 0.5) * 0.05),
            mul(y0, (noise.random(seed, 90) - 0.5) * 0.05),
          );
          pushLeaf({ center: add(sub(p, mul(n, sink)), slide), x, y, z, s, tint });
        }
      }
    }

    // Smooth normals over the merged leaf mesh, then one double-sided foliage material.
    const normals = new Float32Array(positions.length);
    for (let t = 0; t < indices.length; t += 3) {
      const ia = indices[t]!;
      const ib = indices[t + 1]!;
      const ic = indices[t + 2]!;
      const a: V3 = [positions[ia * 3]!, positions[ia * 3 + 1]!, positions[ia * 3 + 2]!];
      const b: V3 = [positions[ib * 3]!, positions[ib * 3 + 1]!, positions[ib * 3 + 2]!];
      const c: V3 = [positions[ic * 3]!, positions[ic * 3 + 1]!, positions[ic * 3 + 2]!];
      const fn = cross(sub(b, a), sub(c, a));
      for (const ix of [ia, ib, ic]) {
        const o = ix * 3;
        normals[o] = (normals[o] ?? 0) + fn[0];
        normals[o + 1] = (normals[o + 1] ?? 0) + fn[1];
        normals[o + 2] = (normals[o + 2] ?? 0) + fn[2];
      }
    }
    for (let i = 0; i < normals.length; i += 3) {
      const x = normals[i] ?? 0;
      const y = normals[i + 1] ?? 0;
      const z = normals[i + 2] ?? 0;
      const l = Math.hypot(x, y, z) || 1;
      normals[i] = x / l;
      normals[i + 1] = y / l;
      normals[i + 2] = z / l;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0,
    });
    k.add('leaves', new THREE.Mesh(geometry, material));
  },
});
