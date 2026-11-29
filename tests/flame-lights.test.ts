import { describe, expect, it } from 'vitest';
import { LIVE_FLAME_LIMIT, pickFlameLights, type FlamePlacement } from '../src/scene/flame-lights.js';

function flame(x: number, z: number, asset = 'brazier'): FlamePlacement {
  return { place: { asset, at: [x, 0, z] }, top: 1 };
}

describe('flame lights', () => {
  it('keeps four live lights at most', () => {
    const flames = Array.from({ length: 66 }, (_, i) => flame(i, 0));
    expect(LIVE_FLAME_LIMIT).toBe(4);
    expect(pickFlameLights(flames, [0, 0, 0])).toHaveLength(4);
  });

  it('keeps the four flames nearest the hero', () => {
    const flames = [flame(9, 0), flame(1, 0), flame(8, 0), flame(2, 0), flame(3, 0), flame(7, 0)];
    const live = pickFlameLights(flames, [0, 0, 0]);
    expect(live.map((f) => f.place.at[0])).toEqual([1, 2, 3, 7]);
  });

  it('ties keep map order and a short list stays whole', () => {
    const flames = [flame(1, 1), flame(1, -1), flame(-1, 1), flame(-1, -1)];
    expect(pickFlameLights(flames, [0, 0, 0])).toEqual(flames);
  });
});
