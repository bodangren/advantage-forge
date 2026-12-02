/**
 * Review fix round 1 runtime pins, part 4: the 2D capacity, extent, and dive
 * chain (Review A F2, A-F4, A-F5).
 *
 * - Soul separation: at the 15-soul capacity every pair of projected 2D soul
 *   boxes keeps the `SOUL_MIN_GAP_PX` amendment gap at 320 px wide (fails at
 *   Red: capped offsets share centers).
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
  projectSnapshot,
  readHookScene,
  readHookState,
  requireScene,
  settleEvents,
  captorOf,
  wrongOf,
} from './views-zone.js';
import { SOUL_MIN_GAP_PX, SOUL_MIN_PX } from './layout-spec.js';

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
  expect(pages.length, 'labeled open pages after the fix1 2D capacity file').toBe(0);
  await closeHarness(browser, server);
});

/** Edge-to-edge gap of two boxes (negative when they overlap). */
function gapBetween(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): number {
  const dx = Math.abs(a.x + a.width / 2 - (b.x + b.width / 2)) - (a.width + b.width) / 2;
  const dy = Math.abs(a.y + a.height / 2 - (b.y + b.height / 2)) - (a.height + b.height) / 2;
  return Math.max(dx, dy);
}

describe('fix1: the 2D souls stay separate at capacity', () => {
  it('15 souls keep the amendment gap at 320 px wide', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-sees-colors', renderer: 'phaser' });
    const label = 'case=320x568@100 renderer=phaser fix1=souls shades=15 sizes=n';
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
  }, 150_000);
});

describe('fix1: chain D waits for the dive before the resize', () => {
  it('a resize during the dive settles clean in 2D', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    const label = 'case=390x844@100 renderer=phaser fix1=chainD shades=n sizes=n';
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

describe('fix1: the 2D visible extent at the smallest size', () => {
  it('projected floors hold at 320x568', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    await setViewport(page, { width: 320, height: 568 }, 'case=320x568@100 renderer=phaser fix1=extent');
    await checkPlaySize(page, {
      size: { width: 320, height: 568 },
      textScale: 100,
      renderer: 'phaser',
      extra: 'fix1 extent',
    });
  }, 150_000);
});
