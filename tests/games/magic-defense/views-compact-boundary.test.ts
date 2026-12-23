import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, expect, it, onTestFinished } from 'vitest';

/**
 * Compact breakpoint boundary for the Magic Defense 3D status bar (A-R10-1/C-R10-1).
 *
 * Orchestrator decision 2026-11-28 moves held meanings into `.md-rail-item` rows, so
 * the longest-label probe below reads the rail instead of floating `.md-tag` labels.
 * The contract is unchanged otherwise: for every viewport width in the set below, with
 * the 3D view mounted and the longest Thai label shown, every status control stays
 * fully inside the viewport, touch targets keep 44 CSS px, Tab never scrolls the layer,
 * and no two controls overlap. It never asserts which layout (one-row or two-row) the
 * CSS picks, so the fix may move the breakpoint.
 *
 * One shared page is mounted once and resized per width, so the file stays fast.
 */

const WIDTHS = [320, 336, 344, 352, 359, 360, 361, 375, 390, 400] as const;
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const MIN_TOUCH = 44;
const MAX_CASTS = 15;

interface TagWindow {
  __apk3dGame?: {
    sim: {
      state: {
        phase: string;
        round: {
          wordId: string;
          choices: { index: number; term: string; blocked?: boolean }[];
        } | null;
        targets: { id: string; term: string }[];
      };
    };
  };
}

interface Box {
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
  await sharedPage?.close().catch(() => undefined);
  await browser?.close();
  await server?.close();
});

async function roundState(page: Page): Promise<{ phase: string; correct: number | null } | null> {
  return page.evaluate(() => {
    const state = (window as unknown as TagWindow).__apk3dGame?.sim.state;
    if (!state || state.phase !== 'playing' || !state.round) return null;
    const current = state.round;
    const term = state.targets.find((target) => target.id === current.wordId)?.term;
    const correct = current.choices.find((choice) => !choice.blocked && choice.term === term)?.index ?? null;
    return { phase: state.phase, correct };
  });
}

/** Mounts once and plays right casts until the longest rail meaning is held or the run ends. */
let sharedPage: Page | undefined;
async function sharedPlayedPage(): Promise<Page> {
  if (sharedPage && !sharedPage.isClosed()) return sharedPage;
  sharedPage = undefined;
  const page = await browser!.newPage({ viewport: { width: 320, height: 480 }, hasTouch: true });
  onTestFinished(() => (sharedPage === page ? undefined : page.close()));
  await page.goto(`${server!.resolvedUrls!.local[0]}?qc=1&renderer=three&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true');
  await page.locator('[data-helper]').uncheck();
  await page.click('[data-story="pip-and-the-red-car"]');
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  await page.waitForSelector('.card.on [data-choice]');
  // Wait for the slide to end. The test measures the settled card, not the transition.
  await page.waitForFunction(() => {
    const card = document.querySelector('.card.on');
    return card && card.getBoundingClientRect().bottom <= innerHeight + 0.5;
  });
  for (let step = 0; step < MAX_CASTS; step++) {
    const tags = await page.locator('.md-rail-item').allInnerTexts();
    if (tags.some((text) => text.includes(LONGEST_LABEL))) break;
    const round = await roundState(page);
    if (!round || round.correct === null) break;
    const before = (await page.locator('.card.on .prompt').textContent()) ?? '';
    await page.click(`.card.on [data-choice="${round.correct}"]`);
    // The sim advances synchronously at dispatch, but the card re-renders only after
    // the cast presentation finishes and the answer lock clears. Wait for the new
    // prompt or the end of the run, so the next click cannot land on a stale card
    // and the loop cannot hang after the final cast (no AssertionError-free timeout).
    await page.waitForFunction(
      (prev: string) => {
        const state = (window as unknown as TagWindow).__apk3dGame?.sim.state;
        if (!state || state.phase !== 'playing') return true;
        const prompt = document.querySelector('.card.on .prompt');
        return (
          !!prompt &&
          (prompt.textContent ?? '') !== prev &&
          !document.querySelector('.card.on .picked') &&
          !!document.querySelector('.card.on [data-choice]:not([disabled])')
        );
      },
      before,
      { timeout: 20_000 },
    );
    const after = await roundState(page);
    if (!after) break;
    await page.waitForSelector('.card.on [data-choice]');
    await page.waitForFunction(() => {
      const card = document.querySelector('.card.on');
      return card && card.getBoundingClientRect().bottom <= innerHeight + 0.5;
    });
  }
  sharedPage = page;
  return page;
}

for (const width of WIDTHS) {
  const height = width <= 361 ? 480 : 640;
  it(`compact boundary ${width}x${height}: every status control stays inside the viewport`, async () => {
    // The shared page keeps the played round; each case only resizes to its width.
    // No card wait here: the Red round may have played to victory (no rail yet),
    // and after Green no cast happens on resize, so a fixed settle suffices.
    const page = await sharedPlayedPage();
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(800);
    const shown = await page.locator('.md-rail-item').allInnerTexts();
    expect(
      shown.some((text) => text.includes(LONGEST_LABEL)),
      `the longest Thai label is held at ${width}x${height}`,
    ).toBe(true);

    const boxes = await page.evaluate(() => {
      const pick = (selector: string): Box => {
        const el = document.querySelector(`.apk3d-layer.md-game ${selector}`);
        if (!el) throw new Error(`missing HUD control: ${selector}`);
        const rect = el.getBoundingClientRect();
        return {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        };
      };
      return {
        story: pick('.md-status [data-story]'),
        sound: pick('.md-status [data-mute]'),
        storm: pick('.md-status [data-storm]'),
        place: pick('.md-status .place'),
        castles: pick('.md-status .md-castles'),
      };
    });
    const controls = [
      { name: 'story', box: boxes.story, touch: true },
      { name: 'sound', box: boxes.sound, touch: true },
      { name: 'storm', box: boxes.storm, touch: true },
      { name: 'place', box: boxes.place, touch: false },
      { name: 'castles', box: boxes.castles, touch: false },
    ];
    for (const control of controls) {
      expect
        .soft(control.box.left, `${control.name} stays inside the left edge at ${width}px`)
        .toBeGreaterThanOrEqual(0);
      expect
        .soft(control.box.right, `${control.name} stays inside the right edge at ${width}px`)
        .toBeLessThanOrEqual(width);
      if (control.touch) {
        expect
          .soft(control.box.width, `${control.name} keeps the ${MIN_TOUCH}px touch width at ${width}px`)
          .toBeGreaterThanOrEqual(MIN_TOUCH);
        expect
          .soft(control.box.height, `${control.name} keeps the ${MIN_TOUCH}px touch height at ${width}px`)
          .toBeGreaterThanOrEqual(MIN_TOUCH);
      }
    }

    const tabbables = await page.evaluate(() => {
      const key = (el: Element): string | null => {
        if (el.hasAttribute('data-story')) return 'story';
        if (el.hasAttribute('data-mute')) return 'sound';
        if (el.hasAttribute('data-storm')) return 'storm';
        const choice = el.getAttribute('data-choice');
        return choice === null ? null : `answer-${choice}`;
      };
      const layer = document.querySelector('.apk3d-layer.md-game');
      const keys: string[] = [];
      for (const el of [...document.querySelectorAll('button:not([disabled])')]) {
        if (layer && !layer.contains(el) && !el.closest('.card')) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        const name = key(el);
        if (name) keys.push(name);
      }
      return { keys, scrollLeft: layer ? layer.scrollLeft : document.documentElement.scrollLeft };
    });
    expect.soft(tabbables.scrollLeft, `the HUD layer starts unscrolled at ${width}px`).toBe(0);
    await page.locator('.md-status [data-story]').focus();
    const seen = new Set<string>(['story']);
    for (let n = 0; n < tabbables.keys.length; n++) {
      await page.keyboard.press('Tab');
      const step = await page.evaluate(() => {
        const layer = document.querySelector('.apk3d-layer.md-game');
        const active = document.activeElement;
        const name = (() => {
          if (!active || active === document.body) return null;
          if (active.hasAttribute('data-story')) return 'story';
          if (active.hasAttribute('data-mute')) return 'sound';
          if (active.hasAttribute('data-storm')) return 'storm';
          const choice = active.getAttribute('data-choice');
          return choice === null ? null : `answer-${choice}`;
        })();
        return {
          name,
          scrollLeft: layer ? layer.scrollLeft : document.documentElement.scrollLeft,
          scrollTop: layer ? layer.scrollTop : document.documentElement.scrollTop,
        };
      });
      expect
        .soft(step.scrollLeft, `keyboard focus never scrolls the layer sideways at ${width}px (tab ${n + 1})`)
        .toBe(0);
      expect
        .soft(step.scrollTop, `keyboard focus never scrolls the layer down at ${width}px (tab ${n + 1})`)
        .toBe(0);
      if (!step.name) break;
      seen.add(step.name);
    }
    for (const name of tabbables.keys) {
      if (name === 'story') continue;
      expect.soft(seen.has(name), `keyboard reaches ${name} at ${width}px`).toBe(true);
    }

    for (let i = 0; i < controls.length; i++) {
      for (let j = i + 1; j < controls.length; j++) {
        const a = controls[i]!;
        const b = controls[j]!;
        const disjoint =
          a.box.right <= b.box.left ||
          b.box.right <= a.box.left ||
          a.box.bottom <= b.box.top ||
          b.box.bottom <= a.box.top;
        expect.soft(disjoint, `${a.name} and ${b.name} never overlap at ${width}px`).toBe(true);
      }
    }
  }, 180_000);
}
