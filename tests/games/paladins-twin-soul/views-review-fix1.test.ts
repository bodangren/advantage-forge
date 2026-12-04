/**
 * Review fix round 1 pins (Red): Review A F1-F6, Review B F1, Review C F1-F3.
 *
 * Each row below fails at Red with an `AssertionError` for the intended product
 * reason; no suite fails to load and no `TypeError` occurs. Green fixes the
 * implementation next; Green never edits this file. The runtime half of these
 * rows lives in `views-fix1-contract`, `views-fix1-flight`,
 * `views-fix1-capacity-3d`, and `views-fix1-capacity-2d` (`.browser.test.ts`).
 *
 * Spec amendment (plan.md, Review A F2): `SOUL_MIN_GAP_PX` in `layout-spec.ts`.
 * QC opt-in (plan.md, Review B F1): the URL query flag `qc=1`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FLOOR_TOL_PX, SOUL_MIN_GAP_PX } from './layout-spec.js';

const VIEW_3D = join(process.cwd(), 'src', 'games', 'paladins-twin-soul', 'view', 'game.ts');
const VIEW_2D = join(process.cwd(), 'src', 'games', 'paladins-twin-soul', 'view2d', 'game.ts');
const SCENE_2D = join(process.cwd(), 'src', 'games', 'paladins-twin-soul', 'view2d', 'scene2d.ts');
const DRIVER = join(process.cwd(), 'src', 'games', 'paladins-twin-soul', 'view', 'driver.ts');

function textOf(path: string, label: string): string {
  const text = readFileSync(path, 'utf8');
  expect(text.length, `labeled ${label} size`).toBeGreaterThan(0);
  return text;
}

describe('fix1: the Review A F2 soul-gap amendment', () => {
  it('the layout spec names a visible soul-gap floor', () => {
    expect(SOUL_MIN_GAP_PX, 'labeled soul gap floor in CSS px').toBe(4);
    expect(FLOOR_TOL_PX, 'labeled paladin floor tolerance in CSS px').toBe(2);
  });

  it('no view clamps every soul pair onto one capped offset', () => {
    const game3d = textOf(VIEW_3D, '3D view');
    const game2d = textOf(VIEW_2D, '2D view');
    expect(game3d, 'labeled 3D soul slots without the shared half cap').not.toMatch(/Math\.min\(half/);
    expect(game2d, 'labeled 2D soul slots without the shared half cap').not.toMatch(/Math\.min\(half/);
  });
});

describe('fix1: the 2D view draws the launch avatar (Review A F1, Review C F1)', () => {
  it('the 2D view reads the launch avatar through the kit figure path', () => {
    const game2d = textOf(VIEW_2D, '2D view');
    expect(game2d, 'labeled 2D launch avatar through playerFigure').toMatch(
      /options\.avatar|playerFigure|portraitFigure/,
    );
  });

  it('the 2D missing-sheet fallback is a neutral figure, not an ellipse', () => {
    const scene2d = textOf(SCENE_2D, '2D scene');
    expect(scene2d, 'labeled 2D fallback without an ellipse stands in').not.toMatch(/ellipse/i);
  });
});

describe('fix1: the hooks stay absent without the QC opt-in (Review B F1)', () => {
  it('the 3D view gates its global hook on the qc=1 opt-in', () => {
    const game3d = textOf(VIEW_3D, '3D view');
    expect(game3d, 'labeled 3D hook behind the QC opt-in').toMatch(
      /get\(['"]qc['"]\)|options\.qc|isQc|qcEnabled/i,
    );
  });

  it('the 2D view gates its global hook on the qc=1 opt-in', () => {
    const game2d = textOf(VIEW_2D, '2D view');
    expect(game2d, 'labeled 2D hook behind the QC opt-in').toMatch(
      /get\(['"]qc['"]\)|options\.qc|isQc|qcEnabled/i,
    );
  });
});

describe('fix1: the freed soul starts at its captor (Review A F3, Review C F2)', () => {
  it('the driver plays the soul release before it counts the twin', () => {
    const driver = textOf(DRIVER, 'view driver');
    const freedAt = driver.indexOf('p.soulFreed');
    const twinsAt = driver.indexOf('p.setTwins');
    expect(freedAt, 'labeled driver soul release call').toBeGreaterThanOrEqual(0);
    expect(twinsAt, 'labeled driver twin count call').toBeGreaterThanOrEqual(0);
    expect(
      freedAt,
      'labeled soul release before the twin count (the flight starts at the captor)',
    ).toBeLessThan(twinsAt);
  });
});

describe('fix1: the hooks report rendered extent (Review A F5)', () => {
  it('the 3D hook measures the live world box of each actor', () => {
    const game3d = textOf(VIEW_3D, '3D view');
    const boxOfAt = game3d.indexOf('const boxOf');
    const fitAtAt = game3d.indexOf('const fitAt', boxOfAt);
    expect(boxOfAt, 'labeled 3D boxOf').toBeGreaterThanOrEqual(0);
    expect(fitAtAt, 'labeled 3D fitAt after boxOf').toBeGreaterThan(boxOfAt);
    expect(
      game3d.slice(boxOfAt, fitAtAt),
      'labeled 3D boxOf from the live world box, not cached fit dimensions',
    ).toMatch(/setFromObject|updateMatrixWorld|getWorldPosition/);
  });

  it('the 2D hook measures the displayed sprite bounds of each actor', () => {
    const scene2d = textOf(SCENE_2D, '2D scene');
    expect(scene2d, 'labeled 2D box from displayed bounds, not stored estimates').toMatch(
      /displayWidth|displayHeight|getBounds/,
    );
  });
});

describe('fix1: the 3D paladin stands on the floor (Review C F3)', () => {
  it('the 3D view places the paladin against the floor height', () => {
    const game3d = textOf(VIEW_3D, '3D view');
    expect(game3d, 'labeled 3D paladin placement against the floor').toMatch(
      /floorY|floorHeight|FLOOR_Y|floor\.y/i,
    );
  });
});
