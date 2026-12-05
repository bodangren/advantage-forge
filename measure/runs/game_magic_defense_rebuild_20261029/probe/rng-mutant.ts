/**
 * Review A probe: a mutant of the seeded RNG for the Magic Defense Phase 1 audit.
 *
 * `shuffle` makes the same random draws as the base RNG but returns a list of numbers in
 * ascending order. The only list of numbers that the Magic Defense core shuffles is the castle
 * order (`castleOrder` in core/sim.ts). With this mutant the castle order is [0, 1, 2] for every
 * seed, so the castle that takes the place of a fallen castle no longer comes from a seeded order.
 *
 * The probe answers one question: does any committed test detect the loss of the seeded order?
 */
export * from '../../../../src/apk3d/sim/index.js';
import { createRng as baseCreateRng } from '../../../../src/apk3d/sim/rng.js';
import type { Rng } from '../../../../src/apk3d/sim/rng.js';

export function createRng(seed: number): Rng {
  const rng = baseCreateRng(seed);
  return {
    ...rng,
    shuffle: <T>(items: readonly T[]): T[] => {
      const out = rng.shuffle(items);
      const allNumbers = items.length > 0 && items.every((i) => typeof i === 'number');
      if (!allNumbers) return out;
      if (process.env.MD_PROBE_CONTROL === '1') return [];
      return [...out].sort((a, b) => Number(a) - Number(b));
    },
  };
}
