/**
 * Red 2.3 (gap_closing): the move/fixed guard (strategy rows M0-M3).
 *
 * This round passes at HEAD: the table and the guard are test-owned, and the
 * breakage proof runs against their own data. A fixture where a fixed element
 * moves fails the guard (M3). M1 pins the authored positions, so a one-cell
 * edit of a pinned entry fails M1 (proof in the isolated worktree).
 */
import { describe, expect, it } from 'vitest';
import { MOVE_FIXED, fixedViolations, type PinnedSidecar } from './move-fixed-data.js';
import { places as labyrinthPlaces } from '../../scenes/maps/labyrinth.js';
import { villagePlaces } from '../../scenes/village.js';
import { places as grovePlaces } from '../../scenes/maps/grove.js';
import { places as cavePlaces } from '../../scenes/maps/cave.js';
import { tavernInteriorPlaces } from '../../scenes/tavern-interior.js';

const EXPECTED_TYPE_COUNT = 5;
const EXPECTED_MIN_FOCAL = 1;
const EXPECTED_MIN_MOVABLE = 1;
const POSITION_TOLERANCE_M = 0.01;

const AUTHORED: Record<string, { asset: string; at: readonly [number, number, number] }[]> = {
  dungeon: labyrinthPlaces(),
  village: villagePlaces(),
  forest: grovePlaces(),
  cave: cavePlaces(),
  tavern: tavernInteriorPlaces(),
};

/** The pinned path ends, written out by hand so a data edit fails M1. */
const PINNED_ENDS: Record<string, { entry: { x: number; z: number }; exit: { x: number; z: number } }> = {
  dungeon: { entry: { x: 0, z: 0 }, exit: { x: 3, z: 4 } },
  village: { entry: { x: -1, z: -1 }, exit: { x: 7, z: 3 } },
  forest: { entry: { x: 0, z: 4 }, exit: { x: 0, z: -3 } },
  cave: { entry: { x: -4, z: 3 }, exit: { x: 4, z: -3 } },
  tavern: { entry: { x: -2, z: 1 }, exit: { x: 2, z: -1 } },
};

function near(a: readonly [number, number, number], b: readonly [number, number, number]): boolean {
  return Math.abs(a[0] - b[0]) <= POSITION_TOLERANCE_M
    && Math.abs(a[1] - b[1]) <= POSITION_TOLERANCE_M
    && Math.abs(a[2] - b[2]) <= POSITION_TOLERANCE_M;
}

function cleanSidecar(type: string): PinnedSidecar {
  const pinned = MOVE_FIXED[type]!;
  return {
    entry: { ...pinned.entry },
    exit: { ...pinned.exit },
    focal: pinned.focal.map((c) => ({ ...c })),
    path: [pinned.entry, pinned.exit, ...pinned.focal].map((c) => ({ ...c })),
  };
}

describe('move/fixed pins', () => {
  it('M0: five types, each with entry, exit, focal, and movable kinds', () => {
    expect(Object.keys(MOVE_FIXED).sort()).toEqual(['cave', 'dungeon', 'forest', 'tavern', 'village']);
    expect(Object.keys(MOVE_FIXED).length).toBe(EXPECTED_TYPE_COUNT);
    for (const [type, pinned] of Object.entries(MOVE_FIXED)) {
      expect(pinned.entry, `${type} entry`).toBeDefined();
      expect(pinned.exit, `${type} exit`).toBeDefined();
      expect(pinned.focal.length, `${type} focal count`).toBeGreaterThanOrEqual(EXPECTED_MIN_FOCAL);
      expect(pinned.movable.length, `${type} movable count`).toBeGreaterThanOrEqual(EXPECTED_MIN_MOVABLE);
    }
  });

  it('M1: each pinned fixed element stands at its authored position', () => {
    for (const [type, pinned] of Object.entries(MOVE_FIXED)) {
      expect(pinned.entry).toEqual(PINNED_ENDS[type]!.entry);
      expect(pinned.exit).toEqual(PINNED_ENDS[type]!.exit);
      const authored = AUTHORED[type]!;
      let matched = 0;
      for (const piece of pinned.fixed) {
        const hit = authored.some((p) => p.asset === piece.asset && near(p.at, piece.at));
        expect(hit, `${type} fixed ${piece.asset} at [${piece.at.join(', ')}]`).toBe(true);
        if (hit) matched += 1;
      }
      expect(matched, `${type} matched fixed count`).toBeGreaterThanOrEqual(1);
    }
  });

  it('M2: each pinned movable kind occurs in the authored map', () => {
    for (const [type, pinned] of Object.entries(MOVE_FIXED)) {
      const authored = AUTHORED[type]!;
      for (const asset of pinned.movable) {
        expect(authored.some((p) => p.asset === asset), `${type} movable ${asset}`).toBe(true);
      }
    }
  });
});

describe('fixedViolations guard', () => {
  it('M3: an unchanged sidecar gives no violations', () => {
    for (const type of Object.keys(MOVE_FIXED)) {
      expect(fixedViolations(cleanSidecar(type), MOVE_FIXED[type]!)).toEqual([]);
    }
  });

  it('M3: a moved entry fails the guard', () => {
    const sidecar = cleanSidecar('dungeon');
    sidecar.entry = { x: sidecar.entry.x + 1, z: sidecar.entry.z };
    expect(fixedViolations(sidecar, MOVE_FIXED['dungeon']!)).toContain('entry');
  });

  it('M3: a moved exit fails the guard', () => {
    const sidecar = cleanSidecar('cave');
    sidecar.exit = { x: sidecar.exit.x, z: sidecar.exit.z + 1 };
    const violations = fixedViolations(sidecar, MOVE_FIXED['cave']!);
    expect(violations).toEqual(['exit']);
  });

  it('M3: a moved focal fails the guard', () => {
    const sidecar = cleanSidecar('forest');
    sidecar.focal = [{ x: 99, z: 99 }];
    const violations = fixedViolations(sidecar, MOVE_FIXED['forest']!);
    expect(violations).toEqual(['focal:0']);
  });

  it('M3: a moved path end fails the guard', () => {
    const sidecar = cleanSidecar('tavern');
    sidecar.path = sidecar.path.filter(
      (c) => !(c.x === MOVE_FIXED['tavern']!.exit.x && c.z === MOVE_FIXED['tavern']!.exit.z),
    );
    expect(fixedViolations(sidecar, MOVE_FIXED['tavern']!)).toContain(
      `path-end:${MOVE_FIXED['tavern']!.exit.x},${MOVE_FIXED['tavern']!.exit.z}`,
    );
  });
});
