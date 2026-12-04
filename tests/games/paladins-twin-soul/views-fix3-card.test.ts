/**
 * Review fix round 3 pin (Red): the 3D paladin clears the question card
 * (Review A F12 = Review C F3 remainder).
 *
 * The center-depth projection in `live-geometry.ts` samples four corners at
 * `box.cz` and omits the near side of the paladin shoes, so the 4 px margin
 * in `view/game.ts` passes the old checks while the frames show the shoe
 * bottoms cut flat at the card top (and the whole figure cut at the belt at
 * 390x844). This file pins the amendment contract and the conservative
 * full-box variant at the unit level. The live card pin runs in
 * `views-fix3-card.browser.test.ts`. No suite fails to load and no
 * `TypeError` occurs. Green fixes the implementation next; Green never edits
 * this file.
 *
 * Spec amendment (Reviews A and C round 3): `CARD_CLEARANCE_PX` in
 * `layout-spec.ts`. The projected paladin bottom stays above the live
 * question card top by at least this clearance, in CSS px, at every playable
 * size in the 3D renderer.
 */
import { describe, expect, it } from 'vitest';
import { CARD_CLEARANCE_PX } from './layout-spec.js';
import { projectActor3D, projectActor3DFull, type LiveCamera } from './live-geometry.js';

const CANVAS = { x: 0, y: 0, width: 800, height: 600 };

/** An affine camera (w is always 1): depth never changes the projection. */
const ORTHO_CAMERA: LiveCamera = {
  viewProjection: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  canvasRect: CANVAS,
};

/**
 * A perspective camera (w grows with depth): the near corners project wider
 * and lower than the center-depth corners.
 */
const PERSP_CAMERA: LiveCamera = {
  viewProjection: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0.1, 1],
  canvasRect: CANVAS,
};

const BOX = { cx: 0, cy: 0, cz: 5, w: 2, h: 4 };

describe('fix3: the card clearance amendment contract', () => {
  it('the layout spec names the paladin-to-card clearance in CSS px', () => {
    expect(CARD_CLEARANCE_PX, 'labeled paladin clear of the question card in CSS px').toBe(4);
  });
});

describe('fix3: the full-box extent is conservative', () => {
  it('matches the center-depth box when depth cannot change the projection', () => {
    expect(projectActor3DFull(BOX, ORTHO_CAMERA), 'labeled full-box extent under an affine camera').toEqual(
      projectActor3D(BOX, ORTHO_CAMERA),
    );
  });

  it('widens the center-depth box when depth changes the projection', () => {
    const center = projectActor3D(BOX, PERSP_CAMERA);
    const full = projectActor3DFull(BOX, PERSP_CAMERA);
    expect(full.width, 'labeled full-box width past the center-depth width').toBeGreaterThan(center.width);
    expect(full.height, 'labeled full-box height past the center-depth height').toBeGreaterThan(
      center.height,
    );
    expect(full.x, 'labeled full-box left at or left of the center-depth left').toBeLessThanOrEqual(center.x);
    expect(
      full.y + full.height,
      'labeled full-box bottom at or below the center-depth bottom',
    ).toBeGreaterThanOrEqual(center.y + center.height);
  });
});
