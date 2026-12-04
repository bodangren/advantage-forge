/**
 * Review A probe: a Vitest config that runs the committed Paladin's Twin Soul tests against a
 * mutant of the rules core. The config lives outside `tests/`, so the committed suite stays
 * unchanged.
 *
 * The alias replaces `src/games/paladins-twin-soul/core/index.js` with `index-mutant.ts`, which
 * re-exports the real core and the M9 simulation copy. The pattern matches the three-level-up
 * specifiers of the tests and of `helpers.ts`. It does not match the four-level-up specifiers of
 * the probe copies, so the copies do not alias themselves.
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
        find: /^(?:\.\.\/){3}src\/games\/paladins-twin-soul\/core\/index\.js$/,
        replacement: resolve(here, 'index-mutant.ts'),
      },
    ],
  },
  test: {
    include: ['tests/games/paladins-twin-soul/**/*.test.ts'],
    exclude: ['node_modules/**', 'bench/**', 'out/**'],
  },
});
