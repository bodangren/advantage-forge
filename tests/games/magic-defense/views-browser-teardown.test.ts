import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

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
