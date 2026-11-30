import { describe, expect, it } from 'vitest';
import { arrivalDressing, arrivalFor } from '../src/scene/arrival.js';
import { places as arena } from '../scenes/maps/boss-arena.js';

describe('vault and arena framing', () => {
  it('frames the vault gate on entry', () => {
    const arrival = arrivalFor('vault', false);
    expect(arrival.az).toBe(0);
    expect(arrival.dist).toBeLessThan(20);
    expect(arrival.target[2]).toBeGreaterThan(4);
  });

  it('leaves every other arrival unchanged', () => {
    expect(arrivalFor('hamlet', true)).toEqual({ az: 22, el: 50, dist: 46, target: [-1.2, 0.2, 3] });
    expect(arrivalFor('meadow', false)).toEqual({ az: 32, el: 50, dist: 46, target: [0, 0.2, 1] });
  });

  it('adds a pale sill only at the vault', () => {
    const empty: [] = [];
    expect(arrivalDressing('vault', empty).length).toBe(3);
    expect(arrivalDressing('meadow', empty)).toEqual(empty);
  });

  it('keeps the arena rune clear of decorative debris', () => {
    const list = arena();
    const decor = list.filter((p) => ['rubble', 'bone-pile'].includes(p.asset));
    const nearCentre = decor.filter((p) => Math.hypot(p.at[0], p.at[2] - 1) < 4.5);
    expect(nearCentre.length).toBe(0);
    expect(list.some((p) => p.asset === 'ritual-circle')).toBe(true);
  });
});
