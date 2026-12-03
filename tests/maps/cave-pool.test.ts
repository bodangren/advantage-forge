/**
 * Red fix 1 (C-F3): every cave seed keeps a visible pool.
 *
 * D-CAVE: at least 4 contiguous water tiles off the reserved path, nothing
 * standing on them. Water tiles link into one pool when each stands within 2.5 m
 * of another pool tile. A tile counts as off the path when every sidecar path
 * cell centre is at least 1.0 m away, and as stood on when a non-water piece
 * stands within 1.0 m of its centre. At HEAD seeds 1 and 3 have no water and
 * seed 2 has one tile under a stepping stone, so the scan fails for the product
 * reason. Seeds 4 to 50 generate in memory.
 */
import { describe, expect, it } from 'vitest';
import { generate } from '../../scripts/design-cave-seeded.mjs';
import { loadMapData } from '../../scripts/check-map-seeds.mjs';

const MIN_POOL_TILES = 4;
const POOL_LINK_M = 2.5;
const POOL_PATH_CLEAR_M = 1.0;
const POOL_STAND_M = 1.0;
const SCAN_SEEDS = 50;

interface Piece {
  asset: string;
  at: [number, number, number];
}

function waterTiles(map: Piece[]): Piece[] {
  return map.filter((p) => p.asset === 'sea-water');
}

/** Size of the largest linked water group. */
function largestPool(waters: Piece[]): number {
  const rest = [...waters];
  let best = 0;
  while (rest.length > 0) {
    const group = [rest.shift()!];
    let grew = true;
    while (grew) {
      grew = false;
      for (let i = rest.length - 1; i >= 0; i -= 1) {
        if (group.some((g) => Math.hypot(g.at[0] - rest[i]!.at[0], g.at[2] - rest[i]!.at[2]) <= POOL_LINK_M)) {
          group.push(rest.splice(i, 1)[0]!);
          grew = true;
        }
      }
    }
    best = Math.max(best, group.length);
  }
  return best;
}

describe('cave pool', () => {
  it.each(Array.from({ length: SCAN_SEEDS }, (_, i) => i + 1))(
    'C-F3: cave seed %i keeps a visible pool off the path with nothing on it',
    (seed) => {
      const { map, sidecar } = loadMapData('cave', seed);
      const pieces = map as Piece[];
      const waters = waterTiles(pieces);
      expect(largestPool(waters), `pool size for seed ${seed}`).toBeGreaterThanOrEqual(MIN_POOL_TILES);
      for (const tile of waters) {
        for (const cell of sidecar.path) {
          const d = Math.hypot(tile.at[0] - cell.x * 2, tile.at[2] - cell.z * 2);
          expect(d, `water off path for seed ${seed}`).toBeGreaterThanOrEqual(POOL_PATH_CLEAR_M);
        }
        const stoodOn = pieces.filter(
          (p) => p.asset !== 'sea-water' && Math.hypot(p.at[0] - tile.at[0], p.at[2] - tile.at[2]) < POOL_STAND_M,
        );
        expect(stoodOn.map((p) => p.asset), `nothing on water for seed ${seed}`).toEqual([]);
      }
    },
  );
});


it('D-CAVE adversarial: generated pool tiles stay 1.9 m from reserved path centres', () => {
  // The generator reserves 1.9 m to keep the water tile off the path.
  const POOL_RESERVE_M = 1.9;
  for (let seed = 1; seed <= SCAN_SEEDS; seed += 1) {
    const { map, sidecar } = generate(seed);
    const waters = waterTiles(map as Piece[]);
    expect(waters.length, `pool tiles for seed ${seed}`).toBeGreaterThanOrEqual(MIN_POOL_TILES);
    for (const tile of waters) {
      for (const cell of sidecar.path) {
        const d = Math.hypot(tile.at[0] - cell.x * 2, tile.at[2] - cell.z * 2);
        expect(d, `reserved path clearance for seed ${seed}`).toBeGreaterThanOrEqual(POOL_RESERVE_M);
      }
    }
  }
});
