/**
 * Review A probe: a Vitest config that runs the committed Magic Defense tests against a mutant of
 * the seeded RNG. The config lives outside `tests/`, so the committed suite stays unchanged.
 *
 * The alias replaces the `src/apk3d/sim/index.js` module with `rng-mutant.ts`. The pattern matches
 * the three-level-up specifiers of the core and of the tests. It does not match the four-level-up
 * specifier of the mutant itself, so the mutant does not alias itself.
 */
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../../..');

export default defineConfig({
  root: repo,
  resolve: {
    alias: [
      {
        find: /^\.\.\/\.\.\/\.\.\/(?:src\/)?apk3d\/sim\/index\.js$/,
        replacement: resolve(here, 'rng-mutant.ts'),
      },
    ],
  },
  test: {
    include: ['tests/games/magic-defense/**/*.test.ts'],
  },
});
