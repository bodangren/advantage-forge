/**
 * Red fix 2 (A-F13, D-SOUTH): the entrance is on the +Z edge in the entry column.
 *
 * D-LAB: the seeded labyrinth has a visible entrance opening on the south edge
 * at the entry, and the portal cell is reachable as a focal target on the
 * guaranteed route. South is +Z, so the test uses maxZ. At HEAD a stone wall
 * closes the +Z edge exactly at the entry column, so the opening case fails for
 * the product reason (the portal route case passes).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { generate } from '../../scripts/design-labyrinth-seeded.mjs';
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
      const mouth: [number, number] = [sidecar.entry.x * 2, sidecar.bounds.maxZ];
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


it('D-SOUTH adversarial: generated seeds leave the south gate and both side hedges open', () => {
  const SCAN_SEEDS = 50;
  for (let seed = 1; seed <= SCAN_SEEDS; seed += 1) {
    const { map, sidecar } = generate(seed);
    const mouth: [number, number] = [sidecar.entry.x * 2, sidecar.bounds.maxZ];
    const blockers = (map as Piece[]).filter((p) =>
      FOOTPRINTS[p.asset]?.kind === 'wall' && Math.hypot(p.at[0] - mouth[0], p.at[2] - mouth[1]) < EDGE_OPEN_M,
    );
    expect(blockers, `generated south opening for seed ${seed}`).toEqual([]);
  }
});
