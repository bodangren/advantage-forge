import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { checkRailFrame, type Box, type RailClip, type RailSample } from './rail-frame-check.js';

/**
 * Scene share, mage size, and badge ownership for the Magic Defense meaning rail
 * (A-R17-SCENE, C-R17-1).
 *
 * Orchestrator decision 2026-11-29: over 320x568, 360x640, and 390x844 at 100%
 * and 150% (crowded and seed 7, Helper off and on), in 3D and in 2D, (1) the
 * scene area (the free area above the rail) keeps at least 55% of the free
 * height between the top HUD and the bottom controls, and every mage's drawn
 * height is at least 24 CSS px; (2) the rail never exceeds the remaining
 * height, stays inside the viewport and scrolls inside itself when its items
 * do not fit, with the active item visible and Thai text at >= 11 px; (3) each
 * badge's box centre is nearer its own missile's screen point than any other
 * held missile's point (and inside the badge-own distance the existing tests
 * use), no two badges overlap, and a badge disappears within 2 frames after
 * its missile is destroyed; (4) every earlier rail/cover/scroll pin still
 * holds (covered by the existing files, which this round does not weaken).
 * Portrait 150% text starts at 320x568 (smallest iOS 15 phone); 320x480 stays
 * at 100% only.
 *
 * A-R18-2D-CARD: the 2D sampler reads the full rendered paper bounds (the
 * paper container position plus paper width and content height, mapped with
 * the same FIT scale the view uses for its badges), so the rail-to-card
 * checks cannot pass vacuously.
 * Whole meanings (b) stay with views-rail-scroll.test.ts; the tallest card
 * (c) stays with views-rail-tall-card.test.ts.
 *
 * At the role base the 2D crowded case at 320x568 with 150% text fails below
 * with an AssertionError: the rail runs past the answer card top and covers
 * the spell instruction (A-R18-2D-CARD, C-R18-2). The 3D crowded cases at
 * 320x568 and 360x640 hold the share, the mage size, and the rail-to-card
 * keep-out, so they stay as passing guards at the new floor; the
 * tight-meaning clipping at these sizes is pinned by
 * views-rail-scroll.test.ts and views-rail-tall-card.test.ts. Cases the
 * current code already satisfies stay as passing guards.
 *
 * Sampling: one fresh mounted page per case group (four mounts: three
 * crowded with Helper off, three crowded with Helper on, three seed-7 with
 * Helper off, two crowded with Helper off); every combo only resizes and
 * rescales its page, and every page closes in a finally block with an
 * afterEach sweep, so at most one WebGL game loop is ever alive. All waits
 * are bounded (settles poll and report); a state the old code never reaches
 * fails with an AssertionError instead of hanging the file. 3D missile
 * points come from the live Stage3D projection (as in
 * views-tag-contract.test.ts); 2D missile points and mage boxes come from
 * the live MissileStage2D instance (captured by patching the prototype,
 * never by editing src/) through the same FIT mapping the 2D view itself
 * uses for its badges.
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const CORRECT_CASTS = 8;
const SCENE_SHARE = 0.55;
const MIN_MAGE_PX = 24;
const MIN_TEXT_PX = 11;
const REMOVAL_FRAMES = 2;

interface Viewport {
  width: number;
  height: number;
}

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

async function mountGame(
  page: Page,
  renderer: 'three' | 'phaser',
  fixture: 'crowded' | 'seed7',
  helperOn: boolean,
): Promise<void> {
  if (fixture === 'crowded') {
    await page.route('**/stories/pip-and-the-red-car/story.json', (route) =>
      route.fulfill({ json: crowdedStory() }),
    );
  }
  const base = server!.resolvedUrls!.local[0]!;
  await page.goto(`${base}?qc=1&renderer=${renderer}&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
  if (renderer === 'phaser') await captureCard2D(page);
  if (helperOn) await page.locator('[data-helper]').check();
  else await page.locator('[data-helper]').uncheck();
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

async function playCorrectCasts3D(page: Page, count: number): Promise<void> {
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

/** Patches Stage3D once so the live stage instance is reachable for missile projection. */
async function captureStage3D(page: Page): Promise<void> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const stageUrl = ' +
    JSON.stringify(STAGE_URL) +
    '; const mod = await import(stageUrl);' +
    ' const proto = mod.Stage3D.prototype;' +
    ' if (!proto.__scenePinPatched) { proto.__scenePinPatched = true;' +
    ' const original = proto.screenOfPoint;' +
    ' proto.screenOfPoint = function (point) {' +
    ' window.__mdScenePinStage = this; return original.call(this, point); }; } return true; })()';
  await page.evaluate(code);
}

/**
 * Patches MissileStage2D once so the live 2D stage is reachable. The 2D frame
 * loop calls missilePoint for every badge on every frame, so the instance is
 * captured on the next frame after this runs. No src/ file changes.
 */
async function captureStage2D(page: Page): Promise<void> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const sceneUrl = ' +
    JSON.stringify(SCENE2D_URL) +
    '; const mod = await import(sceneUrl);' +
    ' const proto = mod.MissileStage2D.prototype;' +
    ' if (!proto.__scenePinPatched) { proto.__scenePinPatched = true;' +
    ' const original = proto.missilePoint;' +
    ' proto.missilePoint = function (id) {' +
    ' window.__mdScenePinStage2d = this; return original.call(this, id); }; } return true; })()';
  await page.evaluate(code);
}

/**
 * Patches Card2D once so the live card instance is reachable. The 2D answer
 * card is canvas-drawn, so its DOM footprint is only the native answer
 * buttons; the card's own `area()` (the same rect the view lays out) gives
 * the full rendered card bounds for the rail-to-card keep-out. No src/ file
 * changes.
 */
async function captureCard2D(page: Page): Promise<void> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const cardUrl = ' +
    JSON.stringify(CARD2D_URL) +
    '; const mod = await import(cardUrl);' +
    ' const proto = mod.Card2D.prototype;' +
    ' if (!proto.__scenePinPatched) { proto.__scenePinPatched = true;' +
    ' const original = proto.begin;' +
    ' proto.begin = function (...args) {' +
    ' window.__mdScenePinCard = this; return original.apply(this, args); }; } return true; })()';
  await page.evaluate(code);
}

interface MissilePoint {
  id: string;
  prompt: string;
  x: number;
  y: number;
}

interface ScenePin {
  rail: Box | null;
  railScroll: { scrollWidth: number; scrollHeight: number; clientWidth: number; clientHeight: number };
  railClip: RailClip | null;
  items: {
    marker: string;
    missileId: string;
    meaning: string;
    active: boolean;
    activeMark: string;
    box: Box;
    fontPx: number;
    visible: boolean;
  }[];
  badges: { marker: string; missileId: string; box: Box }[];
  missiles: MissilePoint[];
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
async function sampleScene3D(page: Page): Promise<ScenePin> {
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
    ' box: boxOf(r), fontPx, visible: visible(el) }; });' +
    ' const badges = [...document.querySelectorAll(".md-badge")].map((el) => ({' +
    ' marker: el.getAttribute("data-marker") ?? "",' +
    ' missileId: el.getAttribute("data-missile") ?? "", box: boxOf(el.getBoundingClientRect()) }));' +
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
    ' const stage = window.__mdScenePinStage; const canvas = document.querySelector("canvas");' +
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
  return (await page.evaluate(code)) as ScenePin;
}

/** Reads the rail, its items, the missile badges, and every keep-out of one 2D frame. */
async function sampleScene2D(page: Page): Promise<ScenePin> {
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
    ' box: boxOf(r), fontPx, visible: visible(el) }; });' +
    ' const badges = [...document.querySelectorAll(".md-badge")].map((el) => ({' +
    ' marker: el.getAttribute("data-marker") ?? "",' +
    ' missileId: el.getAttribute("data-missile") ?? "", box: boxOf(el.getBoundingClientRect()) }));' +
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
    ' const card2d = window.__mdScenePinCard;' +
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
    ' const stage = window.__mdScenePinStage2d;' +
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
  return (await page.evaluate(code)) as ScenePin;
}

/** Scrolls a rail item into view and re-reads its box (only for items in a scroll box). */
async function revealItem(page: Page, marker: string): Promise<Box | null> {
  return (await page.evaluate((wanted: string) => {
    const item = [...document.querySelectorAll('.md-rail-item')].find(
      (el) => el.getAttribute('data-marker') === wanted,
    );
    if (!item) return null;
    item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = item.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }, marker)) as Box | null;
}

async function applyTextScale(page: Page, percent: number): Promise<void> {
  await page.evaluate((scale: number) => {
    document.getElementById('scene-pin-font')?.remove();
    const style = document.createElement('style');
    style.id = 'scene-pin-font';
    style.textContent =
      `.md-rail-item, .md-rail-item b, .md-meaning { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag b { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag small { font-size: ${(11 * scale) / 100}px !important; }`;
    document.head.append(style);
  }, percent);
  await page.waitForTimeout(600);
}

/** Pages open right now. afterEach closes every one, so no game loop survives its case. */
const openPages = new Set<Page>();

/**
 * Mounts one fresh page and registers it for teardown. The caller closes its
 * page in a finally block; afterEach sweeps whatever remains. At most one
 * page (one WebGL game loop) is alive at a time, which keeps the software-GPU
 * machine responsive.
 */
async function mountFreshPage(
  renderer: 'three' | 'phaser',
  fixture: 'crowded' | 'seed7',
  helperOn: boolean,
): Promise<Page> {
  const page = await browser!.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  openPages.add(page);
  try {
    await seedPage(page);
    await mountGame(page, renderer, fixture, helperOn);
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

/** Waits (bounded) for the patched stage instance the sampler reads. */
async function stageCaptured(page: Page, renderer: 'three' | 'phaser'): Promise<boolean> {
  for (let i = 0; i < 40; i += 1) {
    const ok = await page
      .evaluate(
        (which: string) =>
          which === 'three'
            ? !!(window as unknown as { __mdScenePinStage?: unknown }).__mdScenePinStage
            : !!(window as unknown as { __mdScenePinStage2d?: unknown }).__mdScenePinStage2d,
        renderer,
      )
      .catch(() => false);
    if (ok) return true;
    await page.waitForTimeout(250);
  }
  return false;
}

/**
 * The scene-share, rail-cap, mage-size, and badge-ownership contract for one
 * settled frame. Failures accumulate as readable lines; the shared
 * checkRailFrame covers the earlier rail contract (markers, order, active
 * mark, Thai floor, badge distance/parity/overlap, keep-outs).
 */
function checkScenePin(pin: ScenePin, viewport: Viewport, label: string, failures: string[]): void {
  expect(
    pin.heldCount,
    `${label}: the round holds at least two missiles, or the nearest-own badge check passes vacuously (labeled count)`,
  ).toBeGreaterThanOrEqual(2);
  expect(
    pin.items.length,
    `${label}: the rail holds at least two meanings, or the rail checks pass vacuously (labeled count)`,
  ).toBeGreaterThanOrEqual(2);
  expect(pin.coverShown, `${label}: the turn cover shows on a playable size (labeled flag)`).toBe(false);
  expect(
    pin.cardCaptured,
    `${label}: the full rendered card bounds are not sampled, so the rail-to-card checks pass vacuously (labeled flag)`,
  ).toBe(true);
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
  // (1) The scene area above the rail keeps its guaranteed share; the rail gets the rest.
  const sceneHeight = rail.top - freeTop;
  const share = sceneHeight / freeHeight;
  if (!(share >= SCENE_SHARE)) {
    failures.push(
      `${label}: the scene keeps ${(share * 100).toFixed(1)}% of the free height` +
        ` (scene ${sceneHeight.toFixed(1)} px of ${freeHeight.toFixed(1)} px free),` +
        ` below the ${(SCENE_SHARE * 100).toFixed(0)}% floor — the rail takes most of the free height`,
    );
  }
  // (2) The rail never exceeds the remaining height and stays inside the viewport.
  if (!(rail.bottom <= freeBottom + 0.5)) {
    failures.push(
      `${label}: the rail bottom (${rail.bottom.toFixed(1)}) passes the bottom controls` +
        ` (${freeBottom.toFixed(1)}), so the rail exceeds its remaining height`,
    );
  }
  const view: Box = { left: 0, top: 0, right: viewport.width, bottom: viewport.height };
  const insideView =
    rail.left >= view.left - 0.5 &&
    rail.top >= view.top - 0.5 &&
    rail.right <= view.right + 0.5 &&
    rail.bottom <= view.bottom + 0.5;
  if (!insideView) {
    failures.push(
      `${label}: the rail [${rail.left.toFixed(1)}..${rail.right.toFixed(1)}` +
        ` x ${rail.top.toFixed(1)}..${rail.bottom.toFixed(1)}] leaves the viewport` +
        ` ${viewport.width}x${viewport.height}`,
    );
  }
  // (1) Every mage draws at least 24 CSS px tall.
  for (let i = 0; i < pin.mageHeights.length; i += 1) {
    const height = pin.mageHeights[i]!;
    if (!(height >= MIN_MAGE_PX)) {
      failures.push(
        `${label}: mage ${i} draws ${height.toFixed(1)} CSS px tall, below the ${MIN_MAGE_PX} px floor`,
      );
    }
  }
  // The shared helper pins the earlier rail contract on the same frame,
  // including the new nearest-own, badge-overlap, and mage keep-out rules.
  const frame: RailSample = {
    railCount: 1,
    railRole: 'list',
    railName: 'scene pin',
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
 * One settled combo on an already-mounted page: resize, rescale, sample, and
 * pin the scene share, the rail cap, the mage size, and the badge ownership.
 * Geometry failures accumulate as lines; structural preconditions throw with
 * a labeled AssertionError so a vacuous sample can never pass.
 */
async function runCombo(
  page: Page,
  renderer: 'three' | 'phaser',
  viewport: Viewport,
  percent: number,
  marker: 'crowded' | 'longest',
  helper: string,
  failures: string[],
): Promise<void> {
  const label = `${viewport.width}x${viewport.height} @ ${percent}% ${renderer} ${marker} ${helper}`;
  await page.setViewportSize(viewport);
  expect(
    await settledRound(page, renderer),
    `${label}: the round never settles after resize (labeled flag)`,
  ).toBe(true);
  await applyTextScale(page, percent);
  expect(
    await settledRound(page, renderer),
    `${label}: the round never settles at the text scale (labeled flag)`,
  ).toBe(true);
  const held = await page.locator('.md-rail-item').allInnerTexts();
  if (marker === 'longest') {
    if (!held.some((text) => text.includes(LONGEST_LABEL))) {
      failures.push(`${label}: the longest Thai label is not held`);
    }
  } else if (!held.some((text) => text.includes('/'))) {
    failures.push(`${label}: the crowded holds do not use the repeated translations`);
  }
  const pin = renderer === 'three' ? await sampleScene3D(page) : await sampleScene2D(page);
  // An item below the fold of a scrolling rail is reachable: scroll it into
  // view and require it visible inside the rail afterwards.
  if (pin.rail) {
    for (const item of pin.items) {
      const inRail =
        item.box.left < pin.rail.right - 0.5 &&
        item.box.right > pin.rail.left + 0.5 &&
        item.box.top < pin.rail.bottom - 0.5 &&
        item.box.bottom > pin.rail.top + 0.5;
      if (!inRail) {
        const revealed = await revealItem(page, item.marker);
        if (!revealed) {
          failures.push(`${label}: rail item marker "${item.marker}" cannot be scrolled into view`);
        } else {
          const seen =
            revealed.left < pin.rail.right - 0.5 &&
            revealed.right > pin.rail.left + 0.5 &&
            revealed.top < pin.rail.bottom - 0.5 &&
            revealed.bottom > pin.rail.top + 0.5;
          if (!seen) {
            failures.push(
              `${label}: rail item marker "${item.marker}" stays outside the rail after scrolling`,
            );
          }
        }
      }
    }
  }
  // The active meaning is visible inside the rail without scrolling the page.
  const active = pin.items.find((item) => item.active);
  if (!active) {
    failures.push(`${label}: no active rail item is shown`);
  } else if (pin.rail) {
    const seen =
      active.box.left < pin.rail.right - 0.5 &&
      active.box.right > pin.rail.left + 0.5 &&
      active.box.top < pin.rail.bottom - 0.5 &&
      active.box.bottom > pin.rail.top + 0.5;
    if (!seen) {
      const revealed = await revealItem(page, active.marker);
      if (!revealed) {
        failures.push(`${label}: the active item (marker "${active.marker}") cannot be scrolled into view`);
      }
    }
    if (!(active.fontPx >= MIN_TEXT_PX)) {
      failures.push(
        `${label}: the active meaning renders ${active.fontPx.toFixed(1)} CSS px text,` +
          ` below the ${MIN_TEXT_PX} floor`,
      );
    }
  }
  checkScenePin(pin, viewport, label, failures);
}

/**
 * Badge removal on an already-mounted crowded page: break one missile and
 * require its badge gone within 2 frames. The poll is bounded: a missile
 * that never leaves the state is a failing assertion, never a timeout.
 */
async function runRemoval(page: Page, renderer: 'three' | 'phaser', failures: string[]): Promise<void> {
  const label = `${renderer} crowded Helper off badge removal`;
  // The removal pin applies no text scale (effectively 100%), and 320x480
  // stays in the matrix at 100%, so this viewport does not move to 320x568.
  await page.setViewportSize({ width: 320, height: 480 });
  expect(await settledRound(page, renderer), `${label}: the opening round never settles (labeled flag)`).toBe(
    true,
  );
  const before = await sampleRemoval(page, renderer);
  expect(
    before.missiles.length,
    `${label}: the opening round holds missiles to break (labeled count)`,
  ).toBeGreaterThanOrEqual(2);
  // The cast breaks the ACTIVE missile, so that is the removal target: the
  // opening missile order need not match the seeded active order.
  expect(before.active, `${label}: no missile is active before the cast (labeled id)`).not.toBeNull();
  const target = before.active!;
  expect(before.missiles, `${label}: the active missile ${target} is not held (labeled ids)`).toContain(
    target,
  );
  expect(
    before.badges.filter((id) => id === target).length,
    `${label}: the missile to break carries exactly one badge before the cast (labeled count)`,
  ).toBe(1);
  if (renderer === 'three') {
    await playCorrectCasts3D(page, 1);
  } else {
    expect(
      await settledRound(page, renderer),
      `${label}: the round never settles before the auto cast (labeled flag)`,
    ).toBe(true);
    const moved = await page.evaluate(() => {
      const hook = (window as unknown as { __apk3dView2d?: { auto: () => boolean } }).__apk3dView2d;
      return hook ? hook.auto() : false;
    });
    expect(moved, `${label}: the QC auto hook casts the correct word (labeled flag)`).toBe(true);
    expect(
      await settledRound(page, renderer),
      `${label}: the round never settles after the auto cast (labeled flag)`,
    ).toBe(true);
  }
  let destroyedAt = -1;
  const seen: { missiles: string[]; badges: string[] }[] = [];
  for (let frame = 0; frame < 120; frame += 1) {
    const sample = await sampleRemoval(page, renderer);
    seen.push(sample);
    if (!sample.missiles.includes(target)) {
      destroyedAt = frame;
      break;
    }
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  expect(
    destroyedAt,
    `${label}: the broken missile ${target} never leaves the held missiles within 120 frames (labeled frame)`,
  ).toBeGreaterThanOrEqual(0);
  if (destroyedAt >= 0) {
    for (let extra = 0; extra < REMOVAL_FRAMES; extra += 1) {
      await page.evaluate(() => new Promise(requestAnimationFrame));
      seen.push(await sampleRemoval(page, renderer));
    }
    const last = seen[seen.length - 1]!;
    if (last.badges.includes(target)) {
      failures.push(
        `${label}: the badge for the destroyed missile ${target} is still shown` +
          ` ${REMOVAL_FRAMES} frames after its missile left (badges: ${last.badges.join(',')})`,
      );
    }
    expect(
      last.missiles.length,
      `${label}: the round holds no missile after the break, or the removal check passes vacuously (labeled count)`,
    ).toBeGreaterThan(0);
  }
}

it('scene share three crowded keeps the scene and drops badges', async () => {
  const failures: string[] = [];
  const page = await mountFreshPage('three', 'crowded', false);
  try {
    expect(
      await stageCaptured(page, 'three'),
      'three crowded: the stage is never captured (labeled flag)',
    ).toBe(true);
    await runCombo(page, 'three', { width: 320, height: 568 }, 150, 'crowded', 'Helper off', failures);
    await runCombo(page, 'three', { width: 360, height: 640 }, 150, 'crowded', 'Helper off', failures);
    await runRemoval(page, 'three', failures);
  } finally {
    await page.close().catch(() => undefined);
    openPages.delete(page);
  }
  expect(
    failures,
    `the scene keeps its share and badges drop on removal (three crowded) — failures:\n${failures.join('\n')}`,
  ).toEqual([]);
}, 240_000);

it('scene share three crowded Helper on keeps the scene at 320x568 @ 150%', async () => {
  const failures: string[] = [];
  const page = await mountFreshPage('three', 'crowded', true);
  try {
    expect(
      await stageCaptured(page, 'three'),
      'three crowded Helper on: the stage is never captured (labeled flag)',
    ).toBe(true);
    await runCombo(page, 'three', { width: 320, height: 568 }, 150, 'crowded', 'Helper on', failures);
  } finally {
    await page.close().catch(() => undefined);
    openPages.delete(page);
  }
  expect(
    failures,
    `the scene keeps its share (three crowded Helper on) — failures:\n${failures.join('\n')}`,
  ).toEqual([]);
}, 240_000);

it('scene share three seed-7 keeps the scene at 390x844 @ 100%', async () => {
  const failures: string[] = [];
  const page = await mountFreshPage('three', 'seed7', false);
  try {
    expect(
      await stageCaptured(page, 'three'),
      'three seed-7: the stage is never captured (labeled flag)',
    ).toBe(true);
    expect(
      await settledRound(page, 'three'),
      'three seed-7: the opening round never settles (labeled flag)',
    ).toBe(true);
    await playCorrectCasts3D(page, CORRECT_CASTS);
    await runCombo(page, 'three', { width: 390, height: 844 }, 100, 'longest', 'Helper off', failures);
  } finally {
    await page.close().catch(() => undefined);
    openPages.delete(page);
  }
  expect(failures, `the scene keeps its share (three seed-7) — failures:\n${failures.join('\n')}`).toEqual(
    [],
  );
}, 240_000);

it('scene share two crowded keeps the scene and drops badges', async () => {
  const failures: string[] = [];
  const page = await mountFreshPage('phaser', 'crowded', false);
  try {
    expect(
      await stageCaptured(page, 'phaser'),
      'two crowded: the stage is never captured (labeled flag)',
    ).toBe(true);
    await runCombo(page, 'phaser', { width: 320, height: 568 }, 150, 'crowded', 'Helper off', failures);
    await runRemoval(page, 'phaser', failures);
  } finally {
    await page.close().catch(() => undefined);
    openPages.delete(page);
  }
  expect(
    failures,
    `the scene keeps its share and badges drop on removal (two crowded) — failures:\n${failures.join('\n')}`,
  ).toEqual([]);
}, 240_000);

/** Reads the held missile ids, the active missile id, and the badge missile ids of one frame. */
async function sampleRemoval(
  page: Page,
  renderer: 'three' | 'phaser',
): Promise<{ missiles: string[]; active: string | null; badges: string[]; phase: string }> {
  return (await page.evaluate((which: string) => {
    const hook = window as unknown as {
      __apk3dGame?: {
        sim: { state: { missiles: { id: string }[]; activeMissileId: string | null; phase: string } };
      };
      __apk3dView2d?: {
        state: () => { missiles: { id: string }[]; activeMissileId: string | null; phase: string };
      };
    };
    const state = which === 'three' ? hook.__apk3dGame!.sim.state : hook.__apk3dView2d!.state();
    return {
      missiles: state.missiles.map((missile) => missile.id),
      active: state.activeMissileId,
      badges: [...document.querySelectorAll('.md-badge')].map((el) => el.getAttribute('data-missile') ?? ''),
      phase: state.phase,
    };
  }, renderer)) as { missiles: string[]; active: string | null; badges: string[]; phase: string };
}
