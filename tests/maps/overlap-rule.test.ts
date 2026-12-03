/**
 * Red fix 5 refine 2 (C-F11, D-R10e): the R10 "no overlapping solid pieces"
 * fixtures and scan.
 *
 * D-R10e: R10 applies only to pairs of kind `prop` (any size; decor out; floor
 * out; walls out, they stay with R3). The portal exception stays. The `decor`
 * kind from D-R10d stays. This replaces D-R10d for wall contact: a wall tile is
 * a 2 m tile, not a 1 m circle, so stools against walls and chests in doorways
 * are R3's job, not R10's. The geometric helper below states the decision
 * literally. The review-cited overlaps are all prop-prop: the cottage pair
 * (1.34 m), the round-table pair (0.77 m), the tavern-1 square-table pair
 * (0.67 m), and the tavern-2 stool/barrel pair (0.328 m); a separated valid
 * pair passes, decor touching a wall, a building, or an altar passes, and a
 * stool against a wall tile passes R10. At HEAD no entry has kind `decor`, so
 * the decor-kind pin fails, the small-prop `checkRules` pins fail, and the
 * 50-seed scan fails for the types that still pile furniture prop against prop.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkRules, loadMapData } from '../../scripts/check-map-seeds.mjs';
import { DECOR } from './decor-list.js';

const OVERLAP_FACTOR = 0.85;
const COTTAGE_GAP_M = 1.34;
const TABLE_GAP_M = 0.77;
const SQUARE_TABLE_GAP_M = 0.67;
const STOOL_GAP_M = 0.2;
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

/** The D-R10e overlap pairs of one map: prop-prop of any size except decor. */
function findOverlaps(map: Piece[]): string[] {
  const out: string[] = [];
  const solid = map.filter((p) => {
    const fp = FOOTPRINTS[p.asset];
    return fp && fp.kind === 'prop' && !DECOR.includes(p.asset);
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

function stoolMap(gap: number): Piece[] {
  return [
    { asset: 'stone-floor', at: [0, 0, 0] },
    { asset: 'stone-floor', at: [gap, 0, 0] },
    { asset: 'stool', at: [0, 0, 0] },
    { asset: 'stool', at: [gap, 0, 0] },
  ];
}

/** The real tavern-2 stool/barrel pair (stool seat penetrates the barrel body). */
function tavernStoolBarrelMap(): Piece[] {
  return [
    { asset: 'stone-floor', at: [2, 0, -1] },
    { asset: 'stone-floor', at: [2.07, 0, -1.32] },
    { asset: 'stool', at: [2, 0, -1] },
    { asset: 'barrel', at: [2.07, 0, -1.32] },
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

  it('C-F11 control: the tavern-2 stool/barrel pair overlaps geometrically', () => {
    expect(findOverlaps(tavernStoolBarrelMap())).toEqual([expect.stringContaining('stool vs barrel')]);
  });

  it('C-F11 control: two stools 0.2 m apart overlap geometrically, separated stools do not', () => {
    expect(findOverlaps(stoolMap(STOOL_GAP_M))).toEqual([expect.stringContaining('stool vs stool')]);
    expect(findOverlaps(stoolMap(CLEAR_GAP_M))).toEqual([]);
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

  it('C-F11 control: decor touching a wall, a building, or an altar passes R10', () => {
    const torchAtWall: Piece[] = [
      { asset: 'stone-floor', at: [0, 0, 0] },
      { asset: 'stone-wall', at: [0, 0, 0] },
      { asset: 'torch', at: [0, 0, 0.5] },
    ];
    expect(findOverlaps(torchAtWall)).toEqual([]);
    const flowersAtBarn: Piece[] = [
      { asset: 'stone-floor', at: [0, 0, 0] },
      { asset: 'barn', at: [0, 0, 0] },
      { asset: 'wildflowers-lite', at: [2, 0, 0] },
    ];
    expect(findOverlaps(flowersAtBarn)).toEqual([]);
  });

  it('C-F11 control: a stool against a wall tile passes R10 (R3 judges wall contact)', () => {
    const stoolAtWall: Piece[] = [
      { asset: 'stone-floor', at: [0, 0, 0] },
      { asset: 'stone-wall', at: [0, 0, 0] },
      { asset: 'stool', at: [0, 0, 1.0] },
    ];
    expect(findOverlaps(stoolAtWall)).toEqual([]);
  });

  it('C-F11: checkRules fails the stool pair with one failure naming the stool', () => {
    const report = checkRules(stoolMap(STOOL_GAP_M), cleanSidecar(), FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(report.failures.length).toBe(1);
    expect(report.failures[0]!.detail).toContain('stool');
  });

  it('C-F11: checkRules fails the tavern-2 stool/barrel pair', () => {
    const report = checkRules(tavernStoolBarrelMap(), cleanSidecar(), FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(report.failures.length).toBe(1);
    expect(report.failures[0]!.detail).toMatch(/stool|barrel/);
  });

  it('C-F1 control: checkRules passes the separated pairs', () => {
    expect(checkRules(cottageMap(CLEAR_GAP_M), cleanSidecar(), FOOTPRINTS).ok).toBe(true);
    expect(checkRules(tableMap(CLEAR_GAP_M), cleanSidecar(), FOOTPRINTS).ok).toBe(true);
    expect(checkRules(squareTableMap(CLEAR_GAP_M), cleanSidecar(), FOOTPRINTS).ok).toBe(true);
    expect(checkRules(stoolMap(CLEAR_GAP_M), cleanSidecar(), FOOTPRINTS).ok).toBe(true);
  });
});

describe('R10 seed scan', () => {
  it.each(['dungeon', 'village', 'forest', 'cave', 'tavern'])(
    'C-F11: all 50 %s seeds keep solid pieces of any size apart',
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
