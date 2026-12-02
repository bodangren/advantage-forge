import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import { closePage, closeTrackedPages, prepareBrowserTeardown, trackPage } from './browser-teardown.js';

/**
 * Live 2D answer geometry (A-R24-2D-ANSWER-GEOMETRY).
 *
 * The last fix stretches the fixed-size Phaser canvas with CSS, so the drawn
 * answer chips and the native (DOM) answer buttons use different coordinate
 * spaces. This file measures RENDERED geometry only: drawn chips mapped through
 * the live canvas rect and the live Phaser rendering size, native buttons from
 * their DOM boxes, and the rail from its DOM boxes. It never reads a nominal
 * layout size or a Green helper.
 *
 * Rotation chain: 390x844 -> 844x390 -> 1280x720 on one crowded longest-prompt
 * page, plus 320x568 -> 844x390 and fresh mounts at 320x568, 390x844, 844x390
 * and 1280x720.
 *
 * Round r26 narrowing: every 844x390 step expects the kit turn cover (landscape
 * under 480 px high is out of play); the chain continues through the cover to
 * the next playable size.
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const MAX_CASTS = 12;
const CARD_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/view2d/card2d.ts')}`;

interface Viewport {
  width: number;
  height: number;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface RenderingSize {
  width: number;
  height: number;
  bufferWidth: number;
  bufferHeight: number;
}

interface AnswerNode {
  id: string;
  box: Box;
}

interface RailItem {
  key: string;
  active: boolean;
  box: Box;
}

interface AnswerSample {
  viewport: Viewport;
  canvas: Box | null;
  rendering: RenderingSize | null;
  aspectDrift: number | null;
  chips: AnswerNode[];
  buttons: AnswerNode[];
  rail: Box | null;
  items: RailItem[];
  coverShown: boolean;
}

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

beforeAll(async () => {
  server = await createServer({
    configFile: 'vite.demo.config.ts',
    logLevel: 'error',
    server: { port: 0, hmr: false, watch: null },
    optimizeDeps: { include: ['phaser'] },
  });
  await server.listen();
  browser = await chromium.launch({
    args: ['--use-angle-gl', '--enable-unsafe-swiftshader'],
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

function storyFor(crowded: boolean): unknown {
  const base = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8')) as {
    vocabulary: { translation: string }[];
  };
  if (!crowded) return base;
  return {
    ...base,
    vocabulary: base.vocabulary.map((word: { translation: string }) => ({
      ...word,
      translation: `${word.translation}/${word.translation}/${word.translation}`,
    })),
  };
}

/** Captures the live Card2D instance before the game mounts. */
async function captureAnswerCard(page: Page): Promise<void> {
  const code =
    '(async () => { const cardUrl = ' +
    JSON.stringify(CARD_URL) +
    '; const mod = await import(cardUrl);' +
    ' const proto = mod.Card2D.prototype;' +
    ' if (!proto.__mdAnswerGeometryPatched) { proto.__mdAnswerGeometryPatched = true;' +
    ' const original = proto.choose;' +
    ' proto.choose = function (...args) {' +
    ' window.__mdAnswerCard2d = this; return original.apply(this, args); }; }' +
    ' return true; })()';
  await page.evaluate(code);
}

async function mountGame2D(page: Page, crowded: boolean): Promise<void> {
  await page.route('**/stories/pip-and-the-red-car/story.json', (route) =>
    route.fulfill({ json: storyFor(crowded) }),
  );
  const base = server!.resolvedUrls!.local[0]!;
  await page.goto(`${base}?qc=1&renderer=phaser&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
  await prepareBrowserTeardown(page);
  await captureAnswerCard(page);
  await page.locator('[data-helper]').uncheck();
  await page.click(`[data-story="${STORY_ID}"]`);
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
}

/** Polls a labeled settled state and returns false instead of timing out. */
async function settledRound(page: Page, previousWordId: string | null): Promise<boolean> {
  for (let attempt = 0; attempt < 48; attempt += 1) {
    const settled = await page
      .evaluate((previous: string | null) => {
        const hook = (
          window as unknown as {
            __apk3dView2d?: { busy: () => boolean; state: () => unknown };
          }
        ).__apk3dView2d;
        if (!hook || hook.busy()) return false;
        const state = hook.state() as {
          phase: string;
          round: { wordId: string } | null;
          missiles: unknown[];
        };
        return (
          state.phase === 'playing' &&
          !!state.round &&
          state.round.wordId !== previous &&
          state.missiles.length > 0 &&
          document.querySelectorAll('.md-rail-item').length === state.missiles.length &&
          document.querySelectorAll('.md-badge').length === state.missiles.length &&
          !!document.querySelector('.apk2d-answer:not(:disabled)')
        );
      }, previousWordId)
      .catch(() => false);
    if (settled) {
      await page.waitForTimeout(500);
      return true;
    }
    await page.waitForTimeout(250);
  }
  return false;
}

/** Plays real native answer clicks until the crowded longest prompt is active. */
async function playUntilLongestActive(page: Page): Promise<boolean> {
  for (let cast = 0; cast < MAX_CASTS; cast += 1) {
    const round = await page.evaluate(() => {
      const hook = (
        window as unknown as {
          __apk3dView2d?: {
            busy: () => boolean;
            state: () => {
              phase: string;
              round: {
                wordId: string;
                prompt: string;
                choices: { index: number; wordId: string; blocked?: boolean }[];
              } | null;
            };
          };
        }
      ).__apk3dView2d;
      const state = hook?.state();
      if (!hook || hook.busy() || state?.phase !== 'playing' || !state.round) return null;
      return {
        wordId: state.round.wordId,
        prompt: state.round.prompt,
        correct: state.round.choices.find(
          (choice) => choice.wordId === state.round!.wordId && !choice.blocked,
        )?.index,
      };
    });
    if (!round) return false;
    if (round.prompt.includes(LONGEST_LABEL)) return true;
    if (round.correct === undefined) return false;
    await page.locator(`.apk2d-answer[data-id="${round.correct}"]`).click({ timeout: 10_000 });
    if (!(await settledRound(page, round.wordId))) return false;
  }
  const prompt = await page.evaluate(() => {
    const hook = (window as unknown as { __apk3dView2d?: { state: () => unknown } }).__apk3dView2d;
    const state = hook?.state() as
      | {
          round: { prompt: string } | null;
          missiles: { id: string; prompt: string }[];
          activeMissileId: string;
        }
      | undefined;
    return state?.missiles.find((missile) => missile.id === state.activeMissileId)?.prompt ?? null;
  });
  return !!prompt && prompt.includes(LONGEST_LABEL);
}

async function resizeAndSettle(page: Page, viewport: Viewport): Promise<boolean> {
  await page.setViewportSize(viewport);
  for (let attempt = 0; attempt < 48; attempt += 1) {
    const settled = await page
      .evaluate((wanted: { width: number; height: number }) => {
        const hook = (
          window as unknown as {
            __apk3dView2d?: { busy: () => boolean; state: () => { missiles: unknown[]; phase: string } };
          }
        ).__apk3dView2d;
        const card = (
          window as unknown as {
            __mdAnswerCard2d?: { scene?: { game?: { canvas?: HTMLCanvasElement | null } } };
          }
        ).__mdAnswerCard2d;
        const canvas = card?.scene?.game?.canvas;
        const rect = canvas?.getBoundingClientRect();
        const state = hook?.state();
        return (
          window.innerWidth === wanted.width &&
          window.innerHeight === wanted.height &&
          !!hook &&
          !hook.busy() &&
          state?.phase === 'playing' &&
          state.missiles.length > 0 &&
          !!rect &&
          rect.width > 0 &&
          rect.height > 0 &&
          document.querySelectorAll('.md-rail-item').length === state.missiles.length &&
          document.querySelectorAll('.apk2d-answer:not(:disabled)').length > 0
        );
      }, viewport)
      .catch(() => false);
    if (settled) {
      await page.waitForTimeout(500);
      await page
        .evaluate(
          () =>
            new Promise<void>((resolveFrame) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolveFrame())),
            ),
        )
        .catch(() => undefined);
      return true;
    }
    await page.waitForTimeout(250);
  }
  return false;
}

/** Polls the kit turn cover and returns false instead of timing out. */
async function settledCover(page: Page, viewport: Viewport): Promise<boolean> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const shown = await page
      .evaluate((wanted: { width: number; height: number }) => {
        if (window.innerWidth !== wanted.width || window.innerHeight !== wanted.height) return false;
        const cover = document.querySelector('.apk3d-turn');
        if (!cover || getComputedStyle(cover).display === 'none') return false;
        const rect = cover.getBoundingClientRect();
        return rect.left <= 0 && rect.top <= 0 && rect.right >= wanted.width && rect.bottom >= wanted.height;
      }, viewport)
      .catch(() => false);
    if (shown) {
      await page.waitForTimeout(500);
      return true;
    }
    await page.waitForTimeout(250);
  }
  return false;
}

/** Reads rendered answer geometry only from the live card, canvas and scale. */
async function sampleAnswerGeometry(page: Page): Promise<AnswerSample> {
  return await page.evaluate((): AnswerSample => {
    interface CardLike {
      scene?: {
        game?: {
          canvas?: (HTMLCanvasElement & { width: number; height: number }) | null;
          scale?: { width?: number; height?: number } | null;
        } | null;
      };
      box?: { x: number; y: number } | null;
      answerChips?: { x: number; y: number; width: number; height: number }[];
      answerIds?: string[];
    }
    const boxOf = (r: { left: number; top: number; right: number; bottom: number }): Box => ({
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
    });
    const card = (window as unknown as { __mdAnswerCard2d?: CardLike }).__mdAnswerCard2d;
    const game = card?.scene?.game ?? null;
    const canvas = game?.canvas ?? null;
    const canvasRect =
      canvas && typeof canvas.getBoundingClientRect === 'function' ? canvas.getBoundingClientRect() : null;
    const renderWidth = game?.scale?.width ?? 0;
    const renderHeight = game?.scale?.height ?? 0;
    const rendering: RenderingSize | null =
      renderWidth > 0 && renderHeight > 0
        ? {
            width: renderWidth,
            height: renderHeight,
            bufferWidth: canvas?.width ?? 0,
            bufferHeight: canvas?.height ?? 0,
          }
        : null;
    const scaleX = canvasRect && renderWidth > 0 ? canvasRect.width / renderWidth : 0;
    const scaleY = canvasRect && renderHeight > 0 ? canvasRect.height / renderHeight : 0;
    const aspectDrift =
      canvasRect && rendering && canvasRect.height > 0 && rendering.height > 0
        ? Math.abs(canvasRect.width / canvasRect.height - rendering.width / rendering.height) /
          (rendering.width / rendering.height)
        : null;
    const boxPos = card?.box ?? null;
    const chips: AnswerNode[] = (
      (card?.answerChips ?? []) as {
        x: number;
        y: number;
        width: number;
        height: number;
      }[]
    ).map((chip, index) => {
      const id = card?.answerIds?.[index] ?? String(index);
      const gameX = (boxPos?.x ?? 0) + chip.x;
      const gameY = (boxPos?.y ?? 0) + chip.y;
      return {
        id,
        box: {
          left: (canvasRect?.left ?? 0) + (gameX - chip.width / 2) * scaleX,
          top: (canvasRect?.top ?? 0) + (gameY - chip.height / 2) * scaleY,
          right: (canvasRect?.left ?? 0) + (gameX + chip.width / 2) * scaleX,
          bottom: (canvasRect?.top ?? 0) + (gameY + chip.height / 2) * scaleY,
        },
      };
    });
    const buttons: AnswerNode[] = [...document.querySelectorAll('.apk2d-answer')]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && getComputedStyle(element).display !== 'none';
      })
      .map((element) => ({
        id: (element as HTMLElement).dataset.id ?? '',
        box: boxOf(element.getBoundingClientRect()),
      }));
    const railElement = document.querySelector('.md-rail');
    const cover = document.querySelector('.apk3d-turn');
    const items: RailItem[] = [...document.querySelectorAll('.md-rail-item')].map((element) => {
      const html = element as HTMLElement;
      return {
        key: html.dataset.missile ?? '',
        active: html.classList.contains('active') || html.dataset.active === 'true',
        box: boxOf(element.getBoundingClientRect()),
      };
    });
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      canvas: canvasRect ? boxOf(canvasRect) : null,
      rendering,
      aspectDrift,
      chips,
      buttons,
      rail: railElement ? boxOf(railElement.getBoundingClientRect()) : null,
      items,
      coverShown: !!cover && getComputedStyle(cover).display !== 'none',
    };
  });
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
}

function inside(inner: Box, outer: Box): boolean {
  return (
    inner.left >= outer.left - 0.5 &&
    inner.top >= outer.top - 0.5 &&
    inner.right <= outer.right + 0.5 &&
    inner.bottom <= outer.bottom + 0.5
  );
}

function areaOf(box: Box): number {
  return Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top);
}

function overlapArea(a: Box, b: Box): number {
  return (
    Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  );
}

function centerOf(box: Box): { x: number; y: number } {
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

function checkAnswerGeometry(sample: AnswerSample, label: string, failures: string[]): void {
  expect(sample.canvas, `${label}: the live Phaser canvas is not sampled (labeled flag)`).not.toBeNull();
  expect(
    sample.rendering,
    `${label}: the current Phaser rendering size is not sampled (labeled flag)`,
  ).not.toBeNull();
  expect(sample.chips.length, `${label}: no drawn answer chip is sampled (labeled count)`).toBeGreaterThan(0);
  expect(
    sample.buttons.length,
    `${label}: no native answer button is sampled (labeled count)`,
  ).toBeGreaterThan(0);
  expect(sample.rail, `${label}: the meaning rail is not sampled (labeled flag)`).not.toBeNull();
  expect(sample.items.length, `${label}: no rail item is sampled (labeled count)`).toBeGreaterThan(0);
  expect(
    sample.items.some((item) => item.active),
    `${label}: no active rail meaning is sampled (labeled flag)`,
  ).toBe(true);
  if (!sample.canvas || !sample.rendering || !sample.rail) return;

  const { canvas, rendering, rail } = sample;
  if (sample.aspectDrift === null) {
    failures.push(`${label}: the canvas aspect drift is not sampled (labeled flag)`);
  } else if (!(rendering.width > 0 && rendering.height > 0)) {
    failures.push(
      `${label}: the current rendering size is not positive (${rendering.width}x${rendering.height})`,
    );
  } else if (sample.aspectDrift > 0.01) {
    failures.push(
      `${label}: the Phaser canvas is stretched (aspect drift ${(sample.aspectDrift * 100).toFixed(2)}%, over the 1% limit)`,
    );
  }
  if (!inside(canvas, { left: 0, top: 0, right: sample.viewport.width, bottom: sample.viewport.height })) {
    failures.push(`${label}: the live canvas leaves the viewport (${JSON.stringify(canvas)})`);
  }

  for (const chip of sample.chips) {
    if (!inside(chip.box, canvas)) {
      failures.push(
        `${label}: drawn answer ${chip.id} [${chip.box.left.toFixed(1)}..${chip.box.right.toFixed(1)}]` +
          ` leaves the live canvas [${canvas.left.toFixed(1)}..${canvas.right.toFixed(1)}]`,
      );
    }
    if (overlaps(chip.box, rail)) {
      failures.push(
        `${label}: drawn answer ${chip.id} overlaps the rail by ${overlapArea(chip.box, rail).toFixed(1)} CSS px^2 (limit 0)`,
      );
    }
    for (const item of sample.items) {
      if (overlaps(chip.box, item.box)) {
        failures.push(
          `${label}: drawn answer ${chip.id} overlaps rail item ${item.key} by ${overlapArea(chip.box, item.box).toFixed(1)} CSS px^2 (limit 0)`,
        );
      }
    }
  }

  const chipsById = new Map(sample.chips.map((chip) => [chip.id, chip]));
  if (sample.buttons.length !== sample.chips.length) {
    failures.push(
      `${label}: ${sample.buttons.length} native buttons but ${sample.chips.length} drawn chips (labeled counts)`,
    );
  }
  for (const button of sample.buttons) {
    const chip = chipsById.get(button.id);
    if (!chip) {
      failures.push(`${label}: native button ${button.id} names no drawn chip`);
      continue;
    }
    const width = button.box.right - button.box.left;
    const height = button.box.bottom - button.box.top;
    if (Math.min(width, height) < 43.5) {
      failures.push(
        `${label}: native button ${button.id} is ${width.toFixed(1)}x${height.toFixed(1)} CSS px, below the 44 CSS px touch minimum`,
      );
    }
    const at = centerOf(button.box);
    if (!(
      at.x >= chip.box.left - 0.5 &&
      at.x <= chip.box.right + 0.5 &&
      at.y >= chip.box.top - 0.5 &&
      at.y <= chip.box.bottom + 0.5
    )) {
      failures.push(
        `${label}: native button ${button.id} centre (${at.x.toFixed(1)},${at.y.toFixed(1)}) sits outside its drawn chip [${chip.box.left.toFixed(1)}..${chip.box.right.toFixed(1)}, ${chip.box.top.toFixed(1)}..${chip.box.bottom.toFixed(1)}]`,
      );
    }
    const shared = overlapArea(button.box, chip.box);
    const smaller = Math.min(areaOf(button.box), areaOf(chip.box));
    if (!(smaller > 0) || shared / smaller < 0.7) {
      const percent = smaller > 0 ? (100 * shared) / smaller : 0;
      failures.push(
        `${label}: native button ${button.id} overlaps its drawn chip by ${percent.toFixed(1)}% of the smaller area (limit 70%)`,
      );
    }
    for (const item of sample.items) {
      if (overlaps(button.box, item.box)) {
        failures.push(
          `${label}: native button ${button.id} covers rail item ${item.key} by ${overlapArea(button.box, item.box).toFixed(1)} CSS px^2 (limit 0)`,
        );
      }
    }
  }
  for (let first = 0; first < sample.buttons.length; first += 1) {
    for (let second = first + 1; second < sample.buttons.length; second += 1) {
      const a = sample.buttons[first]!;
      const b = sample.buttons[second]!;
      if (overlaps(a.box, b.box)) {
        failures.push(
          `${label}: native buttons ${a.id} and ${b.id} overlap by ${overlapArea(a.box, b.box).toFixed(1)} CSS px^2 (limit 0)`,
        );
      }
    }
  }
}

it('keeps drawn answers and native buttons on one coordinate space through rotation', async () => {
  const failures: string[] = [];
  const page = trackPage(
    await browser!.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    }),
  );
  try {
    await seedPage(page);
    await mountGame2D(page, true);
    expect(await settledRound(page, null), 'the opening 2D round never settles (labeled flag)').toBe(true);
    expect(
      await playUntilLongestActive(page),
      `the crowded longest prompt never becomes active within ${MAX_CASTS} real casts (labeled flag)`,
    ).toBe(true);
    expect(await settledRound(page, null), 'the longest 2D round never settles (labeled flag)').toBe(true);

    const steps: { label: string; viewport: Viewport; cover: boolean }[] = [
      { label: 'first mount 390x844', viewport: { width: 390, height: 844 }, cover: false },
      { label: '390x844 -> 844x390', viewport: { width: 844, height: 390 }, cover: true },
      { label: '844x390 -> 1280x720', viewport: { width: 1280, height: 720 }, cover: false },
    ];
    for (const step of steps) {
      const label = `${step.label} crowded longest 2D answers`;
      if (step.cover) {
        await page.setViewportSize(step.viewport);
        const shown = await settledCover(page, step.viewport);
        const coverSample = await sampleAnswerGeometry(page);
        console.log('LIVE_ANSWER_GEOMETRY_COVER', label, JSON.stringify(coverSample));
        if (!shown || !coverSample.coverShown) {
          failures.push(`${label}: the kit turn cover never shows at 844x390 (labeled flag)`);
        }
        continue;
      }
      expect(
        await resizeAndSettle(page, step.viewport),
        `${label}: the live round never settles after resize (labeled flag)`,
      ).toBe(true);
      const sample = await sampleAnswerGeometry(page);
      console.log('LIVE_ANSWER_GEOMETRY', label, JSON.stringify(sample));
      checkAnswerGeometry(sample, label, failures);
    }
  } finally {
    await closePage(page);
  }
  expect(
    failures,
    `drawn answers and native buttons share one coordinate space — failures:\n${failures.join('\n')}`,
  ).toEqual([]);
}, 280_000);

it('keeps the canvas aspect and the answer overlay on fresh mounts', async () => {
  const failures: string[] = [];
  const mounts: { label: string; viewport: Viewport; crowded: boolean; cover: boolean }[] = [
    { label: 'fresh mount 320x568', viewport: { width: 320, height: 568 }, crowded: false, cover: false },
    { label: 'fresh mount 844x390', viewport: { width: 844, height: 390 }, crowded: false, cover: true },
    { label: 'fresh mount 1280x720', viewport: { width: 1280, height: 720 }, crowded: false, cover: false },
  ];
  for (const mount of mounts) {
    const page = trackPage(
      await browser!.newPage({
        viewport: mount.viewport,
        hasTouch: true,
      }),
    );
    try {
      await seedPage(page);
      await mountGame2D(page, mount.crowded);
      const label = `${mount.label} opening 2D answers`;
      if (mount.cover) {
        const shown = await settledCover(page, mount.viewport);
        const coverSample = await sampleAnswerGeometry(page);
        console.log('LIVE_ANSWER_GEOMETRY_COVER', label, JSON.stringify(coverSample));
        if (!shown || !coverSample.coverShown) {
          failures.push(`${label}: the kit turn cover never shows at 844x390 (labeled flag)`);
        }
        continue;
      }
      expect(
        await resizeAndSettle(page, mount.viewport),
        `${label}: the live round never settles after mount (labeled flag)`,
      ).toBe(true);
      const sample = await sampleAnswerGeometry(page);
      console.log('LIVE_ANSWER_GEOMETRY', label, JSON.stringify(sample));
      checkAnswerGeometry(sample, label, failures);
    } finally {
      await closePage(page);
    }
  }
  const rotated = trackPage(
    await browser!.newPage({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
    }),
  );
  try {
    await seedPage(rotated);
    await mountGame2D(rotated, false);
    expect(
      await resizeAndSettle(rotated, { width: 320, height: 568 }),
      'fresh mount 320x568 opening 2D answers: the live round never settles after mount (labeled flag)',
    ).toBe(true);
    const label = '320x568 -> 844x390 opening 2D cover';
    await rotated.setViewportSize({ width: 844, height: 390 });
    const rotatedShown = await settledCover(rotated, { width: 844, height: 390 });
    const rotatedSample = await sampleAnswerGeometry(rotated);
    console.log('LIVE_ANSWER_GEOMETRY_COVER', label, JSON.stringify(rotatedSample));
    if (!rotatedShown || !rotatedSample.coverShown) {
      failures.push(`${label}: the kit turn cover never shows at 844x390 (labeled flag)`);
    }
  } finally {
    await closePage(rotated);
  }
  expect(failures, `fresh mounts keep aspect and overlay — failures:\n${failures.join('\n')}`).toEqual([]);
}, 280_000);
