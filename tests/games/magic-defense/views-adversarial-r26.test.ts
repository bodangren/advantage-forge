import { resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import type { MagicDefenseState } from '../../../src/games/magic-defense/core/types.js';
import { closePage, closeTrackedPages, prepareBrowserTeardown, trackPage } from './browser-teardown.js';

let browser: Browser;
let server: ViteDevServer;
const answer = '.apk2d-answer:not(:disabled)';
const cover = '.apk3d-turn';

beforeAll(async () => {
  server = await createServer({
    configFile: 'vite.demo.config.ts',
    logLevel: 'error',
    server: { port: 0, hmr: false, watch: null },
    optimizeDeps: { include: ['phaser'] },
  });
  await server.listen();
  browser = await chromium.launch({ args: ['--use-angle-gl', '--enable-unsafe-swiftshader'] });
}, 120_000);

afterAll(async () => {
  await closeTrackedPages();
  await browser?.close();
  await server?.close();
});

async function mount(game: string): Promise<Page> {
  const page = trackPage(await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }));
  await page.addInitScript(() => {
    const original = Crypto.prototype.getRandomValues;
    let used = false;
    (Crypto.prototype as unknown as Record<string, unknown>).getRandomValues = function (array: unknown) {
      if (!used && array instanceof Uint32Array && array.length === 1) {
        used = true;
        array[0] = 14;
        return array;
      }
      return (original as (array: unknown) => unknown).call(this, array);
    };
  });
  await page.goto(`${server.resolvedUrls!.local[0]}?qc=1&renderer=phaser&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
  await prepareBrowserTeardown(page);
  const url = `/@fs${resolve(process.cwd(), 'src/apk3d/view2d/card2d.ts')}`;
  await page.evaluate(`(async () => {
    const { Card2D } = await import(${JSON.stringify(url)});
    const original = Card2D.prototype.choose;
    Card2D.prototype.choose = function (...args) {
      window.__r26Card = this;
      return original.apply(this, args);
    };
  })()`);
  await page.locator('[data-helper]').uncheck();
  await page.click('[data-story="pip-and-the-red-car"]');
  await page.click(`[data-game="${game}"]`);
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  return page;
}

async function state(page: Page): Promise<MagicDefenseState> {
  return page.evaluate('window.__apk3dView2d.state()');
}

async function settle(page: Page): Promise<void> {
  await page.waitForFunction(
    `window.__apk3dView2d && !window.__apk3dView2d.busy() && document.querySelector('${answer}')`,
    undefined,
    { timeout: 30_000 },
  );
}

async function resize(page: Page, width: number, height: number, shown: boolean): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.waitForFunction(
    ({ shown, cover }) => {
      const el = document.querySelector(cover);
      return el && (getComputedStyle(el).display !== 'none') === shown;
    },
    { shown, cover },
    { timeout: 10_000 },
  );
  await page.waitForTimeout(180);
  if (shown) {
    expect(await page.locator(answer).count()).toBe(0);
    expect(await page.locator(cover).getAttribute('aria-hidden')).toBe('false');
    expect(await page.locator(cover).boundingBox()).toEqual({ x: 0, y: 0, width, height });
  }
  console.log(
    'R26 viewport',
    width,
    height,
    'cover',
    shown,
    await page.evaluate(() => ({
      focus: document.activeElement?.className,
      enabled: document.querySelectorAll('.apk2d-answer:not(:disabled)').length,
    })),
  );
}

async function geometry(page: Page): Promise<void> {
  // The capture wraps choose only. The real Card2D supplies every chip and button.
  const sample = (await page.evaluate(`(() => {
    const c = window.__r26Card;
    const canvas = c.scene.game.canvas.getBoundingClientRect();
    const sx = canvas.width / c.scene.scale.width;
    const sy = canvas.height / c.scene.scale.height;
    const rect = (left, top, width, height) => ({left, top, right:left+width, bottom:top+height});
    const chips = c.answerChips.map(chip => rect(
      canvas.left+(c.box.x+chip.x-chip.width/2)*sx,
      canvas.top+(c.box.y+chip.y-chip.height/2)*sy, chip.width*sx, chip.height*sy));
    const buttons = c.answerButtons.map(button => {
      const r = button.getBoundingClientRect();
      return rect(r.left,r.top,r.width,r.height);
    });
    const overlap = (a,b) => Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left)) *
      Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
    const area = a => (a.right-a.left)*(a.bottom-a.top);
    return { chips, buttons, canvas:rect(canvas.left,canvas.top,canvas.width,canvas.height),
      matched: chips.map((chip,i)=>overlap(chip,buttons[i])/Math.min(area(chip),area(buttons[i]))),
      pair: buttons.flatMap((a,i)=>buttons.slice(i+1).map(b=>overlap(a,b))),
      thai: parseFloat(getComputedStyle(document.querySelector('.md-meaning')).fontSize) };
  })()`)) as {
    chips: { left: number; top: number; right: number; bottom: number }[];
    buttons: { left: number; top: number; right: number; bottom: number }[];
    canvas: { left: number; top: number; right: number; bottom: number };
    matched: number[];
    pair: number[];
    thai: number;
  };
  console.log('R26 geometry', JSON.stringify(sample));
  expect(sample.chips.length).toBeGreaterThan(0);
  expect(sample.buttons).toHaveLength(sample.chips.length);
  expect(sample.thai).toBe(27);
  for (const chip of sample.chips) {
    expect(chip.left).toBeGreaterThanOrEqual(sample.canvas.left - 0.5);
    expect(chip.right).toBeLessThanOrEqual(sample.canvas.right + 0.5);
    expect(chip.top).toBeGreaterThanOrEqual(sample.canvas.top - 0.5);
    expect(chip.bottom).toBeLessThanOrEqual(sample.canvas.bottom + 0.5);
  }
  for (const button of sample.buttons) {
    expect(button.right - button.left).toBeGreaterThanOrEqual(43.5);
    expect(button.bottom - button.top).toBeGreaterThanOrEqual(43.5);
  }
  for (const ratio of sample.matched) expect(ratio).toBeGreaterThanOrEqual(0.7);
  for (const area of sample.pair) expect(area).toBe(0);
}

it('keeps input off across the exact landscape boundary and an in-flight wrong cast', async () => {
  const page = await mount('magic-defense');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await settle(page);
    await page.addStyleTag({
      content: '.md-rail-item, .md-rail-item b, .md-meaning {font-size:27px!important}',
    });
    const initial = await state(page);
    expect(initial.round).not.toBeNull();
    await page.locator(answer).first().focus();
    await resize(page, 800, 479, true);
    expect(await page.locator(answer).count()).toBe(0);
    expect(await page.evaluate(() => document.activeElement?.classList.contains('apk3d-turn'))).toBe(true);
    // The instruction must be reachable by keyboard, and no game answer can receive focus.
    await page.locator(cover).focus();
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => {
        const el = document.activeElement;
        return el === document.body || !!el?.closest('.apk3d-turn');
      });
      expect(focus).toBe(true);
      await page.keyboard.press('Enter');
    }
    expect(await state(page)).toEqual(initial);
    await resize(page, 800, 480, false);
    await settle(page);
    await resize(page, 479, 479, false);
    await settle(page);
    // Cross the factory's narrower threshold too; its pause must also release.
    await resize(page, 568, 320, true);
    await resize(page, 800, 479, true);
    await resize(page, 320, 568, false);
    await settle(page);
    expect(await state(page)).toEqual(initial);
    await geometry(page);
    for (const size of [
      { width: 800, height: 479 },
      { width: 390, height: 844 },
      { width: 800, height: 479 },
      { width: 320, height: 568 },
    ])
      await page.setViewportSize(size);
    await settle(page);
    await resize(page, 320, 568, false);
    expect(await state(page)).toEqual(initial);
    await geometry(page);

    const wrong = initial.round!.choices.find((choice) => choice.wordId !== initial.round!.wordId)!;
    expect(wrong).toBeDefined();
    await page.locator(`.apk2d-answer[data-id="${wrong.index}"]`).click();
    await page.waitForFunction(
      'window.__apk3dView2d.busy() && !!document.querySelector(".apk2d-answer.wrong")',
    );
    const committed = await state(page);
    expect(committed.casts).toBe(initial.casts + 1);
    expect(committed.castles.reduce((a, b) => a + b, 0)).toBe(initial.castles.reduce((a, b) => a + b, 0) - 1);
    await resize(page, 800, 479, true);
    // A new card created while the cover is shown must inherit the disabled state.
    await page.waitForFunction(
      '!window.__apk3dView2d.busy() && !!document.querySelector(".apk2d-answer")',
      undefined,
      { timeout: 30_000 },
    );
    expect(await page.locator(answer).count()).toBe(0);
    const target = await page.locator('.apk2d-answer').first().boundingBox();
    expect(target).not.toBeNull();
    await page.mouse.click(target!.x + target!.width / 2, target!.y + target!.height / 2);
    await page.keyboard.press('Enter');
    expect(await state(page)).toEqual(committed);
    await resize(page, 320, 568, false);
    await settle(page);
    expect(await state(page)).toEqual(committed);
    expect(await page.locator(`.apk2d-answer[data-id="${wrong.index}"]`).isDisabled()).toBe(true);
    await geometry(page);
    // A correct cast can end the round while a cover is shown. It must not consume a second answer.
    await resize(page, 390, 844, false);
    const right = committed.round!.choices.find((choice) => choice.wordId === committed.round!.wordId)!;
    await page.locator(`.apk2d-answer[data-id="${right.index}"]`).click();
    await page.waitForFunction(
      'window.__apk3dView2d.busy() && !!document.querySelector(".apk2d-answer.right")',
    );
    const solved = await state(page);
    expect(solved.casts).toBe(committed.casts + 1);
    expect(solved.coins).toBeGreaterThan(committed.coins);
    expect(solved.activeMissileId).not.toBe(committed.activeMissileId);
    await resize(page, 320, 568, false);
    await resize(page, 800, 479, true);
    await page.waitForFunction(
      '!window.__apk3dView2d.busy() && !!document.querySelector(".apk2d-answer")',
      undefined,
      { timeout: 30_000 },
    );
    expect(await page.locator(answer).count()).toBe(0);
    expect(await state(page)).toEqual(solved);
    await resize(page, 320, 568, false);
    await settle(page);
    expect(await state(page)).toEqual(solved);
    await geometry(page);
    expect(errors).toEqual([]);
  } finally {
    await closePage(page);
  }
}, 270_000);

it('keeps a non-Magic Defense Card2D game on the canvas answer path', async () => {
  const page = await mount('monster-encounters');
  type CanvasAnswerSample = { native: boolean; targets: unknown[]; widths: number[] };
  try {
    await page.waitForFunction(
      'window.__r26Card && window.__apk3dView2d.card().awaiting === "choice"',
      undefined,
      { timeout: 45_000 },
    );
    const before = await page.evaluate<CanvasAnswerSample>(`(() => {
      const c = window.__r26Card;
      return {native:c.nativeAnswers, targets:c.targets, widths:[...c.options.values()].map(v=>v.chip.width)};
    })()`);
    expect(before.native).toBe(false);
    expect(before.targets.length).toBeGreaterThan(0);
    expect(await page.locator('.apk2d-answer').count()).toBe(0);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForTimeout(500);
    expect(
      await page.evaluate<CanvasAnswerSample>(`(() => {
      const c = window.__r26Card;
      return {native:c.nativeAnswers, targets:c.targets,widths:[...c.options.values()].map(v=>v.chip.width)};
    })()`),
    ).toEqual(before);
    expect(await page.locator('.apk2d-answer').count()).toBe(0);
    console.log('R26 foreign card', JSON.stringify(before));
  } finally {
    await closePage(page);
  }
}, 270_000);
