import { describe, expect, it } from 'vitest';
import { places as cloudy } from '../scenes/maps/storytime-sky-cloudy.js';
import { places as night } from '../scenes/maps/storytime-sky-night.js';
import { places as rainy } from '../scenes/maps/storytime-sky-rainy.js';
import { places as sunny } from '../scenes/maps/storytime-sky-sunny.js';

const SETS = { sunny, cloudy, rainy, night } as const;
type SetName = keyof typeof SETS;

const DOME: Record<SetName, string> = {
  sunny: 'storytime-sky-day',
  cloudy: 'storytime-sky-overcast',
  rainy: 'storytime-sky-overcast',
  night: 'storytime-sky-night',
};
const SUBJECT: Record<SetName, string> = {
  sunny: 'sun',
  cloudy: 'cloud',
  rainy: 'storytime-rain',
  night: 'storytime-moon',
};
const EXTRA: Record<SetName, readonly string[]> = {
  sunny: ['kite'],
  cloudy: [],
  rainy: ['puddle'],
  night: ['storytime-stars'],
};
const CHARACTERS = new Set(['farmer', 'villager', 'guard', 'student', 'teacher', 'healer', 'sprout-pip']);
const GROUND = new Set(['meadow-ground', 'storytime-hill-line', 'puddle']);

describe('Sprouts sky and weather set', () => {
  for (const [name, getPlaces] of Object.entries(SETS)) {
    const key = name as SetName;
    const places = getPlaces();

    it(`${name} places its dome, named object, hill line, and ground`, () => {
      const assets = new Set(places.map((p) => p.asset));
      expect(assets.has(DOME[key])).toBe(true);
      expect(assets.has(SUBJECT[key])).toBe(true);
      expect(assets.has('storytime-hill-line')).toBe(true);
      expect(assets.has('meadow-ground')).toBe(true);
      for (const extra of EXTRA[key]) expect(assets.has(extra)).toBe(true);
      expect(places.some((p) => p.asset === SUBJECT[key] && p.at[1] > 2)).toBe(true);
    });

    it(`${name} keeps the stage free of characters and low blockers`, () => {
      for (const p of places) {
        expect(CHARACTERS.has(p.asset)).toBe(false);
        if (!GROUND.has(p.asset) && p.at[2] > -7 && p.at[2] < 1) expect(p.at[1]).toBeGreaterThan(1);
      }
    });
  }

  it('uses the same simple backdrop in every weather shot', () => {
    const backdrop = (getPlaces: () => { asset: string; at: readonly number[]; scale?: number }[]) =>
      getPlaces()
        .filter((p) => p.asset === 'storytime-hill-line' || p.asset.startsWith('storytime-sky-'))
        .map((p) => [p.asset, p.at[0], p.at[2], p.scale]);
    const day = backdrop(sunny);
    expect(day).toContainEqual(['storytime-hill-line', 0, -5.5, 0.6]);
    expect(backdrop(cloudy).filter((p) => p[0] === 'storytime-hill-line')).toEqual(
      day.filter((p) => p[0] === 'storytime-hill-line'),
    );
    expect(backdrop(rainy).filter((p) => p[0] === 'storytime-hill-line')).toEqual(
      day.filter((p) => p[0] === 'storytime-hill-line'),
    );
    expect(backdrop(night).filter((p) => p[0] === 'storytime-hill-line')).toEqual(
      day.filter((p) => p[0] === 'storytime-hill-line'),
    );
  });
});
