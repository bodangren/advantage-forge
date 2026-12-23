import { chromium, type Browser } from 'playwright';
import { createServer } from 'vite';
import { expect, it, onTestFinished } from 'vitest';

/**
 * Compact landscape (480x320) is out of play for Magic Defense (orchestrator decision
 * 2026-11-28): the game shows the kit turn cover (`.apk3d-turn`, as Rune Match does),
 * pauses, and keeps nothing under the cover interactive. This file previously pinned
 * tag readability at 150% text after rotation to 480x320; it now pins the turn cover
 * at that size instead, the meaning rail behind it, and the resume back to portrait.
 * Orchestrator decision 2026-11-28 moves held meanings into `.md-rail-item` rows, so
 * the meaning probes below read the rail instead of floating `.md-tag` labels.
 */

it('shows the kit turn cover at 480x320 with 150% text and resumes on return to portrait', async () => {
  const server = await createServer({
    configFile: 'vite.demo.config.ts',
    logLevel: 'error',
    server: { port: 0, hmr: false, watch: null },
  });
  let browser: Browser | undefined;
  try {
    await server.listen();
    browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    onTestFinished(() => page.close());
    // Raw seed 14 gives game seed 7.
    await page.addInitScript(() => {
      const original = Crypto.prototype.getRandomValues;
      let first = true;
      (Crypto.prototype as unknown as Record<string, unknown>).getRandomValues = function (array: unknown) {
        if (first && array instanceof Uint32Array && array.length === 1) {
          first = false;
          array[0] = 14;
          return array;
        }
        return (original as (array: unknown) => unknown).call(this, array);
      };
    });
    await page.goto(`${server.resolvedUrls!.local[0]}?qc=1&renderer=three&stories=fixtures`);
    await page.waitForFunction('window.__apk3dReady === true');
    await page.locator('[data-helper]').uncheck();
    await page.click('[data-story="pip-and-the-red-car"]');
    await page.click('[data-game="magic-defense"]');
    await page.click('[data-read]');
    await page.waitForSelector('.reader.on .para');
    await page.click('[data-next]');
    await page.click('.briefing-screen.on [data-start]');
    await page.waitForSelector('.card.on [data-choice]');
    for (let i = 0; i < 8; i++) {
      const round = await page.evaluate(() => {
        const sim = (
          window as unknown as {
            __apk3dGame: {
              sim: {
                state: {
                  casts: number;
                  targets: { id: string; term: string }[];
                  round: {
                    wordId: string;
                    prompt: string;
                    choices: { index: number; term: string; blocked: boolean }[];
                  };
                };
              };
            };
          }
        ).__apk3dGame.sim.state;
        return {
          casts: sim.casts,
          prompt: sim.round.prompt,
          answer: sim.round.choices.find(
            (c) => !c.blocked && c.term === sim.targets.find((t) => t.id === sim.round.wordId)?.term,
          )?.index,
        };
      });
      expect(round.casts).toBe(i);
      expect(round.answer).toBeDefined();
      await page.click(`.card.on [data-choice="${round.answer}"]`);
      await page.waitForFunction(
        (previous) => {
          const prompt = document.querySelector('.card.on .prompt');
          return prompt && prompt.textContent !== previous && !document.querySelector('.card.on .picked');
        },
        round.prompt,
        { timeout: 60_000 },
      );
      await page.waitForSelector('.card.on [data-choice]');
    }
    const rail = await page.locator('.md-rail-item').allInnerTexts();
    expect(rail.length, 'the rail holds three held meanings (labeled count)').toBe(3);
    for (const label of ['การทำงานเป็นทีม', 'เศร้า', 'เล็ก']) {
      expect(
        rail.some((text) => text.includes(label)),
        `the rail holds the meaning "${label}"`,
      ).toBe(true);
    }
    await page.addStyleTag({
      content:
        '.md-rail-item .md-meaning { font-size: 27px !important; } .md-rail-item .md-marker { font-size: 16.5px !important; }',
    });
    await page.setViewportSize({ width: 320, height: 480 });
    await page.waitForTimeout(500);
    await page.setViewportSize({ width: 480, height: 320 });
    await page.waitForTimeout(1000);
    // The kit turn cover shows and fills the compact landscape viewport.
    const cover = await page.evaluate(() => {
      const el = document.querySelector('.apk3d-turn');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        display: getComputedStyle(el).display,
        box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
      };
    });
    expect(cover, 'the kit turn cover is shown at 480x320').not.toBeNull();
    expect(cover!.display, 'the cover is visible').not.toBe('none');
    expect(cover!.box.left, 'the cover fills the viewport from the left').toBeLessThanOrEqual(0);
    expect(cover!.box.top, 'the cover fills the viewport from the top').toBeLessThanOrEqual(0);
    expect(cover!.box.right, 'the cover fills the viewport to the right').toBeGreaterThanOrEqual(480);
    expect(cover!.box.bottom, 'the cover fills the viewport to the bottom').toBeGreaterThanOrEqual(320);
    // The game clock is paused: no rail item moves over 1 s.
    const drift = await page.evaluate(async () => {
      const boxes = () =>
        [...document.querySelectorAll('.md-rail-item')].map((el) => {
          const r = el.getBoundingClientRect();
          return [r.left, r.top, r.right, r.bottom];
        });
      const before = boxes();
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const after = boxes();
      return Math.max(...before.flatMap((box, i) => box.map((v, k) => Math.abs(v - after[i]![k]!))));
    });
    expect(drift, 'no missile moves over 1 s under the cover').toBeLessThanOrEqual(0.5);
    // Nothing under the cover is clickable: a tap on an answer casts no spell.
    const casts = await page.evaluate(() => {
      const sim = (window as unknown as { __apk3dGame: { sim: { state: { casts: number } } } }).__apk3dGame
        .sim.state;
      return sim.casts;
    });
    const center = await page.evaluate(() => {
      const first = document.querySelector('.card.on button');
      if (!first) return null;
      const r = first.getBoundingClientRect();
      return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    });
    expect(center, 'an answer button is shown under the cover').not.toBeNull();
    await page.mouse.click(center!.x, center!.y);
    await page.waitForTimeout(500);
    const castsAfter = await page.evaluate(
      () =>
        (window as unknown as { __apk3dGame: { sim: { state: { casts: number } } } }).__apk3dGame.sim.state
          .casts,
    );
    expect(castsAfter, 'a tap under the cover casts no spell').toBe(casts);
    // Rotating back to portrait resumes: the cover hides and the rail shows again.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(1000);
    const resumed = await page.evaluate(() => {
      const el = document.querySelector('.apk3d-turn');
      const tags = [...document.querySelectorAll('.md-rail-item')].map((tag) => tag.textContent);
      return {
        coverShown: !!el && getComputedStyle(el).display !== 'none',
        tags,
      };
    });
    expect(resumed.coverShown, 'the cover hides after rotating back to portrait').toBe(false);
    expect(resumed.tags.length, 'the held meanings show again after resume').toBeGreaterThanOrEqual(1);
  } finally {
    await browser?.close();
    await server.close();
  }
}, 180_000);
