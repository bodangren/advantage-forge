/**
 * Red 3.3: the village seed contract (strategy rows T0-T8).
 *
 * Defaults (strategy section 2): seeds are canonical decimal text (`0` or
 * `[1-9][0-9]*`, at most 4294967295); adjacent cells share an edge (4
 * neighbors); sidecar cells are integer grid indices and world position is
 * `cell * 2` metres (TILE_M); the fixed and movable table and its guard live
 * in `tests/maps/move-fixed-data.ts`.
 *
 * Risk note: the owner rejected rivers with no destination. A path crosses
 * the river on a bridge. River is `floor` kind.
 *
 * Failing-first: `scripts/design-village-seeded.mjs` and the committed
 * `scenes/maps-seeded/village-<seed>.ts` files do not exist yet, so every row
 * fails at the unresolved import. Green adds the generator and the three
 * committed seeds and never changes a Red assertion.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { generate } from '../../scripts/design-village-seeded.mjs';
import { isConnected } from '../../scripts/lib/map-seed.mjs';
import { MOVE_FIXED, fixedViolations } from './move-fixed-data.js';
import { villagePlaces } from '../../scenes/village.js';
import { places as villagePlaces1, seed as villageSeed1 } from '../../scenes/maps-seeded/village-1.js';
import { places as villagePlaces2, seed as villageSeed2 } from '../../scenes/maps-seeded/village-2.js';
import { places as villagePlaces3, seed as villageSeed3 } from '../../scenes/maps-seeded/village-3.js';

const TYPE = 'village';
const SLUG = 'village';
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
 * Fraction of movable pieces that moved (D-MOVE): a piece counts as moved only
 * when no same-asset piece of the other map stands within MOVE_TOLERANCE_M, so
 * an asset change also counts as movement. Order-independent.
 */
const MOVE_TOLERANCE_M = 1.0;

function movedFraction(aMap: Piece[], bMap: Piece[]): number {
  const a = movablePieces(aMap);
  const b = movablePieces(bMap);
  const total = Math.max(a.length, b.length);
  if (total === 0) return 0;
  const rest = [...b];
  let same = 0;
  for (const p of a) {
    let best = -1;
    let bestDist = MOVE_TOLERANCE_M;
    for (let i = 0; i < rest.length; i += 1) {
      if (rest[i]!.asset !== p.asset) continue;
      const d = Math.hypot(rest[i]!.at[0] - p.at[0], rest[i]!.at[2] - p.at[2]);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    if (best >= 0) {
      same += 1;
      rest.splice(best, 1);
    }
  }
  return (total - same) / total;
}

function isPinnedEnd(cell: { x: number; z: number }): boolean {
  return (
    (cell.x === pinned.entry.x && cell.z === pinned.entry.z)
    || (cell.x === pinned.exit.x && cell.z === pinned.exit.z)
    || pinned.focal.some((c) => c.x === cell.x && c.z === cell.z)
  );
}

describe('village determinism', () => {
  it('T0: the same seed gives the same map and sidecar', () => {
    for (const seed of T0_SEEDS) {
      expect(generate(seed), `seed ${seed}`).toEqual(generate(seed));
    }
  });
});

describe('village variety', () => {
  it('T1: two seeds move at least 25 percent of movable pieces', () => {
    for (const seed of REVIEW_SEEDS) {
      const movable = movablePieces(generate(seed).map as Piece[]);
      expect(movable.length, `movable count for seed ${seed}`).toBeGreaterThanOrEqual(MIN_MOVABLE_COUNT);
    }
    for (const [a, b] of MOVE_PAIRS) {
      const fraction = movedFraction(generate(a).map as Piece[], generate(b).map as Piece[]);
      expect(fraction, `moved fraction for seeds ${a} vs ${b}`).toBeGreaterThanOrEqual(MOVE_FRACTION);
    }
  });

  it('T1: the same seed against itself moves nothing', () => {
    const map = generate(1).map as Piece[];
    expect(movedFraction(map, map)).toBe(0);
  });

  it('A-F3: a 1 mm jitter of every movable piece still counts as unmoved', () => {
    const map = generate(1).map as Piece[];
    const jittered = map.map((p) =>
      pinned.movable.includes(p.asset)
        ? { ...p, at: [p.at[0] + 0.001, p.at[1], p.at[2]] as [number, number, number] }
        : p,
    );
    expect(movedFraction(map, jittered)).toBe(0);
  });
});

describe('village connectivity', () => {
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

describe('village size', () => {
  it('T3: the count stays within the cap and above half the authored count', () => {
    const authored = villagePlaces();
    expect(authored.length).toBeGreaterThanOrEqual(2);
    const minCount = Math.ceil(authored.length / 2);
    for (const seed of T2_SEEDS) {
      const { map } = generate(seed);
      expect(map.length, `piece count for seed ${seed}`).toBeLessThanOrEqual(COUNT_LIMIT);
      expect(map.length, `piece count for seed ${seed}`).toBeGreaterThanOrEqual(minCount);
    }
  });
});

describe('village fixed elements', () => {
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

describe('village committed seeds', () => {
  it('T5: the committed seed files equal generate(seed)', () => {
    const committed = [
      { seed: 1, places: villagePlaces1, seedValue: villageSeed1 },
      { seed: 2, places: villagePlaces2, seedValue: villageSeed2 },
      { seed: 3, places: villagePlaces3, seedValue: villageSeed3 },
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

describe('village assets', () => {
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
      readFileSync(new URL('../../scripts/design-village-seeded.mjs', import.meta.url), 'utf8'),
    );
    const hits = [...text.matchAll(/design-[a-z0-9-]+\.mjs/g)].map((m) => m[0]);
    for (const hit of hits) {
      expect(hit.endsWith('-seeded.mjs'), hit).toBe(true);
    }
  });
});
