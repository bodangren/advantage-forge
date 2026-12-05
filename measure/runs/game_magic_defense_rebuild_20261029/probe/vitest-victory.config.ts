/**
 * Red r3 probe: a Vitest config that runs the committed Magic Defense tests against a mutant of
 * the core. The mutant copy never ends the run: the phase stays `playing` and the card stays
 * open. The config lives outside `tests/`, so the committed suite stays unchanged.
 *
 * The alias replaces the `src/games/magic-defense/core/index.js` module with the probe barrel
 * `index-mutant-never-ends.ts`. The pattern matches the three-level-up specifiers of the tests
 * and of the helpers. It does not match the four-level-up specifier of the mutant itself, so the
 * mutant does not alias itself.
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
        find: /^\.\.\/\.\.\/\.\.\/src\/games\/magic-defense\/core\/index\.js$/,
        replacement: resolve(here, 'index-mutant-never-ends.ts'),
      },
    ],
  },
  test: {
    include: ['tests/games/magic-defense/**/*.test.ts'],
  },
});
