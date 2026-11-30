import { describe, expect, it } from 'vitest';
import { places as getPlaces } from '../scenes/maps/storytime-kindergarten.js';

const CHARACTERS = new Set(['farmer', 'villager', 'guard', 'student', 'teacher', 'healer', 'sprout-pip']);
const list = getPlaces();

describe('Sprouts kindergarten zones', () => {
  it('holds a lunch table with chairs and cups', () => {
    const table = list.find((p) => p.asset === 'storytime-low-table');
    expect(table).toBeDefined();
    expect(table?.scale).toBeGreaterThan(1);
    expect(list.filter((p) => p.asset === 'storytime-low-chair').length).toBeGreaterThan(2);
    expect(list.filter((p) => p.asset === 'storytime-child-cup').length).toBeGreaterThan(0);
  });

  it('holds a dress-up corner with a mirror', () => {
    const assets = new Set(list.map((p) => p.asset));
    expect(assets.has('storytime-dressup-corner')).toBe(true);
    expect(assets.has('mirror')).toBe(true);
    expect(assets.has('storytime-wall-hook')).toBe(true);
  });

  it('reuses the built picture, block, and crayon props', () => {
    const assets = new Set(list.map((p) => p.asset));
    for (const name of ['storytime-animal-pictures', 'storytime-block-box', 'storytime-crayon-box']) {
      expect(assets.has(name)).toBe(true);
    }
  });

  it('holds no character, face, or text prop', () => {
    for (const p of list) expect(CHARACTERS.has(p.asset)).toBe(false);
  });
});
