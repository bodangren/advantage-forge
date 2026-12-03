import { describe, expect, it } from 'vitest';
import { places as getPlaces } from '../scenes/maps/quest-farmyard.js';

const CHARACTERS = new Set(['farmer', 'villager', 'guard', 'student', 'teacher', 'healer', 'gardener']);
const ANIMALS = ['cow', 'pig', 'chicken', 'sheep', 'goat', 'duck', 'dog', 'cat'];
const list = getPlaces();

describe('Chibi Quest farmyard', () => {
  it('holds the built farm animals', () => {
    const assets = new Set(list.map((p) => p.asset));
    for (const name of ANIMALS) expect(assets.has(name)).toBe(true);
  });

  it('holds two pens, a countable garden, and a pond', () => {
    expect(list.filter((p) => p.asset === 'fence').length).toBeGreaterThan(20);
    expect(list.filter((p) => p.asset === 'garden-bed').length).toBeGreaterThan(2);
    for (const name of ['cabbage', 'carrot', 'pumpkin', 'pond']) {
      expect(list.some((p) => p.asset === name)).toBe(true);
    }
  });

  it('holds no avatar or student face', () => {
    for (const p of list) expect(CHARACTERS.has(p.asset)).toBe(false);
  });
});
