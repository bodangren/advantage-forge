/**
 * Red 2.1: the seed helper contract (strategy rows S0-S8).
 *
 * Defaults (strategy section 2): a seed is canonical decimal text (`0` or
 * `[1-9][0-9]*`, at most 4294967295); cells share an edge (4 neighbors, a
 * diagonal link does not connect); an empty target list gives `false`.
 *
 * Failing-first: `scripts/lib/map-seed.mjs` does not exist yet, so every row
 * fails at the unresolved import. Green adds the module and never changes a
 * Red assertion.
 */
import { describe, expect, it } from 'vitest';
import { createRng, parseSeed, isConnected } from '../../scripts/lib/map-seed.mjs';

const SEED_ONE_FIRST_THREE = [0.6270739405881613, 0.002735721180215478, 0.5274470399599522];
const SEED_ZERO_FIRST_THREE = [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197];
const SEED_MAX_FIRST_THREE = [0.8964226142606337, 0.189478256739676, 0.7156526781618595];
const UINT32_MAX = 4294967295;
const STREAM_SPOT_CHECK_COUNT = 100;
const FIRST_EIGHT_COUNT = 8;

const VALID_SEED_TEXTS = ['0', '1', '42', '4294967295'];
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
const INVALID_SEED_VALUES: unknown[] = [-1, 1.5, NaN, Infinity, 2 ** 32, null, undefined];

describe('createRng', () => {
  it('S2: seed 1 gives the mulberry32 known stream', () => {
    const rng = createRng(1);
    expect([rng(), rng(), rng()]).toEqual(SEED_ONE_FIRST_THREE);
  });

  it('S2: the same seed twice gives the same stream', () => {
    const a = createRng(1);
    const b = createRng(1);
    const first: number[] = [];
    const second: number[] = [];
    for (let i = 0; i < STREAM_SPOT_CHECK_COUNT; i += 1) {
      first.push(a());
      second.push(b());
    }
    expect(first).toEqual(second);
  });

  it('S2: seeds 1, 2, and 3 give different first values', () => {
    const heads = [createRng(1), createRng(2), createRng(3)].map((rng) => {
      const values: number[] = [];
      for (let i = 0; i < FIRST_EIGHT_COUNT; i += 1) values.push(rng());
      return values;
    });
    expect(heads[0]).not.toEqual(heads[1]);
    expect(heads[0]).not.toEqual(heads[2]);
    expect(heads[1]).not.toEqual(heads[2]);
  });

  it('S2: two interleaved streams each equal their solo stream', () => {
    const soloA: number[] = [];
    const soloARef = createRng(7);
    for (let i = 0; i < STREAM_SPOT_CHECK_COUNT; i += 1) soloA.push(soloARef());
    const a = createRng(7);
    const b = createRng(8);
    const mixedA: number[] = [];
    const mixedB: number[] = [];
    for (let i = 0; i < STREAM_SPOT_CHECK_COUNT; i += 1) {
      mixedA.push(a());
      mixedB.push(b());
    }
    expect(mixedA).toEqual(soloA);
    const soloB: number[] = [];
    const soloBRef = createRng(8);
    for (let i = 0; i < STREAM_SPOT_CHECK_COUNT; i += 1) soloB.push(soloBRef());
    expect(mixedB).toEqual(soloB);
  });

  it('S0+S1: seeds 0 and 2^32-1 give their known streams in [0, 1)', () => {
    const zero = createRng(0);
    expect([zero(), zero(), zero()]).toEqual(SEED_ZERO_FIRST_THREE);
    const max = createRng(UINT32_MAX);
    expect([max(), max(), max()]).toEqual(SEED_MAX_FIRST_THREE);
    for (const seed of [0, 1, UINT32_MAX]) {
      const rng = createRng(seed);
      for (let i = 0; i < STREAM_SPOT_CHECK_COUNT; i += 1) {
        const value = rng();
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    }
  });
});

describe('parseSeed', () => {
  it('S3+S4+S8: valid seed text parses to its number', () => {
    expect(parseSeed('0')).toBe(0);
    expect(parseSeed('1')).toBe(1);
    expect(parseSeed('42')).toBe(42);
    expect(parseSeed('4294967295')).toBe(UINT32_MAX);
    for (const raw of VALID_SEED_TEXTS) {
      expect(parseSeed(raw)).toBe(Number(raw));
    }
  });

  it('S3+S4+S8: invalid seed text throws', () => {
    for (const raw of INVALID_SEED_TEXTS) {
      expect(() => parseSeed(raw), `parseSeed(${JSON.stringify(raw)})`).toThrow();
    }
  });

  it('S3+S4+S8: invalid seed values throw', () => {
    for (const raw of INVALID_SEED_VALUES) {
      expect(() => parseSeed(raw), `parseSeed(${String(raw)})`).toThrow();
    }
  });
});

describe('isConnected', () => {
  it('S5: a linked fixture connects and a cut fixture does not', () => {
    const cells = [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 1 }];
    expect(isConnected(cells, { x: 0, z: 0 }, [{ x: 2, z: 1 }])).toBe(true);
    const cut = cells.filter((c) => !(c.x === 1 && c.z === 0));
    expect(isConnected(cut, { x: 0, z: 0 }, [{ x: 2, z: 1 }])).toBe(false);
  });

  it('S5: a diagonal-only link does not connect', () => {
    const cells = [{ x: 0, z: 0 }, { x: 1, z: 1 }];
    expect(isConnected(cells, { x: 0, z: 0 }, [{ x: 1, z: 1 }])).toBe(false);
  });

  it('S6: empty and missing fixtures give false', () => {
    const cells = [{ x: 0, z: 0 }, { x: 1, z: 0 }];
    expect(isConnected([], { x: 0, z: 0 }, [{ x: 1, z: 0 }])).toBe(false);
    expect(isConnected(cells, { x: 5, z: 5 }, [{ x: 1, z: 0 }])).toBe(false);
    expect(isConnected(cells, { x: 0, z: 0 }, [{ x: 5, z: 5 }])).toBe(false);
    expect(isConnected(cells, { x: 0, z: 0 }, [])).toBe(false);
  });

  it('S7: a ring still connects and ends', () => {
    const ring = [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
      { x: 1, z: 1 },
      { x: 0, z: 1 },
    ];
    expect(isConnected(ring, { x: 0, z: 0 }, [{ x: 1, z: 1 }])).toBe(true);
  });

  it('S7: negative cells connect', () => {
    const cells = [{ x: -2, z: -1 }, { x: -1, z: -1 }, { x: -1, z: 0 }];
    expect(isConnected(cells, { x: -2, z: -1 }, [{ x: -1, z: 0 }])).toBe(true);
  });

  it('S7: cells (1,11) and (11,1) are not connected', () => {
    const cells = [{ x: 1, z: 11 }, { x: 11, z: 1 }, { x: 5, z: 5 }];
    expect(isConnected(cells, { x: 1, z: 11 }, [{ x: 11, z: 1 }])).toBe(false);
  });
});
