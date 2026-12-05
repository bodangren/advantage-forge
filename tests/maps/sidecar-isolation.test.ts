/**
 * Red fix 1 (A-F1 = C-F7): sidecar isolation for all five seeded generators.
 *
 * A generator returns a pure deterministic result: mutating a returned sidecar
 * (entry, exit, focal, bounds) must not change a later `generate` of the same
 * seed. At HEAD the five generators return shared module-level objects, so the
 * mutated cases below fail for the product reason. A pristine consecutive-call
 * control passes, so the failure names the shared reference.
 */
import { describe, expect, it } from 'vitest';
import { generateSeeded } from '../../scripts/lib/seeded-map.mjs';
import { generate as generateLabyrinth } from '../../scripts/design-labyrinth-seeded.mjs';
import { generate as generateVillage } from '../../scripts/design-village-seeded.mjs';
import { generate as generateGrove } from '../../scripts/design-grove-seeded.mjs';
import { generate as generateCave } from '../../scripts/design-cave-seeded.mjs';
import { generate as generateTavern } from '../../scripts/design-tavern-seeded.mjs';

interface TestSidecar {
  entry: { x: number; z: number };
  exit: { x: number; z: number };
  focal: { x: number; z: number }[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  path: { x: number; z: number }[];
  seed: number;
}

type Generate = (seed: number) => { map: unknown[]; sidecar: TestSidecar };

const GENERATORS: Record<string, Generate> = {
  dungeon: generateLabyrinth as Generate,
  village: generateVillage as Generate,
  forest: generateGrove as Generate,
  cave: generateCave as Generate,
  tavern: generateTavern as Generate,
};

function snapshot(sidecar: TestSidecar): TestSidecar {
  return JSON.parse(JSON.stringify(sidecar));
}

describe('sidecar isolation', () => {
  it('A-F1 control: two pristine generate(1) calls give the same sidecar', () => {
    for (const [type, generate] of Object.entries(GENERATORS)) {
      const first = generate(1).sidecar;
      const second = generate(1).sidecar;
      expect(second, `pristine repeat for ${type}`).toEqual(first);
    }
  });

  it.each(Object.keys(GENERATORS))(
    'A-F1: mutating generate(1).sidecar does not change the next %s generate(1)',
    (type) => {
      const generate = GENERATORS[type]!;
      const pristine = snapshot(generate(1).sidecar);
      const mutated = generate(1).sidecar;
      try {
        mutated.entry.x = 999;
        mutated.exit.x = 999;
        mutated.focal[0]!.x = 999;
        mutated.bounds.minX = 999;
        const again = generate(1).sidecar;
        expect(again, `isolated sidecar for ${type}`).toEqual(pristine);
      } finally {
        mutated.entry.x = pristine.entry.x;
        mutated.exit.x = pristine.exit.x;
        mutated.focal[0]!.x = pristine.focal[0]!.x;
        mutated.bounds.minX = pristine.bounds.minX;
      }
    },
  );
});


it('A-F1 adversarial: a generated path shares neither the array nor its cells with the build result', () => {
  const source = {
    map: [{ asset: 'stone-floor', at: [0, 0, 0] as [number, number, number] }],
    sidecar: {
      seed: 1, bounds: { minX: -2, maxX: 4, minZ: -2, maxZ: 2 },
      entry: { x: 0, z: 0 }, exit: { x: 1, z: 0 }, focal: [{ x: 0, z: 0 }],
      path: [{ x: 0, z: 0 }, { x: 1, z: 0 }],
    },
  };
  const pristine = snapshot(source.sidecar);
  const first = generateSeeded(1, () => source);
  first.sidecar.path[0]!.x = 9;
  first.sidecar.path.push({ x: 9, z: 9 });
  expect(source.sidecar).toEqual(pristine);
  expect(generateSeeded(1, () => source).sidecar).toEqual(pristine);
});
