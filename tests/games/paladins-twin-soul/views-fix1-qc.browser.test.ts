/**
 * Review fix round 1 runtime pins, part 1: the QC opt-in (Review B F1).
 *
 * - Without the `qc=1` opt-in, `window.__apk3dGame.test` (3D) and
 *   `window.__apk3dView2d` (2D) stay absent after mount (fails at Red: the
 *   hooks install unconditionally). With the opt-in (the harness default),
 *   both exist.
 *
 * The 13 browser rules of test-strategy.md section 15: one live mount at a
 * time; teardown through the helper; render loops stop in afterEach; every
 * page tracked, afterAll asserts 0 open pages; own Vite server on port 0;
 * bounded waits (expect.poll, at most 15 s, labeled; no fixed sleep above
 * 2 s); one harness; one file under 150 s; fixed seeds; live geometry only,
 * every message labeled, n > 0 asserted; no resize cases here; missing modules
 * load inside the test so a Red file never fails to load; no second process.
 */
import type { Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeTrackedPages } from './browser-teardown.js';
import {
  closeHarness,
  launchBrowser,
  mountPaladin,
  shadeButtonCount,
  startServer,
} from './browser-harness.js';
import { captorOf, dispatchCommand, readHookState, requireScene, shadeButtons } from './views-zone.js';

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
  expect(pages.length, 'labeled open pages after the fix1 qc file').toBe(0);
  await closeHarness(browser, server);
});

describe('fix1: the hooks stay absent without the QC opt-in', () => {
  it('3D mount without qc=1 has no test hook', async () => {
    // The fixture story `pip-is-brave` is listed only with `qc=1`
    // (`src/host/main.ts`), so the qc-off mount uses the demo story
    // `mia-is-a-big-bear`, which the host lists without qc.
    const page = await mountPaladin(server!, browser!, {
      story: 'mia-is-a-big-bear',
      renderer: 'three',
      qc: false,
    });
    const label = 'case=390x844@100 renderer=three fix1=qc-absent shades=n sizes=n';
    const buttons = (): Promise<number> => shadeButtonCount(page);
    await expect.poll(buttons, { timeout: 15_000 }).toBeGreaterThan(0);
    const hook = await page.evaluate(
      () => (window as unknown as { __apk3dGame?: unknown }).__apk3dGame ?? null,
    );
    expect(hook, `labeled 3D test hook absent without the opt-in at ${label}`).toBeNull();
  }, 150_000);

  it('2D mount without qc=1 has no test hook', async () => {
    // Same qc-off demo story as the 3D case above.
    const page = await mountPaladin(server!, browser!, {
      story: 'mia-is-a-big-bear',
      renderer: 'phaser',
      qc: false,
    });
    const label = 'case=390x844@100 renderer=phaser fix1=qc-absent shades=n sizes=n';
    const buttons = (): Promise<number> => shadeButtonCount(page);
    await expect.poll(buttons, { timeout: 15_000 }).toBeGreaterThan(0);
    const hook = await page.evaluate(
      () => (window as unknown as { __apk3dView2d?: unknown }).__apk3dView2d ?? null,
    );
    expect(hook, `labeled 2D test hook absent without the opt-in at ${label}`).toBeNull();
  }, 150_000);

  it('the harness opt-in keeps both hooks', async () => {
    const label3d = 'case=390x844@100 renderer=three fix1=qc-present shades=n sizes=n';
    const page3d = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'three' });
    const buttons3d = (): Promise<number> => shadeButtonCount(page3d);
    await expect.poll(buttons3d, { timeout: 15_000 }).toBeGreaterThan(0);
    const hook3d = await page3d.evaluate(
      () => (window as unknown as { __apk3dGame?: { test?: unknown } }).__apk3dGame?.test ?? null,
    );
    expect(hook3d, `labeled 3D test hook present with the opt-in at ${label3d}`).not.toBeNull();
    await closeTrackedPages();
    const label2d = 'case=390x844@100 renderer=phaser fix1=qc-present shades=n sizes=n';
    const page2d = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    const buttons2d = (): Promise<number> => shadeButtonCount(page2d);
    await expect.poll(buttons2d, { timeout: 15_000 }).toBeGreaterThan(0);
    const hook2d = await page2d.evaluate(
      () => (window as unknown as { __apk3dView2d?: unknown }).__apk3dView2d ?? null,
    );
    expect(hook2d, `labeled 2D test hook present with the opt-in at ${label2d}`).not.toBeNull();
  }, 150_000);
});
