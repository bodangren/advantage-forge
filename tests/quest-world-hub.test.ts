import { describe, expect, it } from 'vitest';
import { places as getPlaces } from '../scenes/maps/quest-world-hub.js';

const list = getPlaces();
const LANDMARKS = [
  'tower', 'windmill', 'lighthouse', 'obelisk', 'portal-frame',
  'statue', 'ruined-house', 'fountain', 'arch',
];

describe('Chibi Quest world map hub', () => {
  it('holds nine distinct landmark nodes and a central well', () => {
    const assets = new Set(list.map((p) => p.asset));
    for (const name of LANDMARKS) expect(assets.has(name)).toBe(true);
    expect(assets.has('well')).toBe(true);
    expect(assets.has('signpost')).toBe(true);
  });

  it('joins the hub to every landmark with footpath tiles', () => {
    const paths = list.filter((p) => p.asset === 'footpath-straight');
    expect(paths.length).toBeGreaterThan(20);
    for (const name of LANDMARKS) {
      const node = list.find((p) => p.asset === name);
      if (!node) throw new Error(`missing ${name}`);
      const near = paths.some((p) => Math.hypot(p.at[0] - node.at[0], p.at[2] - node.at[2]) <= 2.1);
      expect(near).toBe(true);
    }
  });

  it('places one tall landmark in the middle third', () => {
    const tower = list.find((p) => p.asset === 'tower');
    expect(tower).toBeDefined();
    expect(Math.abs(tower?.at[0] ?? 99)).toBeLessThan(12);
  });
});
