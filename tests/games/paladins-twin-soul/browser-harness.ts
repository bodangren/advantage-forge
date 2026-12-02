/**
 * Shared browser harness for Paladin's Twin Soul Phase 2 (test-strategy.md section 15).
 *
 * One Vite server on port 0 per file, `hmr: false`, `watch: null`, and
 * `optimizeDeps: { include: ['phaser'] }` from the first line. Chromium with
 * `--use-angle-gl --enable-unsafe-swiftshader`. `beforeAll` has a 120 s timeout.
 * Each file starts its own server: no file shares a server or reads state that
 * another file leaves. Text scale rides the root font size (16 px at 100 percent,
 * 24 px at 150 percent); the renderers use the measured HUD and card heights.
 */
import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { expect } from 'vitest';
import { closeTrackedPages, prepareBrowserTeardown, trackPage } from './browser-teardown.js';

export type Renderer = 'three' | 'phaser';

/** Starts one Vite server for this file. Call once in `beforeAll`. */
export async function startServer(): Promise<ViteDevServer> {
  const server = await createServer({
    configFile: 'vite.demo.config.ts',
    logLevel: 'error',
    server: { port: 0, hmr: false, watch: null },
    optimizeDeps: { include: ['phaser'] },
  });
  await server.listen();
  return server;
}

/** Launches one Chromium for this file. Call once in `beforeAll`. */
export async function launchBrowser(): Promise<Browser> {
  return chromium.launch({ args: ['--use-angle-gl', '--enable-unsafe-swiftshader'] });
}

/** Forces seed 7: the host shifts the raw value right one bit (14 >>> 1 is 7). */
async function seedPage(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const original = Crypto.prototype.getRandomValues;
    let used = false;
    (Crypto.prototype as unknown as Record<string, unknown>).getRandomValues = function (
      array: unknown,
    ): unknown {
      if (!used && array instanceof Uint32Array && (array as Uint32Array).length === 1) {
        used = true;
        (array as Uint32Array)[0] = 14;
        return array;
      }
      return (original as (array: unknown) => unknown).call(this, array);
    };
  });
}

/**
 * Mounts the game on one page. At most one live mount exists at a time: the caller
 * closes or tears down the previous page first. Every wait is bounded and labeled;
 * a wait that times out throws an `AssertionError` through `expect.poll`.
 */
export async function mountPaladin(
  server: ViteDevServer,
  browser: Browser,
  options: {
    story?: string;
    renderer?: Renderer;
    prepare?: (page: Page) => Promise<void>;
    /** Runs right after the briefing Start click, before the game mount loads its models. */
    onStarted?: (page: Page) => Promise<void>;
    /**
     * QC opt-in (fix round 1, Review B F1): the URL query flag `qc=1`. True by
     * default, so every existing browser test keeps the hooks. Pass false to
     * prove the hooks stay absent without the opt-in.
     */
    qc?: boolean;
    /** `?avatar=<class>`: that class's starter set as the student's avatar. */
    avatar?: string;
  } = {},
): Promise<Page> {
  const story = options.story ?? 'pip-is-brave';
  const renderer = options.renderer ?? 'three';
  const page = trackPage(await browser.newPage());
  await seedPage(page);
  if (options.prepare) await options.prepare(page);
  const base = server.resolvedUrls!.local[0]!;
  const params = new URLSearchParams({ renderer, stories: 'fixtures' });
  if (options.qc ?? true) params.set('qc', '1');
  if (options.avatar) params.set('avatar', options.avatar);
  await page.goto(`${base}?${params.toString()}`);
  // Patch after navigation: a blank page cannot resolve the /@fs module URL.
  await prepareBrowserTeardown(page);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __apk3dReady?: boolean }).__apk3dReady), {
      timeout: 15_000,
      message: `the demo host is ready for renderer=${renderer} story=${story}`,
    })
    .toBe(true);
  const helper = page.locator('[data-helper]');
  if ((await helper.count()) > 0 && (await helper.isChecked())) await helper.uncheck();
  await page.click(`[data-story="${story}"]`);
  await page.click('[data-game="paladins-twin-soul"]');
  const read = page.locator('[data-read]');
  if ((await read.count()) > 0) {
    await read.click();
    await expect
      .poll(() => page.locator('.reader.on .para').count(), {
        timeout: 15_000,
        message: `the story reader shows a paragraph for ${story}`,
      })
      .toBeGreaterThan(0);
    await page.click('[data-next]');
  }
  await expect
    .poll(() => page.locator('.briefing-screen.on [data-start]').count(), {
      timeout: 15_000,
      message: 'the briefing screen shows its start button',
    })
    .toBeGreaterThan(0);
  await page.click('.briefing-screen.on [data-start]');
  // The lobby (knight, wizard, cleric) loads at boot; the game mounts after this
  // click. A listener attached here sees only the game mount requests.
  if (options.onStarted) await options.onStarted(page);
  return page;
}

/** Sets the viewport and waits for the game to settle on the new size. */
export async function setViewport(
  page: Page,
  viewport: { width: number; height: number },
  caseLabel: string,
): Promise<void> {
  await page.setViewportSize(viewport);
  await expect
    .poll(
      async () =>
        page.evaluate(({ w, h }) => window.innerWidth === w && window.innerHeight === h, {
          w: viewport.width,
          h: viewport.height,
        }),
      { timeout: 15_000, message: `the viewport is ${caseLabel}` },
    )
    .toBe(true);
  await page.waitForTimeout(400);
}

/** Sets the text scale through the root font size (16 px at 100, 24 px at 150). */
export async function setTextScale(page: Page, scale: 100 | 150): Promise<void> {
  await page.evaluate(
    (px: number) => {
      document.documentElement.style.fontSize = `${px}px`;
    },
    scale === 150 ? 24 : 16,
  );
  await page.waitForTimeout(400);
}

/** Reads a DOM box through `getBoundingClientRect()`. */
export async function domBox(
  page: Page,
  selector: string,
): Promise<{ x: number; y: number; width: number; height: number } | null> {
  return page.evaluate((sel: string) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  }, selector);
}

/** Counts the shade buttons on the page. */
export function shadeButtonCount(page: Page): Promise<number> {
  return page.locator('button[data-shade-id]').count();
}

/** The live canvas CSS rect, or null when no canvas is mounted. */
export async function canvasRect(page: Page): Promise<{
  x: number;
  y: number;
  width: number;
  height: number;
} | null> {
  // The host (src/host/main.ts) mounts the 3D stage on `canvas.stage` outside the
  // game layer and the Phaser canvas inside `.game-layer`.
  return page.evaluate(() => {
    const el = document.querySelector('.game-layer canvas') ?? document.querySelector('canvas.stage');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
}

/** Closes every page this file still tracks. Call in `afterAll`, then close the browser. */
export async function closeHarness(
  browser: Browser | undefined,
  server: ViteDevServer | undefined,
): Promise<void> {
  await closeTrackedPages();
  await browser?.close();
  await server?.close();
}
