/**
 * Red 2.3 (gap_closing): the move/fixed guard (strategy rows M0-M3).
 *
 * This round passes at HEAD: the table and the guard are test-owned, and the
 * breakage proof runs against their own data. A fixture where a fixed element
 * moves fails the guard (M3). M1 pins the authored positions, so a one-cell
 * edit of a pinned entry fails M1 (proof in the isolated worktree).
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { MOVE_FIXED, fixedViolations, type PinnedSidecar } from './move-fixed-data.js';
import { checkRules } from '../../scripts/check-map-seeds.mjs';
import { places as labyrinthPlaces } from '../../scenes/maps/labyrinth.js';
import { villagePlaces } from '../../scenes/village.js';
import { places as grovePlaces } from '../../scenes/maps/grove.js';
import { places as cavePlaces } from '../../scenes/maps/cave.js';
import { tavernInteriorPlaces } from '../../scenes/tavern-interior.js';

const REAL_FOOTPRINTS = JSON.parse(
  readFileSync(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url), 'utf8'),
);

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
const PINNED_ENDS: Record<string, { entry: { x: number; z: number }; exit: { x: number; z: number }; focal: { x: number; z: number }[] }> = {
  dungeon: { entry: { x: 1, z: 0 }, exit: { x: 3, z: 4 }, focal: [{ x: 3, z: -4 }] },
  village: { entry: { x: -2, z: -1 }, exit: { x: 7, z: 3 }, focal: [{ x: 0, z: -1 }] },
  forest: { entry: { x: 0, z: 4 }, exit: { x: 0, z: -3 }, focal: [{ x: 1, z: 1 }] },
  cave: { entry: { x: -4, z: 3 }, exit: { x: 4, z: -3 }, focal: [{ x: 0, z: 0 }] },
  tavern: { entry: { x: -2, z: 1 }, exit: { x: 2, z: -2 }, focal: [{ x: -1, z: -1 }] },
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
      expect(pinned.focal).toEqual(PINNED_ENDS[type]!.focal);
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
  const placedOf = (type: string) =>
    MOVE_FIXED[type]!.fixed.map((p) => ({ asset: p.asset, at: [...p.at] as [number, number, number] }));

  it('M3: an unchanged sidecar gives no violations', () => {
    for (const type of Object.keys(MOVE_FIXED)) {
      expect(fixedViolations(cleanSidecar(type), MOVE_FIXED[type]!, placedOf(type))).toEqual([]);
    }
  });

  it('M3: a moved entry fails the guard', () => {
    const sidecar = cleanSidecar('dungeon');
    sidecar.entry = { x: sidecar.entry.x + 1, z: sidecar.entry.z };
    expect(fixedViolations(sidecar, MOVE_FIXED['dungeon']!, placedOf('dungeon'))).toContain('entry');
  });

  it('M3: a moved exit fails the guard', () => {
    const sidecar = cleanSidecar('cave');
    sidecar.exit = { x: sidecar.exit.x, z: sidecar.exit.z + 1 };
    const violations = fixedViolations(sidecar, MOVE_FIXED['cave']!, placedOf('cave'));
    expect(violations).toEqual(['exit']);
  });

  it('M3: a moved focal fails the guard', () => {
    const sidecar = cleanSidecar('forest');
    sidecar.focal = [{ x: 99, z: 99 }];
    const violations = fixedViolations(sidecar, MOVE_FIXED['forest']!, placedOf('forest'));
    expect(violations).toEqual(['focal:0']);
  });

  it('M3: a moved path end fails the guard', () => {
    const sidecar = cleanSidecar('tavern');
    sidecar.path = sidecar.path.filter(
      (c) => !(c.x === MOVE_FIXED['tavern']!.exit.x && c.z === MOVE_FIXED['tavern']!.exit.z),
    );
    expect(fixedViolations(sidecar, MOVE_FIXED['tavern']!, placedOf('tavern'))).toContain(
      `path-end:${MOVE_FIXED['tavern']!.exit.x},${MOVE_FIXED['tavern']!.exit.z}`,
    );
  });

  it('F1: an empty placed list reports every missing dungeon piece', () => {
    const pinned = MOVE_FIXED['dungeon']!;
    expect(fixedViolations(cleanSidecar('dungeon'), pinned, [])).toEqual(
      pinned.fixed.map((p) => `fixed:${p.asset}`),
    );
  });

  it('A-F1: a moved fixed piece fails the guard', () => {
    const pinned = MOVE_FIXED['dungeon']!;
    const moved = pinned.fixed.map((p) => ({ asset: p.asset, at: [...p.at] as [number, number, number] }));
    moved[0] = { asset: 'portal', at: [1, 0, 0.3] };
    expect(fixedViolations(cleanSidecar('dungeon'), pinned, moved)).toContain('fixed:portal');
  });

  it('A-F1: a missing fixed piece fails the guard', () => {
    const pinned = MOVE_FIXED['forest']!;
    const placed = pinned.fixed.filter((p) => p.asset !== 'altar');
    expect(fixedViolations(cleanSidecar('forest'), pinned, placed)).toContain('fixed:altar');
  });
});

describe('pinned walkability', () => {
  it('A-F1: every pinned cell passes R7 against footprints.json with the fixed pieces placed', () => {
    for (const [type, pinned] of Object.entries(MOVE_FIXED)) {
      const map = pinned.fixed.map((p) => ({ asset: p.asset, at: [...p.at] as [number, number, number] }));
      const xs = map.map((p) => p.at[0]);
      const zs = map.map((p) => p.at[2]);
      const sidecar = {
        seed: 1,
        bounds: {
          minX: Math.floor(Math.min(...xs)) - 1,
          maxX: Math.ceil(Math.max(...xs)) + 1,
          minZ: Math.floor(Math.min(...zs)) - 1,
          maxZ: Math.ceil(Math.max(...zs)) + 1,
        },
        entry: pinned.entry,
        exit: pinned.exit,
        focal: pinned.focal,
        path: [pinned.entry, pinned.exit, ...pinned.focal],
      };
      const report = checkRules(map, sidecar, REAL_FOOTPRINTS);
      expect(
        report.failures.filter((f: { rule: string }) => f.rule === 'path-blocked'),
        `${type} path-blocked`,
      ).toEqual([]);
      expect(
        report.failures.every((f: { rule: string }) => f.rule === 'disconnected'),
        `${type} only disconnected may fire`,
      ).toBe(true);
    }
  });
});
