/**
 * Red fix 1 (C-F6): the seeded labyrinth keeps a visible entrance and a portal
 * goal.
 *
 * D-LAB: the seeded labyrinth has a visible entrance opening on the south edge
 * at the entry, and the portal cell is reachable as a focal target on the
 * guaranteed route. At HEAD a stone wall closes the south edge exactly at the
 * entry column and the portal cell is neither focal nor on the path, so both
 * cases fail for the product reason.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadMapData } from '../../scripts/check-map-seeds.mjs';

const EDGE_OPEN_M = 1.5;
const REVIEW_SEEDS = [1, 2, 3];

interface Piece {
  asset: string;
  at: [number, number, number];
}

const FOOTPRINTS = JSON.parse(
  readFileSync(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url), 'utf8'),
);

describe('labyrinth entrance and portal', () => {
  it('C-F6: the south edge opens at the entry column for seeds 1 to 3', () => {
    for (const seed of REVIEW_SEEDS) {
      const { map, sidecar } = loadMapData('dungeon', seed);
      const mouth: [number, number] = [sidecar.entry.x * 2, sidecar.bounds.minZ];
      const blocking = (map as Piece[]).filter((p) => {
        const fp = FOOTPRINTS[p.asset];
        return fp && fp.kind === 'wall' && Math.hypot(p.at[0] - mouth[0], p.at[2] - mouth[1]) < EDGE_OPEN_M;
      });
      expect(blocking.map((p) => p.asset), `south opening for seed ${seed}`).toEqual([]);
    }
  });

  it('C-F6: the portal cell is a focal target on the guaranteed route for seeds 1 to 3', () => {
    for (const seed of REVIEW_SEEDS) {
      const { map, sidecar } = loadMapData('dungeon', seed);
      const portal = (map as Piece[]).find((p) => p.asset === 'portal');
      expect(portal, `portal piece for seed ${seed}`).toBeDefined();
      const cell = { x: Math.round(portal!.at[0] / 2), z: Math.round(portal!.at[2] / 2) };
      expect(sidecar.focal, `portal focal for seed ${seed}`).toContainEqual(cell);
      expect(sidecar.path, `portal on path for seed ${seed}`).toContainEqual(cell);
    }
  });
});
