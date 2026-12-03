import { expect, it } from 'vitest';
import config from '../../vitest.config.js';

it('H1: the default config retains the exclusions for browser tests and generated files', () => {
  // The current include glob already omits bench and out. A file list alone
  // therefore cannot detect the removal of either exclusion.
  expect(config.test?.exclude).toEqual(expect.arrayContaining([
    'node_modules/**',
    'bench/**',
    'out/**',
    '**/*.browser.test.ts',
  ]));
});
