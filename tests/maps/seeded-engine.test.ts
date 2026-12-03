/**
 * Red fix 1 (A-F7): a focused test of the shared engine retry loop in
 * `scripts/lib/seeded-map.mjs`.
 *
 * `generateSeeded(seed, build)` runs `build(rng, seed)` until the result passes
 * every check rule. A failed attempt followed by success gives the same result
 * per seed, and exhaustion throws the documented error. The engine already
 * behaves this way; this file pins it so a later engine change cannot silently
 * return a partial layout. All rows pass at HEAD (test fix, not a failing pin).
 * The static import below reports TS7016 for the missing
 * `scripts/lib/seeded-map.d.mts`, an expected Red-state error Green clears by
 * adding the declaration.
 */
import { describe, expect, it } from 'vitest';
import { FOOTPRINTS, generateSeeded, Layout } from '../../scripts/lib/seeded-map.mjs';
import { checkRules } from '../../scripts/check-map-seeds.mjs';

const SIXTY_ATTEMPTS = 60;
const ENGINE_SEED = 7;

interface Piece {
  asset: string;
  at: [number, number, number];
}

function validPair(seed: number): { map: Piece[]; sidecar: Parameters<typeof checkRules>[1] } {
  return {
    map: [
      { asset: 'stone-floor', at: [0, 0, 0] },
      { asset: 'torch', at: [0, 0, 0] },
    ],
    sidecar: {
      seed,
      bounds: { minX: -10, maxX: 10, minZ: -8, maxZ: 8 },
      entry: { x: 5, z: 0 },
      exit: { x: 6, z: 0 },
      focal: [{ x: 5, z: 0 }],
      path: [{ x: 5, z: 0 }, { x: 6, z: 0 }],
    },
  };
}

describe('shared engine retries', () => {
  it('A-F7 control: the valid pair passes every check rule', () => {
    const { map, sidecar } = validPair(ENGINE_SEED);
    expect(checkRules(map, sidecar, FOOTPRINTS).ok).toBe(true);
  });

  it('A-F7: a failed attempt then success gives the same result per seed', () => {
    let calls = 0;
    const flaky = () => {
      calls += 1;
      return calls === 1 ? null : validPair(ENGINE_SEED);
    };
    const first = generateSeeded(ENGINE_SEED, flaky);
    expect(calls).toBe(2);
    calls = 0;
    const second = generateSeeded(ENGINE_SEED, flaky);
    expect(calls).toBe(2);
    expect(second).toEqual(first);
  });

  it('A-F7: an immediate success builds once', () => {
    let calls = 0;
    const result = generateSeeded(ENGINE_SEED, () => {
      calls += 1;
      return validPair(ENGINE_SEED);
    });
    expect(calls).toBe(1);
    expect(result.sidecar).toEqual(validPair(ENGINE_SEED).sidecar);
  });

  it('A-F15: retries consume the deterministic rng stream per attempt', () => {
    const heads: number[] = [];
    let calls = 0;
    generateSeeded(ENGINE_SEED, (rng: () => number) => {
      calls += 1;
      heads.push(rng());
      return calls === 1 ? null : validPair(ENGINE_SEED);
    });
    expect(calls).toBe(2);
    expect(heads.length).toBe(2);
    expect(heads[0]).not.toBe(heads[1]);
    const again: number[] = [];
    let calls2 = 0;
    generateSeeded(ENGINE_SEED, (rng: () => number) => {
      calls2 += 1;
      again.push(rng());
      return calls2 === 1 ? null : validPair(ENGINE_SEED);
    });
    expect(again).toEqual(heads);
  });

  it('A-F7: exhaustion after every attempt throws the documented error', () => {
    let calls = 0;
    expect(() =>
      generateSeeded(ENGINE_SEED, () => {
        calls += 1;
        return null;
      }),
    ).toThrow(`no valid layout for seed ${ENGINE_SEED} after ${SIXTY_ATTEMPTS} attempts`);
    expect(calls).toBe(SIXTY_ATTEMPTS);
  });
});


describe('D-R10e engine fit', () => {
  const bounds = { minX: -10, maxX: 10, minZ: -8, maxZ: 8 };

  it('adversarial: small prop pairs use the full R10 factor', () => {
    const layout = new Layout(bounds);
    layout.add('stool', 0, 0);
    expect(layout.fits('stool', 0.2, 0)).toBe(false);
    expect(layout.fits('stool', 0.35, 0)).toBe(true);
  });

  it('adversarial: decor does not receive the prop-pair R10 clearance', () => {
    const layout = new Layout(bounds);
    layout.add('stool', 0, 0);
    // Curated radii are 0.19 and 0.23 m. At 0.25 m the simpler decor spacing passes.
    expect(layout.fits('torch', 0.25, 0)).toBe(true);
    expect(layout.fits('torch', 0.1, 0)).toBe(false);
  });
});
