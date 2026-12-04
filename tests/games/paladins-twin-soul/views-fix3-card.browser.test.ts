/**
 * Review fix round 3 runtime pin (Red): the 3D paladin clears the question
 * card (Review A F12 = Review C F3 remainder).
 *
 * Each case projects all eight corners of the paladin's live world box (near
 * and far depth) with `projectActor3DFull`: the conservative screen extent
 * the center-depth projection omits. The projected paladin bottom must sit
 * above the live card's top (`getBoundingClientRect` of the `.card.on`
 * element the layout tests already read) by at least `CARD_CLEARANCE_PX`,
 * and the full projected box must share 0 px squared with the live card
 * rect. The floor checks (feet on `FLOOR_SURFACE_Y` within `FLOOR_TOL_M`),
 * `PALADIN_MIN_PX`, and the scene band run first and still hold: only the
 * card pin fails at Red. No suite fails to load and no `TypeError` occurs.
 *
 * Same section 15 rules as the contract file.
 */
import type { Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeTrackedPages } from './browser-teardown.js';
import {
  canvasRect,
  closeHarness,
  domBox,
  launchBrowser,
  mountPaladin,
  setViewport,
  startServer,
} from './browser-harness.js';
import { layoutRects, projectSnapshot, requireScene } from './views-zone.js';
import { overlapArea, projectActor3DFull, worldToCss } from './live-geometry.js';
import {
  CARD_CLEARANCE_PX,
  FLOOR_SURFACE_Y,
  FLOOR_TOL_M,
  FLOOR_TOL_PX,
  PALADIN_MIN_PX,
  RECT_TOL_PX,
} from './layout-spec.js';

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

beforeAll(async () => {
  server = await startServer();
  browser = await launchBrowser();
}, 120_000);

afterEach(async () => {
  await closeTrackedPages();
});

afterAll(async () => {
  await closeTrackedPages();
  const pages = (browser?.contexts() ?? []).flatMap((context) => context.pages());
  expect(pages.length, 'labeled open pages after the fix3 3D card file').toBe(0);
  await closeHarness(browser, server);
});

const SIZES = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
] as const;

describe('fix3: the 3D paladin clears the question card', () => {
  for (const size of SIZES) {
    it(`the full figure stands above the live card at ${size.width}x${size.height}`, async () => {
      const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'three' });
      const label = `case=${size.width}x${size.height}@100 renderer=three fix3=card shades=n sizes=n`;
      await setViewport(page, { width: size.width, height: size.height }, label);
      const snapshot = await requireScene(page, label);
      expect(snapshot.viewProjection, `labeled 3D camera at ${label}`).not.toBeNull();
      const canvas = await canvasRect(page);
      expect(canvas, `labeled live canvas present at ${label}`).not.toBeNull();
      const camera = { viewProjection: snapshot.viewProjection!, canvasRect: canvas! };
      const projected = projectSnapshot(snapshot, canvas!);
      const paladinCss = projected.paladin;

      // Floor checks (kept): the live world-box bottom sits on the rendered
      // walking surface, and the projected bottom sits at the surface line.
      const worldBottom = snapshot.paladin.box.cy - snapshot.paladin.box.h / 2;
      const worldGap = worldBottom - FLOOR_SURFACE_Y;
      expect(
        worldGap,
        `labeled paladin feet on the ${FLOOR_SURFACE_Y} m surface at ${label}`,
      ).toBeGreaterThanOrEqual(-FLOOR_TOL_M);
      expect(
        worldGap,
        `labeled paladin feet not floating above the ${FLOOR_SURFACE_Y} m surface at ${label}`,
      ).toBeLessThanOrEqual(FLOOR_TOL_M);
      const floorCss = worldToCss(
        [snapshot.paladin.box.cx, FLOOR_SURFACE_Y, snapshot.paladin.box.cz],
        camera,
      );
      const centerBottom = paladinCss.y + paladinCss.height;
      expect(
        centerBottom,
        `labeled paladin bottom at the rendered surface line at ${label}`,
      ).toBeGreaterThanOrEqual(floorCss.y - FLOOR_TOL_PX);
      expect(
        centerBottom,
        `labeled paladin bottom at the rendered surface line at ${label}`,
      ).toBeLessThanOrEqual(floorCss.y + FLOOR_TOL_PX);

      // PALADIN_MIN_PX and the scene band (kept) on the center-depth extent.
      expect(paladinCss.height, `labeled paladin visible height at ${label}`).toBeGreaterThanOrEqual(
        PALADIN_MIN_PX,
      );
      const layout = await layoutRects(page, { width: size.width, height: size.height }, 100);
      expect(layout?.kind, `labeled play layout at ${label}`).toBe('play');
      if (layout?.kind === 'play') {
        const inside =
          paladinCss.x >= layout.scene.x - RECT_TOL_PX &&
          paladinCss.x + paladinCss.width <= layout.scene.x + layout.scene.width + RECT_TOL_PX &&
          paladinCss.y >= layout.scene.y - RECT_TOL_PX &&
          centerBottom <= layout.scene.y + layout.scene.height + RECT_TOL_PX;
        expect(inside, `labeled whole paladin inside the scene band at ${label}`).toBe(true);
      }

      // The card pin (fails at Red): the full-box extent, near side
      // included, against the live card rect.
      const full = projectActor3DFull(snapshot.paladin.box, camera);
      const cardCount = (): Promise<number> =>
        page.evaluate(() => document.querySelectorAll('.card.on').length);
      await expect.poll(cardCount, { timeout: 15_000 }).toBeGreaterThan(0);
      const liveCard = await domBox(page, '.card.on');
      expect(liveCard, `labeled live question card present at ${label}`).not.toBeNull();
      const fullBottom = full.y + full.height;
      const clearance = liveCard!.y - fullBottom;
      expect(
        clearance,
        `labeled paladin clear of the question card at ${label}: ` +
          `overlap ${(-clearance).toFixed(1)} px (bottom ${fullBottom.toFixed(1)} px ` +
          `against card top ${liveCard!.y.toFixed(1)} px, clearance ${clearance.toFixed(1)} px ` +
          `below the ${CARD_CLEARANCE_PX} px floor)`,
      ).toBeGreaterThanOrEqual(CARD_CLEARANCE_PX);
      expect(
        overlapArea(full, liveCard!),
        `labeled full paladin box shares 0 px squared with the live card at ${label}`,
      ).toBe(0);
    }, 150_000);
  }
});
