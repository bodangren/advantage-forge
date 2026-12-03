/**
 * Red fix 2 (C-F1, C-F8): the R10 "no overlapping solid pieces" fixtures and scan.
 *
 * D-R10b: two placed pieces of kind `wall` or `prop`, each with footprint radius
 * at least 0.4 m (tables at 0.48 m are in), overlap when their centre distance is
 * below 0.85 x (ra + rb) using the scaled radii from `footprints.json`; a wall
 * tile next to a wall tile is exempt (walls join). The geometric helper below
 * states the decision literally. The cottage pair (1.34 m apart), the round-table
 * pair (0.77 m apart), and the tavern-1 square-table pair (0.67 m apart) are the
 * review-cited overlaps; a separated valid pair passes. At HEAD the checker keeps
 * the 0.5 m threshold, so the square-table `checkRules` pin fails, and the 50-seed
 * scan fails (it names village seed 3 cottages and tavern seed 1 square tables
 * among the violations).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkRules, loadMapData } from '../../scripts/check-map-seeds.mjs';

const OVERLAP_FACTOR = 0.85;
const MIN_SOLID_RADIUS_M = 0.4;
const COTTAGE_GAP_M = 1.34;
const TABLE_GAP_M = 0.77;
const SQUARE_TABLE_GAP_M = 0.67;
const CLEAR_GAP_M = 3.0;
const REVIEW_SEEDS = 50;

interface Footprint {
  radius: number;
  restHeight: number;
  kind: 'floor' | 'wall' | 'prop';
}

interface Piece {
  asset: string;
  at: [number, number, number];
  scale?: number;
}

const FOOTPRINTS = JSON.parse(
  readFileSync(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url), 'utf8'),
) as Record<string, Footprint>;

/** The D-R10 overlap pairs of one map, stated literally from the decision. */
function findOverlaps(map: Piece[]): string[] {
  const out: string[] = [];
  const solid = map.filter((p) => {
    const fp = FOOTPRINTS[p.asset];
    return fp && (fp.kind === 'wall' || fp.kind === 'prop') && fp.radius >= MIN_SOLID_RADIUS_M;
  });
  for (let a = 0; a < solid.length; a += 1) {
    for (let b = a + 1; b < solid.length; b += 1) {
      const left = solid[a]!;
      const right = solid[b]!;
      const leftFp = FOOTPRINTS[left.asset]!;
      const rightFp = FOOTPRINTS[right.asset]!;
      if (leftFp.kind === 'wall' && rightFp.kind === 'wall') continue;
      const ra = leftFp.radius * (left.scale ?? 1);
      const rb = rightFp.radius * (right.scale ?? 1);
      const d = Math.hypot(left.at[0] - right.at[0], left.at[2] - right.at[2]);
      if (d < OVERLAP_FACTOR * (ra + rb)) {
        out.push(`${left.asset} vs ${right.asset} d=${d.toFixed(2)}`);
      }
    }
  }
  return out;
}

function cottageMap(gap: number): Piece[] {
  return [
    { asset: 'stone-floor', at: [0, 0, 0] },
    { asset: 'stone-floor', at: [gap, 0, 0] },
    { asset: 'cottage', at: [0, 0, 0] },
    { asset: 'cottage', at: [gap, 0, 0] },
  ];
}

function tableMap(gap: number): Piece[] {
  return [
    { asset: 'stone-floor', at: [0, 0, 0] },
    { asset: 'stone-floor', at: [gap, 0, 0] },
    { asset: 'round-table', at: [0, 0, 0] },
    { asset: 'round-table', at: [gap, 0, 0] },
  ];
}

function squareTableMap(gap: number): Piece[] {
  return [
    { asset: 'stone-floor', at: [0, 0, 0] },
    { asset: 'stone-floor', at: [gap, 0, 0] },
    { asset: 'table', at: [0, 0, 0] },
    { asset: 'table', at: [gap, 0, 0] },
  ];
}

function cleanSidecar() {
  return {
    seed: 1,
    bounds: { minX: -10, maxX: 10, minZ: -8, maxZ: 8 },
    entry: { x: 5, z: 0 },
    exit: { x: 6, z: 0 },
    focal: [{ x: 5, z: 0 }],
    path: [{ x: 5, z: 0 }, { x: 6, z: 0 }],
  };
}

describe('R10 fixtures', () => {
  it('C-F1 control: the cited cottage and table pairs overlap geometrically', () => {
    expect(findOverlaps(cottageMap(COTTAGE_GAP_M)).length).toBeGreaterThanOrEqual(1);
    expect(findOverlaps(tableMap(TABLE_GAP_M)).length).toBeGreaterThanOrEqual(1);
  });

  it('C-F1 control: separated pairs do not overlap', () => {
    expect(findOverlaps(cottageMap(CLEAR_GAP_M))).toEqual([]);
    expect(findOverlaps(tableMap(CLEAR_GAP_M))).toEqual([]);
    expect(findOverlaps(squareTableMap(CLEAR_GAP_M))).toEqual([]);
  });

  it('C-F8 control: the tavern-1 square-table pair overlaps geometrically', () => {
    expect(findOverlaps(squareTableMap(SQUARE_TABLE_GAP_M))).toEqual([expect.stringContaining('table vs table')]);
  });

  it('C-F1: checkRules fails the cottage pair with one failure naming the cottage', () => {
    const report = checkRules(cottageMap(COTTAGE_GAP_M), cleanSidecar(), FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(report.failures.length).toBe(1);
    expect(report.failures[0]!.detail).toContain('cottage');
  });

  it('C-F1: checkRules fails the table pair with one failure naming the table', () => {
    const report = checkRules(tableMap(TABLE_GAP_M), cleanSidecar(), FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(report.failures.length).toBe(1);
    expect(report.failures[0]!.detail).toContain('round-table');
  });

  it('C-F8: checkRules fails the square-table pair with one failure naming the table', () => {
    const report = checkRules(squareTableMap(SQUARE_TABLE_GAP_M), cleanSidecar(), FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(report.failures.length).toBe(1);
    expect(report.failures[0]!.detail).toContain('table');
  });

  it('C-F1 control: checkRules passes the separated pairs', () => {
    expect(checkRules(cottageMap(CLEAR_GAP_M), cleanSidecar(), FOOTPRINTS).ok).toBe(true);
    expect(checkRules(tableMap(CLEAR_GAP_M), cleanSidecar(), FOOTPRINTS).ok).toBe(true);
    expect(checkRules(squareTableMap(CLEAR_GAP_M), cleanSidecar(), FOOTPRINTS).ok).toBe(true);
  });
});

describe('R10 seed scan', () => {
  it.each(['dungeon', 'village', 'forest', 'cave', 'tavern'])(
    'C-F1: all 50 %s seeds keep solid pieces apart',
    (type) => {
      const bad: string[] = [];
      for (let seed = 1; seed <= REVIEW_SEEDS; seed += 1) {
        const { map } = loadMapData(type, seed);
        const overlaps = findOverlaps(map as Piece[]);
        if (overlaps.length > 0) bad.push(`seed ${seed}: ${overlaps.slice(0, 2).join('; ')}`);
      }
      expect(bad, `${type} R10 violations`).toEqual([]);
    },
  );
});
