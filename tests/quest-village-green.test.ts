import { describe, expect, it } from 'vitest';
import { places as getPlaces } from '../scenes/maps/quest-village-green.js';

const CHARACTERS = new Set(['farmer', 'villager', 'guard', 'student', 'teacher', 'healer']);
const list = getPlaces();

describe('Chibi Quest village green', () => {
  it('holds a bandstand, benches, a kite field, a ball corner, and stalls', () => {
    const assets = new Set(list.map((p) => p.asset));
    expect(assets.has('quest-bandstand')).toBe(true);
    expect(list.filter((p) => p.asset === 'bench').length).toBeGreaterThan(1);
    expect(list.filter((p) => p.asset === 'kite').length).toBeGreaterThan(1);
    expect(list.filter((p) => p.asset === 'ball').length).toBeGreaterThan(2);
    expect(list.filter((p) => p.asset === 'shop-stall').length).toBeGreaterThan(2);
    expect(assets.has('banner')).toBe(true);
  });

  it('gives the bandstand a clear ring and keeps the stall row together', () => {
    const band = list.find((p) => p.asset === 'quest-bandstand');
    const stalls = list.filter((p) => p.asset === 'shop-stall');
    if (!band) throw new Error('missing bandstand');
    expect(Math.abs(band.at[0])).toBeLessThan(2);
    expect(stalls.every((p) => p.at[2] === 8)).toBe(true);
  });

  it('holds no avatar or student face', () => {
    for (const p of list) expect(CHARACTERS.has(p.asset)).toBe(false);
  });
});
