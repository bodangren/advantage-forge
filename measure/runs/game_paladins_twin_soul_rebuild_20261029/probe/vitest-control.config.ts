/**
 * Control for the Review A probe of the Paladin's Twin Soul core. It runs the same committed
 * tests with the same alias pattern, but the target is the real core index. A green result here
 * shows that the failures of `vitest.config.ts` come from the M9 copy and not from the tests.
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
        replacement: resolve(repo, 'src/games/paladins-twin-soul/core/index.ts'),
      },
    ],
  },
  test: {
    include: ['tests/games/paladins-twin-soul/**/*.test.ts'],
    exclude: ['node_modules/**', 'bench/**', 'out/**'],
  },
});
