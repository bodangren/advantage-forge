import { resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import { closePage, closeTrackedPages, prepareBrowserTeardown, trackPage } from './browser-teardown.js';

/**
 * 2D landscape narrowing and live portrait reflow (round r26).
 *
 * Orchestrator decision 2026-12-02 (pre-agreed fallback): every landscape
 * viewport (width > height) under 480 CSS px high shows the kit turn cover,
 * with answer input off, and the round resumes unchanged on return to
 * portrait. This replaces the "below 380 px high" threshold. Guards that
 * must still play with the layout spec met: 1280x720 and 1024x768.
 *
 * Real Phaser view and real Card2D, no mocks of layout or canvas. The live
 * Card2D instance is captured (the original method still runs) so drawn
 * chips map through the live canvas rect and the live rendering size. The
 * file asserts the buffer size and the scene height directly.
 *
 * Strict teardown: every page is tracked in browser-teardown.ts, unmounted
 * through the supported host call with the shared stage paused, verified,
 * and closed in `finally`; the afterEach sweep closes survivors, so no
 * render loop survives its case.
 */

const STORY_ID = 'pip-and-the-red-car';
const CARD_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/view2d/card2d.ts')}`;
const SCENE2D_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view2d/scene2d.ts')}`;

const MIN_TOUCH_PX = 44;
const TOUCH_TOLERANCE_PX = 0.5;
const MATCH_RATIO = 0.7;
const DRIFT_LIMIT = 0.01;
const SCENE_SHARE = 0.55;
const RAIL_COLUMN_FRACTION = 0.56;
const MIN_MAGE_PX = 24;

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

interface RoundTriple {
  wordId: string;
  prompt: string;
  missileIds: string[];
  casts: number;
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
  topHud: Box[];
  cardBox: Box | null;
  cardCaptured: boolean;
  mages: Box[];
  coverShown: boolean;
  triple: RoundTriple | null;
}

const COVER_SIZES: Viewport[] = [
  { width: 844, height: 390 },
  { width: 932, height: 430 },
  { width: 568, height: 320 },
];

const GUARD_SIZES: { viewport: Viewport; orientation: 'portrait' | 'wide' }[] = [
  { viewport: { width: 390, height: 844 }, orientation: 'portrait' },
  { viewport: { width: 1280, height: 720 }, orientation: 'wide' },
  { viewport: { width: 1024, height: 768 }, orientation: 'wide' },
];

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

/** Captures the live Card2D instance and the live MissileStage2D instance. */
async function captureLiveInstances(page: Page): Promise<void> {
  const code =
    '(async () => { const cardUrl = ' +
    JSON.stringify(CARD_URL) +
    '; const sceneUrl = ' +
    JSON.stringify(SCENE2D_URL) +
    '; const cardMod = await import(cardUrl);' +
    ' const cardProto = cardMod.Card2D.prototype;' +
    ' if (!cardProto.__mdNarrowPatched) { cardProto.__mdNarrowPatched = true;' +
    ' const original = cardProto.choose;' +
    ' cardProto.choose = function (...args) {' +
    ' window.__mdAnswerCard2d = this; return original.apply(this, args); }; }' +
    ' const sceneMod = await import(sceneUrl);' +
    ' const stageProto = sceneMod.MissileStage2D.prototype;' +
    ' if (!stageProto.__mdNarrowPatched) { stageProto.__mdNarrowPatched = true;' +
    ' const originalPoint = stageProto.missilePoint;' +
    ' stageProto.missilePoint = function (id) {' +
    ' window.__mdNarrowStage2d = this; return originalPoint.call(this, id); }; }' +
    ' return true; })()';
  await page.evaluate(code);
}

async function mountGame2D(page: Page): Promise<void> {
  const base = server!.resolvedUrls!.local[0]!;
  await page.goto(`${base}?qc=1&renderer=phaser&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
  await prepareBrowserTeardown(page);
  await captureLiveInstances(page);
  await page.locator('[data-helper]').uncheck();
  await page.click(`[data-story="${STORY_ID}"]`);
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
}

/** Polls the settled opening round and returns false instead of timing out. */
async function settledRound(page: Page, viewport: Viewport): Promise<boolean> {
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

async function resizeAndSettleRound(page: Page, viewport: Viewport): Promise<boolean> {
  await page.setViewportSize(viewport);
  return settledRound(page, viewport);
}

/** Reads rendered geometry only: live card, canvas, rendering size, DOM boxes. */
async function sampleAnswers(page: Page): Promise<AnswerSample> {
  return await page.evaluate((): AnswerSample => {
    interface CardLike {
      scene?: {
        game?: {
          canvas?: (HTMLCanvasElement & { width: number; height: number }) | null;
          scale?: { width?: number; height?: number } | null;
        } | null;
      };
      box?: { x: number; y: number } | null;
      y?: number;
      answerChips?: { x: number; y: number; width: number; height: number }[];
      answerIds?: string[];
      area?: () => { width: number; height: number } | null;
    }
    const boxOf = (r: { left: number; top: number; right: number; bottom: number }): Box => ({
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
    });
    const visible = (el: Element): boolean => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none';
    };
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
      .filter(visible)
      .map((element) => ({
        id: (element as HTMLElement).dataset.id ?? '',
        box: boxOf(element.getBoundingClientRect()),
      }));
    const railElement = document.querySelector('.md-rail');
    const items: RailItem[] = [...document.querySelectorAll('.md-rail-item')].map((element) => {
      const html = element as HTMLElement;
      return {
        key: html.dataset.missile ?? '',
        active: html.classList.contains('active') || html.dataset.active === 'true',
        box: boxOf(element.getBoundingClientRect()),
      };
    });
    const topHud: Box[] = [...document.querySelectorAll('.md2d-controls')]
      .filter(visible)
      .map((e) => boxOf(e.getBoundingClientRect()));
    let cardBox: Box | null = null;
    let cardCaptured = false;
    const nominal = card && typeof card.area === 'function' ? card.area() : null;
    if (nominal && card?.box && canvas && game?.scale && canvasRect) {
      const size = { width: game.scale.width ?? 0, height: game.scale.height ?? 0 };
      if (size.width > 0 && size.height > 0) {
        const sx = canvasRect.width / size.width;
        const sy = canvasRect.height / size.height;
        const renderedW = nominal.width;
        const renderedH = typeof card.y === 'number' ? card.y : nominal.height;
        const bx = card.box.x;
        const by = card.box.y;
        cardBox = {
          left: canvasRect.left + bx * sx,
          top: canvasRect.top + by * sy,
          right: canvasRect.left + (bx + renderedW) * sx,
          bottom: canvasRect.top + (by + renderedH) * sy,
        };
        cardCaptured = true;
      }
    }
    const stage = (
      window as unknown as {
        __mdNarrowStage2d?: {
          mages?: Map<
            string,
            {
              sprite: {
                x: number;
                y: number;
                originX?: number;
                originY?: number;
                displayWidth: number;
                displayHeight: number;
              } | null;
            }
          >;
          world?: { x: number; y: number };
          scale?: number;
        };
      }
    ).__mdNarrowStage2d;
    const mages: Box[] = [];
    if (stage?.mages && stage.world && typeof stage.scale === 'number' && canvasRect && game?.scale) {
      const size = { width: game.scale.width ?? 0, height: game.scale.height ?? 0 };
      if (size.width > 0 && size.height > 0) {
        const sx = canvasRect.width / size.width;
        const sy = canvasRect.height / size.height;
        for (const entry of stage.mages.values()) {
          const sprite = entry.sprite;
          if (!sprite || !(sprite.displayWidth > 0) || !(sprite.displayHeight > 0)) continue;
          const left =
            canvasRect.left +
            (stage.world.x + (sprite.x - sprite.displayWidth * (sprite.originX ?? 0.5)) * stage.scale) * sx;
          const top =
            canvasRect.top +
            (stage.world.y + (sprite.y - sprite.displayHeight * (sprite.originY ?? 0.5)) * stage.scale) * sy;
          const width = sprite.displayWidth * stage.scale * sx;
          const height = sprite.displayHeight * stage.scale * sy;
          mages.push({ left, top, right: left + width, bottom: top + height });
        }
      }
    }
    const hook = (
      window as unknown as {
        __apk3dView2d?: {
          state: () => {
            phase: string;
            casts: number;
            round: { wordId: string; prompt: string } | null;
            missiles: { id: string }[];
          };
        };
      }
    ).__apk3dView2d;
    let triple: RoundTriple | null = null;
    try {
      const state = hook?.state();
      if (state?.round) {
        triple = {
          wordId: state.round.wordId,
          prompt: state.round.prompt,
          missileIds: state.missiles.map((missile) => missile.id),
          casts: state.casts,
        };
      }
    } catch {
      triple = null;
    }
    const cover = document.querySelector('.apk3d-turn');
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      canvas: canvasRect ? boxOf(canvasRect) : null,
      rendering,
      aspectDrift,
      chips,
      buttons,
      rail: railElement ? boxOf(railElement.getBoundingClientRect()) : null,
      items,
      topHud,
      cardBox,
      cardCaptured,
      mages,
      coverShown: !!cover && getComputedStyle(cover).display !== 'none',
      triple,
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

/**
 * The shared answer-geometry contract: chips inside the live canvas, every
 * native button centred on its own chip with >= 70% overlap of the smaller
 * area, no button overlap, and the 44 CSS px minimum. Structural
 * preconditions throw with a labeled AssertionError so a vacuous sample can
 * never pass; geometry mismatches accumulate as readable lines.
 */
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
  expect(sample.triple, `${label}: the round state is not sampled (labeled flag)`).not.toBeNull();
  if (!sample.canvas || !sample.rendering || !sample.rail || !sample.triple) return;

  const { canvas, rendering, rail } = sample;
  if (sample.aspectDrift === null) {
    failures.push(`${label}: the canvas aspect drift is not sampled (labeled flag)`);
  } else if (!(rendering.width > 0 && rendering.height > 0)) {
    failures.push(
      `${label}: the current rendering size is not positive (${rendering.width}x${rendering.height})`,
    );
  } else if (sample.aspectDrift > DRIFT_LIMIT) {
    failures.push(
      `${label}: the Phaser canvas is stretched (aspect drift ${(sample.aspectDrift * 100).toFixed(2)}%, over the 1% limit)`,
    );
  }
  if (rendering.bufferWidth !== rendering.width || rendering.bufferHeight !== rendering.height) {
    failures.push(
      `${label}: the buffer ${rendering.bufferWidth}x${rendering.bufferHeight} differs from the rendering size ${rendering.width}x${rendering.height} (labeled px)`,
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
    if (Math.min(width, height) < MIN_TOUCH_PX - TOUCH_TOLERANCE_PX) {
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
    if (!(smaller > 0) || shared / smaller < MATCH_RATIO) {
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

/** The scene keeps at least 55% of the free height above the rendered card. */
function checkSceneShare(
  sample: AnswerSample,
  orientation: 'portrait' | 'wide',
  label: string,
  failures: string[],
): void {
  expect(sample.topHud.length, `${label}: the top HUD contributes no box (labeled count)`).toBeGreaterThan(0);
  expect(
    sample.cardCaptured,
    `${label}: the rendered card bounds are not sampled, so the scene check passes vacuously (labeled flag)`,
  ).toBe(true);
  expect(sample.coverShown, `${label}: the turn cover shows on a playable size (labeled flag)`).toBe(false);
  expect(
    sample.mages.length,
    `${label}: no mage box is sampled, or the mage-size check passes vacuously (labeled count)`,
  ).toBeGreaterThan(0);
  if (sample.topHud.length === 0 || !sample.cardBox || !sample.rail) return;
  const freeTop = Math.max(...sample.topHud.map((box) => box.bottom));
  if (orientation === 'portrait') {
    const cardTop = sample.cardBox.top;
    const freeHeight = cardTop - freeTop;
    expect(
      freeHeight,
      `${label}: the free height between the top HUD (${freeTop.toFixed(1)}) and the rendered` +
        ` card top (${cardTop.toFixed(1)}) is not positive (labeled px)`,
    ).toBeGreaterThan(0);
    if (!(freeHeight > 0)) return;
    const sceneHeight = sample.rail.top - freeTop;
    const share = sceneHeight / freeHeight;
    if (!(share >= SCENE_SHARE)) {
      failures.push(
        `${label}: the scene keeps ${(share * 100).toFixed(1)}% of the free height` +
          ` (scene ${sceneHeight.toFixed(1)} px of ${freeHeight.toFixed(1)} px free),` +
          ` below the 55% floor`,
      );
    }
    if (!(sample.rail.bottom <= cardTop + 0.5)) {
      failures.push(
        `${label}: the rail bottom (${sample.rail.bottom.toFixed(1)}) passes the rendered card top` +
          ` (${cardTop.toFixed(1)}); the card is a hard keep-out`,
      );
    }
  } else {
    if (!(sample.rail.left >= sample.viewport.width * RAIL_COLUMN_FRACTION - 0.5)) {
      failures.push(
        `${label}: the rail starts at x=${sample.rail.left.toFixed(1)}, left of the side column` +
          ` (column starts at ${(sample.viewport.width * RAIL_COLUMN_FRACTION).toFixed(1)});` +
          ` a bottom strip would starve the scene`,
      );
    }
    const canvasHeight = sample.canvas ? sample.canvas.bottom - sample.canvas.top : 0;
    const freeHeight = sample.viewport.height - freeTop;
    if (!(freeHeight > 0)) {
      failures.push(`${label}: the free height below the HUD is not positive (labeled px)`);
      return;
    }
    const share = canvasHeight / freeHeight;
    if (!(share >= SCENE_SHARE)) {
      failures.push(
        `${label}: the battle canvas keeps ${(share * 100).toFixed(1)}% of the free height` +
          ` (canvas ${canvasHeight.toFixed(1)} px of ${freeHeight.toFixed(1)} px free),` +
          ` below the 55% floor`,
      );
    }
  }
  for (let i = 0; i < sample.mages.length; i += 1) {
    const height = sample.mages[i]!.bottom - sample.mages[i]!.top;
    if (!(height >= MIN_MAGE_PX)) {
      failures.push(`${label}: mage ${i} draws ${height.toFixed(1)} CSS px tall, below the 24 px floor`);
    }
  }
}

/** Reads the cover contract: presence, fill, announcement, and input state. */
async function sampleCover(page: Page): Promise<{
  found: boolean;
  display: string;
  box: Box | null;
  role: string;
  name: string;
  text: string;
  ariaHidden: string | null;
  actionable: { id: string; box: Box }[];
  enabledAnswers: number;
}> {
  return await page.evaluate(() => {
    const boxOf = (r: { left: number; top: number; right: number; bottom: number }): Box => ({
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
    });
    const visible = (el: Element): boolean => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none';
    };
    const cover = document.querySelector('.apk3d-turn');
    if (!cover) {
      return {
        found: false,
        display: '',
        box: null,
        role: '',
        name: '',
        text: '',
        ariaHidden: null,
        actionable: [],
        enabledAnswers: 0,
      };
    }
    const scoped = cover.matches('[role="dialog"],[role="alert"],[role="status"]')
      ? cover
      : cover.querySelector('[role="dialog"],[role="alert"],[role="status"]');
    const node = (scoped ?? cover) as HTMLElement;
    const labelledBy = node.getAttribute('aria-labelledby');
    let name = node.getAttribute('aria-label') ?? '';
    if (!name && labelledBy) {
      name = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' ')
        .trim();
    }
    const actionable: { id: string; box: Box }[] = [];
    for (const el of [...document.querySelectorAll('.apk2d-answer, .md2d-controls button')]) {
      if (!visible(el)) continue;
      const html = el as HTMLElement;
      const at = (() => {
        const r = el.getBoundingClientRect();
        return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
      })();
      const hit = document.elementFromPoint(at.x, at.y);
      const covered = !!hit && !!hit.closest && !!hit.closest('.apk3d-turn');
      const inerted = !!html.closest('[inert]');
      const disabled =
        (html as HTMLButtonElement).disabled === true || html.getAttribute('aria-disabled') === 'true';
      if (!covered && !inerted && !disabled) {
        actionable.push({
          id: `${el.className.toString().slice(0, 24)}#${html.dataset.id ?? html.textContent?.slice(0, 12) ?? ''}`,
          box: boxOf(el.getBoundingClientRect()),
        });
      }
    }
    return {
      found: true,
      display: getComputedStyle(cover).display,
      box: boxOf(cover.getBoundingClientRect()),
      role: node.getAttribute('role') ?? '',
      name,
      text: (node.textContent ?? '').trim(),
      ariaHidden: node.getAttribute('aria-hidden'),
      actionable,
      enabledAnswers: document.querySelectorAll('.apk2d-answer:not(:disabled)').length,
    };
  });
}

function tripleOf(sample: AnswerSample): string {
  return JSON.stringify(sample.triple);
}

it('landscape under 480 px high shows the kit turn cover with input off and resumes the round', async () => {
  const failures: string[] = [];
  const page = trackPage(
    await browser!.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    }),
  );
  try {
    await seedPage(page);
    await mountGame2D(page);
    expect(
      await settledRound(page, { width: 390, height: 844 }),
      'the opening 2D round never settles at 390x844 (labeled flag)',
    ).toBe(true);
    const before = await sampleAnswers(page);
    console.log('LIVE_NARROW_BASELINE', JSON.stringify({ triple: before.triple }));
    expect(before.triple, 'the opening round holds no state at 390x844 (labeled flag)').not.toBeNull();
    expect(
      before.triple!.missileIds.length,
      'the opening round holds no missile at 390x844 (labeled count)',
    ).toBeGreaterThan(0);

    for (const size of COVER_SIZES) {
      const label = `2D landscape ${size.width}x${size.height} turn cover`;
      await page.setViewportSize(size);
      expect(await settledCover(page, size), `${label}: the kit turn cover never shows (labeled flag)`).toBe(
        true,
      );
      const cover = await sampleCover(page);
      console.log('LIVE_NARROW_COVER', label, JSON.stringify(cover));
      expect(cover.found, `${label}: the kit turn cover is not shown (labeled flag)`).toBe(true);
      expect(cover.display, `${label}: the cover is hidden (labeled display)`).not.toBe('none');
      expect(cover.box, `${label}: the cover box is not sampled (labeled flag)`).not.toBeNull();
      if (!cover.box) continue;
      if (!(cover.box.left <= 0 && cover.box.top <= 0)) {
        failures.push(
          `${label}: the cover starts at (${cover.box.left},${cover.box.top}), off the viewport origin`,
        );
      }
      if (!(cover.box.right >= size.width && cover.box.bottom >= size.height)) {
        failures.push(
          `${label}: the cover ends at (${cover.box.right},${cover.box.bottom}), short of ${size.width}x${size.height}`,
        );
      }
      if (!['dialog', 'alert', 'status'].includes(cover.role)) {
        failures.push(`${label}: the cover carries no announcement role (found role "${cover.role}")`);
      }
      if (!(cover.name.length > 0 || cover.text.length > 0)) {
        failures.push(`${label}: the cover exposes no accessible instruction (labeled text)`);
      }
      if (cover.ariaHidden === 'true') {
        failures.push(`${label}: the instruction is hidden from assistive technology`);
      }
      expect(
        cover.actionable.length,
        `${label}: ${cover.actionable.length} game controls stay actionable under the cover (labeled count)`,
      ).toBe(0);
      for (const control of cover.actionable) {
        failures.push(`${label}: control ${control.id} stays actionable under the cover`);
      }
      // Tab never reaches the covered game.
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      });
      for (let i = 0; i < 20; i += 1) {
        await page.keyboard.press('Tab');
        const hit = await page.evaluate(() => {
          const active = document.activeElement;
          if (!(active instanceof Element) || active === document.body) return null;
          if (active.closest('.apk3d-turn')) return null;
          const game = active.closest('.apk2d-answer, .md2d-controls button, .md-rail-item');
          return game ? `${game.className.toString().slice(0, 24)} < ${active.tagName}` : null;
        });
        if (hit) failures.push(`${label}: Tab stop ${i} reaches the covered game: ${hit}`);
      }
      // A tap under the cover casts no spell.
      const firstButton = await page.evaluate(() => {
        const first = document.querySelector('.apk2d-answer');
        if (!first) return null;
        const r = first.getBoundingClientRect();
        return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
      });
      if (firstButton) {
        await page.mouse.click(firstButton.x, firstButton.y);
        await page.waitForTimeout(500);
      }
      const during = await sampleAnswers(page);
      if (during.triple && before.triple && tripleOf(during) !== tripleOf(before)) {
        failures.push(
          `${label}: the round changed under the cover (casts ${before.triple!.casts} -> ${during.triple.casts})`,
        );
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await settledRound(page, { width: 390, height: 844 }),
      'the round never settles after returning to 390x844 (labeled flag)',
    ).toBe(true);
    const after = await sampleAnswers(page);
    console.log('LIVE_NARROW_RESUMED', JSON.stringify({ triple: after.triple }));
    expect(after.coverShown, 'the turn cover stays shown after returning to portrait (labeled flag)').toBe(
      false,
    );
    expect(after.triple, 'the round holds no state after resume (labeled flag)').not.toBeNull();
    if (after.triple && before.triple && tripleOf(after) !== tripleOf(before)) {
      failures.push(
        `resume 390x844: the round changed across the cover (before ${tripleOf(before)}, after ${tripleOf(after)})`,
      );
    }
    checkAnswerGeometry(after, 'resume 390x844 2D answers', failures);
  } finally {
    await closePage(page);
  }
  expect(failures, `landscape narrowing — failures:\n${failures.join('\n')}`).toEqual([]);
}, 280_000);

it('fresh desktop, tablet, and portrait stay playable with buffer, aspect, and scene guards', async () => {
  const failures: string[] = [];
  for (const guard of GUARD_SIZES) {
    const label = `fresh mount ${guard.viewport.width}x${guard.viewport.height} 2D answers`;
    const page = trackPage(
      await browser!.newPage({
        viewport: guard.viewport,
        hasTouch: true,
      }),
    );
    try {
      await seedPage(page);
      await mountGame2D(page);
      expect(
        await settledRound(page, guard.viewport),
        `${label}: the live round never settles after mount (labeled flag)`,
      ).toBe(true);
      const sample = await sampleAnswers(page);
      console.log('LIVE_NARROW_GUARD', label, JSON.stringify(sample));
      checkAnswerGeometry(sample, label, failures);
      checkSceneShare(sample, guard.orientation, label, failures);
    } finally {
      await closePage(page);
    }
  }
  expect(failures, `playable guards — failures:\n${failures.join('\n')}`).toEqual([]);
}, 280_000);

it('the current card reflows for the new portrait width with the round unchanged', async () => {
  const failures: string[] = [];
  const page = trackPage(
    await browser!.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    }),
  );
  try {
    await seedPage(page);
    await mountGame2D(page);
    expect(
      await settledRound(page, { width: 390, height: 844 }),
      'the opening 2D round never settles at 390x844 (labeled flag)',
    ).toBe(true);
    const fresh = await sampleAnswers(page);
    console.log('LIVE_REFLOW_FRESH', JSON.stringify(fresh));
    expect(fresh.triple, 'the opening round holds no state at 390x844 (labeled flag)').not.toBeNull();
    const freshFailures: string[] = [];
    checkAnswerGeometry(fresh, 'fresh 390x844 2D answers', freshFailures);
    expect(freshFailures, `the fresh portrait baseline already fails:\n${freshFailures.join('\n')}`).toEqual(
      [],
    );
    const baseline = tripleOf(fresh);

    const steps: { label: string; viewport: Viewport; cover: boolean }[] = [
      { label: '390x844 -> 320x568 2D answers', viewport: { width: 320, height: 568 }, cover: false },
      { label: '320x568 -> 844x390 2D cover', viewport: { width: 844, height: 390 }, cover: true },
      { label: '844x390 -> 320x568 2D answers', viewport: { width: 320, height: 568 }, cover: false },
    ];
    for (const step of steps) {
      await page.setViewportSize(step.viewport);
      if (step.cover) {
        const shown = await settledCover(page, step.viewport);
        if (!shown) {
          failures.push(`${step.label}: the kit turn cover never shows (labeled flag)`);
        }
        continue;
      }
      expect(
        await settledRound(page, step.viewport),
        `${step.label}: the live round never settles after resize (labeled flag)`,
      ).toBe(true);
      const sample = await sampleAnswers(page);
      console.log('LIVE_REFLOW', step.label, JSON.stringify(sample));
      expect(
        sample.triple,
        `${step.label}: the round holds no state after resize (labeled flag)`,
      ).not.toBeNull();
      if (sample.triple && tripleOf(sample) !== baseline) {
        failures.push(
          `${step.label}: the resize changed the round (before ${baseline}, after ${tripleOf(sample)})`,
        );
      }
      checkAnswerGeometry(sample, step.label, failures);
    }
  } finally {
    await closePage(page);
  }
  expect(failures, `live portrait reflow — failures:\n${failures.join('\n')}`).toEqual([]);
}, 280_000);
