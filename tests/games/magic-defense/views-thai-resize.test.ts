import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, expect, it, onTestFinished } from 'vitest';

/**
 * Meaning rail resize regression for the Magic Defense 3D HUD (DEBT-R10-THAI-RESIZE,
 * FR-10).
 *
 * Orchestrator decision 2026-11-28: held meanings live in one reserved meaning rail,
 * not in floating tags. After every resize or rotation the rail must equal a fresh
 * mount at the new size: the same items in the same order, every item inside the
 * viewport, with no floating tag and no leader line left behind.
 *
 * Each case uses the real 3D HUD in Playwright with the deterministic seed 7 sequence
 * (raw random value 14, Helper off, pip-and-the-red-car, eight correct casts). Each
 * case must fail now with an AssertionError on the missing rail or the stale layout.
 */

const LONGEST_LABEL = 'การทำงานเป็นทีม';
const STORY_ID = 'pip-and-the-red-car';
const CORRECT_CASTS = 8;
const SETTLE_MS = 1500;

interface RailItemBox {
  marker: string;
  text: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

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

async function mountGame(page: Page): Promise<void> {
  const base = server!.resolvedUrls!.local[0]!;
  await page.goto(`${base}?qc=1&renderer=three&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true');
  await page.locator('[data-helper]').uncheck();
  await page.click(`[data-story="${STORY_ID}"]`);
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  await page.waitForSelector('.card.on [data-choice]');
  await page.waitForFunction(() => {
    const card = document.querySelector('.card.on');
    return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
  });
}

async function playCorrectCasts(page: Page, count: number): Promise<void> {
  for (let step = 0; step < count; step += 1) {
    const round = await page.evaluate(() => {
      const state = (window as unknown as { __apk3dGame?: { sim: { state: unknown } } }).__apk3dGame?.sim
        .state as
        | {
            phase: string;
            round: {
              wordId: string;
              choices: { index: number; term: string; blocked?: boolean }[];
            } | null;
            targets: { id: string; term: string }[];
          }
        | undefined;
      if (!state || state.phase !== 'playing' || !state.round) return null;
      const current = state.round;
      const term = state.targets.find((target) => target.id === current.wordId)?.term;
      const correct =
        current.choices.find((choice) => !choice.blocked && choice.term === term)?.index ?? null;
      return { correct };
    });
    if (!round || round.correct === null) break;
    const before = (await page.locator('.card.on .prompt').textContent()) ?? '';
    await page.click(`.card.on [data-choice="${round.correct}"]`);
    await page.waitForFunction(
      (prev: string) => {
        const prompt = document.querySelector('.card.on .prompt');
        return !!prompt && (prompt.textContent ?? '') !== prev;
      },
      before,
      { timeout: 20_000 },
    );
    await page.waitForSelector('.card.on [data-choice]');
    await page.waitForFunction(() => {
      const card = document.querySelector('.card.on');
      return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
    });
  }
}

async function settleCard(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const card = document.querySelector('.card.on');
    return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
  });
  await page.waitForTimeout(SETTLE_MS);
}

async function readRail(page: Page): Promise<RailItemBox[]> {
  return page.evaluate(() => {
    return [...document.querySelectorAll('.md-rail-item')].map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        marker: el.getAttribute('data-marker') ?? '',
        text: el.textContent ?? '',
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      };
    });
  });
}

async function readLeftovers(page: Page): Promise<{ floating: number; leaders: number }> {
  return page.evaluate(() => ({
    floating: document.querySelectorAll('.md-tag').length,
    leaders:
      document.querySelectorAll('.md-leader').length +
      document.querySelectorAll('.apk3d-layer.md-game svg line, .apk3d-layer.md-game svg path').length,
  }));
}

async function mountSeededAt(width: number, height: number): Promise<Page> {
  const page = await browser!.newPage({ viewport: { width, height }, hasTouch: true });
  onTestFinished(() => page.close());
  await seedPage(page);
  await mountGame(page);
  await playCorrectCasts(page, CORRECT_CASTS);
  await settleCard(page);
  return page;
}

function thaiItems(items: RailItemBox[]): RailItemBox[] {
  return items.filter((item) => /[ก-๙]/.test(item.text));
}

async function readFreshThaiItems(): Promise<RailItemBox[]> {
  const fresh = await mountSeededAt(390, 844);
  try {
    return thaiItems(await readRail(fresh));
  } finally {
    await fresh.close();
  }
}

function expectInsideViewport(items: RailItemBox[], width: number, context: string): void {
  expect(items.length, `at least one rail item is held (${context})`).toBeGreaterThan(0);
  for (const item of items) {
    expect
      .soft(item.left, `rail item stays inside the left edge after ${context}: ${item.marker}`)
      .toBeGreaterThanOrEqual(0);
    expect
      .soft(item.right, `rail item stays inside the right edge after ${context}: ${item.marker}`)
      .toBeLessThanOrEqual(width);
  }
  const failed = items.filter((item) => item.left < 0 || item.right > width);
  expect(
    failed.length,
    `every rail item is fully inside the viewport after ${context}, offscreen: ${failed
      .map((item) => `${item.marker}@${item.left.toFixed(2)}..${item.right.toFixed(2)}`)
      .join('; ')}`,
  ).toBe(0);
}

function expectMatchesFresh(resized: RailItemBox[], fresh: RailItemBox[], context: string): void {
  const byMarker = new Map(fresh.map((item) => [item.marker, item]));
  expect(resized.length, `the rail holds the same item count as the fresh mount (${context})`).toBe(
    fresh.length,
  );
  for (const item of resized) {
    const mate = byMarker.get(item.marker);
    expect(mate, `the fresh mount holds the same marker after ${context}: ${item.marker}`).toBeDefined();
    if (!mate) continue;
    expect(
      Math.abs(item.left - mate.left) <= 1 && Math.abs(item.right - mate.right) <= 1,
      `rail item marker "${item.marker}" equals the fresh mount after ${context}: ` +
        `${item.left.toFixed(2)}..${item.right.toFixed(2)} vs fresh ` +
        `${mate.left.toFixed(2)}..${mate.right.toFixed(2)}`,
    ).toBe(true);
  }
}

async function expectNoLeftovers(page: Page, context: string): Promise<void> {
  const leftovers = await readLeftovers(page);
  expect(leftovers.floating, `no floating meaning tag remains after ${context} (labeled count)`).toBe(0);
  expect(leftovers.leaders, `no leader line remains after ${context} (labeled count)`).toBe(0);
}

it('live resize 360x640 -> 390x844 keeps the rail equal to a fresh mount', async () => {
  const freshItems = await readFreshThaiItems();
  const page = await mountSeededAt(360, 640);
  try {
    const held = thaiItems(await readRail(page));
    expect(
      held.some((item) => item.text.includes(LONGEST_LABEL)),
      'the longest Thai label is held before the resize',
    ).toBe(true);
    await page.setViewportSize({ width: 390, height: 844 });
    await settleCard(page);
    const resized = thaiItems(await readRail(page));
    expectInsideViewport(resized, 390, 'live resize 360x640 -> 390x844');
    expectMatchesFresh(resized, freshItems, 'live resize 360x640 -> 390x844');
    await expectNoLeftovers(page, 'live resize 360x640 -> 390x844');
  } finally {
    await page.close();
  }
}, 180_000);

it('seed 7 rotation 390x844 -> 844x390 -> 390x844 keeps the rail inside with no overlap', async () => {
  const page = await mountSeededAt(390, 844);
  try {
    const held = thaiItems(await readRail(page));
    expect(
      held.some((item) => item.text.includes(LONGEST_LABEL)),
      'the longest Thai label is held before the rotation',
    ).toBe(true);
    await page.setViewportSize({ width: 844, height: 390 });
    await settleCard(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await settleCard(page);
    const items = thaiItems(await readRail(page));
    const controls = await page.evaluate(() => {
      const out: { left: number; top: number; right: number; bottom: number }[] = [];
      for (const el of document.querySelectorAll(
        '.apk3d-layer.md-game .md-status .place, .apk3d-layer.md-game .md-status .md-castles, .apk3d-layer.md-game .md-status button, .apk3d-layer.md-game .card.on button',
      )) {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        out.push({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
      }
      return out;
    });
    expectInsideViewport(items, 390, 'rotation back to 390x844');
    const hitsControl = items.flatMap((item) =>
      controls
        .filter(
          (control) =>
            item.left < control.right &&
            item.right > control.left &&
            item.top < control.bottom &&
            item.bottom > control.top,
        )
        .map((_, index) => `${item.marker} overlaps control ${index}`),
    );
    expect(
      hitsControl.length,
      `no rail item overlaps a HUD control after the rotation: ${hitsControl.join('; ')}`,
    ).toBe(0);
    await expectNoLeftovers(page, 'rotation back to 390x844');
  } finally {
    await page.close();
  }
}, 180_000);

it('resize storm across five sizes ends with the rail equal to the fresh mount', async () => {
  const sizes = [320, 844, 1280, 320, 360, 390] as const;
  const heights = [480, 390, 720, 480, 640, 844] as const;
  const freshItems = await readFreshThaiItems();
  const page = await mountSeededAt(320, 480);
  try {
    const held = thaiItems(await readRail(page));
    expect(
      held.some((item) => item.text.includes(LONGEST_LABEL)),
      'the longest Thai label is held before the storm',
    ).toBe(true);
    for (let i = 1; i < sizes.length; i += 1) {
      await page.setViewportSize({ width: sizes[i]!, height: heights[i]! });
      await page.waitForTimeout(600);
    }
    await settleCard(page);
    const stormed = thaiItems(await readRail(page));
    expectInsideViewport(stormed, 390, 'resize storm ending at 390x844');
    expectMatchesFresh(stormed, freshItems, 'resize storm ending at 390x844');
    await expectNoLeftovers(page, 'resize storm ending at 390x844');
  } finally {
    await page.close();
  }
}, 180_000);
