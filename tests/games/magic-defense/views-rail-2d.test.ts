import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { closePage, closeTrackedPages, prepareBrowserTeardown, trackPage } from './browser-teardown.js';

/**
 * Missile-to-meaning parity on the 2D Phaser route (A-R16-2D-MARKERS,
 * C-R16-2, FR-11).
 *
 * At the role base the 2D view creates numbered rail meanings but never
 * attaches the missile badges the rail returns (`MeaningRail.add` builds a
 * detached badge; `view2d/game.ts` stores it in a map and only moves it).
 * Review C at 38976fdd observes three held missile ids, three rail items,
 * and zero badges at 390x844: the rail shows markers 1, 2, 3 with no badges,
 * so a student cannot match a meaning to its missile in 2D.
 *
 * This file pins the same badge-to-item contract as the 3D route at 390x844
 * and 360x640 with Helper off, sampled on the initial round (three held
 * missiles, no casts, so no wave transition can desync the sample): every
 * held missile has exactly one rail item and exactly one attached badge
 * sharing its marker, and every badge matches exactly one rail item. Both
 * cases fail at the role base with an AssertionError (zero `.md-badge`
 * nodes in the document).
 */

const STORY_ID = 'pip-and-the-red-car';

interface Viewport {
  width: number;
  height: number;
}

interface BadgeSample {
  marker: string;
  missileId: string;
  text: string;
  box: { left: number; top: number; right: number; bottom: number };
}

interface ItemSample {
  marker: string;
  missileId: string;
  meaning: string;
  active: boolean;
  box: { left: number; top: number; right: number; bottom: number };
  visible: boolean;
}

interface MissileSample {
  id: string;
  prompt: string;
}

interface SceneSample {
  items: ItemSample[];
  badges: BadgeSample[];
  missiles: MissileSample[];
  heldCount: number;
  canvas: { left: number; top: number; right: number; bottom: number } | null;
  controls: { left: number; top: number; right: number; bottom: number }[];
  coverShown: boolean;
}

const CASES: Viewport[] = [
  { width: 390, height: 844 },
  { width: 360, height: 640 },
];

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

beforeAll(async () => {
  server = await createServer({
    configFile: 'vite.demo.config.ts',
    logLevel: 'error',
    server: { port: 0, hmr: false, watch: null },
  });
  await server.listen();
  browser = await chromium.launch({
    args: ['--use-angle=gl', '--enable-unsafe-swiftshader'],
  });
}, 120_000);

afterAll(async () => {
  await closeTrackedPages();
  await browser?.close();
  await server?.close();
});

/** Forces seed 7: the host shifts the raw value right one bit (14 >>> 1 === 7). */
async function seedPage(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const original = Crypto.prototype.getRandomValues;
    let used = false;
    (Crypto.prototype as unknown as Record<string, unknown>).getRandomValues = function (
      array: unknown,
    ): unknown {
      if (!used && array instanceof Uint32Array && array.length === 1) {
        used = true;
        array[0] = 14;
        return array;
      }
      return (original as (array: unknown) => unknown).call(this, array);
    };
  });
}

async function mountGame2D(page: Page): Promise<void> {
  const base = server!.resolvedUrls!.local[0]!;
  await page.goto(`${base}?qc=1&renderer=phaser&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
  await prepareBrowserTeardown(page);
  await page.locator('[data-helper]').uncheck();
  await page.click(`[data-story="${STORY_ID}"]`);
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  await page.waitForSelector('.apk2d-answer:not(:disabled)', { timeout: 90_000 });
}

/** Waits until the opening presentation settles: idle with a synced rail. */
async function waitSettled(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const hook = (window as unknown as { __apk3dView2d?: { busy: () => boolean; state: () => unknown } })
        .__apk3dView2d;
      if (!hook || hook.busy()) return false;
      const state = hook.state() as { missiles: unknown[]; phase: string };
      if (state.phase !== 'playing') return false;
      return (
        document.querySelectorAll('.md-rail-item').length === (state.missiles as unknown[]).length &&
        (state.missiles as unknown[]).length > 0
      );
    },
    undefined,
    { timeout: 90_000 },
  );
  await page.waitForTimeout(800);
}

/** Reads the 2D rail items, the attached badges, and the held missiles. */
async function sampleScene(page: Page): Promise<SceneSample> {
  return (await page.evaluate(`(() => {
    const boxOf = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    const items = [...document.querySelectorAll('.md-rail-item')].map((el) => {
      const r = el.getBoundingClientRect();
      const b = el.querySelector('b, .md-meaning');
      return {
        marker: el.getAttribute('data-marker') ?? '',
        missileId: el.getAttribute('data-missile') ?? '',
        meaning: b ? (b.textContent ?? '') : (el.textContent ?? ''),
        active: el.getAttribute('data-active') === 'true' || el.getAttribute('aria-current') === 'true',
        box: boxOf(r),
        visible: r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none'
          && getComputedStyle(el).visibility !== 'hidden',
      };
    });
    const badges = [...document.querySelectorAll('.md-badge')].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        marker: el.getAttribute('data-marker') ?? '',
        missileId: el.getAttribute('data-missile') ?? '',
        text: (el.textContent ?? '').trim(),
        box: boxOf(r),
      };
    });
    const canvas = document.querySelector('canvas');
    const controls = [...document.querySelectorAll('.md2d-controls button, .apk2d-answer')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })
      .map((e) => boxOf(e.getBoundingClientRect()));
    const state = window.__apk3dView2d.state();
    const cover = document.querySelector('.apk3d-turn');
    return {
      items,
      badges,
      missiles: state.missiles.map((m) => ({ id: m.id, prompt: m.prompt })),
      heldCount: state.missiles.length,
      canvas: canvas ? boxOf(canvas.getBoundingClientRect()) : null,
      controls,
      coverShown: !!cover && getComputedStyle(cover).display !== 'none',
    };
  })()`)) as SceneSample;
}

/** One shared 2D page across both viewports; each case only resizes and re-samples. */
let sharedPage: Page | undefined;
async function sharedSeededPage(): Promise<Page> {
  if (sharedPage && !sharedPage.isClosed()) return sharedPage;
  sharedPage = undefined;
  const page = trackPage(await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }));
  try {
    await seedPage(page);
    await mountGame2D(page);
    await waitSettled(page);
    sharedPage = page;
    return page;
  } catch (error) {
    await closePage(page);
    throw error;
  }
}

for (const viewport of CASES) {
  const name = `2D rail badges ${viewport.width}x${viewport.height} link every missile to one item`;
  it(
    name,
    async () => {
      const page = await sharedSeededPage();
      const failures: string[] = [];
      const label = `${viewport.width}x${viewport.height} 2D`;
      await page.setViewportSize(viewport);
      await waitSettled(page);
      const sample = await sampleScene(page);
      if (sample.coverShown) {
        failures.push(`${label}: the turn cover shows on a playable size`);
      }
      expect(
        sample.missiles.length,
        `${label}: the opening round holds missiles (labeled count)`,
      ).toBeGreaterThan(0);
      // The sample is only meaningful when the rail shows every held
      // missile; a wave-transition desync would fail here, not on badges.
      expect(sample.items.length, `${label}: the rail holds one item per held missile (labeled count)`).toBe(
        sample.heldCount,
      );
      const markers = sample.items.map((item) => item.marker);
      if (!(new Set(markers).size === markers.length)) {
        failures.push(`${label}: rail markers are not unique (${markers.join(',')})`);
      }
      for (const missile of sample.missiles) {
        const item = sample.items.find((candidate) => candidate.missileId === missile.id);
        if (!item) {
          failures.push(`${label}: no rail item names missile ${missile.id}`);
          continue;
        }
        if (!item.meaning.includes(missile.prompt)) {
          failures.push(`${label}: the item for ${missile.id} does not hold "${missile.prompt}"`);
        }
        if (!(item.marker.length > 0)) {
          failures.push(`${label}: the item for ${missile.id} carries no marker`);
          continue;
        }
        if (!item.visible) {
          failures.push(`${label}: the item for ${missile.id} is not visible`);
        }
        const badge = sample.badges.filter(
          (candidate) => candidate.marker === item.marker && candidate.missileId === missile.id,
        );
        if (!(badge.length === 1)) {
          failures.push(
            `${label}: marker "${item.marker}" for ${missile.id} matches ${badge.length} attached badges` +
              ` (want exactly 1 rail item and 1 badge)`,
          );
          continue;
        }
        const at = badge[0]!;
        const width = at.box.right - at.box.left;
        const height = at.box.bottom - at.box.top;
        if (!(width > 0 && height > 0)) {
          failures.push(`${label}: the badge for ${missile.id} has no visible box (never attached)`);
          continue;
        }
        if (!at.text.includes(item.marker)) {
          failures.push(`${label}: the badge for ${missile.id} shows no number "${item.marker}"`);
        }
        if (sample.canvas) {
          const canvas = sample.canvas;
          const insideCanvas =
            at.box.left >= canvas.left - 0.5 &&
            at.box.top >= canvas.top - 0.5 &&
            at.box.right <= canvas.right + 0.5 &&
            at.box.bottom <= canvas.bottom + 0.5;
          if (!insideCanvas) {
            failures.push(`${label}: the badge for ${missile.id} leaves the scene`);
          }
        }
        for (const zone of sample.controls) {
          const hit =
            at.box.left < zone.right - 0.5 &&
            at.box.right > zone.left + 0.5 &&
            at.box.top < zone.bottom - 0.5 &&
            at.box.bottom > zone.top + 0.5;
          if (hit) {
            failures.push(`${label}: the badge for ${missile.id} covers a HUD control`);
          }
        }
      }
      // Every badge must match exactly one rail item: an extra badge whose
      // marker matches no rail item must fail, not pass silently.
      for (const badge of sample.badges) {
        const owners = sample.items.filter((item) => item.marker === badge.marker);
        if (!(owners.length === 1)) {
          failures.push(
            `${label}: badge marker "${badge.marker}" matches ${owners.length} rail items (want 1)`,
          );
        }
      }
      expect(
        failures,
        `every 2D missile links to one rail item by a shared marker at ${label} — failures:\n${failures.join('\n')}`,
      ).toEqual([]);
    },
    180_000,
  );
}
