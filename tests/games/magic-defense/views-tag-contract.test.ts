import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, it, onTestFinished } from 'vitest';
import { checkRailFrame, inside, type Box, type RailSample, type Viewport } from './rail-frame-check.js';

/**
 * Meaning rail contract for the Magic Defense 3D HUD (FR-10).
 *
 * Orchestrator decision 2026-11-28: Magic Defense stops floating Thai meaning tags in
 * the scene. The meanings move into ONE reserved meaning rail: a DOM list in a strip
 * the layout reserves before the scene, camera, and mages are placed, at every playable
 * size. Association is by a shared marker: each held missile shows a small marker badge
 * attached to the missile (a number, plus a colour, never colour alone), and its meaning
 * in the rail starts with the same marker. No leader lines. The rail wraps; if it still
 * overflows it scrolls inside its own strip. Thai text stays >= 11 CSS px. The rail never
 * covers mages, HUD controls, or the spell instruction. The order is stable (by missile
 * id/arrival). The active missile's meaning is visibly marked (not colour alone). Each
 * badge sits on its own missile only (allowed to overlap its missile; must stay inside
 * the scene and not over HUD controls).
 *
 * This file pins the rail over the playable matrix (320x480 at 100%; 320x568,
 * 360x640, 390x844, 844x390, 1280x720 at 100% and 150%, plus 125% at 320x568;
 * longest Thai label held; Helper off): for every case, over eight settled frames, every
 * held meaning is in the rail; the rail and every item are inside the viewport (an item
 * may live in the rail's scroll box, reachable by scrolling, with the rail itself inside
 * the viewport); item boxes are stable; 0 px overlap of rail/items with mages, HUD
 * controls, and the spell instruction; Thai >= 11 CSS px; no floating meaning tag in the
 * scene (no `.md-tag`, no Thai text outside the rail and the answer card); no leader
 * lines (no `.md-leader`, no SVG leaders in the HUD); markers unique and shared exactly
 * between one badge and one rail item; each badge inside the scene and not over HUD
 * controls, on its own missile only.
 *
 * Compact landscape (a landscape viewport under 380 CSS px high) is out of play and shows
 * the kit turn cover instead; those cases live below and in views-cover.test.ts.
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const CORRECT_CASTS = 8;
const FRAMES = 8;
const STABLE_TOL_PX = 0.5;
/** Compact landscape is out of play below this CSS px viewport height. */
const COMPACT_MAX_HEIGHT = 380;

const CASES: { viewport: Viewport; scales: number[] }[] = [
  { viewport: { width: 320, height: 480 }, scales: [100] },
  { viewport: { width: 320, height: 568 }, scales: [100, 125, 150] },
  { viewport: { width: 360, height: 640 }, scales: [100, 150] },
  { viewport: { width: 390, height: 844 }, scales: [100, 150] },
  { viewport: { width: 844, height: 390 }, scales: [100, 150] },
  { viewport: { width: 1280, height: 720 }, scales: [100, 150] },
];

/** Compact landscape viewports: the turn cover shows instead of the rail contract. */
const COMPACT_CASES: { viewport: Viewport; scales: number[] }[] = [
  { viewport: { width: 480, height: 320 }, scales: [100, 150] },
  { viewport: { width: 568, height: 320 }, scales: [100, 125, 150] },
  { viewport: { width: 640, height: 360 }, scales: [100, 150] },
];

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

const STAGE_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/stage/stage.ts')}`;
const THREE_URL = `/@fs${resolve(process.cwd(), 'node_modules/three/build/three.module.js')}`;
const SCENE_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view/scene.ts')}`;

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

/** Patches Stage3D once so the live stage instance is reachable for missile projection. */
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

/** Reads the rail, its items, the missile badges, and every keep-out of one frame. */
async function sampleRail(page: Page): Promise<RailSample> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const threeUrl = ' +
    JSON.stringify(THREE_URL) +
    '; const sceneUrl = ' +
    JSON.stringify(SCENE_URL) +
    '; const boxOf = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });' +
    ' const rail = document.querySelector(".md-rail");' +
    ' const railBox = rail ? boxOf(rail.getBoundingClientRect())' +
    ' : { left: 0, top: 0, right: 0, bottom: 0 };' +
    ' const railStyle = rail ? getComputedStyle(rail) : null;' +
    ' const railClip = rail && railStyle' +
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
    ' box: boxOf(r), fontPx, renderedPx: fontPx,' +
    ' visible: r.width > 0 && r.height > 0 && getComputedStyle(el).display !== "none"' +
    ' && getComputedStyle(el).visibility !== "hidden" }; });' +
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
    ' .md-status button, .card.on button")].filter((e) => {' +
    ' const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((e) => boxOf(e.getBoundingClientRect()));' +
    ' const stage = window.__mdStage; const canvas = document.querySelector("canvas");' +
    ' const canvasBox = canvas ? boxOf(canvas.getBoundingClientRect()) : null;' +
    ' const mages = []; const missiles = [];' +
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
    ' mages.push({ left: Math.min(...xs), top: Math.min(...ys),' +
    ' right: Math.max(...xs), bottom: Math.max(...ys) }); }' +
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
    ' return { railCount: rail ? 1 : 0,' +
    ' railRole: rail ? (rail.getAttribute("role") ?? "") : "",' +
    ' railName: rail ? ((rail.getAttribute("aria-label") ?? "") + rail.textContent).slice(0, 80) : "",' +
    ' rail: railBox,' +
    ' railScroll: rail ? { scrollWidth: rail.scrollWidth, scrollHeight: rail.scrollHeight,' +
    ' clientWidth: rail.clientWidth, clientHeight: rail.clientHeight }' +
    ' : { scrollWidth: 0, scrollHeight: 0, clientWidth: 0, clientHeight: 0 },' +
    ' railClip,' +
    ' items, badges, floatingTags, thaiOutside, leaders, controls, texts, mages, missiles,' +
    ' heldCount: state.missiles.length,' +
    ' coverShown: !!cover && getComputedStyle(cover).display !== "none",' +
    ' canvas: canvasBox }; })()';
  return (await page.evaluate(code)) as RailSample;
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

/** The same item boxes across the settled frames (matched by marker). */
function checkRailStability(frames: RailSample[], label: string, failures: string[]): void {
  const first = frames[0]!.items;
  for (const item of first) {
    for (let i = 1; i < frames.length; i += 1) {
      const mate = frames[i]!.items.find((other) => other.marker === item.marker);
      if (!mate) {
        failures.push(`${label}: rail item marker "${item.marker}" vanishes in settled frame ${i}`);
        continue;
      }
      const drift = Math.max(
        Math.abs(mate.box.left - item.box.left),
        Math.abs(mate.box.top - item.box.top),
        Math.abs(mate.box.right - item.box.right),
        Math.abs(mate.box.bottom - item.box.bottom),
      );
      if (drift > STABLE_TOL_PX) {
        failures.push(
          `${label}: rail item marker "${item.marker}" moves ${drift.toFixed(2)} px between settled frames`,
        );
      }
    }
  }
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
    document.getElementById('rail-contract-font')?.remove();
    const style = document.createElement('style');
    style.id = 'rail-contract-font';
    style.textContent =
      `.md-rail-item, .md-rail-item b, .md-rail-item .md-meaning { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag b { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag small { font-size: ${(11 * scale) / 100}px !important; }`;
    document.head.append(style);
  }, percent);
  await page.waitForTimeout(600);
}

/** Mounts the seed-7 round once and shares the page across the rail cases. */
let sharedPage: Page | undefined;
async function sharedSeededPage(): Promise<Page> {
  if (sharedPage && !sharedPage.isClosed()) return sharedPage;
  sharedPage = undefined;
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  onTestFinished(() => (sharedPage === page ? undefined : page.close()));
  await seedPage(page);
  await mountGame(page);
  await playCorrectCasts(page, CORRECT_CASTS);
  await settle(page);
  await captureStage(page);
  sharedPage = page;
  return page;
}

for (const { viewport, scales } of CASES) {
  for (const percent of scales) {
    const name = `meaning rail ${viewport.width}x${viewport.height} @ ${percent}% holds every held meaning`;
    it(
      name,
      async () => {
        // The shared page keeps the seed-7 holds; each case only resizes and re-samples
        // at its text scale. The page is closed in afterAll.
        const page = await sharedSeededPage();
        const failures: string[] = [];
        await page.setViewportSize(viewport);
        await settle(page);
        await applyTextScale(page, percent);
        await settle(page);
        const probe = await sampleRail(page);
        expect(
          probe.items.some((item) => item.meaning.includes(LONGEST_LABEL)),
          `the longest Thai label is held at ${viewport.width}x${viewport.height}`,
        ).toBe(true);
        const frames: RailSample[] = [];
        for (let i = 0; i < FRAMES; i += 1) {
          await page.evaluate(() => new Promise(requestAnimationFrame));
          frames.push(await sampleRail(page));
        }
        // An item below the fold of a scrolling rail is reachable: scroll it into view
        // and require it visible inside the rail afterwards.
        for (const item of frames[0]!.items) {
          if (!inside(item.box, frames[0]!.rail)) {
            const revealed = await revealItem(page, item.marker);
            if (!revealed) {
              failures.push(
                `${viewport.width}x${viewport.height} @ ${percent}%: rail item marker "${item.marker}" cannot be scrolled into view`,
              );
            } else if (!inside(revealed, frames[0]!.rail)) {
              failures.push(
                `${viewport.width}x${viewport.height} @ ${percent}%: rail item marker "${item.marker}" stays outside the rail after scrolling`,
              );
            }
          }
        }
        frames.forEach((frame, i) =>
          checkRailFrame(frame, viewport, `${viewport.width}x${viewport.height} @ ${percent}%`, i, failures),
        );
        checkRailStability(frames, `${viewport.width}x${viewport.height} @ ${percent}%`, failures);
        expect(
          failures,
          `the reserved meaning rail holds the contract at ${viewport.width}x${viewport.height} @ ${percent}%` +
            ` — failures:\n${failures.join('\n')}`,
        ).toEqual([]);
      },
      180_000,
    );
  }
}

interface CoverSample {
  count: number;
  display: string;
  box: Box;
}

/** The kit turn cover (`.apk3d-turn`) as the page shows it, or its absence. */
async function sampleCover(page: Page): Promise<CoverSample> {
  return (await page.evaluate(`(() => {
    const cover = document.querySelector(".apk3d-turn");
    if (!cover) return { count: 0, display: "none",
      box: { left: 0, top: 0, right: 0, bottom: 0 } };
    const r = cover.getBoundingClientRect();
    return { count: document.querySelectorAll(".apk3d-turn").length,
      display: getComputedStyle(cover).display,
      box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom } };
  })()`)) as CoverSample;
}

async function sampleRailBoxes(page: Page): Promise<Box[]> {
  return (await page.evaluate(`(() =>
    [...document.querySelectorAll(".md-rail-item")].map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }))()`)) as Box[];
}

/** Every interactive point under the cover must hit the cover, not the game. */
async function sampleCoverHits(page: Page): Promise<string[]> {
  return (await page.evaluate(`(() => {
    const misses = [];
    const points = [];
    document.querySelectorAll(".md-rail-item").forEach((el, i) => {
      const r = el.getBoundingClientRect();
      points.push({ x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, label: "rail item " + i });
    });
    document.querySelectorAll(".card.on button, .md-status button").forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      points.push({ x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2,
        label: "control " + i + " " + (el.textContent ?? "").slice(0, 12) });
    });
    for (const point of points) {
      // Points outside the viewport can never receive a pointer event and
      // elementFromPoint cannot resolve them by construction (it clamps to
      // the viewport), so only test points the user could actually tap.
      // Tab reachability and tap casting are pinned separately below.
      if (point.x < 0 || point.y < 0 || point.x > window.innerWidth || point.y > window.innerHeight) {
        continue;
      }
      const hit = document.elementFromPoint(point.x, point.y);
      if (!hit || !(hit instanceof Element) || !hit.closest(".apk3d-turn")) {
        misses.push(point.label + " at " + point.x.toFixed(1) + "," + point.y.toFixed(1) +
          " is not covered (hit " + (hit instanceof Element ? hit.tagName : "?") + ")");
      }
    }
    return misses;
  })()`)) as string[];
}

/** Tab from the body must never land anywhere under the cover while it shows. */
async function sampleTabFocus(page: Page, rounds: number): Promise<string[]> {
  const landed: string[] = [];
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  for (let i = 0; i < rounds; i += 1) {
    await page.keyboard.press('Tab');
    const hit = await page.evaluate(() => {
      const active = document.activeElement;
      if (!(active instanceof Element) || active === document.body) return null;
      if (active.closest('.apk3d-turn')) return null;
      const game = active.closest('.apk3d-layer.md-game, .card');
      return game
        ? `Tab stop lands in the covered game: ${game.className.toString().slice(0, 24)} < ${active.tagName}`
        : null;
    });
    if (hit) landed.push(hit);
  }
  return landed;
}

async function readCasts(page: Page): Promise<number> {
  return (await page.evaluate(`(() => (window.__apk3dGame?.sim.state.casts ?? -1))()`)) as number;
}

for (const { viewport, scales } of COMPACT_CASES) {
  for (const percent of scales) {
    const name = `turn cover ${viewport.width}x${viewport.height} @ ${percent}% (compact landscape is out of play)`;
    it(
      name,
      async () => {
        // The shared page keeps the seed-7 holds; each case only resizes to its compact
        // landscape size and checks the kit turn cover at its text scale.
        const page = await sharedSeededPage();
        const failures: string[] = [];
        const label = `${viewport.width}x${viewport.height} @ ${percent}%`;
        expect(
          viewport.height < viewport.width && viewport.height < COMPACT_MAX_HEIGHT,
          `${label} is compact landscape (landscape under ${COMPACT_MAX_HEIGHT} CSS px high)`,
        ).toBe(true);
        await page.setViewportSize(viewport);
        await settle(page);
        await applyTextScale(page, percent);
        await settle(page);
        // The kit turn cover shows and fills the viewport.
        const cover = await sampleCover(page);
        if (!(cover.count >= 1)) {
          failures.push(`${label}: no .apk3d-turn cover is shown`);
        }
        if (cover.display === 'none') {
          failures.push(`${label}: the .apk3d-turn cover is hidden (display none)`);
        }
        if (!(
          cover.box.left <= 0 &&
          cover.box.top <= 0 &&
          cover.box.right >= viewport.width &&
          cover.box.bottom >= viewport.height
        )) {
          failures.push(
            `${label}: the cover [${cover.box.left.toFixed(1)}..${cover.box.right.toFixed(1)}` +
              ` x ${cover.box.top.toFixed(1)}..${cover.box.bottom.toFixed(1)}]` +
              ` does not fill ${viewport.width}x${viewport.height}`,
          );
        }
        // The game clock is paused: no meaning moves over 1 s.
        const before = await sampleRailBoxes(page);
        await page.waitForTimeout(1000);
        const after = await sampleRailBoxes(page);
        if (before.length === 0) failures.push(`${label}: no held meaning is shown to pause`);
        for (let i = 0; i < Math.min(before.length, after.length); i += 1) {
          const drift = Math.max(
            Math.abs(after[i]!.left - before[i]!.left),
            Math.abs(after[i]!.top - before[i]!.top),
            Math.abs(after[i]!.right - before[i]!.right),
            Math.abs(after[i]!.bottom - before[i]!.bottom),
          );
          if (drift > STABLE_TOL_PX) {
            failures.push(`${label}: rail item ${i} moves ${drift.toFixed(2)} px in 1 s under the cover`);
          }
        }
        // Nothing under the cover is interactive.
        for (const miss of await sampleCoverHits(page)) failures.push(`${label}: ${miss}`);
        for (const landing of await sampleTabFocus(page, 12)) failures.push(`${label}: ${landing}`);
        // A tap on an answer under the cover casts no spell (checked once: it advances the run).
        if (viewport.width === 568 && percent === 150) {
          const castsBefore = await readCasts(page);
          const center = await page.evaluate(`(() => {
            const first = document.querySelector(".card.on button");
            if (!first) return null;
            const r = first.getBoundingClientRect();
            return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
          })()`);
          if (!center) {
            failures.push(`${label}: no answer button is shown to tap under the cover`);
          } else {
            const at = center as { x: number; y: number };
            await page.mouse.click(at.x, at.y);
            await page.waitForTimeout(500);
            const castsAfter = await readCasts(page);
            if (castsAfter !== castsBefore) {
              failures.push(
                `${label}: a tap under the cover casts a spell (casts ${castsBefore} -> ${castsAfter})`,
              );
            }
          }
        }
        // Rotating back to portrait resumes: the cover hides and the rail passes the contract.
        await page.setViewportSize({ width: 390, height: 844 });
        await applyTextScale(page, 100);
        await settle(page);
        const resumed = await sampleCover(page);
        if (!(resumed.count === 0 || resumed.display === 'none')) {
          failures.push(`${label}: the cover is still shown after rotating back to portrait`);
        }
        const frames: RailSample[] = [];
        for (let i = 0; i < FRAMES; i += 1) {
          await page.evaluate(() => new Promise(requestAnimationFrame));
          frames.push(await sampleRail(page));
        }
        frames.forEach((frame, i) =>
          checkRailFrame(frame, { width: 390, height: 844 }, `${label} resumed`, i, failures),
        );
        checkRailStability(frames, `${label} resumed`, failures);
        expect(
          failures,
          `compact landscape shows the kit turn cover at ${label} — failures:\n${failures.join('\n')}`,
        ).toEqual([]);
      },
      240_000,
    );
  }
}
