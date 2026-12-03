import { describe, expect, it } from 'vitest';
import { places as getPlaces } from '../scenes/maps/storytime-handwash.js';

const CHARACTERS = new Set(['farmer', 'villager', 'guard', 'student', 'teacher', 'healer', 'sprout-pip']);
const list = getPlaces();

describe('Sprouts hand-washing area', () => {
  it('holds a child-height basin, a tap, soap, and a towel', () => {
    const assets = new Set(list.map((p) => p.asset));
    for (const name of [
      'storytime-handwash-basin',
      'storytime-tap',
      'storytime-soap',
      'towel-rack',
      'towel-stack',
    ]) {
      expect(assets.has(name)).toBe(true);
    }
  });

  it('keeps the tap and the soap on the basin rim and apart', () => {
    const basin = list.find((p) => p.asset === 'storytime-handwash-basin');
    const tap = list.find((p) => p.asset === 'storytime-tap');
    const soap = list.find((p) => p.asset === 'storytime-soap');
    if (!basin || !tap || !soap) throw new Error('missing basin, tap, or soap');
    for (const p of [tap, soap]) {
      expect(Math.hypot(p.at[0] - basin.at[0], p.at[2] - basin.at[2])).toBeLessThan(0.4);
      expect(p.at[1]).toBeGreaterThan(0.6);
    }
    expect(Math.hypot(tap.at[0] - soap.at[0], tap.at[2] - soap.at[2])).toBeGreaterThan(0.15);
  });

  it('holds no character, face, or text prop', () => {
    for (const p of list) expect(CHARACTERS.has(p.asset)).toBe(false);
  });
});
