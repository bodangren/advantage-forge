/**
 * Red r3 probe control: the same alias pattern as `probe/vitest-victory.config.ts`, but it points
 * at the real core. The suite must pass with this config, so the failures of the probe come from
 * the mutant copy and not from the alias.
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
        replacement: resolve(repo, 'src/games/magic-defense/core/index.ts'),
      },
    ],
  },
  test: {
    include: ['tests/games/magic-defense/**/*.test.ts'],
  },
});
