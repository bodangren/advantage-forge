import { describe, expect, it } from 'vitest';
import { places as getPlaces } from '../scenes/maps/storytime-school-street.js';

const CHARACTERS = new Set(['farmer', 'villager', 'guard', 'student', 'teacher', 'healer', 'sprout-pip']);
const list = getPlaces();

describe('Sprouts school gate and bus stop', () => {
  it('places the gate, shelter, curb, and the built bus at street scale', () => {
    const assets = new Set(list.map((p) => p.asset));
    expect(assets.has('storytime-school-gate')).toBe(true);
    expect(assets.has('storytime-bus-shelter')).toBe(true);
    expect(assets.has('storytime-curb')).toBe(true);
    expect(assets.has('storytime-school-bus')).toBe(true);
    expect(assets.has('storytime-street-ground')).toBe(true);
    expect(assets.has('storytime-backdrop-day')).toBe(true);
    expect(list.find((p) => p.asset === 'storytime-school-bus')?.scale).toBe(3);
  });

  it('keeps the bus door and the waiting place together', () => {
    const bus = list.find((p) => p.asset === 'storytime-school-bus');
    const shelter = list.find((p) => p.asset === 'storytime-bus-shelter');
    expect(bus).toBeDefined();
    expect(shelter).toBeDefined();
    if (!bus || !shelter) return;
    expect(shelter.at[0]).toBeGreaterThan(bus.at[0]);
    expect(Math.abs(shelter.at[2] - bus.at[2])).toBeLessThan(2);
  });

  it('holds no character, face, or text prop', () => {
    for (const p of list) expect(CHARACTERS.has(p.asset)).toBe(false);
  });

  it('uses one seamless ground instead of tiled ground pieces', () => {
    const assets = new Set(list.map((p) => p.asset));
    expect(assets.has('meadow-ground')).toBe(false);
    expect(assets.has('footpath-straight')).toBe(false);
  });
});
