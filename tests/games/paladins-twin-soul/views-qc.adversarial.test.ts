/**
 * Adversarial pins for Paladin's Twin Soul Phase 2 (mutations P2-M11, P2-M26, P2-M27).
 *
 * Each pin below kills one mutation of test-strategy.md section 17 that no mapped row
 * turned red. The pins read the shipped code, not a copy of it:
 *
 * - P2-M11: `computeLayout` ignores the text scale. The mapped row V4 checks the HUD
 *   cap with `<=`, so a layout that never grows the HUD band at 150 percent passes.
 *   The pin here requires the HUD band to grow with the text scale.
 * - P2-M26: the QC player logs the wrong strike and never sends it. The mapped row
 *   V13 scans the player body for two `throw new Error` calls and for the words
 *   `wrong` and `captor`; a player that only logs the wrong strike passes. The pin
 *   here counts the strike commands the player sends.
 * - P2-M27: `dispatch(null)` throws a `TypeError`. The mapped row V13 file does not
 *   call `dispatch`; the pin here runs the shipped dispatch body with a null command,
 *   a missing command, and a wrong command, and with a real strike.
 *
 * Every message is labeled. The dispatch pin transpiles the shipped source of the
 * dispatch body with the TypeScript compiler, so it proves the behaviour of the code
 * that ships, not the behaviour of a copy.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { computeLayout } from '../../../src/games/paladins-twin-soul/view/layout.js';
import { CARD_MAX_SHARE, HUD_MAX_PX, HUD_MAX_PX_AT_150 } from './layout-spec.js';

const ROOT = process.cwd();
const VIEW_3D = join(ROOT, 'src/games/paladins-twin-soul/view/game.ts');
const VIEW_2D = join(ROOT, 'src/games/paladins-twin-soul/view2d/game.ts');
const QC_SCRIPT = join(ROOT, 'scripts/apk3d-shot.ts');

function sourceOf(path: string): ts.SourceFile {
  return ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
}

/** The name of a property, whether it is written as an identifier or as a string. */
function propertyName(node: ts.PropertyAssignment): string {
  const name = node.name;
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) return name.text;
  return '';
}

/** The `dispatch` arrow function of a view file. */
function dispatchOf(source: ts.SourceFile): ts.ArrowFunction | undefined {
  let found: ts.ArrowFunction | undefined;
  const visit = (node: ts.Node): void => {
    if (
      !found &&
      ts.isPropertyAssignment(node) &&
      propertyName(node) === 'dispatch' &&
      ts.isArrowFunction(node.initializer)
    ) {
      found = node.initializer;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/**
 * The shipped dispatch body as a callable function. The body is transpiled, so the
 * type annotations of the source do not change it, and `blocked` and `pick` are the
 * two names the body reads from its closure.
 */
function callableDispatch(source: ts.SourceFile, picked: string[]): ((command: unknown) => void) | undefined {
  const fn = dispatchOf(source);
  if (!fn) return undefined;
  const js = ts.transpileModule(`const __dispatch = (${fn.getText(source)});`, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None },
  }).outputText;
  const factory = new Function('blocked', 'pick', `${js}\nreturn __dispatch;`) as (
    blocked: boolean,
    pick: (id: string) => void,
  ) => (command: unknown) => void;
  return factory(false, (id: string) => picked.push(id));
}

/** Every strike command the QC player sends, with the shade expression of each. */
function strikeDispatches(source: ts.SourceFile): string[] {
  let fn: ts.FunctionDeclaration | undefined;
  const find = (node: ts.Node): void => {
    if (!fn && ts.isFunctionDeclaration(node) && node.name?.text === 'playPaladinsTwinSoul') {
      fn = node;
    }
    ts.forEachChild(node, find);
  };
  find(source);
  const out: string[] = [];
  if (!fn) return out;
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'dispatch'
    ) {
      const arg = node.arguments[0];
      if (arg && ts.isObjectLiteralExpression(arg)) {
        let type: string | undefined;
        let shade: string | undefined;
        for (const property of arg.properties) {
          if (!ts.isPropertyAssignment(property)) continue;
          const name = propertyName(property);
          if (name === 'type' && ts.isStringLiteralLike(property.initializer)) {
            type = property.initializer.text;
          }
          if (name === 'shade') shade = property.initializer.getText(source);
        }
        if (type === 'strike' && shade !== undefined) out.push(shade);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(fn);
  return out;
}

describe('ADV P2-M11: the layout answers the text scale', () => {
  it('the HUD band grows at 150 percent and the card cap follows', () => {
    const at100 = computeLayout({ width: 390, height: 844, textScale: 100, cardHeight: 120 });
    const at150 = computeLayout({ width: 390, height: 844, textScale: 150, cardHeight: 180 });
    expect(at100.kind, 'labeled 390x844 plays at 100 percent').toBe('play');
    expect(at150.kind, 'labeled 390x844 plays at 150 percent').toBe('play');
    if (at100.kind !== 'play' || at150.kind !== 'play') return;
    expect(
      at100.hud.height,
      'labeled HUD height at 100 percent is at most the 100 percent cap',
    ).toBeLessThanOrEqual(HUD_MAX_PX);
    expect(
      at150.hud.height,
      'labeled HUD height at 150 percent is at most the 150 percent cap',
    ).toBeLessThanOrEqual(HUD_MAX_PX_AT_150);
    expect(at150.hud.height, 'labeled HUD band grows with the text scale').toBeGreaterThan(at100.hud.height);
    const play100 = 844 - at100.hud.height;
    const play150 = 844 - at150.hud.height;
    expect(Math.floor(play150 * CARD_MAX_SHARE), 'labeled card cap changes with the text scale').not.toBe(
      Math.floor(play100 * CARD_MAX_SHARE),
    );
  });

  it('the HUD band grows at every playable size of the matrix', () => {
    for (const size of [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
      { width: 1280, height: 720 },
    ]) {
      const label = `case=${size.width}x${size.height}`;
      const at100 = computeLayout({ ...size, textScale: 100, cardHeight: 120 });
      const at150 = computeLayout({ ...size, textScale: 150, cardHeight: 180 });
      if (at100.kind !== 'play' || at150.kind !== 'play') continue;
      expect(at150.hud.height, `labeled HUD band grows with the text scale at ${label}`).toBeGreaterThan(
        at100.hud.height,
      );
    }
  });
});

describe('ADV P2-M26: the QC player sends its strikes', () => {
  it('the player sends a strike for the wrong shade and one for the captor', () => {
    const source = sourceOf(QC_SCRIPT);
    const strikes = strikeDispatches(source);
    expect(strikes.length, 'labeled QC strike command count').toBeGreaterThanOrEqual(2);
    expect(
      new Set(strikes).size,
      'labeled QC strike commands name two different shades',
    ).toBeGreaterThanOrEqual(2);
  });
});

describe('ADV P2-M27: dispatch rejects a missing command without a TypeError', () => {
  for (const [name, path] of [
    ['3D', VIEW_3D],
    ['2D', VIEW_2D],
  ] as const) {
    it(`the ${name} dispatch survives null, undefined, and a wrong command`, () => {
      const source = sourceOf(path);
      const picked: string[] = [];
      const dispatch = callableDispatch(source, picked);
      expect(dispatch, `labeled ${name} dispatch exists`).toBeDefined();
      if (!dispatch) return;
      for (const [label, command] of [
        ['null', null],
        ['undefined', undefined],
        ['a number', 42],
        ['a string', 'strike'],
      ] as const) {
        let thrown = '';
        try {
          dispatch(command);
        } catch (error) {
          thrown = error instanceof Error ? error.message : String(error);
        }
        expect(thrown, `labeled ${name} dispatch(${label}) throws no TypeError`).toBe('');
      }
      expect(picked.length, `labeled ${name} dispatch plays no command for a bad command`).toBe(0);
      dispatch({ type: 'strike', shade: 'w1s1' });
      expect(picked, `labeled ${name} dispatch plays a valid strike`).toEqual(['w1s1']);
    });
  }
});
