import { describe, expect, it } from 'vitest';
import { places as getPlaces } from '../scenes/maps/quest-healer-clinic.js';

const STUDENTS = new Set(['student', 'sprout-pip', 'sprout-nan', 'sprout-pat']);
const list = getPlaces();

describe('Chibi Quest healer clinic', () => {
  it('holds two beds, a wash basin, and the built healer', () => {
    const assets = new Set(list.map((p) => p.asset));
    expect(list.filter((p) => p.asset === 'bed').length).toBeGreaterThan(1);
    expect(assets.has('wash-basin')).toBe(true);
    expect(assets.has('healer')).toBe(true);
  });

  it('puts the basin on a counter and gives the healer a clear centre', () => {
    const basin = list.find((p) => p.asset === 'wash-basin');
    const counter = list.find((p) => p.asset === 'counter');
    const healer = list.find((p) => p.asset === 'healer');
    if (!basin || !counter || !healer) throw new Error('missing basin, counter, or healer');
    expect(basin.at[1]).toBeGreaterThan(0.7);
    expect(Math.hypot(basin.at[0] - counter.at[0], basin.at[2] - counter.at[2])).toBeLessThan(0.1);
    expect(Math.abs(healer.at[0])).toBeLessThan(2);
  });

  it('holds no student face or text prop', () => {
    for (const p of list) expect(STUDENTS.has(p.asset)).toBe(false);
  });
});
