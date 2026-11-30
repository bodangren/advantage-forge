import { describe, expect, it } from 'vitest';
import { places as getPlaces } from '../scenes/maps/quest-hero-home.js';

const CHARACTERS = new Set(['farmer', 'villager', 'guard', 'student', 'teacher', 'healer', 'hero']);
const list = getPlaces();

describe('Chibi Quest hero home', () => {
  it('holds a bedroom, a kitchen corner, and a sitting corner', () => {
    const assets = new Set(list.map((p) => p.asset));
    for (const name of [
      'bed', 'rug', 'window', 'cupboard',
      'counter', 'cooking-pot', 'shelf', 'basket',
      'fireplace', 'table', 'chair',
    ]) {
      expect(assets.has(name)).toBe(true);
    }
  });

  it('uses two tiers of walls and an open cutaway', () => {
    expect(list.filter((p) => p.asset === 'plaster-wall').length).toBeGreaterThan(20);
    expect(list.some((p) => p.asset === 'plaster-wall' && p.at[1] > 1)).toBe(true);
    expect(list.some((p) => p.asset === 'wood-door')).toBe(true);
  });

  it('holds no avatar, face, or text prop', () => {
    for (const p of list) expect(CHARACTERS.has(p.asset)).toBe(false);
  });
});
