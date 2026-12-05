/**
 * Red fix 4 (C-F10): no stool stands through a tavern table.
 *
 * A stool centre within (table scaled radius + stool scaled radius) of a table
 * centre puts a stool leg through the tabletop: the review cites the full-size
 * stool at (-3,-2), 0.30 m from the scaled hearth table at (-3,-1.7) (top y 0.36,
 * stool seat above it). Small pieces are exempt from R10 and the engine fit only
 * needs half the summed radii, so the fit passes these points. At HEAD seeds 1
 * and 3 (and most other seeds) fail the pin for the product reason. A stool just
 * outside the summed radii passes.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadMapData } from '../../scripts/check-map-seeds.mjs';

const FLOOR_LEVEL_M = 0.3;
const MIN_TAVERN_FLOOR_PROPS = 4;
const SCAN_SEEDS = 50;
const REVIEW_SEEDS = [1, 2, 3];
const FLOOR_PROPS = ['barrel', 'crate', 'stool'];
const TABLE_ASSETS = ['round-table', 'table'];

interface Piece {
  asset: string;
  at: [number, number, number];
  scale?: number;
}

const FOOTPRINTS = JSON.parse(
  readFileSync(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url), 'utf8'),
);

/** Stools whose centre lies within the summed scaled radii of a table centre. */
function stoolsThroughTables(map: Piece[]): string[] {
  const out: string[] = [];
  for (const stool of map.filter((p) => p.asset === 'stool')) {
    for (const table of map.filter((p) => TABLE_ASSETS.includes(p.asset))) {
      const threshold =
        FOOTPRINTS[table.asset].radius * (table.scale ?? 1) + FOOTPRINTS.stool.radius * (stool.scale ?? 1);
      const d = Math.hypot(stool.at[0] - table.at[0], stool.at[2] - table.at[2]);
      if (d < threshold) {
        out.push(`stool at (${stool.at[0]}, ${stool.at[2]}) vs ${table.asset} at (${table.at[0]}, ${table.at[2]}) d=${d.toFixed(2)}`);
      }
    }
  }
  return out;
}

describe('tavern dressing', () => {
  it('A-F14: no bottle or mug in any tavern seed (1 to 50)', () => {
    for (let seed = 1; seed <= SCAN_SEEDS; seed += 1) {
      const { map } = loadMapData('tavern', seed);
      const vessels = (map as Piece[]).filter((p) => p.asset === 'bottle' || p.asset === 'mug');
      expect(vessels.map((p) => p.asset), `vessels for seed ${seed}`).toEqual([]);
    }
  });

  it('C-F10 control: a stool 0.30 m from a scaled hearth table fails, one just outside passes', () => {
    const table: Piece = { asset: 'round-table', at: [0, 0, 0], scale: 0.6 };
    const inside: Piece[] = [table, { asset: 'stool', at: [0.3, 0, 0] }];
    expect(stoolsThroughTables(inside)).toEqual([expect.stringContaining('stool at (0.3, 0)')]);
    const outside: Piece[] = [table, { asset: 'stool', at: [0.52, 0, 0] }];
    expect(stoolsThroughTables(outside)).toEqual([]);
  });

  it('C-F10: no stool stands through a table in any tavern seed (1 to 50)', () => {
    const bad: string[] = [];
    for (let seed = 1; seed <= SCAN_SEEDS; seed += 1) {
      const { map } = loadMapData('tavern', seed);
      const hits = stoolsThroughTables(map as Piece[]);
      if (hits.length > 0) bad.push(`seed ${seed}: ${hits.slice(0, 2).join('; ')}`);
    }
    expect(bad, 'stools through tables').toEqual([]);
  });

  it('C-F5 control: at least 4 floor props from the allowed list per seed', () => {
    for (const seed of REVIEW_SEEDS) {
      const { map } = loadMapData('tavern', seed);
      const count = (map as Piece[]).filter((p) => FLOOR_PROPS.includes(p.asset) && p.at[1] < FLOOR_LEVEL_M).length;
      expect(count, `floor props for seed ${seed}`).toBeGreaterThanOrEqual(MIN_TAVERN_FLOOR_PROPS);
    }
  });
});
