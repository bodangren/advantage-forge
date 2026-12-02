/**
 * Review fix round 1 runtime pins, part 3: the 3D capacity, floor, and dive
 * chain (Review A F2, A-F4, A-F5; Review C F3).
 *
 * - Soul separation: at the 15-soul capacity (`pip-sees-colors`, played to the
 *   last soul) every pair of projected 3D soul boxes keeps the
 *   `SOUL_MIN_GAP_PX` amendment gap at 320 px wide (fails at Red: capped
 *   offsets share centers).
 * - Floor: the live world-box bottom sits on the rendered walking surface
 *   `FLOOR_SURFACE_Y` (0.16 m = tile TOP 0.08 x scene scale 2), neither below
 *   it nor floating above it, and the projected bottom sits at the projected
 *   surface line within `FLOOR_TOL_PX`. The whole figure stays inside the
 *   scene band, at 1280x720 and 390x844 (fails at Red: the feet sit at y = 0,
 *   about 0.16 m below the visible floor).
 * - Chain D waits for the dive before the resize, then settles clean and a
 *   later strike still works.
 * - Visible extent at 320x568 runs the zone contract over live projected
 *   boxes.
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
  launchBrowser,
  mountPaladin,
  setViewport,
  startServer,
} from './browser-harness.js';
import {
  checkPlaySize,
  dispatchCommand,
  layoutRects,
  projectSnapshot,
  readHookScene,
  readHookState,
  requireScene,
  settleEvents,
  captorOf,
  wrongOf,
} from './views-zone.js';
import { worldToCss } from './live-geometry.js';
import {
  FLOOR_SURFACE_Y,
  FLOOR_TOL_M,
  FLOOR_TOL_PX,
  PALADIN_MIN_PX,
  RECT_TOL_PX,
  SOUL_MIN_GAP_PX,
  SOUL_MIN_PX,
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
  expect(pages.length, 'labeled open pages after the fix1 3D capacity file').toBe(0);
  await closeHarness(browser, server);
});

function centersOf(boxes: { x: number; y: number; width: number; height: number }[]): {
  x: number;
  y: number;
}[] {
  return boxes.map((box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 }));
}

/** Edge-to-edge gap of two boxes (negative when they overlap). */
function gapBetween(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): number {
  const dx = Math.abs(a.x + a.width / 2 - (b.x + b.width / 2)) - (a.width + b.width) / 2;
  const dy = Math.abs(a.y + a.height / 2 - (b.y + b.height / 2)) - (a.height + b.height) / 2;
  return Math.max(dx, dy);
}

describe('fix1: the 3D souls stay separate at capacity', () => {
  it('15 souls keep the amendment gap at 320 px wide', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-sees-colors', renderer: 'three' });
    const label = 'case=320x568@100 renderer=three fix1=souls shades=15 sizes=n';
    await setViewport(page, { width: 320, height: 568 }, label);
    await requireScene(page, label);
    for (let strike = 0; strike < 20; strike += 1) {
      const state = await readHookState(page);
      if (state?.phase !== 'playing') break;
      const target = captorOf(state);
      expect(target, `labeled captor at strike ${strike} at ${label}`).not.toBeNull();
      const result = await dispatchCommand(page, { type: 'strike', shade: target });
      expect(result, `labeled strike ${strike} dispatched at ${label}`).toBe('ok');
      await settleEvents(page, `${label} strike=${strike}`);
    }
    const end = await readHookState(page);
    expect(end?.twins, `labeled 15 freed souls at ${label}`).toBe(15);
    const snapshot = await readHookScene(page);
    expect(snapshot, `labeled scene read at capacity at ${label}`).not.toBeNull();
    expect(snapshot?.souls.length, `labeled 15 soul actors at ${label}`).toBe(15);
    const canvas = await canvasRect(page);
    expect(canvas, `labeled live canvas present at ${label}`).not.toBeNull();
    const projected = projectSnapshot(snapshot!, canvas!);
    expect(projected.souls.length, `labeled 15 projected souls above 0 at ${label}`).toBeGreaterThan(0);
    for (const [index, soul] of projected.souls.entries()) {
      expect(soul.height, `labeled soul ${index} visible height at ${label}`).toBeGreaterThanOrEqual(
        SOUL_MIN_PX,
      );
    }
    let worst = Number.POSITIVE_INFINITY;
    for (let a = 0; a < projected.souls.length; a += 1) {
      for (let b = a + 1; b < projected.souls.length; b += 1) {
        const gap = gapBetween(projected.souls[a]!, projected.souls[b]!);
        if (gap < worst) worst = gap;
      }
    }
    expect(worst, `labeled worst soul pair gap at ${label}`).toBeGreaterThanOrEqual(SOUL_MIN_GAP_PX);
    void centersOf;
  }, 150_000);
});

describe('fix1: the 3D paladin stands on the chapel floor', () => {
  it('the figure stands on the rendered surface at desktop and phone sizes', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'three' });
    for (const size of [
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
    ]) {
      const label = `case=${size.width}x${size.height}@100 renderer=three fix1=floor shades=n sizes=n`;
      await setViewport(page, size, label);
      const snapshot = await requireScene(page, label);
      expect(snapshot.viewProjection, `labeled 3D camera at ${label}`).not.toBeNull();
      const canvas = await canvasRect(page);
      expect(canvas, `labeled live canvas present at ${label}`).not.toBeNull();
      const camera = { viewProjection: snapshot.viewProjection!, canvasRect: canvas! };
      const projected = projectSnapshot(snapshot, canvas!);
      const paladinCss = projected.paladin;
      expect(paladinCss.height, `labeled paladin visible height at ${label}`).toBeGreaterThanOrEqual(
        PALADIN_MIN_PX,
      );
      // World side: the live world-box bottom sits on the rendered walking
      // surface (A-F9 = C-F3), neither below it nor floating above it.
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
      // Screen side: the projected bottom sits at the projected surface line.
      const floorCss = worldToCss(
        [snapshot.paladin.box.cx, FLOOR_SURFACE_Y, snapshot.paladin.box.cz],
        camera,
      );
      const bottom = paladinCss.y + paladinCss.height;
      expect(
        bottom,
        `labeled paladin bottom at the rendered surface line at ${label}`,
      ).toBeGreaterThanOrEqual(floorCss.y - FLOOR_TOL_PX);
      expect(bottom, `labeled paladin bottom at the rendered surface line at ${label}`).toBeLessThanOrEqual(
        floorCss.y + FLOOR_TOL_PX,
      );
      const layout = await layoutRects(page, size, 100);
      expect(layout?.kind, `labeled play layout at ${label}`).toBe('play');
      if (layout?.kind === 'play') {
        const inside =
          paladinCss.x >= layout.scene.x - RECT_TOL_PX &&
          paladinCss.x + paladinCss.width <= layout.scene.x + layout.scene.width + RECT_TOL_PX &&
          paladinCss.y >= layout.scene.y - RECT_TOL_PX &&
          bottom <= layout.scene.y + layout.scene.height + RECT_TOL_PX;
        expect(inside, `labeled whole paladin inside the scene band at ${label}`).toBe(true);
      }
    }
  }, 150_000);
});

describe('fix1: chain D waits for the dive before the resize', () => {
  it('a resize during the dive settles clean in 3D', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'three' });
    const label = 'case=390x844@100 renderer=three fix1=chainD shades=n sizes=n';
    await setViewport(page, { width: 390, height: 844 }, label);
    await requireScene(page, label);
    const state = await readHookState(page);
    const wrong = wrongOf(state);
    expect(wrong, `labeled wrong shade at ${label}`).not.toBeNull();
    const result = await dispatchCommand(page, { type: 'strike', shade: wrong });
    expect(result, `labeled strike dispatched at ${label}`).toBe('ok');
    let diverId: string | null = null;
    const diverSeen = (): Promise<string | null> =>
      readHookScene(page).then((snapshot) => {
        diverId = snapshot?.diver?.id ?? null;
        return diverId;
      });
    await expect.poll(diverSeen, { timeout: 15_000 }).not.toBeNull();
    expect(diverId, `labeled dive observed before the resize at ${label}`).not.toBeNull();
    await setViewport(page, { width: 320, height: 568 }, `${label} step=resize-mid-dive`);
    const settled = await settleEvents(page, `${label} step=settled`);
    expect(settled.diver, `labeled diver removed after it settles at ${label}`).toBeNull();
    const after = await requireScene(page, `${label} step=settled`);
    expect(after.shades.length, `labeled shade count above 0 at ${label} step=settled`).toBeGreaterThan(0);
    const later = await dispatchCommand(page, { type: 'strike', shade: after.shades[0]?.id });
    expect(later, `labeled later strike still works at ${label}`).toBe('ok');
  }, 150_000);
});

describe('fix1: the 3D visible extent at the smallest size', () => {
  it('projected floors hold at 320x568', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'three' });
    await setViewport(page, { width: 320, height: 568 }, 'case=320x568@100 renderer=three fix1=extent');
    await checkPlaySize(page, {
      size: { width: 320, height: 568 },
      textScale: 100,
      renderer: 'three',
      extra: 'fix1 extent',
    });
  }, 150_000);
});
