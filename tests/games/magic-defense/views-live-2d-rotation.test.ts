import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import { closePage, closeTrackedPages, prepareBrowserTeardown, trackPage } from './browser-teardown.js';

/**
 * Live 2D badge association after rotation (A-R19-2D-LANDSCAPE).
 *
 * The oracle reads the actual Phaser canvas and the current Phaser rendering
 * size. It never reads the first canvas in the document or the initial hook
 * size. The crowded longest prompt stays active while one real page rotates.
 *
 * Round r26 narrowing: the two 844x390 arrivals expect the kit turn cover
 * (landscape under 480 px high is out of play); the chain continues through
 * the cover to the next playable size.
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const MAX_CASTS = 12;
const SCENE2D_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view2d/scene2d.ts')}`;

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

interface Live2DSample {
  viewport: Viewport;
  canvas: Box | null;
  rendering: RenderingSize | null;
  rail: Box | null;
  controls: Box[];
  badges: { missileId: string; marker: string; box: Box }[];
  missiles: { id: string; enemyId: string; prompt: string; x: number; y: number }[];
  mages: Box[];
  heldCount: number;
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

/** The crowded fixture: every translation repeated three times. */
function crowdedStory(): unknown {
  const base = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8')) as {
    vocabulary: { translation: string }[];
  };
  return {
    ...base,
    vocabulary: base.vocabulary.map((word: { translation: string }) => ({
      ...word,
      translation: `${word.translation}/${word.translation}/${word.translation}`,
    })),
  };
}

/** Captures the live MissileStage2D instance before the game mounts. */
async function captureStage2D(page: Page): Promise<void> {
  const code =
    '(async () => { const sceneUrl = ' +
    JSON.stringify(SCENE2D_URL) +
    '; const mod = await import(sceneUrl);' +
    ' const proto = mod.MissileStage2D.prototype;' +
    ' if (!proto.__liveRotationPinPatched) { proto.__liveRotationPinPatched = true;' +
    ' const original = proto.missilePoint;' +
    ' proto.missilePoint = function (id) {' +
    ' window.__mdLiveRotationStage2d = this; return original.call(this, id); }; }' +
    ' return true; })()';
  await page.evaluate(code);
}

async function mountGame2D(page: Page): Promise<void> {
  await page.route('**/stories/pip-and-the-red-car/story.json', (route) =>
    route.fulfill({ json: crowdedStory() }),
  );
  const base = server!.resolvedUrls!.local[0]!;
  await page.goto(`${base}?qc=1&renderer=phaser&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
  await prepareBrowserTeardown(page);
  await captureStage2D(page);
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

async function applyTextScale(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.getElementById('live-rotation-font')?.remove();
    const style = document.createElement('style');
    style.id = 'live-rotation-font';
    style.textContent =
      '.md-rail-item, .md-rail-item b, .md-meaning { font-size: 27px !important; }' +
      ' .md-tag b { font-size: 27px !important; }' +
      ' .md-tag small { font-size: 16.5px !important; }';
    document.head.append(style);
  });
  await page.waitForTimeout(600);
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
        const stage = (
          window as unknown as {
            __mdLiveRotationStage2d?: { scene?: { game?: { canvas?: HTMLCanvasElement } } };
          }
        ).__mdLiveRotationStage2d;
        const canvas = stage?.scene?.game?.canvas;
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
          document.querySelectorAll('.md-badge').length === state.missiles.length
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

/** Reads rendered geometry only from the live Phaser game and current scale. */
async function sampleLive2D(page: Page): Promise<Live2DSample> {
  const code = `(() => {
    const boxOf = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    const stage = window.__mdLiveRotationStage2d;
    const hook = window.__apk3dView2d;
    const game = stage && stage.scene ? stage.scene.game : null;
    const canvas = game ? game.canvas : null;
    const canvasRect = canvas ? canvas.getBoundingClientRect() : null;
    const rendering = game && game.scale ? {
      width: game.scale.width,
      height: game.scale.height,
      bufferWidth: canvas.width,
      bufferHeight: canvas.height,
    } : null;
    const scaleX = canvasRect && rendering ? canvasRect.width / Math.max(1, rendering.width) : 1;
    const scaleY = canvasRect && rendering ? canvasRect.height / Math.max(1, rendering.height) : 1;
    const toCss = (x, y) => canvasRect ? {
      x: canvasRect.left + x * scaleX,
      y: canvasRect.top + y * scaleY,
    } : { x: 0, y: 0 };
    const state = hook ? hook.state() : null;
    const missiles = [];
    if (state && stage) for (const missile of state.missiles) {
      const at = stage.missilePoint(missile.enemyId);
      if (!at) continue;
      const p = toCss(at.x, at.y);
      missiles.push({ id: missile.id, enemyId: missile.enemyId, prompt: missile.prompt, x: p.x, y: p.y });
    }
    const mages = [];
    if (stage && canvasRect) for (const rect of stage.mageRects()) {
      const a = toCss(rect.x, rect.y);
      const b = toCss(rect.x + rect.width, rect.y + rect.height);
      mages.push({ left: a.x, top: a.y, right: b.x, bottom: b.y });
    }
    const rail = document.querySelector('.md-rail');
    const controls = [...document.querySelectorAll('.md2d-controls, .md2d-controls button, .apk2d-answer')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none';
      })
      .map((el) => boxOf(el.getBoundingClientRect()));
    const badges = [...document.querySelectorAll('.md-badge')].map((el) => ({
      missileId: el.getAttribute('data-missile') ?? '',
      marker: el.getAttribute('data-marker') ?? '',
      box: boxOf(el.getBoundingClientRect()),
    }));
    const cover = document.querySelector('.apk3d-turn');
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      canvas: canvasRect ? boxOf(canvasRect) : null,
      rendering,
      rail: rail ? boxOf(rail.getBoundingClientRect()) : null,
      controls,
      badges,
      missiles,
      mages,
      heldCount: state ? state.missiles.length : 0,
      coverShown: !!cover && getComputedStyle(cover).display !== 'none',
    };
  })()`;
  return (await page.evaluate(code)) as Live2DSample;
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

function center(box: Box): { x: number; y: number } {
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

function checkLiveFrame(
  sample: Live2DSample,
  orientation: 'portrait' | 'wide',
  label: string,
  failures: string[],
): void {
  expect(sample.canvas, `${label}: the actual Phaser canvas is not sampled (labeled flag)`).not.toBeNull();
  expect(
    sample.rendering,
    `${label}: the current Phaser rendering size is not sampled (labeled flag)`,
  ).not.toBeNull();
  expect(sample.rail, `${label}: the meaning rail is not sampled (labeled flag)`).not.toBeNull();
  expect(
    sample.heldCount,
    `${label}: the held-missile count is vacuous (labeled count)`,
  ).toBeGreaterThanOrEqual(2);
  expect(
    sample.missiles.length,
    `${label}: every held missile must project to a screen point (labeled count)`,
  ).toBe(sample.heldCount);
  expect(sample.badges.length, `${label}: every held missile must carry one badge (labeled count)`).toBe(
    sample.heldCount,
  );
  expect(
    sample.mages.length,
    `${label}: every held lane must contribute a mage box (labeled count)`,
  ).toBeGreaterThanOrEqual(sample.heldCount);
  if (!sample.canvas || !sample.rendering || !sample.rail) return;

  const { canvas, rendering, rail } = sample;
  if (sample.coverShown) failures.push(`${label}: the turn cover shows on a playable size`);
  if (!(rendering.width > 0 && rendering.height > 0)) {
    failures.push(
      `${label}: the current rendering size is not positive (${rendering.width}x${rendering.height})`,
    );
  }
  if (!inside(canvas, { left: 0, top: 0, right: sample.viewport.width, bottom: sample.viewport.height })) {
    failures.push(`${label}: the actual Phaser canvas leaves the viewport (${JSON.stringify(canvas)})`);
  }
  if (orientation === 'wide') {
    const columnLeft = sample.viewport.width * 0.56;
    if (rail.left < columnLeft - 0.5) {
      failures.push(
        `${label}: the rail starts at x=${rail.left.toFixed(1)}, left of the side column ${columnLeft.toFixed(1)}`,
      );
    }
    if (rail.top > Math.max(...sample.controls.map((box) => box.bottom)) + 8) {
      failures.push(`${label}: the rail does not start at the HUD bottom (top=${rail.top.toFixed(1)})`);
    }
    if (canvas.left > 0.5 || canvas.right - canvas.left < rail.left - 0.5) {
      failures.push(
        `${label}: the actual canvas is ${(canvas.right - canvas.left).toFixed(1)} px wide at x=${canvas.left.toFixed(1)},` +
          ` short of the full left scene ending at x=${rail.left.toFixed(1)}`,
      );
    }
  } else if (canvas.left > 0.5 || canvas.right - canvas.left < sample.viewport.width * 0.9) {
    failures.push(
      `${label}: the actual portrait canvas is ${(canvas.right - canvas.left).toFixed(1)} px wide` +
        ` at x=${canvas.left.toFixed(1)}, not the full phone width ${sample.viewport.width}`,
    );
  }

  for (const mage of sample.mages) {
    if (!inside(mage, canvas))
      failures.push(`${label}: a mage leaves the actual Phaser canvas (${JSON.stringify(mage)})`);
    if (orientation === 'wide' && mage.right > rail.left + 0.5) {
      failures.push(
        `${label}: a mage enters the rail column (right=${mage.right.toFixed(1)}, rail=${rail.left.toFixed(1)})`,
      );
    }
  }
  for (const missile of sample.missiles) {
    const point = { left: missile.x, top: missile.y, right: missile.x, bottom: missile.y };
    if (!inside(point, canvas))
      failures.push(`${label}: missile ${missile.id} projects outside the actual Phaser canvas`);
    if (orientation === 'wide' && missile.x > rail.left + 0.5) {
      failures.push(`${label}: missile ${missile.id} projects inside the rail column`);
    }
  }
  for (const badge of sample.badges) {
    const width = badge.box.right - badge.box.left;
    const height = badge.box.bottom - badge.box.top;
    if (!(width > 0 && height > 0)) failures.push(`${label}: badge ${badge.missileId} has no visible box`);
    if (!inside(badge.box, canvas)) {
      failures.push(
        `${label}: badge ${badge.missileId} [${badge.box.left.toFixed(1)}..${badge.box.right.toFixed(1)}]` +
          ` leaves the actual Phaser canvas [${canvas.left.toFixed(1)}..${canvas.right.toFixed(1)}]`,
      );
    }
    if (orientation === 'wide' && badge.box.right > rail.left + 0.5) {
      failures.push(`${label}: badge ${badge.missileId} enters the rail column`);
    }
    const own = sample.missiles.find((missile) => missile.id === badge.missileId);
    if (!own) {
      failures.push(`${label}: badge ${badge.missileId || badge.marker} names no held missile`);
      continue;
    }
    const at = center(badge.box);
    const ownDistance = Math.hypot(at.x - own.x, at.y - own.y);
    for (const other of sample.missiles) {
      if (other.id === own.id) continue;
      const rivalDistance = Math.hypot(at.x - other.x, at.y - other.y);
      if (!(ownDistance < rivalDistance)) {
        failures.push(
          `${label}: badge ${badge.missileId} is ${ownDistance.toFixed(1)} px from its missile but` +
            ` ${rivalDistance.toFixed(1)} px from ${other.id}`,
        );
      }
    }
  }
  for (const mage of sample.mages) {
    if (overlaps(rail, mage)) failures.push(`${label}: the rail covers a rendered mage`);
  }
}

it('keeps every crowded 2D badge on its missile through live rotations at 150% text', async () => {
  const failures: string[] = [];
  const page = trackPage(
    await browser!.newPage({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
    }),
  );
  try {
    await seedPage(page);
    await mountGame2D(page);
    expect(await settledRound(page, null), 'the opening 2D round never settles (labeled flag)').toBe(true);
    await applyTextScale(page);
    expect(
      await playUntilLongestActive(page),
      `the crowded longest prompt never becomes active within ${MAX_CASTS} real casts (labeled flag)`,
    ).toBe(true);
    expect(await settledRound(page, null), 'the longest 2D round never settles (labeled flag)').toBe(true);

    const steps: { label: string; viewport: Viewport; orientation: 'portrait' | 'wide'; cover: boolean }[] = [
      {
        label: '320x568 -> 844x390',
        viewport: { width: 844, height: 390 },
        orientation: 'wide',
        cover: true,
      },
      {
        label: '844x390 -> 390x844',
        viewport: { width: 390, height: 844 },
        orientation: 'portrait',
        cover: false,
      },
      {
        label: '390x844 -> 844x390',
        viewport: { width: 844, height: 390 },
        orientation: 'wide',
        cover: true,
      },
      {
        label: '844x390 -> 1280x720',
        viewport: { width: 1280, height: 720 },
        orientation: 'wide',
        cover: false,
      },
    ];
    for (const step of steps) {
      const label = `${step.label} @ 150% crowded longest 2D`;
      if (step.cover) {
        await page.setViewportSize(step.viewport);
        const shown = await settledCover(page, step.viewport);
        const coverSample = await sampleLive2D(page);
        console.log('LIVE_2D_COVER', label, JSON.stringify(coverSample));
        if (!shown || !coverSample.coverShown) {
          failures.push(`${label}: the kit turn cover never shows at 844x390 (labeled flag)`);
        }
        continue;
      }
      expect(
        await resizeAndSettle(page, step.viewport),
        `${label}: the live round never settles after resize (labeled flag)`,
      ).toBe(true);
      const sample = await sampleLive2D(page);
      console.log('LIVE_2D_FRAME', label, JSON.stringify(sample));
      checkLiveFrame(sample, step.orientation, label, failures);
    }
  } finally {
    await closePage(page);
  }
  expect(
    failures,
    `every crowded 2D badge stays on its missile after live rotation — failures:\n${failures.join('\n')}`,
  ).toEqual([]);
}, 280_000);
