import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, expect, it } from 'vitest';

/**
 * Kit turn-cover contract for Magic Defense compact landscape (C-R15-1, C-R15-2,
 * A-R15-PAUSE, FR-10).
 *
 * Orchestrator decision 2026-11-28: compact landscape (a landscape viewport under 380
 * CSS px high) is out of play and shows the kit turn cover, as Rune Match does. The
 * cover must (1) expose an accessible instruction: a dialog, alert, or status with an
 * accessible name or text a screen reader announces (the current cover is two icons
 * with `aria-hidden="true"` and no text); (2) leave nothing under it interactive: Tab
 * from the cover never reaches the covered 3D spell card or any control under it, and
 * clicks do nothing (the current cover leaves the spell card focusable); (3) preserve
 * the pause state it found: opening the story reader, rotating 390x844 -> 568x320 ->
 * 390x844 keeps the game paused with the reader open (no cast, no missile advance over
 * 1 s) until the reader closes; without the reader, rotating back resumes.
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const CORRECT_CASTS = 8;
const COMPACT: { width: number; height: number }[] = [
  { width: 480, height: 320 },
  { width: 568, height: 320 },
  { width: 640, height: 360 },
  { width: 667, height: 375 },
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
        return (
          !!prompt &&
          (prompt.textContent ?? '') !== prev &&
          !document.querySelector('.card.on .picked') &&
          !!document.querySelector('.card.on [data-choice]:not([disabled])')
        );
      },
      before,
      { timeout: 60_000 },
    );
    await page.waitForSelector('.card.on [data-choice]');
    await page.waitForFunction(() => {
      const card = document.querySelector('.card.on');
      return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
    });
  }
}

async function settle(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const card = document.querySelector('.card.on');
    return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
  });
  await page.waitForTimeout(800);
}

it('the kit turn cover shows and fills every compact landscape viewport', async () => {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await seedPage(page);
    await mountGame(page);
    await playCorrectCasts(page, CORRECT_CASTS);
    await settle(page);
    const failures: string[] = [];
    for (const size of COMPACT) {
      await page.setViewportSize(size);
      await settle(page);
      const cover = await page.evaluate(() => {
        const el = document.querySelector('.apk3d-turn');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          display: getComputedStyle(el).display,
          box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        };
      });
      const label = `${size.width}x${size.height}`;
      expect(cover, `the kit turn cover is shown at ${label}`).not.toBeNull();
      expect(cover!.display, `the cover is visible at ${label}`).not.toBe('none');
      expect(cover!.box.left, `the cover fills ${label} from the left`).toBeLessThanOrEqual(0);
      expect(cover!.box.top, `the cover fills ${label} from the top`).toBeLessThanOrEqual(0);
      expect(cover!.box.right, `the cover fills ${label} to the right`).toBeGreaterThanOrEqual(size.width);
      expect(cover!.box.bottom, `the cover fills ${label} to the bottom`).toBeGreaterThanOrEqual(size.height);
      void failures;
    }
  } finally {
    await page.close();
  }
}, 180_000);

it('the cover exposes an accessible instruction a screen reader announces', async () => {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await seedPage(page);
    await mountGame(page);
    await playCorrectCasts(page, CORRECT_CASTS);
    await settle(page);
    await page.setViewportSize({ width: 568, height: 320 });
    await settle(page);
    const spoken = await page.evaluate(() => {
      const cover = document.querySelector('.apk3d-turn');
      if (!cover) return { found: false, role: '', name: '', text: '' };
      const scoped = cover.matches('[role="dialog"],[role="alert"],[role="status"]')
        ? cover
        : cover.querySelector('[role="dialog"],[role="alert"],[role="status"]');
      const node = scoped ?? cover;
      const ariaHidden = node.getAttribute('aria-hidden');
      const labelledBy = node.getAttribute('aria-labelledby');
      let name = node.getAttribute('aria-label') ?? '';
      if (!name && labelledBy) {
        name = labelledBy
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent ?? '')
          .join(' ')
          .trim();
      }
      const text = (node.textContent ?? '').trim();
      return { found: true, role: node.getAttribute('role') ?? '', name, text, ariaHidden };
    });
    expect(spoken.found, 'the turn cover exists (labeled presence)').toBe(true);
    expect(
      ['dialog', 'alert', 'status'].includes(spoken.role),
      `the cover carries an announcement role (found role "${spoken.role}")`,
    ).toBe(true);
    expect(
      spoken.name.length > 0 || spoken.text.length > 0,
      'the cover exposes an accessible instruction (a name or text a screen reader announces)',
    ).toBe(true);
    expect(spoken.ariaHidden, 'the instruction is not hidden from assistive technology').not.toBe('true');
  } finally {
    await page.close();
  }
}, 180_000);

it('everything under the cover is inert: Tab never reaches the spell card and clicks do nothing', async () => {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await seedPage(page);
    await mountGame(page);
    await playCorrectCasts(page, CORRECT_CASTS);
    await settle(page);
    await page.setViewportSize({ width: 568, height: 320 });
    await settle(page);
    const failures: string[] = [];
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    // Walk the whole tab order: nothing under the cover may take focus, whether it
    // is a spell answer, a status button, or any other game-layer element.
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press('Tab');
      const hit = await page.evaluate(() => {
        const active = document.activeElement;
        if (!(active instanceof Element) || active === document.body) return null;
        if (active.closest('.apk3d-turn')) return null;
        const game = active.closest('.apk3d-layer.md-game, .card');
        return game ? `${game.className.toString().slice(0, 24)} < ${active.tagName}` : null;
      });
      if (hit) failures.push(`Tab stop ${i} reaches the covered game: ${hit}`);
    }
    const castsBefore = (await page.evaluate(
      `(() => (window.__apk3dGame?.sim.state.casts ?? -1))()`,
    )) as number;
    const center = await page.evaluate(`(() => {
      const first = document.querySelector(".card.on button");
      if (!first) return null;
      const r = first.getBoundingClientRect();
      return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    })()`);
    expect(center, 'an answer button exists under the cover (labeled presence)').not.toBeNull();
    const at = center as { x: number; y: number };
    await page.mouse.click(at.x, at.y);
    await page.waitForTimeout(500);
    const castsAfter = (await page.evaluate(
      `(() => (window.__apk3dGame?.sim.state.casts ?? -1))()`,
    )) as number;
    expect(castsAfter, `a click under the cover casts no spell (casts ${castsBefore} -> ${castsAfter})`).toBe(
      castsBefore,
    );
    expect(failures, `the covered game is inert — failures:\n${failures.join('\n')}`).toEqual([]);
  } finally {
    await page.close();
  }
}, 180_000);

it('a reader-open rotation keeps the pause until the reader closes (A-R15-PAUSE)', async () => {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await seedPage(page);
    await mountGame(page);
    await playCorrectCasts(page, CORRECT_CASTS);
    await settle(page);
    // Open the story reader mid-round: the host pauses the game under it.
    await page.click('.md-status [data-story]');
    await page.waitForSelector('.reader.over-game.on');
    const railBefore = await page.evaluate(() =>
      [...document.querySelectorAll('.md-rail-item')].map((el) => {
        const r = el.getBoundingClientRect();
        return [r.left, r.top, r.right, r.bottom];
      }),
    );
    expect(railBefore.length, 'held meanings are shown before the rotation (labeled count)').toBeGreaterThan(
      0,
    );
    // Rotate into the cover and back with the reader open.
    await page.setViewportSize({ width: 568, height: 320 });
    await settle(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    // The reader is still open and the game is still paused.
    const readerOpen = await page.evaluate(() => document.querySelector('.reader.over-game.on') !== null);
    expect(readerOpen, 'the story reader stays open across the rotation').toBe(true);
    const answersDisabled = await page.evaluate(() =>
      [...document.querySelectorAll('.card.on [data-choice]')].map((el) => el.hasAttribute('disabled')),
    );
    expect(answersDisabled.length, 'answer buttons exist (labeled count)').toBeGreaterThan(0);
    expect(
      answersDisabled.every((disabled) => disabled),
      'the answers stay disabled with the reader open (the cover restored the pause it found)',
    ).toBe(true);
    await page.waitForTimeout(1000);
    const railAfter = await page.evaluate(() =>
      [...document.querySelectorAll('.md-rail-item')].map((el) => {
        const r = el.getBoundingClientRect();
        return [r.left, r.top, r.right, r.bottom];
      }),
    );
    expect(railAfter.length, 'held meanings are still shown (labeled count)').toBe(railBefore.length);
    const drift = Math.max(
      ...railBefore.flatMap((box, i) => box.map((v, k) => Math.abs(v - railAfter[i]![k]!))),
    );
    expect(drift, 'no meaning moves over 1 s with the reader open').toBeLessThanOrEqual(0.5);
    const castsBefore = (await page.evaluate(
      `(() => (window.__apk3dGame?.sim.state.casts ?? -1))()`,
    )) as number;
    // Closing the reader resumes: the answers enable and a correct cast lands.
    await page.click('.reader [data-back]');
    await page.waitForFunction(() => document.querySelector('.reader.over-game.on') === null);
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('.card.on [data-choice]')].some((el) => !el.hasAttribute('disabled')),
      undefined,
      { timeout: 30_000 },
    );
    const round = await page.evaluate(() => {
      const state = (window as unknown as { __apk3dGame?: { sim: { state: unknown } } }).__apk3dGame?.sim
        .state as {
        round: { wordId: string; choices: { index: number; term: string; blocked?: boolean }[] } | null;
        targets: { id: string; term: string }[];
      };
      const term = state.targets.find((target) => target.id === state.round!.wordId)?.term;
      return {
        correct:
          state.round!.choices.find((choice) => !choice.blocked && choice.term === term)?.index ?? null,
      };
    });
    expect(
      round.correct,
      'a correct answer exists after the reader closes (labeled presence)',
    ).not.toBeNull();
    await page.click(`.card.on [data-choice="${round.correct}"]`);
    await page.waitForFunction(
      (prev: number) =>
        (window as unknown as { __apk3dGame: { sim: { state: { casts: number } } } }).__apk3dGame.sim.state
          .casts > prev,
      castsBefore,
      { timeout: 60_000 },
    );
    void LONGEST_LABEL;
  } finally {
    await page.close();
  }
}, 240_000);

it('rotating back without the reader resumes the round', async () => {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await seedPage(page);
    await mountGame(page);
    await playCorrectCasts(page, CORRECT_CASTS);
    await settle(page);
    const castsBefore = (await page.evaluate(
      `(() => (window.__apk3dGame?.sim.state.casts ?? -1))()`,
    )) as number;
    await page.setViewportSize({ width: 568, height: 320 });
    await settle(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    const coverShown = await page.evaluate(() => {
      const el = document.querySelector('.apk3d-turn');
      return !!el && getComputedStyle(el).display !== 'none';
    });
    expect(coverShown, 'the cover hides after rotating back to portrait').toBe(false);
    const rail = await page.locator('.md-rail-item').allInnerTexts();
    expect(rail.length, 'the rail shows the held meanings after resume (labeled count)').toBeGreaterThan(0);
    const round = await page.evaluate(() => {
      const state = (window as unknown as { __apk3dGame?: { sim: { state: unknown } } }).__apk3dGame?.sim
        .state as {
        round: { wordId: string; choices: { index: number; term: string; blocked?: boolean }[] } | null;
        targets: { id: string; term: string }[];
      };
      const term = state.targets.find((target) => target.id === state.round!.wordId)?.term;
      return {
        correct:
          state.round!.choices.find((choice) => !choice.blocked && choice.term === term)?.index ?? null,
      };
    });
    expect(round.correct, 'a correct answer exists after resume (labeled presence)').not.toBeNull();
    await page.click(`.card.on [data-choice="${round.correct}"]`);
    await page.waitForFunction(
      (prev: number) =>
        (window as unknown as { __apk3dGame: { sim: { state: { casts: number } } } }).__apk3dGame.sim.state
          .casts > prev,
      castsBefore,
      { timeout: 60_000 },
    );
  } finally {
    await page.close();
  }
}, 240_000);
