/**
 * Adversarial browser rows of Phase 4 (track game_thai_localization_20260928).
 *
 * The 2D look-back rows pin the game seed in the browser context (`seedInitScript` in
 * tests/host/thai-shots.ts). That pin mitigates the known product defect TD-87 (an over-tall
 * 2D feedback card puts its action row below the canvas). No existing row asserts that the
 * pin is in effect: mutating the init script to ignore the length-1 Uint32Array leaves the
 * 2D rows to run on a random seed (flaky, not deterministically failing). This row asserts
 * the pin: the single-entry draw returns the chosen seed, later draws stay pinned, and a
 * multi-entry draw still goes to the real generator. It holds no Thai character.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PINNED_2D_LOOKBACK_SEED, startRig, type Rig } from './thai-shots.js';

let rig: Rig;

beforeAll(async () => {
  rig = await startRig();
}, 120000);

afterAll(async () => {
  await rig?.close();
});

interface SeedDraws {
  one: number;
  again: number;
  twoIsArray: boolean;
  two: number[];
}

describe('Phase 4 adversarial browser rows', () => {
  it('ADV-P4-B1 the 2D look-back seed pin is in effect and a multi-entry draw still uses the real generator', async () => {
    const readDraws = async (seed: number): Promise<{ devSeed: number; draws: SeedDraws }> => {
      const dev = await rig.open('P', { seed });
      try {
        const draws = await dev.page.evaluate(() => {
          const one = crypto.getRandomValues(new Uint32Array(1));
          const again = crypto.getRandomValues(new Uint32Array(1));
          const two = crypto.getRandomValues(new Uint32Array(2));
          return { one: one[0]!, again: again[0]!, twoIsArray: two instanceof Uint32Array, two: [...two] };
        });
        return { devSeed: seed, draws };
      } finally {
        await dev.close();
      }
    };
    const pinned = await readDraws(PINNED_2D_LOOKBACK_SEED);
    expect(pinned.draws.one, 'the pinned single draw returns the seed').toBe(PINNED_2D_LOOKBACK_SEED);
    expect(pinned.draws.again, 'a later single draw stays pinned').toBe(PINNED_2D_LOOKBACK_SEED);
    expect(pinned.draws.twoIsArray, 'a two-entry draw returns a Uint32Array').toBe(true);
    expect(
      pinned.draws.two.every((v) => v === PINNED_2D_LOOKBACK_SEED),
      'a two-entry draw is not pinned (the real generator is kept)',
    ).toBe(false);
    const otherSeed = PINNED_2D_LOOKBACK_SEED + 5;
    const other = await readDraws(otherSeed);
    expect(other.draws.one, 'the pin follows the seed option, not a constant').toBe(otherSeed);
  }, 120000);
});
