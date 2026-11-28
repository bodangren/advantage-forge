import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';

/**
 * Rail scroll contract for the Magic Defense meaning rail (A-R16-RAIL-SCROLL,
 * C-R16-1, FR-10).
 *
 * A user scroll persists: the rail scrolls to the active item only when the
 * ACTIVE item changes (or a new item arrives and the active item would be
 * hidden), not on every frame. Today `MeaningRail.measure` calls
 * `scrollIntoView` on the active row on every measure, and the 3D HUD calls
 * measure every frame, so a manual scroll of 66 px returns to 4 px on the
 * next measure. The crowded 3D rail is contained, and the cover and pause
 * behavior stay as they are; only the scroll timing and the clipped active
 * meaning change.
 *
 * - `a manual rail scroll persists across frames` drives the real MeaningRail
 *   in a 250 px strip (the Review A repro): three long items, active set,
 *   manual scrollLeft 66, ten more measures. It fails now (66 reverts to 4).
 * - `an active change scrolls the new active item into view` is the passing
 *   guard Green must keep: hiding an item then activating it reveals it.
 * - `the active meaning stays visible at 320x480 with 150% text` is the live
 *   C-R16-1 pin: after every observed active change, the active item is
 *   inside the rail's visible box, its text is >= 11 px, and its meaning
 *   fits without internal scrolling (scrollHeight <= clientHeight).
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const CORRECT_CASTS = 8;
const SAMPLED_CASTS = 3;
const MIN_TEXT_PX = 11;

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

const RAIL_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view/meaning-rail.ts')}`;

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
  await sharedPage?.close().catch(() => undefined);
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
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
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

async function playOneCorrectCast(page: Page): Promise<boolean> {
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
    const correct = current.choices.find((choice) => !choice.blocked && choice.term === term)?.index ?? null;
    return { correct, wordId: current.wordId };
  });
  if (!round || round.correct === null) return false;
  await page.click(`.card.on [data-choice="${round.correct}"]`);
  await page.waitForFunction(
    (prev: string) => {
      const prompt = document.querySelector('.card.on .prompt');
      return (
        !!prompt &&
        (prompt.textContent ?? '') !== prev &&
        !document.querySelector('.card.on .picked') &&
        !!document.querySelector('.card.on [data-choice]:not([disabled])')
      );
    },
    round.wordId,
    { timeout: 60_000 },
  );
  await page.waitForSelector('.card.on [data-choice]');
  return true;
}

async function settle(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const card = document.querySelector('.card.on');
    return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
  });
  await page.waitForTimeout(800);
}

async function applyTextScale(page: Page, percent: number): Promise<void> {
  await page.evaluate((scale: number) => {
    document.getElementById('rail-scroll-font')?.remove();
    const style = document.createElement('style');
    style.id = 'rail-scroll-font';
    style.textContent =
      `.md-rail-item, .md-rail-item b, .md-rail-item .md-meaning { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag b { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag small { font-size: ${(11 * scale) / 100}px !important; }`;
    document.head.append(style);
  }, percent);
  await page.waitForTimeout(600);
}

/** Mounts the seed-7 round once and shares the page across the scroll cases. */
let sharedPage: Page | undefined;
async function sharedSeededPage(): Promise<Page> {
  if (sharedPage && !sharedPage.isClosed()) return sharedPage;
  sharedPage = undefined;
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await seedPage(page);
  await mountGame(page);
  sharedPage = page;
  return page;
}

interface ScrollProbe {
  overflow: boolean;
  clientWidth: number;
  scrollWidth: number;
  before: number;
  after: number;
}

it('a manual rail scroll persists across frames', async () => {
  const page = await sharedSeededPage();
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const railUrl = ' +
    JSON.stringify(RAIL_URL) +
    '; const mod = await import(railUrl);' +
    ' const host = document.createElement("div");' +
    ' host.id = "rail-scroll-pin";' +
    ' host.style.cssText = "position:fixed;left:0;top:0;width:250px;z-index:1;";' +
    ' document.body.append(host);' +
    ' const rail = new mod.MeaningRail(host, document.body, "missile");' +
    ' const long = "ความหมายยาว ".repeat(18);' +
    ' rail.add("k1", long + "one", "m-1");' +
    ' rail.add("k2", long + "two", "m-2");' +
    ' rail.add("k3", long + "three", "m-3");' +
    ' const free = { left: 0, top: 0, right: 250, bottom: 480 };' +
    ' rail.measure(free, 480);' +
    ' await new Promise(requestAnimationFrame);' +
    ' rail.measure(free, 480);' +
    ' rail.setActive("k1");' +
    ' const max = rail.el.scrollWidth - rail.el.clientWidth;' +
    ' rail.el.scrollLeft = Math.min(66, max);' +
    ' const before = rail.el.scrollLeft;' +
    ' for (let i = 0; i < 10; i += 1) {' +
    ' await new Promise(requestAnimationFrame); rail.measure(free, 480); }' +
    ' const result = { overflow: rail.el.scrollWidth > rail.el.clientWidth + 1,' +
    ' clientWidth: rail.el.clientWidth, scrollWidth: rail.el.scrollWidth,' +
    ' before, after: rail.el.scrollLeft };' +
    ' rail.dispose(); host.remove(); return result; })()';
  const probe = (await page.evaluate(code)) as ScrollProbe;
  expect(
    probe.overflow,
    `the pin overflows its 250 px strip (client ${probe.clientWidth}, scroll ${probe.scrollWidth})`,
  ).toBe(true);
  expect(
    probe.after,
    `a manual scroll of ${probe.before} px persists across 10 measures (rail scrolls to the` +
      ` active item only when the active item changes, not every frame); got ${probe.after}`,
  ).toBeGreaterThan(probe.before - 2);
}, 180_000);

it('an active change scrolls the new active item into view', async () => {
  const page = await sharedSeededPage();
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const railUrl = ' +
    JSON.stringify(RAIL_URL) +
    '; const mod = await import(railUrl);' +
    ' const host = document.createElement("div");' +
    ' host.id = "rail-active-pin";' +
    ' host.style.cssText = "position:fixed;left:0;top:0;width:250px;z-index:1;";' +
    ' document.body.append(host);' +
    ' const rail = new mod.MeaningRail(host, document.body, "missile");' +
    ' const long = "ความหมายยาว ".repeat(18);' +
    ' rail.add("k1", long + "one", "m-1");' +
    ' rail.add("k2", long + "two", "m-2");' +
    ' rail.add("k3", long + "three", "m-3");' +
    ' const free = { left: 0, top: 0, right: 250, bottom: 480 };' +
    ' rail.measure(free, 480);' +
    ' await new Promise(requestAnimationFrame);' +
    ' rail.measure(free, 480);' +
    ' rail.setActive("k1");' +
    ' const max = rail.el.scrollWidth - rail.el.clientWidth;' +
    ' rail.el.scrollLeft = max;' +
    ' rail.setActive("k3");' +
    ' await new Promise(requestAnimationFrame);' +
    ' const box = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });' +
    ' const railBox = box(rail.el.getBoundingClientRect());' +
    ' const item = rail.item("k3");' +
    ' const itemBox = item ? box(item.getBoundingClientRect()) : null;' +
    ' const visible = !!itemBox && itemBox.left < railBox.right - 0.5' +
    ' && itemBox.right > railBox.left + 0.5 && itemBox.top < railBox.bottom - 0.5' +
    ' && itemBox.bottom > railBox.top + 0.5;' +
    ' const result = { visible };' +
    ' rail.dispose(); host.remove(); return result; })()';
  const probe = (await page.evaluate(code)) as { visible: boolean };
  expect(
    probe.visible,
    'activating a hidden rail item scrolls it into view (Green keeps this when the per-frame scroll goes)',
  ).toBe(true);
}, 180_000);

interface ActiveSample {
  marker: string;
  meaning: string;
  fontPx: number;
  scrollHeight: number;
  clientHeight: number;
  overlapsRail: boolean;
}

it('the active meaning stays visible at 320x480 with 150% text', async () => {
  const page = await sharedSeededPage();
  const failures: string[] = [];
  const label = '320x480 @ 150% active';
  await page.setViewportSize({ width: 320, height: 480 });
  await settle(page);
  for (let step = 0; step < CORRECT_CASTS; step += 1) {
    if (!(await playOneCorrectCast(page))) break;
  }
  await applyTextScale(page, 150);
  await settle(page);
  const held = await page.locator('.md-rail-item').allInnerTexts();
  expect(
    held.some((text) => text.includes(LONGEST_LABEL)),
    `the longest Thai label is held at ${label}`,
  ).toBe(true);
  const seen = new Set<string>();
  for (let step = 0; step < SAMPLED_CASTS; step += 1) {
    const sample = (await page.evaluate(`(() => {
        const rail = document.querySelector('.md-rail');
        const active = document.querySelector('.md-rail-item.active');
        if (!rail || !active) return null;
        const meaning = active.querySelector('b, .md-meaning');
        const railBox = rail.getBoundingClientRect();
        const itemBox = active.getBoundingClientRect();
        return {
          marker: active.getAttribute('data-marker') ?? '',
          meaning: meaning ? (meaning.textContent ?? '') : '',
          fontPx: meaning ? parseFloat(getComputedStyle(meaning).fontSize) || 0 : 0,
          scrollHeight: meaning ? meaning.scrollHeight : 0,
          clientHeight: meaning ? meaning.clientHeight : 0,
          overlapsRail:
            itemBox.left < railBox.right - 0.5 &&
            itemBox.right > railBox.left + 0.5 &&
            itemBox.top < railBox.bottom - 0.5 &&
            itemBox.bottom > railBox.top + 0.5,
        };
      })()`)) as ActiveSample | null;
    if (!sample) {
      failures.push(`${label} sample ${step}: no active rail item is shown`);
      break;
    }
    seen.add(sample.marker);
    if (!sample.overlapsRail) {
      failures.push(
        `${label} sample ${step}: the active item (marker "${sample.marker}") is outside the rail's visible box`,
      );
    }
    if (!(sample.fontPx >= MIN_TEXT_PX)) {
      failures.push(
        `${label} sample ${step}: the active meaning renders ${sample.fontPx.toFixed(1)} CSS px text,` +
          ` below the ${MIN_TEXT_PX} floor`,
      );
    }
    if (!(sample.scrollHeight <= sample.clientHeight + 1)) {
      failures.push(
        `${label} sample ${step}: the active meaning (marker "${sample.marker}") clips` +
          ` ${sample.scrollHeight.toFixed(0)} px of text into a ${sample.clientHeight.toFixed(0)} px box` +
          ` — the student cannot read "${sample.meaning.slice(0, 24)}…" without scrolling inside the item`,
      );
    }
    if (!(await playOneCorrectCast(page))) break;
    await settle(page);
  }
  expect(
    seen.size,
    `${label}: the pin observes an active change (saw markers ${[...seen].join(',') || 'none'})`,
  ).toBeGreaterThan(1);
  expect(
    failures,
    `the active meaning stays visible whenever the active item changes at ${label} — failures:\n${failures.join('\n')}`,
  ).toEqual([]);
}, 240_000);
