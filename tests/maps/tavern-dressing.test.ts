/**
 * Red fix 1 (C-F5): tavern dressing uses floor-appropriate props.
 *
 * D-TAV: tavern dressing uses floor-appropriate props (barrels, crates, stools),
 * not bottles on the floor; nothing stands on tables. A bottle counts as on the
 * floor when its height is below 0.3 m and it stands outside the bar area (2.5 m
 * around the counter). At HEAD every committed seed scatters eight bottles
 * across the room, so the bottle case fails for the product reason. The allowed
 * floor-prop count passes at HEAD and guards the replacement.
 */
import { describe, expect, it } from 'vitest';
import { loadMapData } from '../../scripts/check-map-seeds.mjs';

const FLOOR_LEVEL_M = 0.3;
const BAR_RADIUS_M = 2.5;
const MIN_TAVERN_FLOOR_PROPS = 4;
const REVIEW_SEEDS = [1, 2, 3];
const FLOOR_PROPS = ['barrel', 'crate', 'stool'];

interface Piece {
  asset: string;
  at: [number, number, number];
}

describe('tavern dressing', () => {
  it('C-F5: no bottle stands on the floor outside the bar area for seeds 1 to 3', () => {
    for (const seed of REVIEW_SEEDS) {
      const { map } = loadMapData('tavern', seed);
      const pieces = map as Piece[];
      const counter = pieces.find((p) => p.asset === 'counter');
      expect(counter, `counter for seed ${seed}`).toBeDefined();
      const stray = pieces.filter(
        (p) =>
          p.asset === 'bottle' &&
          p.at[1] < FLOOR_LEVEL_M &&
          Math.hypot(p.at[0] - counter!.at[0], p.at[2] - counter!.at[2]) > BAR_RADIUS_M,
      );
      expect(stray.map((p) => p.at), `floor bottles for seed ${seed}`).toEqual([]);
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
