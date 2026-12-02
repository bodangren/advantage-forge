/**
 * Review fix round 1 runtime pins, part 1b: the 2D launch avatar
 * (Review A F1 with Review C F1).
 *
 * - A 2D launch with `?avatar=knight` draws that starter set: the hook paladin
 *   `model` names the requested set instead of `avatar-base`, and the page
 *   requests the avatar pack or portrait path (fails at Red: always
 *   avatar-base). A mutation back to "always avatar-base" fails these rows.
 * - A 2D launch with the avatar-base sheet and the avatar pack blocked shows
 *   the `neutral-figure` fallback and the run completes (fails at Red: the
 *   hook names `neutral` and the scene builds an ellipse).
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
import { closeHarness, launchBrowser, mountPaladin, startServer } from './browser-harness.js';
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
  expect(pages.length, 'labeled open pages after the fix1 avatar file').toBe(0);
  await closeHarness(browser, server);
});

describe('fix1: the 2D view draws the launch avatar', () => {
  it('a non-default avatar names its figure source, not avatar-base', async () => {
    const requested: string[] = [];
    const page = await mountPaladin(server!, browser!, {
      story: 'pip-is-brave',
      renderer: 'phaser',
      avatar: 'knight',
      onStarted: async (mountPage) => {
        mountPage.on('request', (request) => {
          requested.push(request.url());
        });
      },
    });
    const label = 'case=390x844@100 renderer=phaser fix1=avatar shades=n sizes=n';
    const snapshot = await requireScene(page, label);
    expect(snapshot.paladin.fallback, `labeled no fallback for a known avatar at ${label}`).toBe(false);
    expect(snapshot.paladin.model, `labeled 2D figure source names the knight set at ${label}`).toMatch(
      /knight/i,
    );
    expect(
      requested.some((url) => /avatar-pack|portrait/i.test(url)),
      `labeled avatar pack or portrait requested at ${label}`,
    ).toBe(true);
  }, 150_000);

  it('a missing avatar sheet falls back to a neutral figure and the run completes', async () => {
    const page = await mountPaladin(server!, browser!, {
      story: 'pip-is-brave',
      renderer: 'phaser',
      prepare: async (mountPage) => {
        await mountPage.route('**/avatar-base/**', (route) => route.abort());
        await mountPage.route('**/avatar-pack/**', (route) => route.abort());
      },
    });
    const label = 'case=390x844@100 renderer=phaser fix1=avatar-fallback shades=n sizes=n';
    const snapshot = await requireScene(page, label);
    expect(snapshot.paladin.fallback, `labeled neutral fallback flag at ${label}`).toBe(true);
    expect(snapshot.paladin.model, `labeled neutral figure source at ${label}`).toBe('neutral-figure');
    const buttons = await shadeButtons(page);
    expect(buttons.length, `labeled run continues with buttons above 0 at ${label}`).toBeGreaterThan(0);
    const state = await readHookState(page);
    const captor = captorOf(state);
    const result = await dispatchCommand(page, { type: 'strike', shade: captor });
    expect(result, `labeled strike still works in fallback at ${label}`).toBe('ok');
  }, 150_000);
});
