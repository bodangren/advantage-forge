import { describe, expect, it } from 'vitest';
import { places as abandonedFort } from '../scenes/maps/abandoned-fort.js';
import { places as alchemy } from '../scenes/maps/alchemy-lab.js';
import { places as beach } from '../scenes/maps/beach.js';
import { places as meadow } from '../scenes/maps/meadow.js';
import { places as skyNight } from '../scenes/maps/storytime-sky-night.js';
import { withSignLanguage } from '../src/scene/sign-language.js';

describe('one sign language in every map', () => {
  it('adds a signpost to an outdoor map that has none', () => {
    const before = abandonedFort();
    expect(before.some((p) => p.asset === 'signpost')).toBe(false);
    const after = withSignLanguage('abandoned-fort', before);
    expect(after.filter((p) => p.asset === 'signpost').length).toBe(1);
    expect(after.length).toBeGreaterThan(before.length);
  });

  it('adds a door and a tall marker to a room map that has neither', () => {
    const before = alchemy();
    const after = withSignLanguage('alchemy-lab', before);
    expect(after.some((p) => p.asset === 'wood-door')).toBe(true);
    expect(after.some((p) => p.asset === 'banner')).toBe(true);
  });

  it('does not duplicate a sign that a map already carries', () => {
    const before = meadow();
    const hasSign = before.some((p) => p.asset === 'signpost');
    const after = withSignLanguage('meadow', before);
    expect(after.filter((p) => p.asset === 'signpost').length).toBe(hasSign ? before.filter((p) => p.asset === 'signpost').length : 1);
  });

  it('leaves the Sprouts sets from this card untouched', () => {
    const before = skyNight();
    expect(withSignLanguage('storytime-sky-night', before)).toEqual(before);
  });

  it('never adds a student face or text asset', () => {
    const after = withSignLanguage('beach', beach()).concat(withSignLanguage('alchemy-lab', alchemy()));
    for (const p of after) expect(p.asset).not.toMatch(/student|sprout|text|signage-text/);
  });
});
