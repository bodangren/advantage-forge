import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { checkRailFrame, type Box, type RailClip, type RailSample } from './rail-frame-check.js';

/**
 * Tallest-card scene share for the Magic Defense meaning rail
 * (A-R17-SCENE, C-R17-1, R18 floor round).
 *
 * Orchestrator decision 2026-11-29: portrait floor for 150% text is 320x568
 * (smallest iOS 15 phone); 320x480 stays at 100% only. When the answer card
 * is at its tallest — the longest fixture prompt held and active — the scene
 * area keeps at least 55% of the free height and every mage still draws at
 * least 24 CSS px, at 320x568 @ 150% and 360x640 @ 150%, crowded, in 3D and
 * in 2D. The rail and every rail item keep 0 px overlap with the full
 * rendered card (the 2D sampler reads the drawn paper box, not the nominal
 * half-screen area), and every rail item shows its whole meaning
 * (scrollHeight <= clientHeight + 1, scrollWidth <= clientWidth + 1,
 * Thai >= 11 px). Whole-meaning reachability inside the rail's own visible
 * box is pinned by views-layout-spec.test.ts; this file keeps the scene
 * share and the card keep-out against the rendered bounds.
 *
 * At the role base these cases fail below with an AssertionError: in 3D every
 * rail item clips its meaning inside a short grid row (105-233 px of text
 * into 14-61 px boxes with the longest prompt active); in 2D the rail and
 * its items cover the answer card as well. The scene share and the mage size
 * hold at these floor sizes, so those rows stay as passing guards that keep
 * Green from trading rail room against the scene. Each `it` mounts one fresh
 * page, plays correct casts until the longest fixture prompt is active
 * (bounded: at most 12 casts, then an AssertionError instead of a hang), and
 * samples both sizes on that page; every page closes in a finally block with
 * an afterEach sweep, so at most one game loop is ever alive.
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const MAX_CASTS = 12;
const SCENE_SHARE = 0.55;
const MIN_MAGE_PX = 24;
const MIN_TEXT_PX = 11;

interface Viewport {
  width: number;
  height: number;
}

const SIZES: Viewport[] = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
];

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

const STAGE_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/stage/stage.ts')}`;
const THREE_URL = `/@fs${resolve(process.cwd(), 'node_modules/three/build/three.module.js')}`;
const SCENE_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view/scene.ts')}`;
const SCENE2D_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view2d/scene2d.ts')}`;
const CARD2D_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/view2d/card2d.ts')}`;

beforeAll(async () => {
  server = await createServer({
    configFile: 'vite.demo.config.ts',
    logLevel: 'error',
    server: { port: 0, hmr: false, watch: null },
  });
  await server.listen();
  browser = await chromium.launch({
    args: ['--use-angle-gl', '--enable-unsafe-swiftshader'],
  });
}, 120_000);

afterAll(async () => {
  for (const page of openPages) await page.close().catch(() => undefined);
  openPages.clear();
  await browser?.close();
  await server?.close();
});

/** No game loop survives its case: every open page is destroyed after each case. */
afterEach(async () => {
  for (const page of openPages) await page.close().catch(() => undefined);
  openPages.clear();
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

/** The crowded fixture: every translation repeated three times, as Review A sampled it. */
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

async function mountGame(page: Page, renderer: 'three' | 'phaser'): Promise<void> {
  await page.route('**/stories/pip-and-the-red-car/story.json', (route) =>
    route.fulfill({ json: crowdedStory() }),
  );
  const base = server!.resolvedUrls!.local[0]!;
  await page.goto(`${base}?qc=1&renderer=${renderer}&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
  if (renderer === 'phaser') await captureCard2D(page);
  await page.locator('[data-helper]').uncheck();
  await page.click(`[data-story="${STORY_ID}"]`);
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  if (renderer === 'three') {
    await page.waitForSelector('.card.on [data-choice]', { timeout: 60_000 });
    await page.waitForFunction(() => {
      const card = document.querySelector('.card.on');
      return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
    });
  } else {
    await page.waitForSelector('.apk2d-answer:not(:disabled)', { timeout: 120_000 });
  }
}

/** Patches Stage3D once so the live stage instance is reachable for missile projection. */
async function captureStage3D(page: Page): Promise<void> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const stageUrl = ' +
    JSON.stringify(STAGE_URL) +
    '; const mod = await import(stageUrl);' +
    ' const proto = mod.Stage3D.prototype;' +
    ' if (!proto.__tallPinPatched) { proto.__tallPinPatched = true;' +
    ' const original = proto.screenOfPoint;' +
    ' proto.screenOfPoint = function (point) {' +
    ' window.__mdTallPinStage = this; return original.call(this, point); }; } return true; })()';
  await page.evaluate(code);
}

/** Patches MissileStage2D once so the live 2D stage is reachable. */
async function captureStage2D(page: Page): Promise<void> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const sceneUrl = ' +
    JSON.stringify(SCENE2D_URL) +
    '; const mod = await import(sceneUrl);' +
    ' const proto = mod.MissileStage2D.prototype;' +
    ' if (!proto.__tallPinPatched) { proto.__tallPinPatched = true;' +
    ' const original = proto.missilePoint;' +
    ' proto.missilePoint = function (id) {' +
    ' window.__mdTallPinStage2d = this; return original.call(this, id); }; } return true; })()';
  await page.evaluate(code);
}

/** Patches Card2D once so the live 2D card bounds are reachable. */
async function captureCard2D(page: Page): Promise<void> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const cardUrl = ' +
    JSON.stringify(CARD2D_URL) +
    '; const mod = await import(cardUrl);' +
    ' const proto = mod.Card2D.prototype;' +
    ' if (!proto.__tallPinPatched) { proto.__tallPinPatched = true;' +
    ' const original = proto.begin;' +
    ' proto.begin = function (...args) {' +
    ' window.__mdTallPinCard = this; return original.apply(this, args); }; } return true; })()';
  await page.evaluate(code);
}

/** Pages open right now. afterEach closes every one, so no game loop survives its case. */
const openPages = new Set<Page>();

async function mountFreshPage(renderer: 'three' | 'phaser'): Promise<Page> {
  const page = await browser!.newPage({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
  });
  openPages.add(page);
  try {
    await seedPage(page);
    await mountGame(page, renderer);
    if (renderer === 'three') await captureStage3D(page);
    else await captureStage2D(page);
  } catch (error) {
    await page.close().catch(() => undefined);
    openPages.delete(page);
    throw error;
  }
  return page;
}

/**
 * Bounded settle: polls the round-settled condition (at most 40 rounds of
 * 250 ms) and reports it, so a state the old code never reaches fails with an
 * AssertionError instead of hanging the file on a wait timeout.
 */
async function settledRound(page: Page, renderer: 'three' | 'phaser'): Promise<boolean> {
  for (let i = 0; i < 40; i += 1) {
    const ok = await page
      .evaluate((which: string) => {
        if (which === 'three') {
          const card = document.querySelector('.card.on');
          return !!card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
        }
        const hook = (window as unknown as { __apk3dView2d?: { busy: () => boolean; state: () => unknown } })
          .__apk3dView2d;
        if (!hook || hook.busy()) return false;
        const state = hook.state() as { missiles: unknown[]; phase: string };
        if (state.phase !== 'playing') return false;
        return (
          document.querySelectorAll('.md-rail-item').length === (state.missiles as unknown[]).length &&
          (state.missiles as unknown[]).length > 0
        );
      }, renderer)
      .catch(() => false);
    if (ok) {
      await page.waitForTimeout(800);
      return true;
    }
    await page.waitForTimeout(250);
  }
  return false;
}

async function applyTextScale(page: Page, percent: number): Promise<void> {
  await page.evaluate((scale: number) => {
    document.getElementById('tall-card-font')?.remove();
    const style = document.createElement('style');
    style.id = 'tall-card-font';
    style.textContent =
      `.md-rail-item, .md-rail-item b, .md-meaning { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag b { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag small { font-size: ${(11 * scale) / 100}px !important; }`;
    document.head.append(style);
  }, percent);
  await page.waitForTimeout(600);
}

/** Reads the active prompt: the sim state's active missile meaning (cheap, no settle). */
async function activePrompt(page: Page, renderer: 'three' | 'phaser'): Promise<string | null> {
  return (await page
    .evaluate((which: string) => {
      if (which === 'three') {
        const game = (window as unknown as { __apk3dGame?: { sim: { state: unknown } } }).__apk3dGame;
        const state = game?.sim.state as
          { missiles: { id: string; prompt: string }[]; activeMissileId: string | null } | undefined;
        if (!state) return null;
        return state.missiles.find((missile) => missile.id === state.activeMissileId)?.prompt ?? null;
      }
      const hook = (window as unknown as { __apk3dView2d?: { state: () => unknown } }).__apk3dView2d;
      const state = hook?.state() as
        { missiles: { id: string; prompt: string }[]; activeMissileId: string | null } | undefined;
      if (!state) return null;
      return state.missiles.find((missile) => missile.id === state.activeMissileId)?.prompt ?? null;
    }, renderer)
    .catch(() => null)) as string | null;
}

/** Plays one correct cast in 3D and waits for the next prompt. */
async function playOneCorrectCast3D(page: Page): Promise<boolean> {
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
  return true;
}

/**
 * Plays correct casts until the longest fixture prompt is the active prompt
 * (bounded by MAX_CASTS; returns false instead of hanging when the round
 * never shows it).
 */
async function playUntilLongestActive(page: Page, renderer: 'three' | 'phaser'): Promise<boolean> {
  for (let step = 0; step < MAX_CASTS; step += 1) {
    const prompt = await activePrompt(page, renderer);
    if (prompt && prompt.includes(LONGEST_LABEL)) return true;
    if (renderer === 'three') {
      if (!(await playOneCorrectCast3D(page))) return false;
    } else {
      const moved = await page.evaluate(() => {
        const hook = (window as unknown as { __apk3dView2d?: { auto: () => boolean } }).__apk3dView2d;
        return hook ? hook.auto() : false;
      });
      if (!moved) return false;
      expect(
        await settledRound(page, renderer),
        'the 2D round never settles after the auto cast (labeled flag)',
      ).toBe(true);
    }
  }
  const prompt = await activePrompt(page, renderer);
  return !!prompt && prompt.includes(LONGEST_LABEL);
}

interface TallItem {
  marker: string;
  missileId: string;
  meaning: string;
  active: boolean;
  activeMark: string;
  box: Box;
  fontPx: number;
  scrollHeight: number;
  clientHeight: number;
  scrollWidth: number;
  clientWidth: number;
  visible: boolean;
}

interface TallPin {
  rail: Box | null;
  railScroll: { scrollWidth: number; scrollHeight: number; clientWidth: number; clientHeight: number };
  railClip: RailClip | null;
  items: TallItem[];
  badges: { marker: string; box: Box }[];
  missiles: { id: string; prompt: string; x: number; y: number }[];
  mages: Box[];
  mageHeights: number[];
  floatingTags: number;
  thaiOutside: number;
  leaders: number;
  controls: Box[];
  texts: Box[];
  topHud: Box[];
  bottom: Box[];
  heldCount: number;
  coverShown: boolean;
  canvas: Box | null;
  cardCaptured: boolean;
}

/** Reads the rail, its items, the missile badges, and every keep-out of one 3D frame. */
async function sampleTall3D(page: Page): Promise<TallPin> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const threeUrl = ' +
    JSON.stringify(THREE_URL) +
    '; const sceneUrl = ' +
    JSON.stringify(SCENE_URL) +
    '; const boxOf = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });' +
    ' const visible = (el) => { const r = el.getBoundingClientRect();' +
    ' return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== "none"' +
    ' && getComputedStyle(el).visibility !== "hidden"; };' +
    ' const rail = document.querySelector(".md-rail");' +
    ' const railBox = rail ? boxOf(rail.getBoundingClientRect()) : null;' +
    ' const railStyle = rail ? getComputedStyle(rail) : null;' +
    ' const railClip = rail && railBox && railStyle' +
    ' ? { contentBox: { left: railBox.left + rail.clientLeft,' +
    ' top: railBox.top + rail.clientTop,' +
    ' right: railBox.left + rail.clientLeft + rail.clientWidth,' +
    ' bottom: railBox.top + rail.clientTop + rail.clientHeight },' +
    ' overflowX: railStyle.overflowX, overflowY: railStyle.overflowY } : null;' +
    ' const items = [...document.querySelectorAll(".md-rail-item")].map((el) => {' +
    ' const r = el.getBoundingClientRect(); const b = el.querySelector("b, .md-meaning");' +
    ' const fontPx = b ? parseFloat(getComputedStyle(b).fontSize) || 0' +
    ' : parseFloat(getComputedStyle(el).fontSize) || 0;' +
    ' const mark = el.querySelector(".md-active-mark");' +
    ' return { marker: el.getAttribute("data-marker") ?? "",' +
    ' missileId: el.getAttribute("data-missile") ?? "",' +
    ' meaning: b ? (b.textContent ?? "") : (el.textContent ?? ""),' +
    ' active: el.getAttribute("data-active") === "true" || el.getAttribute("aria-current") === "true",' +
    ' activeMark: mark ? (mark.textContent ?? "") : "",' +
    ' box: boxOf(r), fontPx,' +
    ' scrollHeight: b ? b.scrollHeight : 0, clientHeight: b ? b.clientHeight : 0,' +
    ' scrollWidth: b ? b.scrollWidth : 0, clientWidth: b ? b.clientWidth : 0,' +
    ' visible: visible(el) }; });' +
    ' const badges = [...document.querySelectorAll(".md-badge")].map((el) => ({' +
    ' marker: el.getAttribute("data-marker") ?? "", box: boxOf(el.getBoundingClientRect()) }));' +
    ' const floatingTags = document.querySelectorAll(".md-tag").length;' +
    ' const leaders = document.querySelectorAll(".md-leader").length' +
    ' + document.querySelectorAll(".apk3d-layer.md-game svg line, .apk3d-layer.md-game svg path").length;' +
    ' let thaiOutside = 0;' +
    ' const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);' +
    ' while (walker.nextNode()) {' +
    ' const node = walker.currentNode; const text = node.textContent ?? "";' +
    ' if (!/[ก-๙]/.test(text)) continue;' +
    ' const parent = node.parentElement; if (!parent) continue;' +
    ' if (parent.closest(".md-rail") || parent.closest(".card")) continue;' +
    ' const r = parent.getBoundingClientRect();' +
    ' if (r.width > 0 && r.height > 0) thaiOutside++; }' +
    ' const texts = [...document.querySelectorAll(".card.on .prompt, .card.on .ask")].flatMap((e) => {' +
    ' const range = document.createRange(); range.selectNodeContents(e);' +
    ' return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0).map(boxOf); });' +
    ' const card = document.querySelector(".card.on");' +
    ' if (card) { const r = card.getBoundingClientRect();' +
    ' if (r.width > 0 && r.height > 0) texts.push(boxOf(r)); }' +
    ' const controls = [...document.querySelectorAll(".md-status .place, .md-status .md-castles,' +
    ' .md-status button, .card.on button")].filter(visible).map((e) => boxOf(e.getBoundingClientRect()));' +
    ' const topHud = [...document.querySelectorAll(".md-status")].filter(visible)' +
    ' .map((e) => boxOf(e.getBoundingClientRect()));' +
    ' const bottom = [...document.querySelectorAll(".card.on")].filter(visible)' +
    ' .map((e) => boxOf(e.getBoundingClientRect()));' +
    ' const stage = window.__mdTallPinStage; const canvas = document.querySelector("canvas");' +
    ' const canvasBox = canvas ? boxOf(canvas.getBoundingClientRect()) : null;' +
    ' const mages = []; const missiles = []; const mageHeights = []; ' +
    ' if (stage && canvas && stage.screenOfPoint) {' +
    ' const canvasRect = canvas.getBoundingClientRect();' +
    ' const three = await import(threeUrl);' +
    ' for (const actor of stage.actors ?? []) {' +
    ' if (actor.kind !== "skeleton-mage") continue;' +
    ' const box = new three.Box3().setFromObject(actor.root, true);' +
    ' const xs = []; const ys = [];' +
    ' for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y])' +
    ' for (const z of [box.min.z, box.max.z]) {' +
    ' const at = stage.screenOfPoint(new three.Vector3(x, y, z));' +
    ' xs.push(at.x + canvasRect.left); ys.push(at.y + canvasRect.top); }' +
    ' const m = { left: Math.min(...xs), top: Math.min(...ys),' +
    ' right: Math.max(...xs), bottom: Math.max(...ys) };' +
    ' mages.push(m); mageHeights.push(m.bottom - m.top); }' +
    ' const scene = await import(sceneUrl);' +
    ' const state = window.__apk3dGame.sim.state;' +
    ' const places = scene.placesOf(state.castles.length);' +
    ' for (const missile of state.missiles) {' +
    ' const at = stage.screenOfPoint(new three.Vector3(' +
    ' places.castles[missile.castle][0], scene.SCENE_LAYOUT.missileHeight + 0.55,' +
    ' places.castles[missile.castle][2]));' +
    ' missiles.push({ id: missile.id, prompt: missile.prompt,' +
    ' x: at.x + canvasRect.left, y: at.y + canvasRect.top }); } }' +
    ' const state = window.__apk3dGame.sim.state;' +
    ' const cover = document.querySelector(".apk3d-turn");' +
    ' return { rail: railBox,' +
    ' railScroll: rail ? { scrollWidth: rail.scrollWidth, scrollHeight: rail.scrollHeight,' +
    ' clientWidth: rail.clientWidth, clientHeight: rail.clientHeight }' +
    ' : { scrollWidth: 0, scrollHeight: 0, clientWidth: 0, clientHeight: 0 },' +
    ' railClip,' +
    ' items, badges, missiles, mages, mageHeights, floatingTags, thaiOutside, leaders,' +
    ' controls, texts, topHud, bottom,' +
    ' heldCount: state.missiles.length,' +
    ' coverShown: !!cover && getComputedStyle(cover).display !== "none",' +
    ' canvas: canvasBox, cardCaptured: true }; })()';
  return (await page.evaluate(code)) as TallPin;
}

/** Reads the rail, its items, the missile badges, and every keep-out of one 2D frame. */
async function sampleTall2D(page: Page): Promise<TallPin> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(() => { const boxOf = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });' +
    ' const visible = (el) => { const r = el.getBoundingClientRect();' +
    ' return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== "none"' +
    ' && getComputedStyle(el).visibility !== "hidden"; };' +
    ' const rail = document.querySelector(".md-rail");' +
    ' const railBox = rail ? boxOf(rail.getBoundingClientRect()) : null;' +
    ' const railStyle = rail ? getComputedStyle(rail) : null;' +
    ' const railClip = rail && railBox && railStyle' +
    ' ? { contentBox: { left: railBox.left + rail.clientLeft,' +
    ' top: railBox.top + rail.clientTop,' +
    ' right: railBox.left + rail.clientLeft + rail.clientWidth,' +
    ' bottom: railBox.top + rail.clientTop + rail.clientHeight },' +
    ' overflowX: railStyle.overflowX, overflowY: railStyle.overflowY } : null;' +
    ' const items = [...document.querySelectorAll(".md-rail-item")].map((el) => {' +
    ' const r = el.getBoundingClientRect(); const b = el.querySelector("b, .md-meaning");' +
    ' const fontPx = b ? parseFloat(getComputedStyle(b).fontSize) || 0' +
    ' : parseFloat(getComputedStyle(el).fontSize) || 0;' +
    ' const mark = el.querySelector(".md-active-mark");' +
    ' return { marker: el.getAttribute("data-marker") ?? "",' +
    ' missileId: el.getAttribute("data-missile") ?? "",' +
    ' meaning: b ? (b.textContent ?? "") : (el.textContent ?? ""),' +
    ' active: el.getAttribute("data-active") === "true" || el.getAttribute("aria-current") === "true",' +
    ' activeMark: mark ? (mark.textContent ?? "") : "",' +
    ' box: boxOf(r), fontPx,' +
    ' scrollHeight: b ? b.scrollHeight : 0, clientHeight: b ? b.clientHeight : 0,' +
    ' scrollWidth: b ? b.scrollWidth : 0, clientWidth: b ? b.clientWidth : 0,' +
    ' visible: visible(el) }; });' +
    ' const badges = [...document.querySelectorAll(".md-badge")].map((el) => ({' +
    ' marker: el.getAttribute("data-marker") ?? "", box: boxOf(el.getBoundingClientRect()) }));' +
    ' const floatingTags = document.querySelectorAll(".md-tag").length;' +
    ' const leaders = document.querySelectorAll(".md-leader").length;' +
    ' let thaiOutside = 0;' +
    ' const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);' +
    ' while (walker.nextNode()) {' +
    ' const node = walker.currentNode; const text = node.textContent ?? "";' +
    ' if (!/[ก-๙]/.test(text)) continue;' +
    ' const parent = node.parentElement; if (!parent) continue;' +
    ' if (parent.closest(".md-rail")) continue;' +
    ' const r = parent.getBoundingClientRect();' +
    ' if (r.width > 0 && r.height > 0) thaiOutside++; }' +
    ' const controls = [...document.querySelectorAll(".md2d-controls, .md2d-controls button,' +
    ' .apk2d-answer")].filter(visible).map((e) => boxOf(e.getBoundingClientRect()));' +
    ' const topHud = [...document.querySelectorAll(".md2d-controls")].filter(visible)' +
    ' .map((e) => boxOf(e.getBoundingClientRect()));' +
    ' const card2d = window.__mdTallPinCard;' +
    ' const cardNominal = card2d && typeof card2d.area === "function" ? card2d.area() : null;' +
    ' const canvas = document.querySelector("canvas");' +
    ' const canvasBox = canvas ? boxOf(canvas.getBoundingClientRect()) : null;' +
    ' const hook0 = window.__apk3dView2d;' +
    ' let cardBox = null;' +
    ' if (cardNominal && card2d && card2d.box && canvas && hook0 && typeof hook0.size === "function") {' +
    ' const canvasRect0 = canvas.getBoundingClientRect();' +
    ' const size0 = hook0.size();' +
    ' const sx = canvasRect0.width / Math.max(1, size0.width);' +
    ' const sy = canvasRect0.height / Math.max(1, size0.height);' +
    // The rendered paper: fit() moves the paper container to its actual top
    // and draws it contentHeight tall, so the nominal half-screen area
    // overstates the keep-out. Read the drawn box, not the nominal area.
    ' const renderedW = cardNominal.width;' +
    ' const renderedH = typeof card2d.y === "number" ? card2d.y : cardNominal.height;' +
    ' const bx = card2d.box.x; const by = card2d.box.y;' +
    ' cardBox = { left: canvasRect0.left + bx * sx, top: canvasRect0.top + by * sy,' +
    ' right: canvasRect0.left + (bx + renderedW) * sx,' +
    ' bottom: canvasRect0.top + (by + renderedH) * sy }; }' +
    ' const answers = [...document.querySelectorAll(".apk2d-answer")].filter(visible)' +
    ' .map((e) => boxOf(e.getBoundingClientRect()));' +
    ' const texts = cardBox ? [cardBox] : [];' +
    ' const bottom = cardBox ? [cardBox] : answers;' +
    ' const mages = []; const missiles = []; const mageHeights = []; ' +
    ' const stage = window.__mdTallPinStage2d;' +
    ' const hook = window.__apk3dView2d;' +
    ' if (stage && canvas && hook) {' +
    ' const canvasRect = canvas.getBoundingClientRect();' +
    ' const size = hook.size();' +
    ' const scaleX = canvasRect.width / Math.max(1, size.width);' +
    ' const scaleY = canvasRect.height / Math.max(1, size.height);' +
    ' const toCss = (gx, gy) => ({ x: canvasRect.left + gx * scaleX, y: canvasRect.top + gy * scaleY });' +
    ' const world = stage.world; const ws = stage.scale;' +
    ' for (const entry of stage.mages ? stage.mages.values() : []) {' +
    ' const s = entry.sprite; if (!s) continue;' +
    ' const dw = s.displayWidth; const dh = s.displayHeight;' +
    ' if (!(dw > 0 && dh > 0)) continue;' +
    ' const l = world.x + (s.x - dw * (s.originX ?? 0.5)) * ws;' +
    ' const t = world.y + (s.y - dh * (s.originY ?? 0.5)) * ws;' +
    ' const gw = dw * ws; const gh = dh * ws;' +
    ' const m = { left: canvasRect.left + l * scaleX, top: canvasRect.top + t * scaleY,' +
    ' right: canvasRect.left + (l + gw) * scaleX, bottom: canvasRect.top + (t + gh) * scaleY };' +
    ' mages.push(m); mageHeights.push(m.bottom - m.top); }' +
    ' const state = hook.state();' +
    ' for (const missile of state.missiles) {' +
    ' const at = stage.missilePoint(missile.enemyId); if (!at) continue;' +
    ' const p = toCss(at.x, at.y);' +
    ' missiles.push({ id: missile.id, prompt: missile.prompt, x: p.x, y: p.y }); } }' +
    ' const held = hook ? hook.state().missiles.length : 0;' +
    ' const cover = document.querySelector(".apk3d-turn");' +
    ' return { rail: railBox,' +
    ' railScroll: rail ? { scrollWidth: rail.scrollWidth, scrollHeight: rail.scrollHeight,' +
    ' clientWidth: rail.clientWidth, clientHeight: rail.clientHeight }' +
    ' : { scrollWidth: 0, scrollHeight: 0, clientWidth: 0, clientHeight: 0 },' +
    ' railClip,' +
    ' items, badges, missiles, mages, mageHeights, floatingTags, thaiOutside, leaders,' +
    ' controls, texts, topHud, bottom,' +
    ' heldCount: held,' +
    ' coverShown: !!cover && getComputedStyle(cover).display !== "none",' +
    ' canvas: canvasBox, cardCaptured: !!cardBox }; })()';
  return (await page.evaluate(code)) as TallPin;
}

/**
 * The tallest-card contract for one settled frame. Structural preconditions
 * throw with a labeled AssertionError so a vacuous sample can never pass;
 * geometry mismatches accumulate as readable lines.
 */
function checkTallCard(pin: TallPin, viewport: Viewport, label: string, failures: string[]): void {
  expect(
    pin.heldCount,
    `${label}: the round holds at least two missiles, or the scene checks pass vacuously (labeled count)`,
  ).toBeGreaterThanOrEqual(2);
  expect(
    pin.items.length,
    `${label}: the rail holds at least two meanings, or the rail checks pass vacuously (labeled count)`,
  ).toBeGreaterThanOrEqual(2);
  expect(
    pin.cardCaptured,
    `${label}: the full rendered card bounds are not sampled, so the rail-to-card checks pass vacuously (labeled flag)`,
  ).toBe(true);
  expect(pin.coverShown, `${label}: the turn cover shows on a playable size (labeled flag)`).toBe(false);
  expect(pin.rail, `${label}: no reserved meaning rail (.md-rail) is shown`).not.toBeNull();
  expect(
    pin.topHud.length,
    `${label}: the top HUD contributes no box, or the free-height check passes vacuously (labeled count)`,
  ).toBeGreaterThan(0);
  expect(
    pin.bottom.length,
    `${label}: the bottom controls contribute no box, or the free-height check passes vacuously (labeled count)`,
  ).toBeGreaterThan(0);
  expect(
    pin.mages.length,
    `${label}: no mage box is sampled, or the mage-size check passes vacuously (labeled count)`,
  ).toBeGreaterThanOrEqual(pin.heldCount);
  if (!pin.rail || pin.topHud.length === 0 || pin.bottom.length === 0) return;
  const rail = pin.rail;
  const freeTop = Math.max(...pin.topHud.map((box) => box.bottom));
  const freeBottom = Math.min(...pin.bottom.map((box) => box.top));
  const freeHeight = freeBottom - freeTop;
  expect(
    freeHeight,
    `${label}: the free height between the top HUD (${freeTop.toFixed(1)}) and the bottom` +
      ` controls (${freeBottom.toFixed(1)}) is not positive (labeled px)`,
  ).toBeGreaterThan(0);
  if (!(freeHeight > 0)) return;
  const sceneHeight = rail.top - freeTop;
  const share = sceneHeight / freeHeight;
  if (!(share >= SCENE_SHARE)) {
    failures.push(
      `${label}: the scene keeps ${(share * 100).toFixed(1)}% of the free height` +
        ` (scene ${sceneHeight.toFixed(1)} px of ${freeHeight.toFixed(1)} px free),` +
        ` below the ${(SCENE_SHARE * 100).toFixed(0)}% floor with the longest prompt active`,
    );
  }
  for (let i = 0; i < pin.mageHeights.length; i += 1) {
    const height = pin.mageHeights[i]!;
    if (!(height >= MIN_MAGE_PX)) {
      failures.push(
        `${label}: mage ${i} draws ${height.toFixed(1)} CSS px tall, below the ${MIN_MAGE_PX} px floor` +
          ` with the longest prompt active`,
      );
    }
  }
  for (const item of pin.items) {
    const id = `${label} marker "${item.marker}"`;
    if (!(item.fontPx >= MIN_TEXT_PX)) {
      failures.push(`${id} renders ${item.fontPx.toFixed(1)} CSS px text, below the ${MIN_TEXT_PX} floor`);
    }
    if (!(item.scrollHeight <= item.clientHeight + 1)) {
      failures.push(
        `${id} clips ${item.scrollHeight.toFixed(0)} px of text into a ${item.clientHeight.toFixed(0)} px box`,
      );
    }
    if (!(item.scrollWidth <= item.clientWidth + 1)) {
      failures.push(
        `${id} clips ${item.scrollWidth.toFixed(0)} px of text into a ${item.clientWidth.toFixed(0)} px wide box`,
      );
    }
  }
  const frame: RailSample = {
    railCount: 1,
    railRole: 'list',
    railName: 'tall card pin',
    rail,
    railScroll: pin.railScroll,
    ...(pin.railClip ? { railClip: pin.railClip } : {}),
    items: pin.items.map((item) => ({
      marker: item.marker,
      missileId: item.missileId,
      meaning: item.meaning,
      active: item.active,
      activeMark: item.activeMark,
      box: item.box,
      fontPx: item.fontPx,
      renderedPx: item.fontPx,
      visible: item.visible,
    })),
    badges: pin.badges.map((badge) => ({ marker: badge.marker, box: badge.box })),
    floatingTags: pin.floatingTags,
    thaiOutside: pin.thaiOutside,
    leaders: pin.leaders,
    controls: pin.controls,
    texts: pin.texts,
    mages: pin.mages,
    missiles: pin.missiles,
    heldCount: pin.heldCount,
    coverShown: pin.coverShown,
    canvas: pin.canvas,
  };
  checkRailFrame(frame, viewport, label, 0, failures);
}

/** One settled size on an already-mounted tallest-card page. */
async function runTallSize(
  page: Page,
  renderer: 'three' | 'phaser',
  viewport: Viewport,
  failures: string[],
): Promise<void> {
  const label = `${viewport.width}x${viewport.height} @ 150% ${renderer} longest active`;
  await page.setViewportSize(viewport);
  expect(
    await settledRound(page, renderer),
    `${label}: the round never settles after resize (labeled flag)`,
  ).toBe(true);
  await applyTextScale(page, 150);
  expect(
    await settledRound(page, renderer),
    `${label}: the round never settles at the text scale (labeled flag)`,
  ).toBe(true);
  const prompt = await activePrompt(page, renderer);
  expect(
    !!prompt && prompt.includes(LONGEST_LABEL),
    `${label}: the longest prompt is no longer active after resize` +
      ` (prompt: ${(prompt ?? 'none').slice(0, 24)}…, labeled text)`,
  ).toBe(true);
  const pin = renderer === 'three' ? await sampleTall3D(page) : await sampleTall2D(page);
  checkTallCard(pin, viewport, label, failures);
  // A-R18-TIGHT-RAIL / C-R18-1: an internal scrollHeight check passes while
  // the item itself stands above the rail (flex-end pushes a tall whole-width
  // item past the rail top, where no scroll reveals it). Scroll each item to
  // the rail top with a vertical rail scroll and require its rendered box to
  // sit fully inside the rail visible box. A rail that only scrolls
  // horizontally fails here, which is the defect this pin keeps failing.
  for (const item of pin.items) {
    const id = `${label} marker "${item.marker}"`;
    const after = await page
      .evaluate((wanted: string) => {
        const rail = document.querySelector('.md-rail') as HTMLElement | null;
        const el = [...document.querySelectorAll('.md-rail-item')].find(
          (node) => node.getAttribute('data-marker') === wanted,
        ) as HTMLElement | undefined;
        if (!rail || !el) return null;
        const boxOf = (r: DOMRect) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
        rail.scrollTop += el.getBoundingClientRect().top - rail.getBoundingClientRect().top;
        const railBox = boxOf(rail.getBoundingClientRect());
        const itemBox = boxOf(el.getBoundingClientRect());
        return {
          railBox,
          itemBox,
          railClientHeight: rail.clientHeight,
          railClientWidth: rail.clientWidth,
          itemHeight: el.getBoundingClientRect().height,
        };
      }, item.marker)
      .catch(() => null);
    expect(after, `${id}: the rail item is gone after the vertical scroll (labeled flag)`).not.toBeNull();
    if (!after) continue;
    const height = after.itemBox.bottom - after.itemBox.top;
    if (!(height <= after.railClientHeight + 1)) {
      failures.push(
        `${id} stands ${height.toFixed(1)} px tall in a ${after.railClientHeight.toFixed(1)} px rail viewport,` +
          ` so a vertical rail scroll can never reveal the whole meaning (A-R18-TIGHT-RAIL, C-R18-1)`,
      );
      continue;
    }
    for (const [edge, got, want] of [
      ['top', after.itemBox.top, after.railBox.top],
      ['bottom', after.itemBox.bottom, after.railBox.bottom],
      ['left', after.itemBox.left, after.railBox.left],
      ['right', after.itemBox.right, after.railBox.right],
    ] as const) {
      const ok = edge === 'top' || edge === 'left' ? got >= want - 1 : got <= want + 1;
      if (!ok) {
        failures.push(
          `${id} still leaves the rail visible box after a vertical scroll` +
            ` (${edge} ${got.toFixed(1)} vs rail ${want.toFixed(1)}; A-R18-TIGHT-RAIL, C-R18-1)`,
        );
        break;
      }
    }
  }
}

it('the tallest card keeps the scene share in 3D', async () => {
  const failures: string[] = [];
  const page = await mountFreshPage('three');
  try {
    expect(
      await settledRound(page, 'three'),
      'three tallest card: the opening round never settles (labeled flag)',
    ).toBe(true);
    expect(
      await playUntilLongestActive(page, 'three'),
      `three tallest card: the longest prompt never becomes active within ${MAX_CASTS} casts (labeled flag)`,
    ).toBe(true);
    for (const viewport of SIZES) await runTallSize(page, 'three', viewport, failures);
  } finally {
    await page.close().catch(() => undefined);
    openPages.delete(page);
  }
  expect(
    failures,
    `the tallest card keeps the scene share (three) — failures:\n${failures.join('\n')}`,
  ).toEqual([]);
}, 240_000);

it('the tallest card keeps the scene share in 2D', async () => {
  const failures: string[] = [];
  const page = await mountFreshPage('phaser');
  try {
    expect(
      await settledRound(page, 'phaser'),
      'two tallest card: the opening round never settles (labeled flag)',
    ).toBe(true);
    expect(
      await playUntilLongestActive(page, 'phaser'),
      `two tallest card: the longest prompt never becomes active within ${MAX_CASTS} casts (labeled flag)`,
    ).toBe(true);
    for (const viewport of SIZES) await runTallSize(page, 'phaser', viewport, failures);
  } finally {
    await page.close().catch(() => undefined);
    openPages.delete(page);
  }
  expect(
    failures,
    `the tallest card keeps the scene share (two) — failures:\n${failures.join('\n')}`,
  ).toEqual([]);
}, 240_000);
