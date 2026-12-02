/**
 * The QC hooks and the QC player of Paladin's Twin Soul (row V13).
 *
 * The 3D and 2D hooks play through the player; `dispatch` plays through and
 * ignores `null` without a `TypeError`; `busy()` is true during the event play.
 * `scripts/apk3d-shot.ts` holds a 3D player and a 2D player for this game. The QC
 * run in 3D and in 2D ends with `diagnostics none` and `errors none` and a shot
 * count above 0 (the Green gate runs that command; this file pins the wiring).
 *
 * The Red contract names (Green owns the final code):
 * - `scripts/apk3d-shot.ts` holds `playPaladinsTwinSoul` and registers
 *   `'paladins-twin-soul'` in both `BOTS` (3D) and `BOTS_2D` (2D).
 * - The player throws when the wrong strike did not happen and when the captor
 *   strike did not happen. The two guards name the wrong strike and the captor.
 * - The 3D hook lives on `window.__apk3dGame.test` and the 2D hook on
 *   `window.__apk3dView2d`. Both carry `state()`, `dispatch()`, `busy()`, and
 *   `scene()`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SHOT_PATH = join(process.cwd(), 'scripts', 'apk3d-shot.ts');
const SCENE_PATH = '../../../src/games/paladins-twin-soul/view/scene.js';
const SCENE2D_PATH = '../../../src/games/paladins-twin-soul/view2d/scene2d.js';

const GAME_ID = 'paladins-twin-soul';
const PLAYER = 'playPaladinsTwinSoul';

/** The text of one `const NAME = { ... };` block of the QC script. */
function blockOf(text: string, name: string): string {
  const start = text.indexOf(`const ${name}:`);
  if (start < 0) return '';
  const open = text.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    if (text[index] === '{') depth += 1;
    if (text[index] === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(open, index + 1);
    }
  }
  return '';
}

/** The body of one `async function name(...)` of the QC script. */
function functionOf(text: string, name: string): string {
  const start = text.indexOf(`function ${name}(`);
  if (start < 0) return '';
  const open = text.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    if (text[index] === '{') depth += 1;
    if (text[index] === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(open, index + 1);
    }
  }
  return '';
}

describe('V13: the hooks and the QC player', () => {
  it('the QC script holds a player for this game', () => {
    const text = readFileSync(SHOT_PATH, 'utf8');
    expect(text.length, 'labeled QC script size').toBeGreaterThan(0);
    expect(text, `labeled QC player ${PLAYER}`).toContain(PLAYER);
  });

  it('the QC script registers the game in the 3D player table', () => {
    const text = readFileSync(SHOT_PATH, 'utf8');
    const bots = blockOf(text, 'BOTS');
    expect(bots.length, 'labeled BOTS table size').toBeGreaterThan(0);
    expect(bots, `labeled ${GAME_ID} in the 3D player table`).toContain(`'${GAME_ID}'`);
    expect(bots, `labeled ${PLAYER} in the 3D player table`).toContain(PLAYER);
  });

  it('the QC script registers the game in the 2D player table', () => {
    const text = readFileSync(SHOT_PATH, 'utf8');
    const bots2d = blockOf(text, 'BOTS_2D');
    expect(bots2d.length, 'labeled BOTS_2D table size').toBeGreaterThan(0);
    expect(bots2d, `labeled ${GAME_ID} in the 2D player table`).toContain(`'${GAME_ID}'`);
    expect(bots2d, `labeled ${PLAYER} in the 2D player table`).toContain(PLAYER);
  });

  it('the player throws when the wrong strike or the captor strike did not happen', () => {
    const text = readFileSync(SHOT_PATH, 'utf8');
    const body = functionOf(text, PLAYER);
    expect(body.length, `labeled ${PLAYER} body size`).toBeGreaterThan(0);
    const guards = body.match(/throw new Error\(/g) ?? [];
    expect(guards.length, 'labeled QC guard count').toBeGreaterThanOrEqual(2);
    expect(body, 'labeled QC player names the wrong strike').toMatch(/wrong|decoy|miss/i);
    expect(body, 'labeled QC player names the captor strike').toMatch(/captor|target/i);
  });

  it('the 3D scene module exists for the player', async () => {
    const path = SCENE_PATH;
    const mod = (await import(path).catch(() => null)) as { buildScene?: unknown } | null;
    expect(mod, 'view/scene.ts exists').not.toBeNull();
    expect(typeof mod?.buildScene, 'labeled buildScene is a function').toBe('function');
  });

  it('the 2D scene module exists for the player', async () => {
    const path = SCENE2D_PATH;
    const mod = (await import(path).catch(() => null)) as { SCENE_LAYOUT?: unknown } | null;
    expect(mod, 'view2d/scene2d.ts exists').not.toBeNull();
    expect(mod?.SCENE_LAYOUT, 'labeled 2D scene reads SCENE_LAYOUT').toBeDefined();
  });
});
