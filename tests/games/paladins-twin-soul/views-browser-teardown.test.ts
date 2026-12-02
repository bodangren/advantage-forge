/**
 * The teardown contract of Paladin's Twin Soul (row V15, unit, no browser).
 *
 * The helper runs inspect, unmount, pause, verify, and close in that order,
 * reports every failed step, and fails on a missing stage. A source scan of
 * each `*.browser.test.ts` file proves rules 1 to 7 and 9 of test-strategy.md
 * section 15: the file mounts through the harness, tracks every page, sweeps
 * survivors in `afterEach`, closes everything in `afterAll`, and has no
 * unbounded wait. This file passes at Red by construction; it catches P2-M24
 * (a helper that skips the pause breaks the order test below).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { runCleanup, type CleanupOperations } from './browser-teardown.js';

const TEST_DIR = join(process.cwd(), 'tests/games/paladins-twin-soul');
const HARNESS = './browser-harness.js';

function sourceOf(name: string): ts.SourceFile {
  return ts.createSourceFile(
    join(TEST_DIR, name),
    readFileSync(join(TEST_DIR, name), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
}

function namedImports(source: ts.SourceFile, moduleName: string): Set<string> {
  const names = new Set<string>();
  for (const statement of source.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== moduleName
    ) {
      continue;
    }
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) names.add(element.name.text);
  }
  return names;
}

function browserFiles(): string[] {
  return readdirSync(TEST_DIR)
    .filter((name) => name.endsWith('.browser.test.ts'))
    .sort();
}

function stubOperations(order: string[], overrides: Partial<CleanupOperations> = {}): CleanupOperations {
  return {
    inspect: async () => {
      order.push('inspect');
      return { mounted: true, renderer: 'three', hasGo: true, hasStage: true };
    },
    unmount: async () => {
      order.push('unmount');
    },
    pauseStage: async () => {
      order.push('pause');
    },
    verify: async () => {
      order.push('verify');
      return {
        rendererStopped: true,
        gameUnmounted: true,
        hooksRemoved: true,
        stagePaused: true,
        phaserDestroyed: true,
      };
    },
    close: async () => {
      order.push('close');
    },
    ...overrides,
  };
}

describe('V15: the helper runs the full teardown in order', () => {
  it('inspect, unmount, pause, verify, and close run in that order', async () => {
    const order: string[] = [];
    const result = await runCleanup(stubOperations(order));
    expect(order, 'labeled teardown step order').toEqual(['inspect', 'unmount', 'pause', 'verify', 'close']);
    expect(result.status, 'labeled clean teardown status').toBe('cleaned');
    expect(result.failures, 'labeled clean teardown failures').toEqual([]);
  });

  it('every failed step is reported and fails the cleanup', async () => {
    const order: string[] = [];
    const result = await runCleanup(
      stubOperations(order, {
        pauseStage: async () => {
          order.push('pause');
          throw new Error('stage refused to pause');
        },
      }),
    );
    expect(result.status, 'labeled failed teardown status').toBe('failed');
    expect(
      result.failures.map((failure) => failure.step),
      'labeled reported failed steps',
    ).toContain('pause');
  });

  it('a missing stage fails with a stage report', async () => {
    const order: string[] = [];
    const result = await runCleanup(
      stubOperations(order, {
        inspect: async () => {
          order.push('inspect');
          return { mounted: true, renderer: 'three', hasGo: true, hasStage: false };
        },
      }),
    );
    expect(result.status, 'labeled missing-stage status').toBe('failed');
    expect(
      result.failures.map((failure) => failure.step),
      'labeled missing-stage report',
    ).toContain('stage_missing');
    expect(order, 'labeled pause skipped without a stage').not.toContain('pause');
  });

  it('an unmounted page closes without teardown steps', async () => {
    const order: string[] = [];
    const result = await runCleanup(
      stubOperations(order, {
        inspect: async () => {
          order.push('inspect');
          return { mounted: false, renderer: null, hasGo: false, hasStage: false };
        },
      }),
    );
    expect(result.status, 'labeled unmounted status').toBe('not_mounted_before_init');
    expect(order, 'labeled unmounted step order').toEqual(['inspect', 'close']);
  });
});

describe('V15: every browser file follows the browser rules', () => {
  it('covers every browser file without a vacuous file list', () => {
    expect(browserFiles().length, 'labeled Playwright browser file count').toBe(14);
  });

  for (const name of browserFiles()) {
    it(`${name} mounts only through the harness and tracks every page`, () => {
      const source = sourceOf(name);
      const imported = namedImports(source, HARNESS);
      for (const required of ['mountPaladin', 'closeHarness']) {
        expect([...imported].join(','), `labeled harness import of ${required} in ${name}`).toContain(
          required,
        );
      }
      const teardownImported = namedImports(source, './browser-teardown.js');
      expect([...teardownImported].join(','), `labeled teardown import in ${name}`).toContain(
        'closeTrackedPages',
      );
      const text = readFileSync(join(TEST_DIR, name), 'utf8');
      for (const banned of ['newPage(', 'chromium.launch', 'createServer(']) {
        expect(text.includes(banned), `labeled banned direct launch ${banned} in ${name}`).toBe(false);
      }
    });

    it(`${name} sweeps survivors and closes everything`, () => {
      const text = readFileSync(join(TEST_DIR, name), 'utf8');
      expect(text.includes('afterEach('), `labeled afterEach sweep in ${name}`).toBe(true);
      expect(text.includes('afterAll('), `labeled afterAll in ${name}`).toBe(true);
      expect(text.includes('closeHarness('), `labeled closeHarness in ${name}`).toBe(true);
    });

    it(`${name} has bounded waits and a fixed seed`, () => {
      const text = readFileSync(join(TEST_DIR, name), 'utf8');
      expect(text.includes('while ('), `labeled unbounded while loop in ${name}`).toBe(false);
      expect(text.includes('expect.poll'), `labeled bounded expect.poll waits in ${name}`).toBe(true);
      for (const match of text.matchAll(/waitForTimeout\((\d+)\)/g)) {
        expect(Number(match[1]), `labeled fixed sleep bound in ${name}`).toBeLessThanOrEqual(2000);
      }
      expect(text.includes('seed') || text.includes('pip-is-brave'), `labeled fixed seed in ${name}`).toBe(
        true,
      );
    });
  }

  it('the harness itself tears down through the helper', () => {
    const source = sourceOf('browser-harness.ts');
    const imported = namedImports(source, './browser-teardown.js');
    for (const required of ['trackPage', 'prepareBrowserTeardown', 'closeTrackedPages']) {
      expect([...imported].join(','), `labeled helper import of ${required}`).toContain(required);
    }
  });
});
