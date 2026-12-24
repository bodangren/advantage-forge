import { describe, expect, it } from 'vitest';
import { box, sphere, union, type Sdf } from '../src/sdf/core.js';
import { meshSdf } from '../src/sdf/mesher.js';

type P = readonly [number, number, number];

/** The value a union must have at `p`: the minimum over every child. */
const childMin = (shapes: readonly Sdf[], p: P): number =>
  Math.min(...shapes.map((s) => s.dist(p[0], p[1], p[2])));

/** Every argument order of `shapes`, so both orders are covered. */
const orders = (shapes: readonly Sdf[]): Sdf[][] => {
  if (shapes.length === 1) return [[shapes[0]!]];
  const out: Sdf[][] = [];
  for (let i = 0; i < shapes.length; i++) {
    const rest = shapes.filter((_, j) => j !== i);
    for (const tail of orders(rest)) out.push([shapes[i]!, ...tail]);
  }
  return out;
};

/**
 * The union at `p` must equal the minimum over all children in every order. The point must also be
 * negative when the minimum is negative: a hidden surface in the mesh comes from a union that
 * reports zero or positive where a child is solid.
 */
function expectUnionIsChildMin(shapes: readonly Sdf[], p: P): void {
  const want = childMin(shapes, p);
  for (const order of orders(shapes)) {
    const got = union(...order).dist(p[0], p[1], p[2]);
    expect(
      got,
      `union order ${order.map((s) => s.dist(p[0], p[1], p[2])).join(', ')} at ${p.join(',')}`,
    ).toBeCloseTo(want, 12);
    if (want < 0) expect(got, `union must be negative at ${p.join(',')}`).toBeLessThan(0);
  }
}

describe('union interior values', () => {
  it('is negative at a point on one child face that lies inside another child', () => {
    // A's +x face is the plane x = 0.5. B is centred at 0.5, so the same point is 0.5 m inside B.
    const a = box([1, 1, 1]);
    const b = box([1, 1, 1]).at(0.5, 0, 0);
    const p: P = [0.5, 0, 0];
    expect(a.dist(...p)).toBe(0);
    expect(b.dist(...p)).toBeCloseTo(-0.5);
    expectUnionIsChildMin([a, b], p);
  });

  it('keeps the deeper child value when a shallower child is evaluated first', () => {
    // Both spheres overlap at q; s1 is 0.65 m deep and s2 is 0.45 m deep there.
    const s1 = sphere(1);
    const s2 = sphere(1).at(0.9, 0, 0);
    const q: P = [0.35, 0, 0];
    expect(s1.dist(...q)).toBeCloseTo(-0.65);
    expect(s2.dist(...q)).toBeCloseTo(-0.45);
    expectUnionIsChildMin([s1, s2], q);
  });

  it('agrees with the minimum over three children in every argument order', () => {
    const a = box([1, 1, 1]);
    const b = box([1, 1, 1]).at(0.5, 0, 0);
    const c = box([1, 1, 1]).at(0, 0, 0.5);
    // On a's +x face and deep inside b and c.
    expectUnionIsChildMin([a, b, c], [0.5, 0, 0]);
    // Well inside the overlap of all three.
    expectUnionIsChildMin([a, b, c], [0.4, 0, 0.4]);
  });

  it('matches the minimum at every grid sample inside a child', () => {
    // The samples fall on the same grid a build uses (multiples of 0.125 m), including x = 0.5,
    // where a's face falls exactly on a grid plane.
    const a = box([1, 1, 1]); // x in [-0.5, 0.5]
    const b = box([0.6, 1, 1]).at(0.3, 0, 0); // x in [0, 0.6], deeper than a near x = 0.5
    const shapes = [a, b];
    const step = 0.125;
    for (let ix = 0; ix <= 4; ix++)
      for (let iy = -3; iy <= 3; iy++)
        for (let iz = -3; iz <= 3; iz++) {
          const p: P = [ix * step, iy * step, iz * step];
          expectUnionIsChildMin(shapes, p);
        }
  });
});

describe('union mesh', () => {
  it('leaves no surface deeper than one cell inside a child', async () => {
    // Two boxes share the plane x = 0.5, where a's face falls on the mesh grid. A correct union has
    // its whole surface on the outer boundary; a wrong value inside b leaves a hidden face in the
    // mesh, whose vertices sit deep inside b.
    const a = box([1, 1, 1]);
    const b = box([1, 1, 1]).at(0.5, 0, 0);
    const cellSize = 0.125;
    const { mesh } = await meshSdf(union(a, b), { cellSize, baseColor: [1, 1, 1] });
    expect(mesh.positions.length).toBeGreaterThan(0);
    const hidden: number[] = [];
    for (let v = 0; v < mesh.positions.length; v += 3) {
      const x = mesh.positions[v]!;
      const y = mesh.positions[v + 1]!;
      const z = mesh.positions[v + 2]!;
      const depth = Math.min(a.dist(x, y, z), b.dist(x, y, z));
      if (depth < -cellSize) hidden.push(depth);
    }
    expect(hidden, `${hidden.length} mesh vertices lie more than one cell inside a child`).toHaveLength(0);
  });
});
