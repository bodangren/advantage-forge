/**
 * Red 2.6: the check-script rule contract (strategy rows R0-R9, U0-U1).
 *
 * Defaults (strategy section 2): seeds are canonical decimal text (`0` or
 * `[1-9][0-9]*`, at most 4294967295); adjacent cells share an edge (4
 * neighbors); sidecar cells are integer grid indices and world position is
 * `cell * 2` metres (TILE_M); a piece floats when `at.y` exceeds the support
 * top by more than FLOAT_TOLERANCE_M (0.05 m); rule ids are `floating`,
 * `outside`, `in-wall`, `dead-end`, `count`, `path-blocked`, `footprint`, and
 * `disconnected`; the check CLI takes a type (`dungeon`, `village`, `forest`,
 * `cave`, `tavern`) and a slug exits 2.
 *
 * Failing-first: `scripts/check-map-seeds.mjs` does not exist yet, so every
 * row fails at the unresolved import (R rows) or on the child exit code (U
 * rows). Green adds the script and never changes a Red assertion.
 */
import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkRules, loadMapData } from '../../scripts/check-map-seeds.mjs';

const TILE_M = 2;
const FLOAT_TOLERANCE_M = 0.05;
const COUNT_LIMIT = 320;
const COUNT_OVER = 321;
const UINT32_MAX = 4294967295;

const CHECK_SCRIPT = new URL('../../scripts/check-map-seeds.mjs', import.meta.url);

interface Footprints {
  [asset: string]: { radius: number; restHeight: number; kind: 'floor' | 'wall' | 'prop' };
}

interface PlacedPiece {
  asset: string;
  at: [number, number, number];
}

interface Sidecar {
  seed: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  entry: { x: number; z: number };
  exit: { x: number; z: number };
  focal: { x: number; z: number }[];
  path: { x: number; z: number }[];
}

const FOOTPRINTS: Footprints = {
  'stone-floor': { radius: 1.2, restHeight: 0, kind: 'floor' },
  'raised-floor': { radius: 1.2, restHeight: 0.3, kind: 'floor' },
  'stone-wall': { radius: 0.6, restHeight: 1.2, kind: 'wall' },
  barrel: { radius: 0.4, restHeight: 0.5, kind: 'prop' },
  torch: { radius: 0.15, restHeight: 0, kind: 'prop' },
};

function piece(asset: string, x: number, y: number, z: number): PlacedPiece {
  return { asset, at: [x, y, z] };
}

function cleanMap(): PlacedPiece[] {
  return [
    piece('stone-floor', -4, 0, 0),
    piece('stone-floor', -2, 0, 0),
    piece('stone-floor', 0, 0, 0),
    piece('stone-floor', 2, 0, 0),
    piece('stone-floor', 4, 0, 0),
    piece('stone-wall', -4, 0, 4),
    piece('stone-wall', 4, 0, 4),
    piece('barrel', 6, 0, 6),
    piece('torch', -2, 0, 4),
  ];
}

function cleanSidecar(): Sidecar {
  return {
    seed: 1,
    bounds: { minX: -10, maxX: 10, minZ: -8, maxZ: 8 },
    entry: { x: -2, z: 0 },
    exit: { x: 2, z: 0 },
    focal: [{ x: 0, z: 0 }],
    path: [
      { x: -2, z: 0 },
      { x: -1, z: 0 },
      { x: 0, z: 0 },
      { x: 1, z: 0 },
      { x: 2, z: 0 },
    ],
  };
}

function rulesOf(map: PlacedPiece[], sidecar: Sidecar, footprints: Footprints = FOOTPRINTS): string[] {
  const report = checkRules(map, sidecar, footprints);
  return report.failures.map((f: { rule: string }) => f.rule);
}

describe('checkRules clean pair', () => {
  it('R0: a clean pair passes with no failures', () => {
    const report = checkRules(cleanMap(), cleanSidecar(), FOOTPRINTS);
    expect(report).toEqual({ ok: true, failures: [] });
  });
});

describe('floating', () => {
  it('R1: a piece above the support by more than 0.05 m fails, at 0.05 m it passes', () => {
    const over = cleanMap().concat([piece('torch', -2, FLOAT_TOLERANCE_M + 0.01, 4)]);
    expect(checkRules(over, cleanSidecar(), FOOTPRINTS).ok).toBe(false);
    expect(rulesOf(over, cleanSidecar())).toEqual(['floating']);
    const edge = cleanMap().concat([piece('torch', 2, FLOAT_TOLERANCE_M, 4)]);
    expect(rulesOf(edge, cleanSidecar())).toEqual([]);
  });

  it('R1: a raised floor supports a piece at its top', () => {
    const map = cleanMap().concat([piece('raised-floor', 6, 0, -6), piece('torch', 6, 0.3, -6)]);
    expect(rulesOf(map, cleanSidecar())).toEqual([]);
    const noFloor = cleanMap().concat([piece('torch', 6, 0.3, -6)]);
    expect(rulesOf(noFloor, cleanSidecar())).toEqual(['floating']);
  });
});

describe('outside', () => {
  it('R2+R6: a piece exactly on each edge passes', () => {
    const map = cleanMap().concat([
      piece('torch', -10, 0, 0),
      piece('torch', 10, 0, 0),
      piece('torch', 0, 0, -8),
      piece('torch', 0, 0, 8),
    ]);
    expect(rulesOf(map, cleanSidecar())).toEqual([]);
  });

  it('R2+R6: a piece 0.01 m beyond each edge fails', () => {
    const cases: [number, number][] = [[-10.01, 0], [10.01, 0], [0, -8.01], [0, 8.01]];
    for (const [x, z] of cases) {
      const map = cleanMap().concat([piece('torch', x, 0, z)]);
      expect(checkRules(map, cleanSidecar(), FOOTPRINTS).ok, `outside at (${x}, ${z})`).toBe(false);
      expect(rulesOf(map, cleanSidecar()), `outside at (${x}, ${z})`).toEqual(['outside']);
    }
  });
});

describe('in-wall', () => {
  it('R3: a prop whose centre is inside a wall radius fails', () => {
    const map = cleanMap().concat([piece('torch', -4, 0, 4)]);
    expect(checkRules(map, cleanSidecar(), FOOTPRINTS).ok).toBe(false);
    expect(rulesOf(map, cleanSidecar())).toEqual(['in-wall']);
  });

  it('R3: a prop at radius + 0.01 m passes, and walls and floors beside walls pass', () => {
    const map = cleanMap().concat([piece('torch', -4 + 0.6 + 0.01, 0, 4)]);
    expect(rulesOf(map, cleanSidecar())).toEqual([]);
    const wallBesideWall = cleanMap().concat([piece('stone-wall', -3.7, 0, 4)]);
    expect(rulesOf(wallBesideWall, cleanSidecar())).toEqual([]);
    const floorInWall = cleanMap().concat([piece('stone-floor', -4, 0, 4)]);
    expect(rulesOf(floorInWall, cleanSidecar())).toEqual([]);
  });
});

describe('dead-end', () => {
  it('R4: a path cell with one neighbor that is not entry, exit, or focal fails', () => {
    const sidecar = cleanSidecar();
    sidecar.path = sidecar.path.concat([{ x: 0, z: 1 }]);
    expect(checkRules(cleanMap(), sidecar, FOOTPRINTS).ok).toBe(false);
    expect(rulesOf(cleanMap(), sidecar)).toEqual(['dead-end']);
  });

  it('R4: a straight corridor, a loop, and a stub ending on a focal cell pass', () => {
    expect(rulesOf(cleanMap(), cleanSidecar())).toEqual([]);
    const loop: Sidecar = {
      ...cleanSidecar(),
      entry: { x: 0, z: 0 },
      exit: { x: 1, z: 0 },
      focal: [{ x: 1, z: 1 }],
      path: [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }, { x: 0, z: 1 }],
    };
    expect(rulesOf(cleanMap(), loop)).toEqual([]);
    const stubOnFocal: Sidecar = {
      ...cleanSidecar(),
      entry: { x: -1, z: 0 },
      exit: { x: -1, z: 0 },
      focal: [{ x: 0, z: 0 }],
      path: [{ x: -1, z: 0 }, { x: 0, z: 0 }],
    };
    expect(rulesOf(cleanMap(), stubOnFocal)).toEqual([]);
  });
});

describe('count', () => {
  it('R5: 320 pieces pass and 321 fail', () => {
    const atCount = (n: number): PlacedPiece[] => {
      const map: PlacedPiece[] = [];
      for (let i = 0; i < n; i += 1) map.push(piece('torch', -10 + (i * 20) / (COUNT_OVER - 1), 0, 6));
      return map;
    };
    expect(rulesOf(atCount(COUNT_LIMIT), cleanSidecar())).toEqual([]);
    const over = checkRules(atCount(COUNT_OVER), cleanSidecar(), FOOTPRINTS);
    expect(over.ok).toBe(false);
    expect(rulesOf(atCount(COUNT_OVER), cleanSidecar())).toEqual(['count']);
  });
});

describe('path-blocked', () => {
  it('R7: a path cell centre covered by a prop or wall footprint fails', () => {
    const prop = cleanMap().concat([piece('barrel', 0, 0, 0)]);
    expect(checkRules(prop, cleanSidecar(), FOOTPRINTS).ok).toBe(false);
    expect(rulesOf(prop, cleanSidecar())).toEqual(['path-blocked']);
    const wall = cleanMap().concat([piece('stone-wall', 2, 0, 0)]);
    expect(rulesOf(wall, cleanSidecar())).toEqual(['path-blocked']);
  });

  it('R7: a cell covered only by floor pieces passes, with the boundary at the radius', () => {
    expect(rulesOf(cleanMap(), cleanSidecar())).toEqual([]);
    const inside = cleanMap().concat([piece('torch', 0.15 - 0.01, 0, 0)]);
    expect(rulesOf(inside, cleanSidecar())).toEqual(['path-blocked']);
    const outside = cleanMap().concat([piece('torch', 0.15 + 0.01, 0, 0)]);
    expect(rulesOf(outside, cleanSidecar())).toEqual([]);
  });
});

describe('footprint', () => {
  it('R8: a placed asset with no entry fails and names the asset', () => {
    const map = cleanMap().concat([piece('mystery-prop', 0, 0, -6)]);
    const report = checkRules(map, cleanSidecar(), FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(report.failures.map((f: { rule: string }) => f.rule)).toEqual(['footprint']);
    expect(report.failures[0]!.detail).toContain('mystery-prop');
  });

  it('R8: a table that lacks only an unplaced asset still passes', () => {
    const { torch: _dropped, ...rest } = FOOTPRINTS;
    void _dropped;
    const withoutTorch = rest;
    const map = cleanMap().filter((p) => p.asset !== 'torch');
    expect(rulesOf(map, cleanSidecar(), withoutTorch)).toEqual([]);
  });
});

describe('disconnected', () => {
  it('R9: a cut between entry and exit fails, the same fixture without the cut passes', () => {
    const sidecar = cleanSidecar();
    sidecar.path = sidecar.path.filter((c) => !(c.x === -1 && c.z === 0));
    expect(checkRules(cleanMap(), sidecar, FOOTPRINTS).ok).toBe(false);
    expect(rulesOf(cleanMap(), sidecar)).toEqual(['disconnected']);
    expect(rulesOf(cleanMap(), cleanSidecar())).toEqual([]);
  });

  it('R9: a cut that isolates a focal cell fails', () => {
    const sidecar = cleanSidecar();
    sidecar.path = sidecar.path.filter((c) => !(c.x === 1 && c.z === 0));
    expect(rulesOf(cleanMap(), sidecar)).toEqual(['disconnected']);
  });
});

describe('check CLI main guard', () => {
  it('U0: importing the script in a temp cwd starts no run', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'check-seeds-'));
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(CHECK_SCRIPT.href)})`], {
      cwd,
      encoding: 'utf8',
    });
    expect(run.status).toBe(0);
    expect(run.stdout).toBe('');
    expect(run.stderr).toBe('');
  });
});

describe('check CLI usage', () => {
  it('U1: bad invocations exit 2 with a usage error and no report', () => {
    const cases: string[][] = [
      [],
      ['castle'],
      ['labyrinth'],
      ['dungeon', '--seeds', '0'],
      ['dungeon', '--seeds', '-1'],
      ['dungeon', '--seeds', 'abc'],
      ['dungeon', '--seeds', '1.5'],
      ['dungeon', '--seeds'],
      ['dungeon', 'extra'],
    ];
    for (const args of cases) {
      const cwd = mkdtempSync(join(tmpdir(), 'check-seeds-'));
      const run = spawnSync(process.execPath, [CHECK_SCRIPT.pathname, ...args], { cwd, encoding: 'utf8' });
      expect(run.status, `exit for [${args.join(' ')}]`).toBe(2);
      expect(run.stderr.length, `stderr for [${args.join(' ')}]`).toBeGreaterThan(0);
    }
  });

  it('U1: loadMapData reads committed seeds and generates later seeds', () => {
    const committed = loadMapData('dungeon', 1);
    expect(committed.map.length).toBeGreaterThan(0);
    expect(committed.sidecar.seed).toBe(1);
    const generated = loadMapData('dungeon', 4);
    expect(generated.map.length).toBeGreaterThan(0);
    expect(generated.sidecar.seed).toBe(4);
    expect(() => loadMapData('castle', 1)).toThrow();
    expect(() => loadMapData('labyrinth', 1)).toThrow();
  });
});
