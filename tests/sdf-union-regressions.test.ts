import { describe, expect, it } from 'vitest';
import { box } from '../src/sdf/core.js';

describe('hard mirror interior values', () => {
  it('is negative on a child face that lies inside the reflected child', () => {
    // The child spans x in [-0.25, 0.75]. At x = -0.25 it is on its own face and 0.5 m deep in the
    // reflected copy.
    const half = box([1, 1, 1]).at(0.25, 0, 0);
    expect(half.dist(-0.25, 0, 0)).toBe(0);
    expect(half.dist(0.25, 0, 0)).toBeCloseTo(-0.5, 12);
    expect(half.mirror('x', 0).dist(-0.25, 0, 0)).toBeCloseTo(-0.5, 12);
  });
});
