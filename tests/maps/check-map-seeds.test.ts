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
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkRules, loadMapData } from '../../scripts/check-map-seeds.mjs';

const TILE_M = 2;
const FLOAT_TOLERANCE_M = 0.05;
const COUNT_LIMIT = 320;
const COUNT_OVER = 321;
const UINT32_MAX = 4294967295;

/** The canonical invalid seed texts of strategy section 5. */
const INVALID_SEED_TEXTS = [
  '',
  '-1',
  '+1',
  '1.5',
  '1e3',
  '0x10',
  'abc',
  '1abc',
  ' 1',
  '1 ',
  '007',
  '-0',
  '4294967296',
  '99999999999999999999',
  'NaN',
  'Infinity',
];

const REAL_FOOTPRINTS = JSON.parse(
  readFileSync(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url), 'utf8'),
);

interface Footprints {
  [asset: string]: { radius: number; restHeight: number; kind: 'floor' | 'wall' | 'prop' | 'decor' };
}

interface PlacedPiece {
  asset: string;
  at: [number, number, number];
  scale?: number;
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
  'step-floor-01': { radius: 1.2, restHeight: 0.1, kind: 'floor' },
  'step-floor-35': { radius: 1.2, restHeight: 0.35, kind: 'floor' },
  'stone-wall': { radius: 0.6, restHeight: 1.2, kind: 'wall' },
  barrel: { radius: 0.4, restHeight: 0.5, kind: 'prop' },
  torch: { radius: 0.15, restHeight: 0, kind: 'decor' },
};

function piece(asset: string, x: number, y: number, z: number, scale?: number): PlacedPiece {
  return scale === undefined ? { asset, at: [x, y, z] } : { asset, at: [x, y, z], scale };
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

  it('R1 adversarial: the numerical allowance includes its upper boundary', () => {
    // The Green boundary fix permits one nanometre for floating-point rounding.
    const ROUNDING_ALLOWANCE_M = 1e-9;
    const support = 0.1;
    const floor = cleanMap().concat([piece('step-floor-01', -6, 0, -6)]);
    const edge = support + FLOAT_TOLERANCE_M + ROUNDING_ALLOWANCE_M;
    expect(rulesOf(floor.concat([piece('torch', -6, edge, -6)]), cleanSidecar())).toEqual([]);
    expect(rulesOf(floor.concat([piece('torch', -6, edge + ROUNDING_ALLOWANCE_M, -6)]), cleanSidecar()))
      .toEqual(['floating']);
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

  it('A-F6: an off-centre prop inside a wall radius fails R3', () => {
    const map = cleanMap().concat([piece('torch', -4 + 0.3, 0, 4)]);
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

  it('A-F6: the cap counts every piece, floors included', () => {
    const mixedCount = (n: number): PlacedPiece[] => {
      const map: PlacedPiece[] = [];
      for (let i = 0; i < n; i += 1) {
        const x = -10 + (i * 20) / (COUNT_OVER - 1);
        map.push(i % 2 === 0 ? piece('stone-floor', x, 0, 6) : piece('torch', x, 0, 6));
      }
      return map;
    };
    expect(rulesOf(mixedCount(COUNT_LIMIT), cleanSidecar())).toEqual([]);
    const over = checkRules(mixedCount(COUNT_OVER), cleanSidecar(), FOOTPRINTS);
    expect(over.ok).toBe(false);
    expect(rulesOf(mixedCount(COUNT_OVER), cleanSidecar())).toEqual(['count']);
  });
});

describe('path-blocked', () => {
  it('R7 adversarial: decor at a path centre does not block the path', () => {
    const map = cleanMap().concat([piece('torch', 0, 0, 0)]);
    expect(checkRules(map, cleanSidecar(), FOOTPRINTS)).toEqual({ ok: true, failures: [] });
  });

  it('R7: a path cell centre covered by a prop or wall footprint fails', () => {
    const prop = cleanMap().concat([piece('barrel', 0, 0, 0)]);
    expect(checkRules(prop, cleanSidecar(), FOOTPRINTS).ok).toBe(false);
    expect(rulesOf(prop, cleanSidecar())).toEqual(['path-blocked']);
    const wall = cleanMap().concat([piece('stone-wall', 2, 0, 0)]);
    expect(rulesOf(wall, cleanSidecar())).toEqual(['path-blocked']);
  });

  it('R7: a cell covered only by floor pieces passes, with the boundary at the radius', () => {
    expect(rulesOf(cleanMap(), cleanSidecar())).toEqual([]);
    const inside = cleanMap().concat([piece('barrel', 0.4 - 0.01, 0, 0)]);
    expect(rulesOf(inside, cleanSidecar())).toEqual(['path-blocked']);
    const outside = cleanMap().concat([piece('barrel', 0.4 + 0.01, 0, 0)]);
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

  it('A-F6: a cut that isolates only the focal cell fails while the exit stays reachable', () => {
    const sidecar: Sidecar = {
      ...cleanSidecar(),
      entry: { x: 0, z: 0 },
      exit: { x: 2, z: 0 },
      focal: [{ x: 1, z: 1 }],
      path: [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }, { x: 1, z: 1 }],
    };
    expect(rulesOf(cleanMap(), sidecar)).toEqual([]);
    const cut: Sidecar = { ...sidecar, path: sidecar.path.filter((c) => !(c.x === 1 && c.z === 1)) };
    expect(checkRules(cleanMap(), cut, FOOTPRINTS).ok).toBe(false);
    expect(rulesOf(cleanMap(), cut)).toEqual(['disconnected']);
  });
});

describe('scaled pieces', () => {
  it('A-F2: an enlarged boulder covering a path cell fails R7', () => {
    const map = [
      { asset: 'stone-floor', at: [0, 0, 0] as [number, number, number] },
      { asset: 'boulder', at: [0.7, 0, 0] as [number, number, number], scale: 2 },
    ];
    const report = checkRules(map, cleanSidecar(), REAL_FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(report.failures.map((f: { rule: string }) => f.rule)).toEqual(['path-blocked']);
  });

  it('A-F2: an enlarged wall containing a torch fails R3', () => {
    const map = [
      { asset: 'stone-wall', at: [4, 0, 4] as [number, number, number], scale: 2 },
      { asset: 'torch', at: [5, 0, 4] as [number, number, number] },
    ];
    const report = checkRules(map, cleanSidecar(), REAL_FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(report.failures.map((f: { rule: string }) => f.rule)).toEqual(['in-wall']);
  });

  it('A-F2: an enlarged floor supports a torch at its scaled top', () => {
    const map = [
      { asset: 'farm-field', at: [6, 0, -6] as [number, number, number], scale: 2 },
      { asset: 'torch', at: [6, 0.46, -6] as [number, number, number] },
    ];
    expect(rulesOf(map, cleanSidecar(), REAL_FOOTPRINTS)).toEqual([]);
  });

  it('A-F2: a reduced wall no longer contains a nearby torch', () => {
    const map = [
      { asset: 'stone-wall', at: [4, 0, 4] as [number, number, number], scale: 0.5 },
      { asset: 'torch', at: [4.7, 0, 4] as [number, number, number] },
    ];
    expect(rulesOf(map, cleanSidecar(), REAL_FOOTPRINTS)).toEqual([]);
  });
});

describe('raised-support boundary', () => {
  it('A-F3: a prop at exactly the tolerance above a raised top passes; above it fails', () => {
    const atTop = cleanMap().concat([
      piece('step-floor-01', -6, 0, -6),
      piece('torch', -6, 0.1 + 0.05, -6),
    ]);
    expect(rulesOf(atTop, cleanSidecar())).toEqual([]);
    const over = cleanMap().concat([
      piece('step-floor-01', -6, 0, -6),
      piece('torch', -6, 0.1 + 0.0501, -6),
    ]);
    expect(rulesOf(over, cleanSidecar())).toEqual(['floating']);
  });

  it('A-F3: the same boundary pair on a 0.35 m top', () => {
    const atTop = cleanMap().concat([
      piece('step-floor-35', -6, 0, -6),
      piece('torch', -6, 0.4, -6),
    ]);
    expect(rulesOf(atTop, cleanSidecar())).toEqual([]);
    const over = cleanMap().concat([
      piece('step-floor-35', -6, 0, -6),
      piece('torch', -6, 0.35 + 0.0501, -6),
    ]);
    expect(rulesOf(over, cleanSidecar())).toEqual(['floating']);
  });
});

describe('report aggregation', () => {
  it('A-F4: two violations of one rule give one aggregated entry', () => {
    const map = cleanMap().concat([piece('torch', -10.01, 0, 0), piece('torch', 10.01, 0, 0)]);
    const report = checkRules(map, cleanSidecar(), FOOTPRINTS);
    expect(report.ok).toBe(false);
    const outside = report.failures.filter((f: { rule: string }) => f.rule === 'outside');
    expect(outside.length).toBe(1);
    expect(outside[0]!.detail).toContain('(-10.01, 0)');
    expect(outside[0]!.detail).toContain('(10.01, 0)');
  });

  it('A-F4: two different rules give two entries, one per rule', () => {
    const map = cleanMap().concat([
      piece('torch', -10.01, 0, 0),
      piece('torch', -2, FLOAT_TOLERANCE_M + 0.01, 4),
    ]);
    const report = checkRules(map, cleanSidecar(), FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(report.failures.map((f: { rule: string }) => f.rule)).toEqual(['outside', 'floating']);
  });
});

describe('inherited footprint names', () => {
  it('A-F5: a placed constructor with no own entry fails coverage', () => {
    const map = [{ asset: 'constructor', at: [0, 0, 0] as [number, number, number] }];
    const report = checkRules(map, cleanSidecar(), {});
    expect(report.ok).toBe(false);
    expect(report.failures.map((f: { rule: string }) => f.rule)).toEqual(['footprint']);
    expect(report.failures[0]!.detail).toContain('constructor');
  });

  it('A-F5: a placed __proto__ with no own entry fails coverage', () => {
    const map = [{ asset: '__proto__', at: [0, 0, 0] as [number, number, number] }];
    const report = checkRules(map, cleanSidecar(), {});
    expect(report.ok).toBe(false);
    expect(report.failures.map((f: { rule: string }) => f.rule)).toEqual(['footprint']);
  });
});

describe('failure details', () => {
  it('C-F3: a floating failure names the piece position', () => {
    const map = cleanMap().concat([piece('torch', -2, FLOAT_TOLERANCE_M + 0.01, 4)]);
    const report = checkRules(map, cleanSidecar(), FOOTPRINTS);
    expect(report.failures.map((f: { rule: string }) => f.rule)).toEqual(['floating']);
    expect(report.failures[0]!.detail).toContain('(-2, 4)');
  });

  it('C-F3: a disconnected failure names the unreachable targets', () => {
    const sidecar = cleanSidecar();
    sidecar.path = sidecar.path.filter((c) => !(c.x === -1 && c.z === 0));
    const report = checkRules(cleanMap(), sidecar, FOOTPRINTS);
    expect(report.failures.map((f: { rule: string }) => f.rule)).toEqual(['disconnected']);
    expect(report.failures[0]!.detail).toContain('(2, 0)');
  });
});

/** A temp copy of the check script plus its dependency, with the repo layout. */
function makeScriptFixture(options: { footprints?: string; rejected?: string } = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'check-seeds-'));
  mkdirSync(join(dir, 'scripts', 'lib'), { recursive: true });
  copyFileSync(
    fileURLToPath(new URL('../../scripts/check-map-seeds.mjs', import.meta.url)),
    join(dir, 'scripts', 'check-map-seeds.mjs'),
  );
  copyFileSync(
    fileURLToPath(new URL('../../scripts/lib/map-seed.mjs', import.meta.url)),
    join(dir, 'scripts', 'lib', 'map-seed.mjs'),
  );
  mkdirSync(join(dir, 'scenes', 'maps-seeded'), { recursive: true });
  if (options.footprints === undefined) {
    copyFileSync(
      fileURLToPath(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url)),
      join(dir, 'scenes', 'maps-seeded', 'footprints.json'),
    );
  } else {
    writeFileSync(join(dir, 'scenes', 'maps-seeded', 'footprints.json'), options.footprints);
  }
  if (options.rejected !== undefined) {
    writeFileSync(join(dir, 'scenes', 'maps-seeded', 'rejected.json'), options.rejected);
  }
  return dir;
}

function removeFixture(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
  expect(existsSync(dir), 'fixture is removed').toBe(false);
}

function runCopy(dir: string, args: string[]) {
  return spawnSync(process.execPath, [join(dir, 'scripts', 'check-map-seeds.mjs'), ...args], {
    cwd: dir,
    encoding: 'utf8',
  });
}

describe('check CLI main guard', () => {
  it('U0: importing the script copy writes no report and no measure folder', () => {
    const dir = makeScriptFixture();
    const run = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(join(dir, 'scripts', 'check-map-seeds.mjs')).href)})`],
      { cwd: dir, encoding: 'utf8' },
    );
    try {
      expect(run.status).toBe(0);
      expect(run.stdout).toBe('');
      expect(run.stderr).toBe('');
      expect(existsSync(join(dir, 'measure')), 'no measure folder on import').toBe(false);
    } finally {
      removeFixture(dir);
    }
  });
});

describe('check CLI usage', () => {
  it('U1: bad invocations exit 2 with the usage error and no report', () => {
    const dir = makeScriptFixture();
    try {
      const seen = new Set<string>();
      const cases: string[][] = [
        [],
        ['castle'],
        ['labyrinth'],
        ['dungeon', '--seeds'],
        ['dungeon', 'extra'],
        ...INVALID_SEED_TEXTS.map((raw) => ['dungeon', '--seeds', raw]),
        ['dungeon', '--seeds', '0'],
        ['dungeon', '--seeds', '-1'],
        ['dungeon', '--seeds', '1.5'],
      ].filter((args) => {
        const key = JSON.stringify(args);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      expect(cases.length).toBeGreaterThan(INVALID_SEED_TEXTS.length);
      for (const args of cases) {
        const run = runCopy(dir, args);
        expect(run.status, `exit for [${args.join(' ')}]`).toBe(2);
        expect(
          run.stderr,
          `usage for [${args.join(' ')}]`,
        ).toContain('usage: node scripts/check-map-seeds.mjs <dungeon|village|forest|cave|tavern> [--seeds N]');
        expect(run.stderr, `seed range for [${args.join(' ')}]`).toContain(
          '--seeds N: check seeds 1 to N (N in 1 to 4294967295, default 50)',
        );
        expect(run.stderr, `report path for [${args.join(' ')}]`).toContain(
          'report: measure/runs/map_variants_randomized_20261003/check-<type>.json',
        );
        expect(existsSync(join(dir, 'measure')), `no measure folder for [${args.join(' ')}]`).toBe(false);
      }
    } finally {
      removeFixture(dir);
    }
  });

  it('F7: a valid invocation reaches the report path inside the fixture', () => {
    const dir = makeScriptFixture();
    try {
      const run = runCopy(dir, ['dungeon', '--seeds', '1']);
      expect(run.status).toBe(1);
      const reportFile = join(dir, 'measure', 'runs', 'map_variants_randomized_20261003', 'check-dungeon.json');
      expect(existsSync(reportFile), 'fixture report exists').toBe(true);
      const report = JSON.parse(readFileSync(reportFile, 'utf8')) as {
        type: string;
        slug: string;
        seeds: number;
        checked: number[];
        skipped: number[];
        failures: { seed: number; rule: string }[];
      };
      expect(report.type).toBe('dungeon');
      expect(report.slug).toBe('labyrinth');
      expect(report.seeds).toBe(1);
      expect(report.checked).toEqual([1]);
      expect(report.skipped).toEqual([]);
      expect(report.failures.length).toBe(1);
      expect(report.failures[0]!.seed).toBe(1);
      expect(report.failures[0]!.rule).toBe('load');
    } finally {
      removeFixture(dir);
    }
  });

  it('U1: loadMapData rejects a bad type and a slug', () => {
    expect(() => loadMapData('castle', 1)).toThrow();
    expect(() => loadMapData('labyrinth', 1)).toThrow();
  });

  it('C-F5: the usage error names the defaults and the report path', () => {
    const dir = makeScriptFixture();
    try {
      const run = runCopy(dir, []);
      expect(run.status).toBe(2);
      expect(run.stderr).toContain('50');
      expect(run.stderr).toContain('measure/runs/map_variants_randomized_20261003');
    } finally {
      removeFixture(dir);
    }
  });
});

describe('rejected table shape', () => {
  it('C-F4: a JSON null rejection table is a data-read error, not an uncaught throw', () => {
    const dir = makeScriptFixture({ footprints: '{}', rejected: 'null' });
    try {
      const run = runCopy(dir, ['dungeon', '--seeds', '1']);
      expect(run.status).toBe(2);
      expect(run.stderr.length).toBeGreaterThan(0);
      expect(run.stderr).not.toContain('TypeError');
      expect(existsSync(join(dir, 'measure')), 'no measure folder on a data-read error').toBe(false);
    } finally {
      removeFixture(dir);
    }
  });

  it('C-F4: a JSON array rejection table is a data-read error, not an uncaught throw', () => {
    const dir = makeScriptFixture({ footprints: '{}', rejected: '[]' });
    try {
      const run = runCopy(dir, ['dungeon', '--seeds', '1']);
      expect(run.status).toBe(2);
      expect(run.stderr.length).toBeGreaterThan(0);
      expect(run.stderr).not.toContain('TypeError');
      expect(existsSync(join(dir, 'measure')), 'no measure folder on a data-read error').toBe(false);
    } finally {
      removeFixture(dir);
    }
  });
});


/** Write a committed seed in the temporary checker fixture. */
function writeCommittedSeed(dir: string, seed: number, map: PlacedPiece[]): void {
  const base = join(dir, 'scenes', 'maps-seeded', `labyrinth-${seed}`);
  writeFileSync(`${base}.ts`, `export const seed = ${seed};\nexport function places() {\n  return ${JSON.stringify(map, null, 2)};\n}\n`);
  writeFileSync(`${base}.json`, JSON.stringify({ ...cleanSidecar(), seed }));
}

/** Install a small in-memory generator in the temporary checker fixture. */
function writeFixtureGenerator(dir: string, map: PlacedPiece[]): void {
  writeFileSync(
    join(dir, 'scripts', 'design-labyrinth-seeded.mjs'),
    `export function generate(seed) { return { map: ${JSON.stringify(map)}, sidecar: { ...${JSON.stringify(cleanSidecar())}, seed } }; }\n`,
  );
}

function readFixtureReport(dir: string) {
  return JSON.parse(readFileSync(join(dir, 'measure', 'runs', 'map_variants_randomized_20261003', 'check-dungeon.json'), 'utf8'));
}

function realRejectedBytes(): Buffer | null {
  const file = new URL('../../scenes/maps-seeded/rejected.json', import.meta.url);
  return existsSync(file) ? readFileSync(file) : null;
}

const FLOATING_DETAIL = 'torch at (-2, 4) y 0.06 floats above its support at 0';

function floatingFixtureMap(): PlacedPiece[] {
  return cleanMap().concat([piece('torch', -2, 0.06, 4)]);
}

describe('check CLI rule results and skipped seeds', () => {
  it('M30 adversarial: a generated rule failure exits 1 with the failing seed in the report', () => {
    const before = realRejectedBytes();
    const dir = makeScriptFixture({ footprints: JSON.stringify(FOOTPRINTS) });
    try {
      for (const seed of [1, 2, 3]) writeCommittedSeed(dir, seed, cleanMap());
      writeFixtureGenerator(dir, cleanMap());
      expect(runCopy(dir, ['dungeon', '--seeds', '4']).status).toBe(0);
      expect(readFixtureReport(dir)).toEqual({
        type: 'dungeon', slug: 'labyrinth', seeds: 4, checked: [1, 2, 3, 4], skipped: [], failures: [],
      });

      writeFixtureGenerator(dir, floatingFixtureMap());
      expect(runCopy(dir, ['dungeon', '--seeds', '4']).status).toBe(1);
      expect(readFixtureReport(dir)).toEqual({
        type: 'dungeon', slug: 'labyrinth', seeds: 4, checked: [1, 2, 3, 4], skipped: [],
        failures: [{ seed: 4, rule: 'floating', detail: FLOATING_DETAIL }],
      });
    } finally {
      removeFixture(dir);
      expect(realRejectedBytes()).toEqual(before);
    }
  });

  it('M31 adversarial: only the rejected seed for the requested slug is skipped', () => {
    const before = realRejectedBytes();
    const dir = makeScriptFixture({ footprints: JSON.stringify(FOOTPRINTS) });
    try {
      writeCommittedSeed(dir, 1, cleanMap());
      writeCommittedSeed(dir, 2, floatingFixtureMap());
      writeCommittedSeed(dir, 3, cleanMap());
      expect(runCopy(dir, ['dungeon', '--seeds', '3']).status).toBe(1);
      expect(readFixtureReport(dir)).toEqual({
        type: 'dungeon', slug: 'labyrinth', seeds: 3, checked: [1, 2, 3], skipped: [],
        failures: [{ seed: 2, rule: 'floating', detail: FLOATING_DETAIL }],
      });

      const rejected = join(dir, 'scenes', 'maps-seeded', 'rejected.json');
      const rejectedText = JSON.stringify({ labyrinth: 2, grove: 1 });
      writeFileSync(rejected, rejectedText);
      expect(runCopy(dir, ['dungeon', '--seeds', '3']).status).toBe(0);
      expect(readFixtureReport(dir)).toEqual({
        type: 'dungeon', slug: 'labyrinth', seeds: 3, checked: [1, 3], skipped: [2], failures: [],
      });
      expect(readFileSync(rejected, 'utf8')).toBe(rejectedText);
    } finally {
      removeFixture(dir);
      expect(realRejectedBytes()).toEqual(before);
    }
  });
});
