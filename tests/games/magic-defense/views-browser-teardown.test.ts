import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import * as browserTeardown from './browser-teardown.js';

type CleanupOperations = import('./browser-teardown.js').CleanupOperations;
type CleanupResult = import('./browser-teardown.js').CleanupResult;
type CleanupSnapshot = import('./browser-teardown.js').CleanupSnapshot;
type CleanupVerification = import('./browser-teardown.js').CleanupVerification;

const runCleanup = (
  browserTeardown as unknown as {
    runCleanup: (operations: CleanupOperations) => Promise<CleanupResult>;
  }
).runCleanup;

const TEST_DIR = join(process.cwd(), 'tests/games/magic-defense');
const HELPER = './browser-teardown.js';
const REQUIRED_IMPORTS = ['trackPage', 'prepareBrowserTeardown', 'closePage', 'closeTrackedPages'];

function sourceOf(name: string): ts.SourceFile {
  const path = join(TEST_DIR, name);
  return ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
}

function importsFrom(source: ts.SourceFile, moduleName: string): Set<string> {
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

function callsNamed(source: ts.SourceFile, name: string): ts.CallExpression[] {
  const calls: ts.CallExpression[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name) {
      calls.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return calls;
}

function propertyCalls(source: ts.SourceFile, property: string): ts.CallExpression[] {
  const calls: ts.CallExpression[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === property
    ) {
      calls.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return calls;
}

function wrappedInTrackPage(call: ts.CallExpression): boolean {
  let node: ts.Node = call;
  while (ts.isAwaitExpression(node.parent) || ts.isParenthesizedExpression(node.parent)) {
    node = node.parent;
  }
  return (
    ts.isCallExpression(node.parent) &&
    ts.isIdentifier(node.parent.expression) &&
    node.parent.expression.text === 'trackPage'
  );
}

function directPageCloses(source: ts.SourceFile): string[] {
  return propertyCalls(source, 'close')
    .filter((call) => {
      if (!ts.isPropertyAccessExpression(call.expression)) return false;
      return /page/iu.test(call.expression.expression.getText(source));
    })
    .map((call) => call.getText(source));
}

function hasStringLiteral(source: ts.SourceFile, value: string): boolean {
  let found = false;
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteral(node) && node.text === value) found = true;
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function browserRailFiles(): string[] {
  return readdirSync(TEST_DIR)
    .filter((name) => name.startsWith('views-rail-') && name.endsWith('.test.ts'))
    .filter((name) => importsFrom(sourceOf(name), 'playwright').size > 0)
    .sort();
}

describe('views-rail browser teardown contract', () => {
  it('covers every Playwright rail test without a vacuous file list', () => {
    expect(browserRailFiles().length, 'labeled Playwright rail file count').toBeGreaterThanOrEqual(4);
  });

  for (const name of browserRailFiles()) {
    it(`${name} destroys the mounted game before page close`, () => {
      const source = sourceOf(name);
      const imported = importsFrom(source, HELPER);
      const missingImports = REQUIRED_IMPORTS.filter((required) => !imported.has(required));
      const newPages = propertyCalls(source, 'newPage');
      const untrackedPages = newPages.filter((call) => !wrappedInTrackPage(call));
      const missingCalls = ['prepareBrowserTeardown', 'closeTrackedPages'].filter(
        (required) => callsNamed(source, required).length === 0,
      );
      expect(
        {
          missingImports,
          untrackedPages: untrackedPages.map((call) => call.getText(source)),
          directPageCloses: directPageCloses(source),
          missingCalls,
        },
        `${name}: explicit supported teardown contract`,
      ).toEqual({ missingImports: [], untrackedPages: [], directPageCloses: [], missingCalls: [] });
    });
  }

  it('the shared helper unmounts, pauses the shared stage, and closes pages after each case', () => {
    const source = sourceOf('browser-teardown.ts');
    expect(importsFrom(source, 'vitest').has('afterEach'), 'helper imports afterEach').toBe(true);
    expect(callsNamed(source, 'afterEach').length, 'helper registers afterEach').toBe(1);
    expect(propertyCalls(source, 'go').length, 'helper uses supported host navigation').toBeGreaterThan(0);
    expect(propertyCalls(source, 'pause').length, 'helper stops the shared stage').toBeGreaterThan(0);
    expect(propertyCalls(source, 'close').length, 'helper closes the page').toBeGreaterThan(0);
    expect(hasStringLiteral(source, 'select'), 'helper navigates out of the mounted game').toBe(true);
  });
});

function cleanupOperations(events: string[], overrides: Partial<CleanupOperations> = {}): CleanupOperations {
  return {
    inspect: async (): Promise<CleanupSnapshot> => {
      events.push('inspect');
      return { mounted: true, renderer: 'three', hasGo: true, hasStage: true };
    },
    unmount: async (): Promise<void> => {
      events.push('unmount');
    },
    pauseStage: async (): Promise<void> => {
      events.push('pause');
    },
    verify: async (): Promise<CleanupVerification> => {
      events.push('verify');
      return {
        rendererStopped: true,
        gameUnmounted: true,
        hooksRemoved: true,
        stagePaused: true,
        phaserDestroyed: true,
      };
    },
    close: async (): Promise<void> => {
      events.push('close');
    },
    ...overrides,
  };
}

describe('browser cleanup execution', () => {
  it('runs inspect, unmount, stage pause, verification, and close in order', async () => {
    expect(typeof runCleanup, 'structured cleanup runner exists').toBe('function');
    const events: string[] = [];
    const result = await runCleanup(cleanupOperations(events));
    expect(events, 'labeled cleanup order').toEqual(['inspect', 'unmount', 'pause', 'verify', 'close']);
    expect(result.status, 'cleanup status').toBe('cleaned');
    expect(result.failures, 'cleanup failures').toEqual([]);
  });

  it('reports an unmount failure and still pauses, verifies, and closes', async () => {
    const events: string[] = [];
    const result = await runCleanup(
      cleanupOperations(events, {
        unmount: async (): Promise<void> => {
          events.push('unmount');
          throw new Error('host unmount failed');
        },
      }),
    );
    expect(events, 'cleanup continues after unmount failure').toEqual([
      'inspect',
      'unmount',
      'pause',
      'verify',
      'close',
    ]);
    expect(result.status, 'failed cleanup status').toBe('failed');
    expect(result.failures, 'labeled unmount failure').toContainEqual({
      step: 'unmount',
      message: 'host unmount failed',
    });
  });

  it('reports pause and Phaser destroy verification failures', async () => {
    const events: string[] = [];
    const result = await runCleanup(
      cleanupOperations(events, {
        inspect: async (): Promise<CleanupSnapshot> => {
          events.push('inspect');
          return { mounted: true, renderer: 'phaser', hasGo: true, hasStage: true };
        },
        pauseStage: async (): Promise<void> => {
          events.push('pause');
          throw new Error('stage pause failed');
        },
        verify: async (): Promise<CleanupVerification> => {
          events.push('verify');
          return {
            rendererStopped: true,
            gameUnmounted: true,
            hooksRemoved: true,
            stagePaused: false,
            phaserDestroyed: false,
          };
        },
      }),
    );
    expect(result.status, 'failed cleanup status').toBe('failed');
    expect(
      result.failures.map((failure) => failure.step),
      'labeled failure steps',
    ).toEqual(['pause', 'stage_not_paused', 'phaser_not_destroyed']);
    expect(events[events.length - 1], 'page close remains last').toBe('close');
  });

  it('distinguishes a page that was never mounted from a cleanup failure', async () => {
    const events: string[] = [];
    const result = await runCleanup(
      cleanupOperations(events, {
        inspect: async (): Promise<CleanupSnapshot> => {
          events.push('inspect');
          return { mounted: false, renderer: null, hasGo: false, hasStage: false };
        },
      }),
    );
    expect(events, 'unmounted page skips game teardown').toEqual(['inspect', 'close']);
    expect(result.status, 'explicit pre-init status').toBe('not_mounted_before_init');
    expect(result.failures, 'pre-init failures').toEqual([]);
  });

  it('reports missing supported unmount and stage APIs instead of passing silently', async () => {
    const events: string[] = [];
    const result = await runCleanup(
      cleanupOperations(events, {
        inspect: async (): Promise<CleanupSnapshot> => {
          events.push('inspect');
          return { mounted: true, renderer: 'three', hasGo: false, hasStage: false };
        },
      }),
    );
    expect(events, 'missing APIs skip only the unavailable steps').toEqual(['inspect', 'verify', 'close']);
    expect(result.status, 'failed cleanup status').toBe('failed');
    expect(
      result.failures.map((failure) => failure.step),
      'labeled missing API failures',
    ).toContain('go_missing');
    expect(
      result.failures.map((failure) => failure.step),
      'labeled missing API failures',
    ).toContain('stage_missing');
  });

  it('closes after inspection failure and reports a close failure', async () => {
    const events: string[] = [];
    const inspected = await runCleanup(
      cleanupOperations(events, {
        inspect: async (): Promise<CleanupSnapshot> => {
          events.push('inspect');
          throw new Error('inspection failed');
        },
      }),
    );
    expect(events, 'inspection failure still closes').toEqual(['inspect', 'close']);
    expect(inspected.failures, 'inspection failure is reported').toContainEqual({
      step: 'inspect',
      message: 'inspection failed',
    });

    const closed = await runCleanup(
      cleanupOperations([], {
        close: async (): Promise<void> => {
          throw new Error('close failed');
        },
      }),
    );
    expect(closed.status, 'close failure status').toBe('failed');
    expect(closed.failures, 'close failure is reported').toContainEqual({
      step: 'close',
      message: 'close failed',
    });
  });
});
