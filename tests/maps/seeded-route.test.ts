/**
 * Red 1.1: the seeded route contract (strategy rows RQ0-RQ4).
 *
 * `resolveSeededRoute` takes a query string with or without `?` and returns
 * `{slug, seed}` or null. Other keys and any key order are allowed (d7). A
 * seed is canonical decimal: `0` or `[1-9][0-9]*`, at most 4294967295 (d1).
 *
 * Every row fails first at the unresolved import of `src/scene/variant.ts`.
 */
import { describe, expect, it } from 'vitest';
import { resolveSeededRoute, seededStatus } from '../../src/scene/variant.js';

const SLUGS = ['labyrinth', 'village', 'grove', 'cave', 'tavern'] as const;
const SEEDS = [0, 1, 4294967295] as const;

const INVALID_SEEDS = [
  '',
  '-1',
  '+1',
  '1.5',
  '1e3',
  '0x10',
  'abc',
  '1abc',
  ' 1',
  '1 ',
  '007',
  '-0',
  '4294967296',
  '99999999999999999999',
  'NaN',
  'Infinity',
] as const;

describe('resolveSeededRoute', () => {
  it('RQ0: a valid seeded query resolves to slug and number seed', () => {
    for (const slug of SLUGS) {
      for (const seed of SEEDS) {
        expect(resolveSeededRoute(`map=seeded/${slug}-${seed}`)).toEqual({ slug, seed });
        expect(resolveSeededRoute(`?map=seeded/${slug}-${seed}`)).toEqual({ slug, seed });
        expect(resolveSeededRoute(`clean&map=seeded/${slug}-${seed}`)).toEqual({ slug, seed });
        expect(resolveSeededRoute(`map=seeded/${slug}-${seed}&az=0`)).toEqual({ slug, seed });
      }
    }
  });

  it('RQ1: unknown slugs and type names resolve to null', () => {
    for (const raw of [
      'dungeon',
      'forest',
      'castle',
      'Labyrinth',
      'seeded/../maps/cave-1',
      'seeded/labyrinth/x-1',
    ]) {
      expect(resolveSeededRoute(`map=${raw}`)).toBe(null);
    }
    expect(resolveSeededRoute('map=seeded/-1')).toBe(null);
  });

  it('RQ1 adversarial: type names are invalid even in a complete seeded route', () => {
    expect(resolveSeededRoute('map=seeded/dungeon-1')).toBe(null);
    expect(resolveSeededRoute('map=seeded/forest-1')).toBe(null);
  });

  it('RQ2: invalid seeds resolve to null', () => {
    for (const raw of INVALID_SEEDS) {
      expect(resolveSeededRoute(`map=seeded/labyrinth-${raw}`)).toBe(null);
    }
    expect(resolveSeededRoute('map=seeded/labyrinth-1-2')).toBe(null);
  });

  it('RQ3: a missing seed resolves to null', () => {
    for (const query of ['map=seeded/labyrinth', 'map=seeded/labyrinth-', 'map=seeded/', 'map=seeded']) {
      expect(resolveSeededRoute(query)).toBe(null);
    }
  });

  it('RQ4: authored queries resolve to null', () => {
    expect(resolveSeededRoute('scene=labyrinth')).toBe(null);
    expect(resolveSeededRoute('map=labyrinth-1')).toBe(null);
    expect(resolveSeededRoute('')).toBe(null);
  });

  it('RQ4 adversarial: a seeded value under scene is not a seeded map route', () => {
    expect(resolveSeededRoute('scene=seeded/labyrinth-1')).toBe(null);
  });

  it('C-F2: a missing seed file reports an explicit missing-seed status', () => {
    // Pure seam: `available` holds the built file keys of the maps-seeded glob
    // (`/scenes/maps-seeded/<slug>-<seed>.ts`, as main.ts reads them).
    const files = new Set(['/scenes/maps-seeded/cave-1.ts']);
    expect(seededStatus('cave', 7, files)).toEqual({ status: 'missing-seed', slug: 'cave', seed: 7 });
    expect(seededStatus('cave', 1, files)).toEqual({ status: 'ready' });
  });
});
