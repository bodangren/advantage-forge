/**
 * Live layout conformance of the 2D chapel view, part A (row V6 and chains A to B).
 *
 * V6: on one mounted page, the walk visits every playable size of the matrix
 * (`PLAYABLE_SIZES`, 12 sizes). At each size the zone contract of
 * `views-zone.ts` holds on the live DOM and on test-projected boxes.
 * V7: live resize and rotation chains A to E. Each chain starts on a wave with
 * two faded shades. After each step: the zone rules, the same shade ids and
 * words, and the answer rules of V9. After chain D: no stuck actor, and a
 * later strike still works. Chain E covers text scale 100, 150, 100.
 * V8: the cover (rule C): boundary 800x479 and 800x480; name; inert; Tab; a
 * tap sends no command; resume unchanged. Cover sizes 568x320, 844x390, 932x430.
 *
 * The 13 browser rules of test-strategy.md section 15:
 * 1. one live mount at a time; 2. teardown through the helper (closeTrackedPages,
 *    closePage, runCleanup inspect/unmount/pause/verify/close); 3. render loops
 *    stop in afterEach; 4. every page tracked, afterAll asserts 0 open pages;
 * 5. own Vite server on port 0, no shared state; 6. bounded waits (expect.poll,
 *    at most 15 s, labeled; no fixed sleep above 2 s); 7. one harness
 *    (vite.demo.config.ts, hmr off, phaser prebundled, swiftshader flags);
 * 8. one file under 150 s; 9. fixed seeds (seed 7, story pip-is-brave);
 * 10. live geometry only, every message labeled, n > 0 asserted;
 * 11. resize and rotation cases in this round; 12. missing modules load inside
 *    the test so a Red file never fails to load; 13. no second process.
 */
import type { Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeTrackedPages } from './browser-teardown.js';
import {
  closeHarness,
  domBox,
  launchBrowser,
  mountPaladin,
  setTextScale,
  setViewport,
  startServer,
} from './browser-harness.js';
import { PLAYABLE_SIZES } from './layout-spec.js';
import { checkPlaySize, checkResizeKeptWave, fadeTwoShades, labelOf, requireScene } from './views-zone.js';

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
  expect(pages.length, 'labeled open pages after the 2D layout-a file').toBe(0);
  await closeHarness(browser, server);
});

describe('V6: the 2D view meets the layout on the live DOM', () => {
  it('walks every playable size on one mounted page', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    const visited: string[] = [];
    for (const size of PLAYABLE_SIZES) {
      const caseLabel = { size, textScale: size.textScale, renderer: 'phaser' as const, extra: 'sizes=12' };
      await setViewport(page, size, labelOf(caseLabel));
      await setTextScale(page, size.textScale);
      await checkPlaySize(page, caseLabel);
      visited.push(labelOf(caseLabel));
    }
    expect(visited.length, 'labeled visited playable sizes').toBe(PLAYABLE_SIZES.length);
  }, 150_000);
});

describe('V7: the 2D view survives resize and rotation chains', () => {
  it('chain A: 390x844, 320x568, 390x844 keeps the wave', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    await requireScene(page, 'case=390x844@100 renderer=phaser chain=A step=0 shades=n sizes=n');
    await fadeTwoShades(page, 'case=390x844@100 renderer=phaser chain=A setup shades=n sizes=n');
    const before = await requireScene(
      page,
      'case=390x844@100 renderer=phaser chain=A faded shades=n sizes=n',
    );
    const beforeIds = before.shades.map((shade) => shade.id).join(',');
    const beforeWords = before.shades.map((shade) => shade.term).join(',');
    await checkResizeKeptWave(
      page,
      { size: { width: 320, height: 568 }, textScale: 100, renderer: 'phaser', extra: 'chain=A step=1' },
      beforeIds,
      beforeWords,
    );
    await checkResizeKeptWave(
      page,
      { size: { width: 390, height: 844 }, textScale: 100, renderer: 'phaser', extra: 'chain=A step=2' },
      beforeIds,
      beforeWords,
    );
  }, 150_000);
  it('chain B: portrait, cover, portrait, wide, portrait keeps the wave', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    await requireScene(page, 'case=390x844@100 renderer=phaser chain=B step=0 shades=n sizes=n');
    await fadeTwoShades(page, 'case=390x844@100 renderer=phaser chain=B setup shades=n sizes=n');
    const before = await requireScene(
      page,
      'case=390x844@100 renderer=phaser chain=B faded shades=n sizes=n',
    );
    const beforeIds = before.shades.map((shade) => shade.id).join(',');
    const beforeWords = before.shades.map((shade) => shade.term).join(',');
    await checkResizeKeptWave(
      page,
      { size: { width: 390, height: 844 }, textScale: 100, renderer: 'phaser', extra: 'chain=B step=1' },
      beforeIds,
      beforeWords,
    );
    await setViewport(
      page,
      { width: 844, height: 390 },
      'case=844x390@100 renderer=phaser chain=B step=2 cover',
    );
    await expect.poll(() => domBox(page, '.apk3d-turn'), { timeout: 15_000 }).not.toBeNull();
    await checkResizeKeptWave(
      page,
      { size: { width: 390, height: 844 }, textScale: 100, renderer: 'phaser', extra: 'chain=B step=3' },
      beforeIds,
      beforeWords,
    );
    await checkResizeKeptWave(
      page,
      { size: { width: 1280, height: 720 }, textScale: 100, renderer: 'phaser', extra: 'chain=B step=4' },
      beforeIds,
      beforeWords,
    );
    await checkResizeKeptWave(
      page,
      { size: { width: 390, height: 844 }, textScale: 100, renderer: 'phaser', extra: 'chain=B step=5' },
      beforeIds,
      beforeWords,
    );
  }, 150_000);
});
