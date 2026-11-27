import { resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, expect, it } from 'vitest';

/**
 * Thai tag resize regression for the Magic Defense 3D HUD (DEBT-R10-THAI-RESIZE, FR-10).
 *
 * The 3D HUD places the Thai label tags against the viewport size at the time of the
 * call (hud.ts placement search with hard and soft exclusion zones). After a resize or
 * rotation the placement is stale: a live resize 360x640 -> 390x844 puts the longest
 * Thai tag at x=-20.25..138.75 while a fresh mount puts it at x=10..169.
 *
 * Each case uses the real 3D HUD in Playwright with the deterministic seed 7 sequence
 * (raw random value 14, Helper off, pip-and-the-red-car, eight correct casts). Each
 * case must fail now with an AssertionError on the offscreen or stale tag position.
 */

const LONGEST_LABEL = 'การทำงานเป็นทีม';
const STORY_ID = 'pip-and-the-red-car';
const CORRECT_CASTS = 8;
const FRESH_TOLERANCE_PX = 1;
const SETTLE_MS = 1500;
const STORM_SIZES = [
  { width: 320, height: 480 },
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1280, height: 720 },
] as const;

interface TagBox {
  text: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

interface RectBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

const STAGE_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/stage/stage.ts')}`;
const THREE_URL = `/@fs${resolve(process.cwd(), 'node_modules/three/build/three.module.js')}`;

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

async function readTags(page: Page): Promise<TagBox[]> {
  return page.evaluate(() => {
    return [...document.querySelectorAll('.md-tag')].map((el) => {
      const rect = el.getBoundingClientRect();
      return {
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

async function readControls(page: Page): Promise<{ sel: string; box: RectBox }[]> {
  return page.evaluate(() => {
    const out: { sel: string; box: RectBox }[] = [];
    for (const sel of ['.place', '.md-castles', '[data-storm]', '[data-story]', '[data-mute]']) {
      for (const el of document.querySelectorAll(`.apk3d-layer.md-game .md-status ${sel}`)) {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        out.push({
          sel,
          box: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
        });
      }
    }
    return out;
  });
}

/** Patches Stage3D once so the live stage instance is reachable for mage projection. */
async function captureStage(page: Page): Promise<void> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const stageUrl = ' +
    JSON.stringify(STAGE_URL) +
    '; const mod = await import(stageUrl);' +
    ' const proto = mod.Stage3D.prototype;' +
    ' if (!proto.__probePatched) { proto.__probePatched = true;' +
    ' const original = proto.screenOfPoint;' +
    ' proto.screenOfPoint = function (point) {' +
    ' window.__mdStage = this; return original.call(this, point); }; } return true; })()';
  await page.evaluate(code);
}

async function readMages(page: Page): Promise<RectBox[]> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const threeUrl = ' +
    JSON.stringify(THREE_URL) +
    '; const stage = window.__mdStage;' +
    ' const canvas = document.querySelector("canvas");' +
    ' if (!stage || !canvas || !stage.screenOfPoint) return [];' +
    ' const canvasRect = canvas.getBoundingClientRect();' +
    ' const three = await import(threeUrl); const out = [];' +
    ' for (const actor of stage.actors ?? []) {' +
    ' if (actor.kind !== "skeleton-mage") continue;' +
    ' const box = new three.Box3().setFromObject(actor.root, true);' +
    ' const points = [];' +
    ' for (const x of [box.min.x, box.max.x]) {' +
    ' for (const y of [box.min.y, box.max.y]) {' +
    ' for (const z of [box.min.z, box.max.z]) {' +
    ' const at = stage.screenOfPoint(new three.Vector3(x, y, z));' +
    ' points.push({ x: at.x + canvasRect.left, y: at.y + canvasRect.top }); }}}' +
    ' const xs = points.map((p) => p.x); const ys = points.map((p) => p.y);' +
    ' out.push({ left: Math.min(...xs), top: Math.min(...ys),' +
    ' right: Math.max(...xs), bottom: Math.max(...ys) }); } return out; })()';
  const mages = (await page.evaluate(code)) as RectBox[];
  return mages;
}

function thaiTags(tags: TagBox[]): TagBox[] {
  return tags.filter((tag) => /[ก-๙]/.test(tag.text));
}

async function mountSeededAt(width: number, height: number): Promise<Page> {
  const page = await browser!.newPage({ viewport: { width, height }, hasTouch: true });
  await seedPage(page);
  await mountGame(page);
  await playCorrectCasts(page, CORRECT_CASTS);
  await settleCard(page);
  return page;
}

function expectInsideViewport(tags: TagBox[], width: number, context: string): void {
  expect(tags.length, `at least one Thai tag is held (${context})`).toBeGreaterThan(0);
  for (const tag of tags) {
    expect
      .soft(tag.left, `Thai tag stays inside the left edge after ${context}: ${tag.text}`)
      .toBeGreaterThanOrEqual(0);
    expect
      .soft(tag.right, `Thai tag stays inside the right edge after ${context}: ${tag.text}`)
      .toBeLessThanOrEqual(width);
  }
  const failed = tags.filter((tag) => tag.left < 0 || tag.right > width);
  expect(
    failed.length,
    `every Thai tag is fully inside the viewport after ${context}, offscreen: ${failed
      .map((tag) => `${tag.text}@${tag.left.toFixed(2)}..${tag.right.toFixed(2)}`)
      .join('; ')}`,
  ).toBe(0);
}

function expectMatchesFresh(resized: TagBox[], fresh: TagBox[], context: string): void {
  const byText = new Map(fresh.map((tag) => [tag.text, tag]));
  expect(resized.length, `the resized round holds the same tag count as the fresh mount (${context})`).toBe(
    fresh.length,
  );
  for (const tag of resized) {
    const mate = byText.get(tag.text);
    expect(mate, `the fresh mount holds the same tag after ${context}: ${tag.text}`).toBeDefined();
    if (!mate) continue;
    expect
      .soft(
        Math.abs(tag.left - mate.left),
        `the tag box matches the fresh mount after ${context}: ${tag.text} left ${tag.left.toFixed(2)} vs fresh ${mate.left.toFixed(2)}`,
      )
      .toBeLessThanOrEqual(FRESH_TOLERANCE_PX);
    expect(
      Math.abs(tag.left - mate.left) <= FRESH_TOLERANCE_PX &&
        Math.abs(tag.right - mate.right) <= FRESH_TOLERANCE_PX,
      `the tag box equals the fresh mount after ${context}: ${tag.text} ` +
        `${tag.left.toFixed(2)}..${tag.right.toFixed(2)} vs fresh ` +
        `${mate.left.toFixed(2)}..${mate.right.toFixed(2)}`,
    ).toBe(true);
  }
}

it('live resize 360x640 -> 390x844 keeps every Thai tag inside and matches a fresh mount', async () => {
  const page = await mountSeededAt(360, 640);
  const fresh = await mountSeededAt(390, 844);
  try {
    const held = thaiTags(await readTags(page));
    expect(
      held.some((tag) => tag.text.includes(LONGEST_LABEL)),
      'the longest Thai label is held before the resize',
    ).toBe(true);
    await page.setViewportSize({ width: 390, height: 844 });
    await settleCard(page);
    const resized = thaiTags(await readTags(page));
    const freshTags = thaiTags(await readTags(fresh));
    expectInsideViewport(resized, 390, 'live resize 360x640 -> 390x844');
    expectMatchesFresh(resized, freshTags, 'live resize 360x640 -> 390x844');
  } finally {
    await page.close();
    await fresh.close();
  }
}, 180_000);

it('seed 7 rotation 390x844 -> 844x390 -> 390x844 keeps every tag inside with no overlap', async () => {
  const page = await mountSeededAt(390, 844);
  try {
    await captureStage(page);
    const held = thaiTags(await readTags(page));
    expect(
      held.some((tag) => tag.text.includes(LONGEST_LABEL)),
      'the longest Thai label is held before the rotation',
    ).toBe(true);
    await page.setViewportSize({ width: 844, height: 390 });
    await settleCard(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await settleCard(page);
    const tags = thaiTags(await readTags(page));
    const controls = await readControls(page);
    const mages = await readMages(page);
    expectInsideViewport(tags, 390, 'rotation back to 390x844');
    const hitsControl = tags.flatMap((tag) =>
      controls
        .filter(
          (control) =>
            tag.left < control.box.right &&
            tag.right > control.box.left &&
            tag.top < control.box.bottom &&
            tag.bottom > control.box.top,
        )
        .map((control) => `${tag.text} overlaps ${control.sel}`),
    );
    expect(
      hitsControl.length,
      `no Thai tag overlaps a HUD control after the rotation: ${hitsControl.join('; ')}`,
    ).toBe(0);
    if (mages.length > 0) {
      const hitsMage = tags
        .filter((tag) =>
          mages.some(
            (mage) =>
              tag.left < mage.right &&
              tag.right > mage.left &&
              tag.top < mage.bottom &&
              tag.bottom > mage.top,
          ),
        )
        .map((tag) => tag.text);
      expect(hitsMage.length, `no Thai tag overlaps a mage after the rotation: ${hitsMage.join('; ')}`).toBe(
        0,
      );
    }
  } finally {
    await page.close();
  }
}, 180_000);

it('resize storm across five sizes ends with every tag inside and matching the fresh mount', async () => {
  const sizes = [320, 844, 1280, 320, 360, 390] as const;
  const heights = [480, 390, 720, 480, 640, 844] as const;
  const page = await mountSeededAt(320, 480);
  try {
    const held = thaiTags(await readTags(page));
    expect(
      held.some((tag) => tag.text.includes(LONGEST_LABEL)),
      'the longest Thai label is held before the storm',
    ).toBe(true);
    for (let i = 1; i < sizes.length; i += 1) {
      await page.setViewportSize({ width: sizes[i]!, height: heights[i]! });
      await page.waitForTimeout(600);
    }
    await settleCard(page);
    const stormed = thaiTags(await readTags(page));
    expectInsideViewport(stormed, 390, 'resize storm ending at 390x844');
    const fresh = await mountSeededAt(390, 844);
    try {
      const freshTags = thaiTags(await readTags(fresh));
      expectMatchesFresh(stormed, freshTags, 'resize storm ending at 390x844');
    } finally {
      await fresh.close();
    }
    void STORM_SIZES;
  } finally {
    await page.close();
  }
}, 180_000);
