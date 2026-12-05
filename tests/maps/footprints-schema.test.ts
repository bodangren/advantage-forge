/**
 * Red 2.4: the footprint table contract (strategy rows F0, F1, F3).
 *
 * The curated table `scenes/maps-seeded/footprints.json` maps each asset to
 * `{radius, restHeight, kind}` with kind `floor`, `wall`, or `prop`. A missing
 * dimension uses the grid cell size and carries `"estimated": true`. Every
 * asset the five authored maps place has an entry, else the check fails.
 *
 * Failing-first: the JSON file does not exist yet, so the existence assertion
 * fails on every row. Green writes it with `scripts/build-footprints.mjs` and
 * never changes a Red assertion.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { DECOR } from './decor-list.js';
import { places as labyrinthPlaces } from '../../scenes/maps/labyrinth.js';
import { villagePlaces } from '../../scenes/village.js';
import { places as grovePlaces } from '../../scenes/maps/grove.js';
import { places as cavePlaces } from '../../scenes/maps/cave.js';
import { tavernInteriorPlaces } from '../../scenes/tavern-interior.js';

const FOOTPRINTS_URL = new URL('../../scenes/maps-seeded/footprints.json', import.meta.url);
const EXPECTED_KIND_COUNT = 3;
const EXPECTED_MIN_KIND_ENTRIES = 1;

const WALL_SPOT_CHECKS = ['rock-wall', 'stone-wall'];
const FLOOR_SPOT_CHECKS = ['stone-floor', 'cobble-floor'];

interface FootprintEntry {
  radius: number;
  restHeight: number;
  kind: 'floor' | 'wall' | 'prop' | 'decor';
  estimated?: true;
}

function loadFootprints(): Record<string, FootprintEntry> {
  expect(existsSync(FOOTPRINTS_URL), 'footprints.json exists').toBe(true);
  return JSON.parse(readFileSync(FOOTPRINTS_URL, 'utf8')) as Record<string, FootprintEntry>;
}

function authoredAssets(): string[] {
  const lists = [labyrinthPlaces(), villagePlaces(), grovePlaces(), cavePlaces(), tavernInteriorPlaces()];
  return [...new Set(lists.flat().map((p) => p.asset))].sort();
}

const AUTHORED_MAPS: Record<string, () => { asset: string }[]> = {
  labyrinth: labyrinthPlaces,
  village: villagePlaces,
  grove: grovePlaces,
  cave: cavePlaces,
  tavern: tavernInteriorPlaces,
};

/**
 * Estimated trunk radii, read by hand from the asset sources: pine-tree.ts
 * (chain base radius 0.5), oak-tree.ts (trunk chain base radius 0.46),
 * willow-tree.ts (trunk chain base radius 0.32), ancient-tree.ts (trunk cone
 * base radius 0.9), and roots (half the documented 2 m cell size).
 */
const ESTIMATED_TREE_RADII: Record<string, number> = {
  'pine-tree': 0.5,
  'oak-tree': 0.46,
  'willow-tree': 0.32,
  'ancient-tree': 0.9,
  roots: 1.0,
};

describe('footprints.json schema', () => {
  it('F0: the file exists and parses to an entry table', () => {
    const table = loadFootprints();
    expect(typeof table).toBe('object');
    expect(Object.keys(table).length).toBeGreaterThan(0);
  });

  it('F0: each entry has a positive radius, a non-negative rest height, and a known kind', () => {
    const table = loadFootprints();
    for (const [asset, entry] of Object.entries(table)) {
      expect(typeof entry.radius, `${asset} radius`).toBe('number');
      expect(entry.radius, `${asset} radius`).toBeGreaterThan(0);
      expect(typeof entry.restHeight, `${asset} restHeight`).toBe('number');
      expect(entry.restHeight, `${asset} restHeight`).toBeGreaterThanOrEqual(0);
      expect(['floor', 'wall', 'prop', 'decor'], `${asset} kind`).toContain(entry.kind);
      expect(entry.estimated === undefined || entry.estimated === true, `${asset} estimated`).toBe(true);
      expect(Object.keys(entry).sort(), `${asset} keys`).toEqual(
        entry.estimated === true ? ['estimated', 'kind', 'radius', 'restHeight'] : ['kind', 'radius', 'restHeight'],
      );
    }
  });

  it('C-F11 decor: every listed decor asset exists with kind decor', () => {
    const table = loadFootprints();
    expect(DECOR.length).toBeGreaterThan(0);
    for (const asset of DECOR) {
      expect(table[asset] !== undefined, `${asset} has a footprint entry`).toBe(true);
      expect(table[asset]!.kind, `${asset} kind`).toBe('decor');
      expect(existsSync(new URL(`../../assets/${asset}.ts`, import.meta.url)), `${asset} source`).toBe(true);
    }
    const decorCount = Object.values(table).filter((entry) => entry.kind === 'decor').length;
    expect(decorCount, 'decor entry count').toBeGreaterThanOrEqual(EXPECTED_MIN_KIND_ENTRIES);
  });


  it('D-R10d adversarial: the approved decor set is exact', () => {
    const table = loadFootprints();
    const names = Object.entries(table).filter(([, entry]) => entry.kind === 'decor').map(([asset]) => asset);
    expect(names.sort()).toEqual([...DECOR].sort());
  });

  it('F1: each kind has entries, and the spot checks hold', () => {
    const table = loadFootprints();
    for (const kind of ['floor', 'wall', 'prop'] as const) {
      const count = Object.values(table).filter((entry) => entry.kind === kind).length;
      expect(count, `${kind} entry count`).toBeGreaterThanOrEqual(EXPECTED_MIN_KIND_ENTRIES);
    }
    expect(Object.keys(table).length).toBeGreaterThanOrEqual(EXPECTED_KIND_COUNT);
    for (const asset of WALL_SPOT_CHECKS) {
      expect(table[asset]?.kind, `${asset} kind`).toBe('wall');
      expect(existsSync(new URL(`../../assets/${asset}.ts`, import.meta.url)), `${asset} source`).toBe(true);
    }
    for (const asset of FLOOR_SPOT_CHECKS) {
      expect(table[asset]?.kind, `${asset} kind`).toBe('floor');
      expect(existsSync(new URL(`../../assets/${asset}.ts`, import.meta.url)), `${asset} source`).toBe(true);
    }
  });

  it('F3: every asset of the five authored maps has an entry', () => {
    const table = loadFootprints();
    const assets = authoredAssets();
    expect(assets.length).toBeGreaterThan(0);
    for (const asset of assets) {
      expect(table[asset] !== undefined, `${asset} has a footprint entry`).toBe(true);
    }
  });

  it('A-F11: each authored map places a non-empty asset list', () => {
    for (const [name, places] of Object.entries(AUTHORED_MAPS)) {
      const assets = [...new Set(places().map((p) => p.asset))];
      expect(assets.length, `${name} asset count`).toBeGreaterThan(0);
    }
  });

  it('A-F8: the estimated trees use their source base radii', () => {
    const table = loadFootprints();
    expect(table['pine-tree']!.radius, 'pine-tree radius').toBeGreaterThanOrEqual(0.5);
    for (const [asset, radius] of Object.entries(ESTIMATED_TREE_RADII)) {
      expect(table[asset]?.radius, `${asset} radius`).toBe(radius);
    }
  });
});
