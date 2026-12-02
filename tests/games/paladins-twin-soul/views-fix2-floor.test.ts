/**
 * Review fix round 2 pin (Red): the paladin stands on the rendered chapel
 * floor surface (Review A F9 = Review C F3).
 *
 * Each row below fails at Red with an `AssertionError` for the intended
 * product reason, or records the amendment contract that the browser floor
 * case in `views-fix1-capacity-3d.browser.test.ts` checks live. No suite
 * fails to load and no `TypeError` occurs. Green fixes the implementation
 * next; Green never edits this file.
 *
 * Spec amendment (plan.md, Reviews A and C round 2): `FLOOR_SURFACE_Y` in
 * `layout-spec.ts`. The floor tile tops are flush at TOP 0.08
 * (`assets/floor.ts`) and the chapel lays each tile at scale 2 at y = 0
 * (`src/games/paladins-twin-soul/view/scene.ts`), so the visible walking
 * surface is 0.08 x 2 = 0.16 m, not y = 0.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FLOOR_SURFACE_Y, FLOOR_TOL_M } from './layout-spec.js';

const FLOOR_ASSET = join(process.cwd(), 'assets', 'floor.ts');
const CHAPEL_SCENE = join(process.cwd(), 'src', 'games', 'paladins-twin-soul', 'view', 'scene.ts');
const GAME_3D = join(process.cwd(), 'src', 'games', 'paladins-twin-soul', 'view', 'game.ts');

function labeledMatch(text: string, pattern: RegExp, label: string): string {
  const match = pattern.exec(text);
  expect(match, `labeled ${label}`).not.toBeNull();
  return match![1]!;
}

describe('fix2: the rendered floor surface amendment', () => {
  it('the layout spec names the walking surface in world meters', () => {
    expect(FLOOR_SURFACE_Y, 'labeled floor surface in world meters').toBe(0.16);
    expect(FLOOR_TOL_M, 'labeled floor world tolerance in meters').toBe(0.02);
  });

  it('the surface equals the tile TOP times the chapel tile scale', () => {
    const floor = readFileSync(FLOOR_ASSET, 'utf8');
    const scene = readFileSync(CHAPEL_SCENE, 'utf8');
    const top = Number(labeledMatch(floor, /const TOP = ([0-9.]+)/, 'tile walking surface TOP'));
    const scale = Number(
      labeledMatch(scene, /model: 'floor', at: \[[^\]]*\], scale: ([0-9.]+)/, 'chapel floor tile scale'),
    );
    expect(top, 'labeled tile walking surface TOP in meters').toBe(0.08);
    expect(scale, 'labeled chapel floor tile scale').toBe(2);
    expect(top * scale, 'labeled rendered walking surface (TOP x scale) in meters').toBe(FLOOR_SURFACE_Y);
  });

  it('the 3D view does not pin the paladin feet below the rendered surface', () => {
    const game3d = readFileSync(GAME_3D, 'utf8');
    expect(game3d, 'labeled 3D paladin feet off the y=0 plane').not.toMatch(/const floorY = 0;/);
  });
});
