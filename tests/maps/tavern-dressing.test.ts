/**
 * Red fix 2 (A-F14, D-TAV2): tavern seeds place no bottles and no mugs at all.
 *
 * D-TAV2: nothing can stand on the bar or a table under R1, so vessels are out;
 * floor props come only from the allowed list. At HEAD every seed holds eight
 * bottles and four mugs on the floor, so the ban fails for the product reason.
 * The allowed floor-prop count passes at HEAD and guards the replacement.
 */
import { describe, expect, it } from 'vitest';
import { loadMapData } from '../../scripts/check-map-seeds.mjs';

const FLOOR_LEVEL_M = 0.3;
const MIN_TAVERN_FLOOR_PROPS = 4;
const SCAN_SEEDS = 50;
const REVIEW_SEEDS = [1, 2, 3];
const FLOOR_PROPS = ['barrel', 'crate', 'stool'];

interface Piece {
  asset: string;
  at: [number, number, number];
}

describe('tavern dressing', () => {
  it('A-F14: no bottle or mug in any tavern seed (1 to 50)', () => {
    for (let seed = 1; seed <= SCAN_SEEDS; seed += 1) {
      const { map } = loadMapData('tavern', seed);
      const vessels = (map as Piece[]).filter((p) => p.asset === 'bottle' || p.asset === 'mug');
      expect(vessels.map((p) => p.asset), `vessels for seed ${seed}`).toEqual([]);
    }
  });

  it('C-F5 control: at least 4 floor props from the allowed list per seed', () => {
    for (const seed of REVIEW_SEEDS) {
      const { map } = loadMapData('tavern', seed);
      const count = (map as Piece[]).filter((p) => FLOOR_PROPS.includes(p.asset) && p.at[1] < FLOOR_LEVEL_M).length;
      expect(count, `floor props for seed ${seed}`).toBeGreaterThanOrEqual(MIN_TAVERN_FLOOR_PROPS);
    }
  });
});
