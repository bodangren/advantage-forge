import { describe, expect, it } from 'vitest';
import { places as getPlaces } from '../scenes/maps/storytime-school-health.js';

const CHARACTERS = new Set(['farmer', 'villager', 'guard', 'student', 'teacher', 'healer', 'sprout-pip']);
const list = getPlaces();

describe('Sprouts school health room', () => {
  it('holds the couch, basin, built nurse cap, and built first-aid box', () => {
    const assets = new Set(list.map((p) => p.asset));
    for (const name of [
      'storytime-exam-couch',
      'wash-basin',
      'storytime-nurse-cap',
      'storytime-first-aid-box',
      'storytime-room-floor',
      'storytime-green-door',
    ]) {
      expect(assets.has(name)).toBe(true);
    }
  });

  it('places the cap and the first-aid box on the shelf', () => {
    for (const name of ['storytime-nurse-cap', 'storytime-first-aid-box']) {
      const p = list.find((item) => item.asset === name);
      expect(p).toBeDefined();
      expect(p?.at[1]).toBeGreaterThan(0.9);
    }
  });

  it('keeps the basin and the shelf apart so each can be pointed to', () => {
    const basin = list.find((p) => p.asset === 'wash-basin');
    const shelf = list.find((p) => p.asset === 'storytime-low-shelf');
    if (!basin || !shelf) throw new Error('missing basin or shelf');
    expect(Math.hypot(basin.at[0] - shelf.at[0], basin.at[2] - shelf.at[2])).toBeGreaterThan(0.8);
  });

  it('holds no character, face, or text prop', () => {
    for (const p of list) expect(CHARACTERS.has(p.asset)).toBe(false);
    expect(list.some((p) => p.asset === 'tile-floor')).toBe(false);
  });
});
