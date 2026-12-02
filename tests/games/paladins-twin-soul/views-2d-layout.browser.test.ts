/**
 * Live layout conformance of the 2D chapel view (rows V6, V7, V8).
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
import {
  checkPlaySize,
  checkResizeKeptWave,
  dispatchCommand,
  fadeTwoShades,
  labelOf,
  readHookScene,
  readHookState,
  requireScene,
} from './views-zone.js';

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
  expect(pages.length, 'labeled open pages after the 2D layout file').toBe(0);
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

  it('chain C: 1280x720 at 150, 1024x768, 800x480, 800x479 cover, 800x480', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    await setTextScale(page, 150);
    await requireScene(page, 'case=1280x720@150 renderer=phaser chain=C step=0 shades=n sizes=n');
    await fadeTwoShades(page, 'case=1280x720@150 renderer=phaser chain=C setup shades=n sizes=n');
    const before = await requireScene(
      page,
      'case=1280x720@150 renderer=phaser chain=C faded shades=n sizes=n',
    );
    const beforeIds = before.shades.map((shade) => shade.id).join(',');
    const beforeWords = before.shades.map((shade) => shade.term).join(',');
    await checkResizeKeptWave(
      page,
      { size: { width: 1024, height: 768 }, textScale: 100, renderer: 'phaser', extra: 'chain=C step=1' },
      beforeIds,
      beforeWords,
    );
    await checkResizeKeptWave(
      page,
      { size: { width: 800, height: 480 }, textScale: 100, renderer: 'phaser', extra: 'chain=C step=2' },
      beforeIds,
      beforeWords,
    );
    await setViewport(
      page,
      { width: 800, height: 479 },
      'case=800x479@100 renderer=phaser chain=C step=3 cover',
    );
    await expect.poll(() => domBox(page, '.apk3d-turn'), { timeout: 15_000 }).not.toBeNull();
    await checkResizeKeptWave(
      page,
      { size: { width: 800, height: 480 }, textScale: 100, renderer: 'phaser', extra: 'chain=C step=4' },
      beforeIds,
      beforeWords,
    );
  }, 150_000);

  it('chain D: a resize during a bolt in flight and during a dive settles clean', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    const label = 'case=390x844@100 renderer=phaser chain=D shades=n sizes=n';
    const before = await requireScene(page, label);
    const state = await readHookState(page);
    const wrong = state?.shades.find((shade) => shade.wordId !== state?.target?.itemId && !shade.fallen);
    expect(wrong?.id, `labeled wrong shade for chain D at ${label}`).toBeDefined();
    const result = await dispatchCommand(page, { type: 'strike', shade: wrong?.id });
    expect(result, `labeled strike dispatched at ${label}`).toBe('ok');
    await setViewport(page, { width: 320, height: 568 }, `${label} step=resize-mid-flight`);
    await expect
      .poll(
        async () => {
          const snapshot = await readHookScene(page);
          return snapshot && snapshot.bolt === null && snapshot.diver === null ? 'settled' : 'flying';
        },
        { timeout: 15_000 },
      )
      .toBe('settled');
    const after = await requireScene(page, `${label} step=settled`);
    expect(after.shades.length, `labeled shade count above 0 at ${label} step=settled`).toBeGreaterThan(0);
    const later = await dispatchCommand(page, { type: 'strike', shade: after.shades[0]?.id });
    expect(later, `labeled later strike still works at ${label}`).toBe('ok');
    void before;
  }, 150_000);

  it('chain E: text scale 100, 150, 100 keeps the wave', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    await requireScene(page, 'case=390x844@100 renderer=phaser chain=E step=0 shades=n sizes=n');
    await fadeTwoShades(page, 'case=390x844@100 renderer=phaser chain=E setup shades=n sizes=n');
    const before = await requireScene(
      page,
      'case=390x844@100 renderer=phaser chain=E faded shades=n sizes=n',
    );
    const beforeIds = before.shades.map((shade) => shade.id).join(',');
    const beforeWords = before.shades.map((shade) => shade.term).join(',');
    await setTextScale(page, 150);
    await setViewport(page, { width: 390, height: 844 }, 'case=390x844@150 renderer=phaser chain=E step=1');
    await checkPlaySize(page, {
      size: { width: 390, height: 844 },
      textScale: 150,
      renderer: 'phaser',
      extra: 'chain=E step=1',
    });
    await setTextScale(page, 100);
    await checkResizeKeptWave(
      page,
      { size: { width: 390, height: 844 }, textScale: 100, renderer: 'phaser', extra: 'chain=E step=2' },
      beforeIds,
      beforeWords,
    );
  }, 150_000);
});

describe('V8: the 2D cover', () => {
  it('boundary 800x479 shows the cover and 800x480 plays', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    await requireScene(page, 'case=800x480@100 renderer=phaser cover=boundary play shades=n sizes=n');
    await setViewport(
      page,
      { width: 800, height: 479 },
      'case=800x479@100 renderer=phaser cover=boundary cover',
    );
    await expect.poll(() => domBox(page, '.apk3d-turn'), { timeout: 15_000 }).not.toBeNull();
    await setViewport(
      page,
      { width: 800, height: 480 },
      'case=800x480@100 renderer=phaser cover=boundary back',
    );
    await requireScene(page, 'case=800x480@100 renderer=phaser cover=boundary resumed shades=n sizes=n');
  }, 150_000);

  it('the cover has a name, is inert, and a tap sends no command', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    const label = 'case=844x390@100 renderer=phaser cover=tap shades=n sizes=n';
    const before = await requireScene(page, label);
    const beforeIds = before.shades.map((shade) => shade.id).join(',');
    const beforeState = await readHookState(page);
    await setViewport(page, { width: 844, height: 390 }, label);
    await expect.poll(() => domBox(page, '.apk3d-turn'), { timeout: 15_000 }).not.toBeNull();
    const name = await page.evaluate(() => {
      const cover = document.querySelector('.apk3d-turn');
      if (!cover) return null;
      return (
        cover.getAttribute('aria-label') ??
        cover.querySelector('[aria-label]')?.getAttribute('aria-label') ??
        (cover.textContent ?? '').trim()
      );
    });
    expect(name, `labeled cover accessible name present at ${label}`).not.toBeNull();
    expect((name ?? '').length, `labeled cover accessible name above 0 at ${label}`).toBeGreaterThan(0);
    await page.keyboard.press('Tab');
    const focusInsideGame = await page.evaluate(() => {
      const active = document.activeElement;
      const game = document.querySelector('.game-layer.on');
      return !!active && !!game && game.contains(active);
    });
    expect(focusInsideGame, `labeled Tab never reaches the covered game at ${label}`).toBe(false);
    await page.mouse.click(422, 195);
    await page.waitForTimeout(500);
    const tapped = await readHookState(page);
    expect(tapped?.courage, `labeled courage unchanged after the cover tap at ${label}`).toBe(
      beforeState?.courage,
    );
    expect(tapped?.twins, `labeled twins unchanged after the cover tap at ${label}`).toBe(beforeState?.twins);
    expect(
      (tapped?.shades ?? [])
        .filter((shade) => shade.fallen)
        .map((shade) => shade.id)
        .join(','),
      `labeled fallen set unchanged after the cover tap at ${label}`,
    ).toBe(
      (beforeState?.shades ?? [])
        .filter((shade) => shade.fallen)
        .map((shade) => shade.id)
        .join(','),
    );
    await setViewport(page, { width: 390, height: 844 }, `${label} resume`);
    const after = await requireScene(page, `${label} resume`);
    expect(after.shades.map((shade) => shade.id).join(','), `labeled same shade ids at ${label} resume`).toBe(
      beforeIds,
    );
    const coverSizes = [
      { width: 568, height: 320 },
      { width: 844, height: 390 },
      { width: 932, height: 430 },
    ];
    const seen: string[] = [];
    for (const coverSize of coverSizes) {
      const coverLabel = `case=${coverSize.width}x${coverSize.height}@100 renderer=phaser cover=sizes shades=n sizes=3`;
      await setViewport(page, coverSize, coverLabel);
      await expect.poll(() => domBox(page, '.apk3d-turn'), { timeout: 15_000 }).not.toBeNull();
      seen.push(coverLabel);
    }
    expect(seen.length, 'labeled visited cover sizes').toBe(3);
  }, 150_000);
});
