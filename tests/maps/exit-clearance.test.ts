/**
 * Red fix 1 (A-F4 = C-F4): exit clearance for all five types, and the tavern
 * D-EXIT destination.
 *
 * D-EXIT: the exit cell keeps at least 0.5 m clearance from every wall footprint
 * edge and is marked by an existing door or opening piece (or a landmark asset)
 * in the placed list. At HEAD the dungeon and tavern exits sit exactly on a
 * wall edge (clearance 0.00), and no marker stands near the tavern exit, so
 * those cases fail for the product reason. Village, forest, and cave clearances
 * pass at HEAD and guard the rule.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadMapData } from '../../scripts/check-map-seeds.mjs';

const EXIT_CLEARANCE_M = 0.5;
const MARKER_RADIUS_M = 2.5;
const REVIEW_SEEDS = [1, 2, 3];
const SCAN_SEEDS = 50;
const MARKER_RE = /door|gate|portal|arch|opening|stair/i;

interface Piece {
  asset: string;
  at: [number, number, number];
  scale?: number;
}

const FOOTPRINTS = JSON.parse(
  readFileSync(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url), 'utf8'),
);

/** Least clearance from an exit world point to any wall footprint edge. */
function minWallEdge(map: Piece[], x: number, z: number): number {
  let min = Number.POSITIVE_INFINITY;
  for (const p of map) {
    const fp = FOOTPRINTS[p.asset];
    if (!fp || fp.kind !== 'wall') continue;
    const d = Math.hypot(x - p.at[0], z - p.at[2]) - fp.radius * (p.scale ?? 1);
    if (d < min) min = d;
  }
  return min;
}

function exitWorld(sidecar: { exit: { x: number; z: number } }): [number, number] {
  return [sidecar.exit.x * 2, sidecar.exit.z * 2];
}

describe('exit clearance', () => {
  it('A-F4 control: a wall on the exit reads as zero clearance', () => {
    const map: Piece[] = [{ asset: 'stone-wall', at: [4, 0, -4] }];
    expect(minWallEdge(map, 4, -4)).toBeLessThan(EXIT_CLEARANCE_M);
    expect(minWallEdge(map, 0, 0)).toBeGreaterThanOrEqual(EXIT_CLEARANCE_M);
  });

  it.each(['dungeon', 'village', 'forest', 'cave', 'tavern'])(
    'A-F12: the %s exit keeps 0.5 m from every wall edge for seeds 1 to 50',
    (type) => {
      const seeds = Array.from({ length: SCAN_SEEDS }, (_, i) => i + 1);
      for (const seed of seeds) {
        const { map, sidecar } = loadMapData(type, seed);
        const [x, z] = exitWorld(sidecar);
        expect(minWallEdge(map as Piece[], x, z), `${type} seed ${seed} clearance`).toBeGreaterThanOrEqual(
          EXIT_CLEARANCE_M,
        );
      }
    },
  );
});

describe('tavern exit destination', () => {
  it('C-F4: a door, opening, or landmark piece marks the tavern exit for seeds 1 to 3', () => {
    for (const seed of REVIEW_SEEDS) {
      const { map, sidecar } = loadMapData('tavern', seed);
      const [x, z] = exitWorld(sidecar);
      const near = (map as Piece[]).filter(
        (p) => MARKER_RE.test(p.asset) && Math.hypot(p.at[0] - x, p.at[2] - z) <= MARKER_RADIUS_M,
      );
      expect(near.map((p) => p.asset), `tavern seed ${seed} exit marker`).not.toEqual([]);
    }
  });
});
