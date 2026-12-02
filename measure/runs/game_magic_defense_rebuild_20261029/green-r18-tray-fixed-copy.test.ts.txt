import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';

/**
 * Tray pin for the held Thai meanings (A-R14-TRAY, C-R14-2).
 *
 * When no floating spot fits, every held meaning goes into one fixed tray. The tray
 * is arranged against the same keep-outs and containment as floating tags: in the
 * playable sizes below, with the crowded holds (every fixture translation repeated
 * three times, as Review A sampled it) forced into the tray branch, the tray box and
 * every meaning in it stay inside the viewport and inside the free scene, render Thai
 * text at >= 11 CSS px, and keep 0 px overlap with every mage, every HUD control,
 * the answer card, and the spell instruction. The mages stay out of the tray strip:
 * the layout reserves it.
 *
 * Each case measures the live geometry of its size (tag sizes, mage rectangles,
 * controls, answer card) and feeds it to the real `layoutTags` with `tray: true`,
 * so the current tray branch — which returns rows without reading the keep-outs
 * and without rejecting rows that do not fit — fails now with an AssertionError.
 * The file never asserts a specific tray layout, only the contract.
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const CORRECT_CASTS = 8;
const MIN_TEXT_PX = 11;
const OVERLAP_TOL_PX = 0.5;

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

interface TrayTag {
  key: string;
  text: string;
  box: Box;
  renderedPx: number;
  scale: number;
}

interface TrayResult {
  tray: boolean;
  tags: TrayTag[];
  free: Box;
  controls: Box[];
  card: Box | null;
  mages: Box[];
  texts: Box[];
}

const CASES: { viewport: Viewport; scales: number[] }[] = [
  { viewport: { width: 320, height: 480 }, scales: [100, 150] },
  { viewport: { width: 360, height: 640 }, scales: [100, 150] },
  { viewport: { width: 390, height: 844 }, scales: [100, 150] },
  { viewport: { width: 844, height: 390 }, scales: [100, 150] },
  { viewport: { width: 1280, height: 720 }, scales: [100, 150] },
];

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

const STAGE_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/stage/stage.ts')}`;
const THREE_URL = `/@fs${resolve(process.cwd(), 'node_modules/three/build/three.module.js')}`;
const SCENE_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view/scene.ts')}`;
const LAYOUT_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view/tag-layout.ts')}`;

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

/** Patches Stage3D once so the live stage instance is reachable for projection. */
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

async function settle(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const card = document.querySelector('.card.on');
    return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
  });
  await page.waitForTimeout(800);
}

async function applyTextScale(page: Page, percent: number): Promise<void> {
  await page.evaluate((scale: number) => {
    document.getElementById('tray-pin-font')?.remove();
    const style = document.createElement('style');
    style.id = 'tray-pin-font';
    style.textContent =
      `.md-tag b { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag small { font-size: ${(11 * scale) / 100}px !important; }`;
    document.head.append(style);
  }, percent);
  await page.waitForTimeout(600);
}

/** Mounts the crowded seed-7 round once and shares the page across the tray cases. */
let sharedPage: Page | undefined;
async function sharedSeededPage(): Promise<Page> {
  if (sharedPage && !sharedPage.isClosed()) return sharedPage;
  sharedPage = undefined;
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await seedPage(page);
  // The crowded fixture: every translation repeated three times, as Review A sampled
  // it. The holds are too wide for any floating spot, so the tray branch decides.
  const base = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8')) as {
    vocabulary: { translation: string }[];
  };
  const crowded = {
    ...base,
    vocabulary: base.vocabulary.map((word) => ({
      ...word,
      translation: `${word.translation}/${word.translation}/${word.translation}`,
    })),
  };
  await page.route('**/stories/pip-and-the-red-car/story.json', (route) => route.fulfill({ json: crowded }));
  await mountGame(page);
  await playCorrectCasts(page, CORRECT_CASTS);
  await settle(page);
  await captureStage(page);
  sharedPage = page;
  return page;
}

/**
 * Measures the live geometry of the current size and forces the crowded holds into
 * the real tray branch (`tray: true`). Returns the tray boxes the game would draw.
 */
async function sampleForcedTray(page: Page, viewport: Viewport): Promise<TrayResult> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const threeUrl = ' +
    JSON.stringify(THREE_URL) +
    '; const sceneUrl = ' +
    JSON.stringify(SCENE_URL) +
    '; const layoutUrl = ' +
    JSON.stringify(LAYOUT_URL) +
    '; const boxOf = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });' +
    ' const stage = window.__mdStage; const canvas = document.querySelector("canvas");' +
    ' const canvasRect = canvas.getBoundingClientRect();' +
    ' const three = await import(threeUrl);' +
    ' const scene = await import(sceneUrl);' +
    ' const layout = await import(layoutUrl);' +
    ' const state = window.__apk3dGame.sim.state;' +
    ' const places = scene.placesOf(state.castles.length);' +
    ' const pointOf = (castle) => {' +
    ' const at = stage.screenOfPoint(new three.Vector3(' +
    ' places.castles[castle][0], scene.SCENE_LAYOUT.missileHeight + 0.55, places.castles[castle][2]));' +
    ' return { x: at.x + canvasRect.left, y: at.y + canvasRect.top }; };' +
    ' const mageCount = [...stage.actors].filter((a) => a.kind === "skeleton-mage").length;' +
    ' const mages = [];' +
    ' for (let f = 0; f < 8; f++) {' +
    ' await new Promise(requestAnimationFrame);' +
    ' const now = [];' +
    ' for (const actor of stage.actors ?? []) {' +
    ' if (actor.kind !== "skeleton-mage") continue;' +
    ' const box = new three.Box3().setFromObject(actor.root, true);' +
    ' const xs = []; const ys = [];' +
    ' for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y])' +
    ' for (const z of [box.min.z, box.max.z]) {' +
    ' const at = stage.screenOfPoint(new three.Vector3(x, y, z));' +
    ' xs.push(at.x + canvasRect.left); ys.push(at.y + canvasRect.top); }' +
    ' now.push({ left: Math.min(...xs), top: Math.min(...ys),' +
    ' right: Math.max(...xs), bottom: Math.max(...ys) }); }' +
    ' if (now.length !== mageCount || now.length === 0) { mages.length = 0; break; }' +
    ' if (mages.length === 0) { for (const r of now) mages.push({ ...r }); }' +
    ' else { for (let i = 0; i < now.length; i++) {' +
    ' mages[i].left = Math.min(mages[i].left, now[i].left);' +
    ' mages[i].top = Math.min(mages[i].top, now[i].top);' +
    ' mages[i].right = Math.max(mages[i].right, now[i].right);' +
    ' mages[i].bottom = Math.max(mages[i].bottom, now[i].bottom); } } }' +
    ' const tags = [...document.querySelectorAll(".md-tag")].map((el) => {' +
    ' const b = el.querySelector("b");' +
    ' return { text: b ? b.textContent ?? "" : "",' +
    ' width: el.offsetWidth, height: el.offsetHeight,' +
    ' fontPx: b ? parseFloat(getComputedStyle(b).fontSize) || 0 : 0 }; });' +
    ' const controls = [...document.querySelectorAll(".md-status .place, .md-status .md-castles,' +
    ' .md-status button, .card.on button")].filter((e) => {' +
    ' const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((e) => boxOf(e.getBoundingClientRect()));' +
    ' const cardEl = document.querySelector(".card.on");' +
    ' const card = cardEl ? boxOf(cardEl.getBoundingClientRect()) : null;' +
    ' const texts = [...document.querySelectorAll(".card.on .prompt, .card.on .ask")].flatMap((e) => {' +
    ' const range = document.createRange(); range.selectNodeContents(e);' +
    ' return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0).map(boxOf); });' +
    ' const vw = window.innerWidth; const vh = window.innerHeight;' +
    ' const free = vh >= vw' +
    ' ? { left: 0, top: 0, right: vw, bottom: vh * 0.55 }' +
    ' : { left: 0, top: 0, right: vw * 0.56, bottom: vh };' +
    ' const requests = [];' +
    ' for (const missile of state.missiles) {' +
    ' const tag = tags.find((t) => t.text === missile.prompt || t.text.endsWith(missile.prompt));' +
    ' if (!tag) return { missing: missile.prompt };' +
    ' const at = pointOf(missile.castle);' +
    ' requests.push({ key: missile.castle, x: at.x, y: at.y, prompt: missile.prompt,' +
    ' width: tag.width, height: tag.height, fontPx: tag.fontPx, keepOut: mages }); }' +
    ' const out = layout.layoutTags({ requests, free, controls, card,' +
    ' previous: new Map(), tray: true });' +
    ' const tagsOut = requests.map((request) => {' +
    ' const spot = out.placements.get(request.key);' +
    ' const w = request.width * spot.scale; const h = request.height * spot.scale;' +
    ' return { key: request.key,' +
    ' text: request.prompt,' +
    ' box: { left: spot.x - w / 2, top: spot.y - h, right: spot.x + w / 2, bottom: spot.y },' +
    ' renderedPx: request.fontPx * spot.scale, scale: spot.scale }; });' +
    ' return { tray: out.tray, tags: tagsOut, free, controls, card, mages, texts }; })()';
  const result = (await page.evaluate(code)) as TrayResult & { missing?: string };
  if (result.missing) throw new Error(`no tag shows the held meaning "${result.missing}"`);
  return result;
}

function overlaps(a: Box, b: Box): boolean {
  return (
    a.left < b.right - OVERLAP_TOL_PX &&
    a.right > b.left + OVERLAP_TOL_PX &&
    a.top < b.bottom - OVERLAP_TOL_PX &&
    a.bottom > b.top + OVERLAP_TOL_PX
  );
}

function inside(inner: Box, outer: Box): boolean {
  return (
    inner.left >= outer.left - OVERLAP_TOL_PX &&
    inner.top >= outer.top - OVERLAP_TOL_PX &&
    inner.right <= outer.right + OVERLAP_TOL_PX &&
    inner.bottom <= outer.bottom + OVERLAP_TOL_PX
  );
}

for (const { viewport, scales } of CASES) {
  for (const percent of scales) {
    const name = `forced tray ${viewport.width}x${viewport.height} @ ${percent}% keeps every meaning clear`;
    it(
      name,
      async () => {
        const page = await sharedSeededPage();
        const failures: string[] = [];
        const label = `${viewport.width}x${viewport.height} @ ${percent}% tray`;
        await page.setViewportSize(viewport);
        await settle(page);
        const held = await page.locator('.md-tag b').allInnerTexts();
        expect(
          held.some((text) => text.includes(LONGEST_LABEL)),
          `the longest Thai label is held at ${viewport.width}x${viewport.height}`,
        ).toBe(true);
        await applyTextScale(page, percent);
        await settle(page);
        const result = await sampleForcedTray(page, viewport);
        if (!result.tray) failures.push(`${label}: the forced tray branch did not engage`);
        const view: Box = { left: 0, top: 0, right: viewport.width, bottom: viewport.height };
        if (result.mages.length === 0) failures.push(`${label}: no visible mage is sampled`);
        if (result.controls.length === 0) failures.push(`${label}: no HUD control is sampled`);
        if (result.texts.length === 0) failures.push(`${label}: the spell instruction is not sampled`);
        for (const tag of result.tags) {
          const id =
            `${label} "${tag.text}"` +
            ` [${tag.box.left.toFixed(1)}..${tag.box.right.toFixed(1)}` +
            ` x ${tag.box.top.toFixed(1)}..${tag.box.bottom.toFixed(1)}]`;
          if (!inside(tag.box, view))
            failures.push(`${id} leaves the viewport ${viewport.width}x${viewport.height}`);
          if (!inside(tag.box, result.free))
            failures.push(
              `${id} leaves the free scene [${result.free.left}..${result.free.right}` +
                ` x ${result.free.top}..${result.free.bottom.toFixed(1)}]`,
            );
          if (!(tag.renderedPx >= MIN_TEXT_PX)) {
            failures.push(
              `${id} renders ${tag.renderedPx.toFixed(1)} CSS px text, below the ${MIN_TEXT_PX} floor`,
            );
          }
          for (const other of result.tags) {
            if (other !== tag && overlaps(tag.box, other.box)) {
              failures.push(`${id} overlaps the tray meaning "${other.text}"`);
            }
          }
          for (const zone of result.controls) {
            if (overlaps(tag.box, zone)) failures.push(`${id} overlaps a HUD control or answer`);
          }
          if (result.card && overlaps(tag.box, result.card)) {
            failures.push(`${id} overlaps the answer card`);
          }
          for (const zone of result.texts) {
            if (overlaps(tag.box, zone)) failures.push(`${id} covers the spell instruction`);
          }
          for (const zone of result.mages) {
            if (overlaps(tag.box, zone)) failures.push(`${id} overlaps a mage`);
          }
        }
        expect(
          failures,
          `the forced tray keeps every meaning clear at ${label} — failures:\n${failures.join('\n')}`,
        ).toEqual([]);
      },
      180_000,
    );
  }
}
