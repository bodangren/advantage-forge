import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { checkRailFrame, type Box, type RailClip, type RailSample } from './rail-frame-check.js';

/**
 * One layout spec for every screen class and both renderers
 * (A-R18-2D-CARD, A-R18-TIGHT-RAIL, A-R19-2D-LANDSCAPE, A-R17-SCENE,
 * C-R17-1, C-R18-1, C-R19-1).
 *
 * The plan section "Layout spec (orchestrator decision 2026-11-30)" owns the
 * contract; this file pins it with rendered geometry at the longest card
 * (the longest fixture prompt held and active) and the longest meaning in
 * the fixtures, crowded (every translation repeated three times):
 *
 * - portrait phone (320x480 @100 only; 320x568 and 390x844 @150): the scene
 *   keeps >= 55% of the free height between the top HUD and the rendered
 *   card; mages draw >= 24 CSS px, fully below the HUD and above the rail;
 *   the rail is a bottom strip above the rendered card; the rendered card
 *   (3D `.card.on` border box; 2D drawn paper box, never the nominal
 *   half-screen area) is a hard keep-out with 0 px overlap.
 * - landscape phone above the cover (844x390 @100) and desktop/tablet
 *   (1280x720 @100): the rail is a side column (left edge at or right of
 *   half the viewport width); the scene keeps the free height and never
 *   collapses; mages draw >= 24 CSS px left of the rail column.
 * - every rail item shows its whole meaning inside itself
 *   (scrollHeight/scrollWidth within 1 px, Thai >= 11 px), fits inside the
 *   rail visible box, and reaches it by a vertical rail scroll; never clip
 *   inside an item.
 * - the cover (568x320): the kit turn cover fills the viewport, Tab never
 *   reaches the covered game, and rotating back resumes play.
 *
 * Two cases (3D, 2D) walk every class on one mounted page each, so at most
 * one game loop is ever alive. All waits are bounded (settles poll and
 * report); a state the old code never reaches fails with an AssertionError
 * instead of hanging the file. Every check names its class, renderer, and
 * labeled px or count, so a passing run cannot pass vacuously.
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const MAX_CASTS = 12;
const SCENE_SHARE = 0.55;
const MIN_MAGE_PX = 24;
const MIN_TEXT_PX = 11;
const RAIL_COLUMN_FRACTION = 0.5;
const MIN_RAIL_HEIGHT_PX = 40;

interface Viewport {
  width: number;
  height: number;
}

interface SizeCase {
  viewport: Viewport;
  scale: number;
  orientation: 'portrait' | 'wide';
}

const PORTRAIT_CASES: SizeCase[] = [
  { viewport: { width: 320, height: 480 }, scale: 100, orientation: 'portrait' },
  { viewport: { width: 320, height: 568 }, scale: 150, orientation: 'portrait' },
  { viewport: { width: 390, height: 844 }, scale: 150, orientation: 'portrait' },
];

const WIDE_CASES: SizeCase[] = [
  { viewport: { width: 844, height: 390 }, scale: 100, orientation: 'wide' },
  { viewport: { width: 1280, height: 720 }, scale: 100, orientation: 'wide' },
];

const COVER_CASE: Viewport = { width: 568, height: 320 };

/** Landscape under this CSS px height is out of play in 2D and shows the kit turn cover. */
const NARROW_COVER_HEIGHT = 480;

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
    optimizeDeps: { include: ['phaser'] },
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
      return !!card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
    });
  } else {
    expect(await settledRound(page, renderer), 'the opening 2D round never settles (labeled flag)').toBe(
      true,
    );
  }
}

/** Patches Stage3D once so the live 3D stage instance is reachable for missile projection. */
async function captureStage3D(page: Page): Promise<void> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const stageUrl = ' +
    JSON.stringify(STAGE_URL) +
    '; const mod = await import(stageUrl);' +
    ' const proto = mod.Stage3D.prototype;' +
    ' if (!proto.__specPinPatched) { proto.__specPinPatched = true;' +
    ' const original = proto.screenOfPoint;' +
    ' proto.screenOfPoint = function (point) {' +
    ' window.__mdSpecPinStage = this; return original.call(this, point); }; } return true; })()';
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
    ' if (!proto.__specPinPatched) { proto.__specPinPatched = true;' +
    ' const original = proto.missilePoint;' +
    ' proto.missilePoint = function (id) {' +
    ' window.__mdSpecPinStage2d = this; return original.call(this, id); }; } return true; })()';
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
    ' if (!proto.__specPinPatched) { proto.__specPinPatched = true;' +
    ' const original = proto.begin;' +
    ' proto.begin = function (...args) {' +
    ' window.__mdSpecPinCard = this; return original.apply(this, args); }; } return true; })()';
  await page.evaluate(code);
}

/** Pages open right now. afterEach closes every one, so no game loop survives its case. */
const openPages = new Set<Page>();

async function mountFreshPage(renderer: 'three' | 'phaser'): Promise<Page> {
  const page = await browser!.newPage({
    viewport: { width: 390, height: 844 },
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
    document.getElementById('spec-font')?.remove();
    if (scale === 100) return;
    const style = document.createElement('style');
    style.id = 'spec-font';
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

interface SpecItem {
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

interface SpecPin {
  rail: Box | null;
  railScroll: { scrollWidth: number; scrollHeight: number; clientWidth: number; clientHeight: number };
  railClip: RailClip | null;
  items: SpecItem[];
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

const ITEM_PROJECTION =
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
  ' marker: el.getAttribute("data-marker") ?? "", box: boxOf(el.getBoundingClientRect()) }));';

/**
 * The rail's actual clipping viewport (content box plus computed overflow on
 * each axis). Offscreen scroll children render no pixel outside it, so the
 * helper tests the visible portion of each item, not the raw DOM box.
 */
const CLIP_PROJECTION =
  ' const railStyle = rail ? getComputedStyle(rail) : null;' +
  ' const railClip = rail && railStyle ? { contentBox: { left: railBox.left + rail.clientLeft,' +
  ' top: railBox.top + rail.clientTop,' +
  ' right: railBox.left + rail.clientLeft + rail.clientWidth,' +
  ' bottom: railBox.top + rail.clientTop + rail.clientHeight },' +
  ' overflowX: railStyle.overflowX, overflowY: railStyle.overflowY } : null;';

/** Reads the rail, its items, the missile badges, and every keep-out of one 3D frame. */
async function sampleLayout3D(page: Page): Promise<SpecPin> {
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
    ITEM_PROJECTION +
    CLIP_PROJECTION +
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
    // The rendered card: the drawn `.card.on` border box, never a nominal rect.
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
    ' const stage = window.__mdSpecPinStage; const canvas = document.querySelector("canvas");' +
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
    ' canvas: canvasBox, cardCaptured: bottom.length > 0 }; })()';
  return (await page.evaluate(code)) as SpecPin;
}

/** Reads the rail, its items, the missile badges, and every keep-out of one 2D frame. */
async function sampleLayout2D(page: Page): Promise<SpecPin> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(() => { const boxOf = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });' +
    ' const visible = (el) => { const r = el.getBoundingClientRect();' +
    ' return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== "none"' +
    ' && getComputedStyle(el).visibility !== "hidden"; };' +
    ' const rail = document.querySelector(".md-rail");' +
    ' const railBox = rail ? boxOf(rail.getBoundingClientRect()) : null;' +
    ITEM_PROJECTION +
    CLIP_PROJECTION +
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
    // The rendered paper: fit() moves the paper container to its actual top
    // and draws it contentHeight tall, so the nominal half-screen area
    // overstates the keep-out. Read the drawn box, not the nominal area.
    ' const card2d = window.__mdSpecPinCard;' +
    ' const cardNominal = card2d && typeof card2d.area === "function" ? card2d.area() : null;' +
    ' const stage = window.__mdSpecPinStage2d;' +
    ' const game = stage && stage.scene ? stage.scene.game : null;' +
    ' const canvas = game ? game.canvas : null;' +
    ' const canvasBox = canvas ? boxOf(canvas.getBoundingClientRect()) : null;' +
    ' const hook = window.__apk3dView2d;' +
    ' let cardBox = null;' +
    ' if (cardNominal && card2d && card2d.box && canvas && game && game.scale) {' +
    ' const canvasRect0 = canvas.getBoundingClientRect();' +
    ' const size0 = { width: game.scale.width, height: game.scale.height };' +
    ' const sx = canvasRect0.width / Math.max(1, size0.width);' +
    ' const sy = canvasRect0.height / Math.max(1, size0.height);' +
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
    ' if (stage && canvas && game && hook) {' +
    ' const canvasRect = canvas.getBoundingClientRect();' +
    ' const size = { width: game.scale.width, height: game.scale.height };' +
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
  return (await page.evaluate(code)) as SpecPin;
}

/**
 * The layout-spec contract for one settled frame. Structural preconditions
 * throw with a labeled AssertionError so a vacuous sample can never pass;
 * geometry mismatches accumulate as readable lines.
 */
function checkLayout(
  pin: SpecPin,
  viewport: Viewport,
  orientation: 'portrait' | 'wide',
  label: string,
  failures: string[],
): void {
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
    `${label}: the rendered card bounds are not sampled, so the rail-to-card checks pass vacuously (labeled flag)`,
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
  if (orientation === 'portrait') {
    // Portrait: bottom strip above the rendered card; the scene keeps 55%.
    const cardTop = Math.min(...pin.bottom.map((box) => box.top));
    const freeHeight = cardTop - freeTop;
    expect(
      freeHeight,
      `${label}: the free height between the top HUD (${freeTop.toFixed(1)}) and the rendered` +
        ` card top (${cardTop.toFixed(1)}) is not positive (labeled px)`,
    ).toBeGreaterThan(0);
    if (!(freeHeight > 0)) return;
    const sceneHeight = rail.top - freeTop;
    const share = sceneHeight / freeHeight;
    if (!(share >= SCENE_SHARE)) {
      failures.push(
        `${label}: the scene keeps ${(share * 100).toFixed(1)}% of the free height` +
          ` (scene ${sceneHeight.toFixed(1)} px of ${freeHeight.toFixed(1)} px free),` +
          ` below the ${(SCENE_SHARE * 100).toFixed(0)}% floor`,
      );
    }
    const railHeight = rail.bottom - rail.top;
    if (!(rail.bottom <= cardTop + 0.5)) {
      failures.push(
        `${label}: the rail bottom (${rail.bottom.toFixed(1)}) passes the rendered card top` +
          ` (${cardTop.toFixed(1)}); the card is a hard keep-out`,
      );
    }
    if (!(railHeight >= 1)) {
      failures.push(`${label}: the rail draws ${railHeight.toFixed(1)} px tall (labeled px)`);
    }
    for (let i = 0; i < pin.mageHeights.length; i += 1) {
      const height = pin.mageHeights[i]!;
      if (!(height >= MIN_MAGE_PX)) {
        failures.push(
          `${label}: mage ${i} draws ${height.toFixed(1)} CSS px tall, below the ${MIN_MAGE_PX} px floor`,
        );
      }
      const mage = pin.mages[i]!;
      if (!(mage.top >= freeTop - 0.5)) {
        failures.push(
          `${label}: mage ${i} starts at ${mage.top.toFixed(1)}, above the HUD bottom` +
            ` (${freeTop.toFixed(1)})`,
        );
      }
      if (!(mage.bottom <= rail.top + 0.5)) {
        failures.push(
          `${label}: mage ${i} ends at ${mage.bottom.toFixed(1)}, below the rail top` +
            ` (${rail.top.toFixed(1)})`,
        );
      }
    }
  } else {
    // Wide (844x390, 1280x720): side column at or right of half the width;
    // the scene keeps the free height and never collapses to a strip.
    if (!(rail.left >= viewport.width * RAIL_COLUMN_FRACTION - 0.5)) {
      failures.push(
        `${label}: the rail starts at x=${rail.left.toFixed(1)}, left of the side column` +
          ` (column starts at ${(viewport.width * RAIL_COLUMN_FRACTION).toFixed(1)});` +
          ` a bottom strip would starve the scene`,
      );
    }
    const railHeight = rail.bottom - rail.top;
    if (!(railHeight >= MIN_RAIL_HEIGHT_PX)) {
      failures.push(
        `${label}: the rail draws ${railHeight.toFixed(1)} px tall, below the` +
          ` ${MIN_RAIL_HEIGHT_PX} px floor; the landscape scene collapses (A-R19-2D-LANDSCAPE, C-R19-1)`,
      );
    }
    if (!(rail.top <= freeTop + 8)) {
      failures.push(
        `${label}: the rail top (${rail.top.toFixed(1)}) starts below the free top` +
          ` (${freeTop.toFixed(1)}); the column must fill the free height`,
      );
    }
    for (let i = 0; i < pin.mageHeights.length; i += 1) {
      const height = pin.mageHeights[i]!;
      if (!(height >= MIN_MAGE_PX)) {
        failures.push(
          `${label}: mage ${i} draws ${height.toFixed(1)} CSS px tall, below the ${MIN_MAGE_PX} px floor`,
        );
      }
      const mage = pin.mages[i]!;
      if (!(mage.top >= freeTop - 0.5)) {
        failures.push(
          `${label}: mage ${i} starts at ${mage.top.toFixed(1)}, above the HUD bottom` +
            ` (${freeTop.toFixed(1)})`,
        );
      }
      if (!(mage.right <= rail.left + 0.5)) {
        failures.push(
          `${label}: mage ${i} ends at x=${mage.right.toFixed(1)}, inside the rail column` +
            ` (column starts at ${rail.left.toFixed(1)})`,
        );
      }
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
    const itemHeight = item.box.bottom - item.box.top;
    if (!(itemHeight <= pin.railScroll.clientHeight + 1)) {
      failures.push(
        `${id} stands ${itemHeight.toFixed(1)} px tall in a` +
          ` ${pin.railScroll.clientHeight.toFixed(1)} px rail viewport,` +
          ` so a vertical rail scroll can never reveal the whole meaning`,
      );
    }
  }
  const frame: RailSample = {
    railCount: 1,
    railRole: 'list',
    railName: 'layout spec pin',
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

/**
 * Scrolls one item to the rail top with a vertical rail scroll and requires
 * its rendered box inside the rail visible box. A rail that only scrolls
 * horizontally fails here.
 */
async function revealItemInRail(
  page: Page,
  marker: string,
  label: string,
  failures: string[],
): Promise<void> {
  const id = `${label} marker "${marker}"`;
  const after = await page
    .evaluate((wanted: string) => {
      const rail = document.querySelector('.md-rail') as HTMLElement | null;
      const el = [...document.querySelectorAll('.md-rail-item')].find(
        (node) => node.getAttribute('data-marker') === wanted,
      ) as HTMLElement | undefined;
      if (!rail || !el) return null;
      const boxOf = (r: DOMRect) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
      rail.scrollTop += el.getBoundingClientRect().top - rail.getBoundingClientRect().top;
      return {
        railBox: boxOf(rail.getBoundingClientRect()),
        itemBox: boxOf(el.getBoundingClientRect()),
      };
    }, marker)
    .catch(() => null);
  expect(after, `${id}: the rail item is gone after the vertical scroll (labeled flag)`).not.toBeNull();
  if (!after) return;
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
          ` (${edge} ${got.toFixed(1)} vs rail ${want.toFixed(1)})`,
      );
      break;
    }
  }
}

/** One settled size on an already-mounted longest-card page. */
async function runSpecSize(
  page: Page,
  renderer: 'three' | 'phaser',
  size: SizeCase,
  failures: string[],
): Promise<void> {
  const { viewport, scale, orientation } = size;
  const label = `${viewport.width}x${viewport.height} @ ${scale}% ${renderer} longest active ${orientation}`;
  await page.setViewportSize(viewport);
  expect(
    await settledRound(page, renderer),
    `${label}: the round never settles after resize (labeled flag)`,
  ).toBe(true);
  await applyTextScale(page, scale);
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
  const pin = renderer === 'three' ? await sampleLayout3D(page) : await sampleLayout2D(page);
  checkLayout(pin, viewport, orientation, label, failures);
  for (const item of pin.items) {
    await revealItemInRail(page, item.marker, label, failures);
  }
}

/** Polls the kit turn cover at one narrowing size and returns false instead of timing out. */
async function settledNarrowCover(page: Page, viewport: Viewport): Promise<boolean> {
  for (let i = 0; i < 40; i += 1) {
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

/**
 * The 2D narrowing cover at one landscape size under 480 px high: the kit
 * turn cover shows, then the chain continues to the next playable size.
 * The shared runCoverSize helper and the 3D case keep their own contract.
 */
async function runNarrowCover(
  page: Page,
  renderer: 'phaser',
  viewport: Viewport,
  failures: string[],
): Promise<void> {
  const label = `${viewport.width}x${viewport.height} ${renderer} narrowing cover`;
  await page.setViewportSize(viewport);
  const shown = await settledNarrowCover(page, viewport);
  const pin = await sampleLayout2D(page);
  console.log(
    'LAYOUT_NARROW_COVER',
    label,
    JSON.stringify({ coverShown: pin.coverShown, heldCount: pin.heldCount }),
  );
  if (!shown || !pin.coverShown) {
    failures.push(`${label}: the kit turn cover never shows (labeled flag)`);
  }
}

/** The cover contract at one compact landscape size, then resume. */
async function runCoverSize(page: Page, renderer: 'three' | 'phaser', failures: string[]): Promise<void> {
  const label = `${COVER_CASE.width}x${COVER_CASE.height} ${renderer} cover`;
  await page.setViewportSize(COVER_CASE);
  await page.waitForTimeout(800);
  const cover = await page
    .evaluate(() => {
      const el = document.querySelector('.apk3d-turn') as HTMLElement | null;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        shown: style.display !== 'none',
        box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
      };
    })
    .catch(() => null);
  expect(cover, `${label}: no kit turn cover is shown (labeled flag)`).not.toBeNull();
  if (cover) {
    expect(cover.shown, `${label}: the turn cover is hidden (labeled flag)`).toBe(true);
    for (const [edge, got, want] of [
      ['left', cover.box.left, 0],
      ['top', cover.box.top, 0],
      ['right', cover.box.right, COVER_CASE.width],
      ['bottom', cover.box.bottom, COVER_CASE.height],
    ] as const) {
      const ok = edge === 'left' || edge === 'top' ? got <= want + 1 : got >= want - 1;
      if (!ok) {
        failures.push(
          `${label}: the cover ${edge} (${got.toFixed(1)}) does not fill the viewport` +
            ` ${COVER_CASE.width}x${COVER_CASE.height}`,
        );
        break;
      }
    }
  }
  // Tab never reaches the covered game.
  for (let tab = 0; tab < 8; tab += 1) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(120);
    const reached = await page
      .evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        if (!active || active === document.body) return 'body';
        if (active.closest('.apk3d-turn')) return 'cover';
        return 'game';
      })
      .catch(() => 'unknown');
    expect(reached, `${label}: Tab state is unreadable (labeled text)`).not.toBe('unknown');
    if (reached === 'game') {
      failures.push(`${label}: Tab reaches the covered game after ${tab + 1} presses`);
      break;
    }
  }
  // Rotate back: the cover hides and the layout contract holds again.
  await page.setViewportSize({ width: 390, height: 844 });
  await applyTextScale(page, 100);
  expect(
    await settledRound(page, renderer),
    `${label}: the round never settles after rotating back (labeled flag)`,
  ).toBe(true);
  const pin = renderer === 'three' ? await sampleLayout3D(page) : await sampleLayout2D(page);
  checkLayout(
    pin,
    { width: 390, height: 844 },
    'portrait',
    `${label} resumed 390x844 @ 100% ${renderer}`,
    failures,
  );
}

it('the layout spec holds in 3D at every screen class', async () => {
  const failures: string[] = [];
  const page = await mountFreshPage('three');
  try {
    expect(
      await settledRound(page, 'three'),
      'three layout spec: the opening round never settles (labeled flag)',
    ).toBe(true);
    expect(
      await playUntilLongestActive(page, 'three'),
      `three layout spec: the longest prompt never becomes active within ${MAX_CASTS} casts (labeled flag)`,
    ).toBe(true);
    for (const size of PORTRAIT_CASES) await runSpecSize(page, 'three', size, failures);
    for (const size of WIDE_CASES) await runSpecSize(page, 'three', size, failures);
    await runCoverSize(page, 'three', failures);
  } finally {
    await page.close().catch(() => undefined);
    openPages.delete(page);
  }
  expect(failures, `the layout spec holds in 3D — failures:\n${failures.join('\n')}`).toEqual([]);
}, 290_000);

it('the layout spec holds in 2D at every screen class', async () => {
  const failures: string[] = [];
  const page = await mountFreshPage('phaser');
  try {
    expect(
      await settledRound(page, 'phaser'),
      'two layout spec: the opening round never settles (labeled flag)',
    ).toBe(true);
    expect(
      await playUntilLongestActive(page, 'phaser'),
      `two layout spec: the longest prompt never becomes active within ${MAX_CASTS} casts (labeled flag)`,
    ).toBe(true);
    for (const size of PORTRAIT_CASES) await runSpecSize(page, 'phaser', size, failures);
    for (const size of WIDE_CASES) {
      if (size.viewport.width > size.viewport.height && size.viewport.height < NARROW_COVER_HEIGHT) {
        await runNarrowCover(page, 'phaser', size.viewport, failures);
      } else {
        await runSpecSize(page, 'phaser', size, failures);
      }
    }
    await runCoverSize(page, 'phaser', failures);
  } finally {
    await page.close().catch(() => undefined);
    openPages.delete(page);
  }
  expect(failures, `the layout spec holds in 2D — failures:\n${failures.join('\n')}`).toEqual([]);
}, 290_000);
