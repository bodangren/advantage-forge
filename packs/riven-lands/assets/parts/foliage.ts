import { mixRgb, noise, sdf, THREE, type Rgb, type Sdf } from '../../../../src/index.js';

/** Hand-built plant geometry (leaves, boughs, blades, petals) shared by the Riven nature pieces. */

export type V3 = [number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l < 1e-9 ? [0, 1, 0] : [a[0] / l, a[1] / l, a[2] / l];
};
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Two unit vectors that span the plane across `n`. */
export const frame = (n: V3): [V3, V3] => {
  const helper: V3 = Math.abs(n[1]) < 0.92 ? [0, 1, 0] : [1, 0, 0];
  const x = unit(cross(helper, n));
  return [x, cross(n, x)];
};

export const bezier = (p0: V3, p1: V3, p2: V3, p3: V3, s: number): V3 => {
  const u = 1 - s;
  return add(add(mul(p0, u * u * u), mul(p1, 3 * u * u * s)), add(mul(p2, 3 * u * s * s), mul(p3, s * s * s)));
};

/** A growing triangle soup with per-vertex colors, turned into one double-sided mesh. */
export class Soup {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  vert(p: V3, c: Rgb): number {
    this.positions.push(p[0], Math.max(p[1], 0.001), p[2]);
    this.colors.push(c[0], c[1], c[2]);
    return this.positions.length / 3 - 1;
  }

  tri(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.indices.push(a, b, c, a, c, d);
  }

  /** A fan around a center vertex; the rim runs counterclockwise seen from the front. */
  fan(center: number, rim: readonly number[]): void {
    for (let i = 0; i < rim.length; i++) this.tri(center, rim[i]!, rim[(i + 1) % rim.length]!);
  }

  /** A tube of `sides` faces along a path, pointed or open at its ends. */
  tube(path: readonly V3[], radius: (i: number) => number, sides: number, color: (i: number) => Rgb): void {
    let prev: number[] = [];
    for (let i = 0; i < path.length; i++) {
      const tangent = unit(sub(path[Math.min(i + 1, path.length - 1)]!, path[Math.max(i - 1, 0)]!));
      const [x, y] = frame(tangent);
      const ring = Array.from({ length: sides }, (_, j) => {
        const a = (j / sides) * Math.PI * 2;
        const r = radius(i);
        return this.vert(add(path[i]!, add(mul(x, Math.cos(a) * r), mul(y, Math.sin(a) * r))), color(i));
      });
      if (i > 0)
        for (let j = 0; j < sides; j++)
          this.quad(prev[j]!, prev[(j + 1) % sides]!, ring[(j + 1) % sides]!, ring[j]!);
      prev = ring;
    }
  }

  mesh(roughness = 0.85): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness,
      metalness: 0,
    });
    return new THREE.Mesh(geometry, material);
  }
}

// ------------------------------------------------------------------ leafy crowns

export interface Clump {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
}

/** Vertical squash of a crown clump. */
export const SQUASH = 0.7;

/** The dark, lumpy mass behind the leaves; it shows only as shadow between them. */
export const crownCore = (clumps: readonly Clump[], shrink: number, lump: number): Sdf =>
  sdf
    .smoothUnion(
      0.12,
      ...clumps.map((c) => sdf.ellipsoid([c.r * shrink, c.r * SQUASH * shrink, c.r * shrink]).at(c.x, c.y, c.z)),
    )
    .displace(lump, (x, y, z) => noise.fbm(x * 5, y * 5, z * 5, 2, 71));

/** A lobed oak leaf: length along u, width along v. */
const OAK_RIM: readonly (readonly [number, number])[] = [
  [1.45, 0],
  [0.5, 0.5],
  [0.14, 0.15],
  [-0.32, 0.45],
  [-1.05, 0],
  [-0.32, -0.45],
  [0.14, -0.15],
  [0.5, -0.5],
];

export interface CrownSpec {
  readonly clumps: readonly Clump[];
  /** Exact number of leaves (8 triangles each). */
  readonly leaves: number;
  /** Half length of a leaf, meters. */
  readonly size: number;
  /** Leaf color from its place in the clump (`up`, -1 to 1) and a random value 0 to 1. */
  readonly color: (p: V3, up: number, vary: number) => Rgb;
  readonly vein: Rgb;
}

interface Site {
  readonly p: V3;
  readonly n: V3;
}

/** Points on the outer faces of the clumps: a point inside a neighbor clump is skipped. */
const crownSites = (clumps: readonly Clump[], wanted: number): Site[] => {
  const area = clumps.reduce((s, c) => s + c.r * c.r, 0);
  const sites: Site[] = [];
  clumps.forEach((c, ci) => {
    const n = Math.ceil((wanted * 2 * c.r * c.r) / area);
    for (let i = 0; i < n; i++) {
      const dy = 1 - (2 * (i + 0.5)) / n;
      const rr = Math.sqrt(Math.max(0, 1 - dy * dy));
      const a = i * 2.39996323 + ci * 1.7;
      const d: V3 = [Math.cos(a) * rr, dy, Math.sin(a) * rr];
      if (dy < -0.5 && noise.random(i, ci, 4) < 0.55) continue;
      const p: V3 = [c.x + d[0] * c.r, c.y + d[1] * c.r * SQUASH, c.z + d[2] * c.r];
      const hidden = clumps.some(
        (o) => o !== c && Math.hypot((p[0] - o.x) / o.r, (p[1] - o.y) / (o.r * SQUASH), (p[2] - o.z) / o.r) < 0.86,
      );
      if (!hidden) sites.push({ p, n: unit([d[0], d[1] / SQUASH, d[2]]) });
    }
  });
  return sites;
};

export const crownLeaves = (spec: CrownSpec): THREE.Mesh => {
  const sites = crownSites(spec.clumps, spec.leaves);
  if (sites.length < spec.leaves) throw new Error(`crown has ${sites.length} leaf sites, needs ${spec.leaves}`);
  const soup = new Soup();
  for (let k = 0; k < spec.leaves; k++) {
    const i = Math.floor((k * sites.length) / spec.leaves);
    const site = sites[i]!;
    const rnd = (s: number): number => noise.random(i, s, 913);
    const n = unit(add(site.n, [(rnd(1) - 0.5) * 1.1, (rnd(2) - 0.3) * 0.9, (rnd(3) - 0.5) * 1.1]));
    const [x0, y0] = frame(n);
    const roll = rnd(4) * Math.PI * 2;
    const x = add(mul(x0, Math.cos(roll)), mul(y0, Math.sin(roll)));
    const y = cross(n, x);
    const s = spec.size * (0.75 + 0.5 * rnd(5));
    const center = add(site.p, mul(site.n, s * (rnd(6) * 0.55 - 0.15)));
    const tint = spec.color(center, site.n[1], rnd(7));
    const mid = soup.vert(add(center, mul(n, 0.2 * s)), mixRgb(tint, spec.vein, 0.25));
    soup.fan(
      mid,
      OAK_RIM.map(([u, v], j) =>
        soup.vert(add(center, add(mul(x, u * s), mul(y, v * s))), mixRgb(tint, spec.vein, j === 4 ? 0.6 : 0.12)),
      ),
    );
  }
  return soup.mesh(0.85);
};
