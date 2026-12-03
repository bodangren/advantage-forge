/**
 * Red 3.1: the dungeon seed contract (strategy rows T0-T8, plus the moved U1
 * case and the F9 missing-seed CLI control).
 *
 * Defaults (strategy section 2): seeds are canonical decimal text (`0` or
 * `[1-9][0-9]*`, at most 4294967295); adjacent cells share an edge (4
 * neighbors); sidecar cells are integer grid indices and world position is
 * `cell * 2` metres (TILE_M); the check CLI takes a type (`dungeon`,
 * `village`, `forest`, `cave`, `tavern`) and a slug exits 2; the fixed and
 * movable table and its guard live in `tests/maps/move-fixed-data.ts`.
 *
 * Risk note: maze corridors have natural dead ends. The sidecar `path` is the
 * guaranteed path only. R3 and R7 apply to stone walls.
 *
 * Failing-first: `scripts/design-labyrinth-seeded.mjs` and the committed
 * `scenes/maps-seeded/labyrinth-<seed>.ts` files do not exist yet, so every
 * row fails at the unresolved import. Green adds the generator and the three
 * committed seeds and never changes a Red assertion.
 */
import { describe, expect, it } from 'vitest';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { generate } from '../../scripts/design-labyrinth-seeded.mjs';
import { isConnected } from '../../scripts/lib/map-seed.mjs';
import { loadMapData } from '../../scripts/check-map-seeds.mjs';
import { MOVE_FIXED, fixedViolations } from './move-fixed-data.js';
import { places as labyrinthPlaces } from '../../scenes/maps/labyrinth.js';
import { places as labyrinthPlaces1, seed as labyrinthSeed1 } from '../../scenes/maps-seeded/labyrinth-1.js';
import { places as labyrinthPlaces2, seed as labyrinthSeed2 } from '../../scenes/maps-seeded/labyrinth-2.js';
import { places as labyrinthPlaces3, seed as labyrinthSeed3 } from '../../scenes/maps-seeded/labyrinth-3.js';

const TYPE = 'dungeon';
const SLUG = 'labyrinth';
const TILE_M = 2;
const COUNT_LIMIT = 320;
const MIN_MOVABLE_COUNT = 20;
const MOVE_FRACTION = 0.25;
const SEED_MAX = 4294967295;
const T2_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const T0_SEEDS = [1, 2, 3, SEED_MAX];
const REVIEW_SEEDS = [1, 2, 3];
const MOVE_PAIRS: [number, number][] = [[1, 2], [1, 3], [2, 3]];

const pinned = MOVE_FIXED[TYPE]!;

const FOOTPRINTS = JSON.parse(
  readFileSync(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url), 'utf8'),
);

interface Piece {
  asset: string;
  at: [number, number, number];
}

function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

function movablePieces(map: Piece[]): Piece[] {
  return map.filter((p) => pinned.movable.includes(p.asset));
}

/**
 * Moved fractions from both sides (A-F3, one-fix-round): with a maximum matching
 * of same-asset pieces within MOVE_TOLERANCE_M, fromA is the share of seed-A
 * movable pieces left unmatched and fromB the share of seed-B movable pieces
 * left unmatched. The test requires both sides to reach MOVE_FRACTION: a move
 * counts once per side, never twice.
 */
const MOVE_TOLERANCE_M = 1.0;

function matchedCount(a: Piece[], b: Piece[]): number {
  let matched = 0;
  const assets = [...new Set([...a, ...b].map((p) => p.asset))];
  for (const asset of assets) {
    const A = a.filter((p) => p.asset === asset);
    const B = b.filter((p) => p.asset === asset);
    const adj: number[][] = A.map((p) => {
      const out: number[] = [];
      for (let j = 0; j < B.length; j += 1) {
        if (Math.hypot(B[j]!.at[0] - p.at[0], B[j]!.at[2] - p.at[2]) < MOVE_TOLERANCE_M) out.push(j);
      }
      return out;
    });
    const matchB = new Array<number>(B.length).fill(-1);
    const augment = (u: number, seen: boolean[]): boolean => {
      for (const v of adj[u]!) {
        if (seen[v]) continue;
        seen[v] = true;
        if (matchB[v] === -1 || augment(matchB[v]!, seen)) {
          matchB[v] = u;
          return true;
        }
      }
      return false;
    };
    for (let u = 0; u < A.length; u += 1) {
      if (augment(u, new Array<boolean>(B.length).fill(false))) matched += 1;
    }
  }
  return matched;
}

/** Unmatched shares on each side: { fromA, fromB }. */
function movedFractions(aMap: Piece[], bMap: Piece[]): { fromA: number; fromB: number } {
  const a = movablePieces(aMap);
  const b = movablePieces(bMap);
  if (a.length === 0 && b.length === 0) return { fromA: 0, fromB: 0 };
  const matched = matchedCount(a, b);
  return {
    fromA: a.length === 0 ? 0 : (a.length - matched) / a.length,
    fromB: b.length === 0 ? 0 : (b.length - matched) / b.length,
  };
}

function isPinnedEnd(cell: { x: number; z: number }): boolean {
  return (
    (cell.x === pinned.entry.x && cell.z === pinned.entry.z)
    || (cell.x === pinned.exit.x && cell.z === pinned.exit.z)
    || pinned.focal.some((c) => c.x === cell.x && c.z === cell.z)
  );
}

describe('dungeon determinism', () => {
  it('T0 adversarial: generation reads neither ambient randomness nor the clock', () => {
    const expected = generate(1);
    const random = Math.random;
    const now = Date.now;
    let actual: ReturnType<typeof generate> | undefined;
    try {
      Math.random = () => { throw new Error('generation read Math.random'); };
      Date.now = () => { throw new Error('generation read Date.now'); };
      actual = generate(1);
    } finally {
      Math.random = random;
      Date.now = now;
    }
    expect(actual).toEqual(expected);
  });

  it('T0: the same seed gives the same map and sidecar', () => {
    for (const seed of T0_SEEDS) {
      expect(generate(seed), `seed ${seed}`).toEqual(generate(seed));
    }
  });
});

describe('dungeon variety', () => {
  it('T1: two seeds move at least 25 percent of movable pieces', () => {
    for (const seed of REVIEW_SEEDS) {
      const movable = movablePieces(generate(seed).map as Piece[]);
      expect(movable.length, `movable count for seed ${seed}`).toBeGreaterThanOrEqual(MIN_MOVABLE_COUNT);
    }
    for (const [a, b] of MOVE_PAIRS) {
      const { fromA, fromB } = movedFractions(generate(a).map as Piece[], generate(b).map as Piece[]);
      expect(fromA, `moved fraction of seed ${a} vs ${b}`).toBeGreaterThanOrEqual(MOVE_FRACTION);
      expect(fromB, `moved fraction of seed ${b} vs ${a}`).toBeGreaterThanOrEqual(MOVE_FRACTION);
    }
  });

  it('T1: the same seed against itself moves nothing', () => {
    const map = generate(1).map as Piece[];
    expect(movedFractions(map, map)).toEqual({ fromA: 0, fromB: 0 });
  });

  it('A-F3: reordering one list gives the same moved fraction', () => {
    const one: Piece[] = [
      { asset: 'torch', at: [0, 0, 0] },
      { asset: 'torch', at: [0.9, 0, 0] },
    ];
    const other: Piece[] = [
      { asset: 'torch', at: [0.4, 0, 0] },
      { asset: 'torch', at: [-0.6, 0, 0] },
    ];
    expect(movedFractions(one, other)).toEqual({ fromA: 0, fromB: 0 });
    expect(movedFractions([...one].reverse(), other)).toEqual(movedFractions(one, other));
  });

  it('A-F3: a deletion-only change counts only the deleted piece as moved', () => {
    const mk = (xs: number[]): Piece[] => xs.map((x) => ({ asset: 'torch', at: [x, 0, 0] }));
    expect(movedFractions(mk([0, 5, 10, 15]), mk([0, 5, 10]))).toEqual({ fromA: 0.25, fromB: 0 });
  });

  it('A-F3: exactly 25 percent moved passes the bar, 24 percent fails it', () => {
    const line = (n: number, moved: number): Piece[] =>
      Array.from({ length: n }, (_, i) => ({
        asset: 'torch',
        at: [i * 5 + (i < moved ? 2 : 0), 0, 0] as [number, number, number],
      }));
    expect(movedFractions(line(4, 1), line(4, 0,
    ))).toEqual({ fromA: 0.25, fromB: 0.25 });
    const below = movedFractions(line(25, 6), line(25, 0));
    expect(below).toEqual({ fromA: 0.24, fromB: 0.24 });
    expect(below.fromA).toBeLessThan(MOVE_FRACTION);
    expect(below.fromB).toBeLessThan(MOVE_FRACTION);
  });

  it('A-F3: a 1 mm jitter of every movable piece still counts as unmoved', () => {
    const map = generate(1).map as Piece[];
    const jittered = map.map((p) =>
      pinned.movable.includes(p.asset)
        ? { ...p, at: [p.at[0] + 0.001, p.at[1], p.at[2]] as [number, number, number] }
        : p,
    );
    expect(movedFractions(map, jittered)).toEqual({ fromA: 0, fromB: 0 });
  });
});

describe('dungeon connectivity', () => {
  it('T2: entry reaches the exit and every focal cell for seeds 1 to 10', () => {
    for (const seed of T2_SEEDS) {
      const { sidecar } = generate(seed);
      expect(sidecar.path.length, `path length for seed ${seed}`).toBeGreaterThanOrEqual(3);
      expect(
        isConnected(sidecar.path, sidecar.entry, [sidecar.exit, ...sidecar.focal]),
        `connected for seed ${seed}`,
      ).toBe(true);
    }
  });

  it('T2: removing one middle path cell disconnects (the check can detect a cut)', () => {
    const { sidecar } = generate(1);
    const removable = sidecar.path.filter(
      (c: { x: number; z: number }, i: number) => i > 0 && i < sidecar.path.length - 1 && !isPinnedEnd(c),
    );
    expect(removable.length).toBeGreaterThanOrEqual(1);
    let someCutFails = false;
    for (const cell of removable) {
      const cut = sidecar.path.filter((c: { x: number; z: number }) => !(c.x === cell.x && c.z === cell.z));
      if (!isConnected(cut, sidecar.entry, [sidecar.exit, ...sidecar.focal])) {
        someCutFails = true;
        break;
      }
    }
    expect(someCutFails).toBe(true);
  });
});

describe('dungeon size', () => {
  it('T3: the count stays within the cap and above half the authored count', () => {
    const authored = labyrinthPlaces();
    expect(authored.length).toBeGreaterThanOrEqual(2);
    const minCount = Math.ceil(authored.length / 2);
    for (const seed of T2_SEEDS) {
      const { map } = generate(seed);
      expect(map.length, `piece count for seed ${seed}`).toBeLessThanOrEqual(COUNT_LIMIT);
      expect(map.length, `piece count for seed ${seed}`).toBeGreaterThanOrEqual(minCount);
    }
  });
});

describe('dungeon fixed elements', () => {
  it('T4: fixedViolations(sidecar, pinned, placed) is empty for seeds 1 to 10', () => {
    for (const seed of T2_SEEDS) {
      const { map, sidecar } = generate(seed);
      const placed = (map as Piece[])
        .filter((p) => pinned.fixed.some((f) => f.asset === p.asset))
        .map((p) => ({ asset: p.asset, at: p.at }));
      expect(fixedViolations(sidecar, pinned, placed), `fixed violations for seed ${seed}`).toEqual([]);
    }
  });
});

describe('dungeon committed seeds', () => {
  it('T5: the committed seed files equal generate(seed)', () => {
    const committed = [
      { seed: 1, places: labyrinthPlaces1, seedValue: labyrinthSeed1 },
      { seed: 2, places: labyrinthPlaces2, seedValue: labyrinthSeed2 },
      { seed: 3, places: labyrinthPlaces3, seedValue: labyrinthSeed3 },
    ];
    for (const { seed, places, seedValue } of committed) {
      expect(seedValue, `seed export for ${SLUG}-${seed}`).toBe(seed);
      expect(places(), `map for ${SLUG}-${seed}`).toEqual(generate(seed).map);
      const sidecar = JSON.parse(
        readFileSync(new URL(`../../scenes/maps-seeded/${SLUG}-${seed}.json`, import.meta.url), 'utf8'),
      );
      expect(sidecar, `sidecar for ${SLUG}-${seed}`).toEqual(generate(seed).sidecar);
    }
  });

  it('A-F6: the header check reads the full integer (seed 10 is not seed 1)', () => {
    const prefixLine = 'GENERATED by scripts/design-x-seeded.mjs, seed 10';
    expect(prefixLine.includes('seed 1')).toBe(true);
    const headerMatch = prefixLine.match(/seed (\d+)/);
    expect(Number(headerMatch![1])).toBe(10);
    expect(Number(headerMatch![1])).not.toBe(1);
  });

  it('T6: the committed files carry the header and a labeled seed', () => {
    for (const seed of REVIEW_SEEDS) {
      const text = readFileSync(
        new URL(`../../scenes/maps-seeded/${SLUG}-${seed}.ts`, import.meta.url),
        'utf8',
      );
      expect(text, `header for ${SLUG}-${seed}`).toContain(
        `GENERATED by scripts/design-${SLUG}-seeded.mjs, seed ${seed}`,
      );
      expect(text, `seed export for ${SLUG}-${seed}`).toContain(`export const seed = ${seed}`);
      const sidecar = JSON.parse(
        readFileSync(new URL(`../../scenes/maps-seeded/${SLUG}-${seed}.json`, import.meta.url), 'utf8'),
      );
      const parsed = Number(sidecar.seed);
      expect(Number.isInteger(parsed), `integer seed for ${SLUG}-${seed}`).toBe(true);
      expect(parsed, `seed value for ${SLUG}-${seed}`).toBe(seed);
      const header = text.split('\n').find((line) => line.includes('GENERATED by')) ?? '';
      const headerMatch = header.match(/seed (\d+)/);
      expect(headerMatch, `parsed header seed for ${SLUG}-${seed}`).not.toBe(null);
      expect(Number(headerMatch![1]), `header seed value for ${SLUG}-${seed}`).toBe(seed);
    }
  });
});

describe('dungeon assets', () => {
  it('T7: every placed asset has an asset file and a footprints entry', () => {
    for (const seed of REVIEW_SEEDS) {
      const { map } = generate(seed);
      for (const piece of map as Piece[]) {
        expect(
          existsSync(new URL(`../../assets/${piece.asset}.ts`, import.meta.url)),
          `asset file for ${piece.asset}`,
        ).toBe(true);
        expect(
          Object.prototype.hasOwnProperty.call(FOOTPRINTS, piece.asset),
          `footprint for ${piece.asset}`,
        ).toBe(true);
      }
    }
  });

  it('A-F9: the shared engine imports no authored design script', () => {
    const engine = stripComments(
      readFileSync(new URL('../../scripts/lib/seeded-map.mjs', import.meta.url), 'utf8'),
    );
    const engineHits = [...engine.matchAll(/design-[a-z0-9-]+\.mjs/g)].map((m) => m[0]);
    for (const hit of engineHits) {
      expect(hit.endsWith('-seeded.mjs'), hit).toBe(true);
    }
  });

  it('T8: the generator imports no authored design script', () => {
    const text = stripComments(
      readFileSync(new URL('../../scripts/design-labyrinth-seeded.mjs', import.meta.url), 'utf8'),
    );
    const hits = [...text.matchAll(/design-[a-z0-9-]+\.mjs/g)].map((m) => m[0]);
    for (const hit of hits) {
      expect(hit.endsWith('-seeded.mjs'), hit).toBe(true);
    }
  });
});

describe('dungeon loadMapData', () => {
  it('U1 dungeon: loadMapData reads the committed seed with seed 1 in memory for seed 4', () => {
    const one = loadMapData(TYPE, 1);
    expect(one.map.length).toBeGreaterThan(0);
    expect(one.sidecar.seed).toBe(1);
    const four = loadMapData(TYPE, 4);
    expect(four.map.length).toBeGreaterThan(0);
    expect(four.sidecar.seed).toBe(4);
  });
});

/** A temp copy of the check script plus its dependency, with the repo layout. */
function makeScriptFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'dungeon-seed-'));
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
  copyFileSync(
    fileURLToPath(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url)),
    join(dir, 'scenes', 'maps-seeded', 'footprints.json'),
  );
  return dir;
}

function realRejectedBytes(): Buffer | null {
  const file = new URL('../../scenes/maps-seeded/rejected.json', import.meta.url);
  return existsSync(file) ? readFileSync(file) : null;
}

describe('dungeon missing-seed CLI', () => {
  it('F9: without committed seed files the check exits 1 with one load failure for seed 1', () => {
    const before = realRejectedBytes();
    const dir = makeScriptFixture();
    try {
      const run = spawnSync(process.execPath, [join(dir, 'scripts', 'check-map-seeds.mjs'), 'dungeon', '--seeds', '1'], {
        cwd: dir,
        encoding: 'utf8',
      });
      expect(run.status).toBe(1);
      const report = JSON.parse(
        readFileSync(join(dir, 'measure', 'runs', 'map_variants_randomized_20261003', 'check-dungeon.json'), 'utf8'),
      );
      expect(report.failures.length).toBe(1);
      expect(report.failures[0].seed).toBe(1);
      expect(report.failures[0].rule).toBe('load');
    } finally {
      rmSync(dir, { recursive: true, force: true });
      expect(existsSync(dir), 'fixture is removed').toBe(false);
      expect(realRejectedBytes()).toEqual(before);
    }
  });
});
