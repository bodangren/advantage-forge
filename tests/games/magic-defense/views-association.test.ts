import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, it, onTestFinished } from 'vitest';

/**
 * Missile-to-meaning association through shared markers (C-R14-1, FR-10).
 *
 * Orchestrator decision 2026-11-28: no leader lines. Each held missile shows a small
 * marker badge attached to the missile (a number, plus a colour, never colour alone),
 * and its meaning in the reserved rail starts with the same marker. This file pins the
 * outcome: at every playable size and scale, with Helper off and on, every held missile
 * has exactly one badge whose marker text equals the marker of exactly one rail item,
 * and that item's meaning holds that missile's meaning. Markers are unique among held
 * missiles. Each badge sits inside the scene, not over HUD controls, and on its own
 * missile only (within 64 CSS px of its projected point). No `.md-leader` and no SVG
 * leader lines may exist in the HUD.
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const CORRECT_CASTS = 8;
const FRAMES = 8;
const BADGE_OWN_PX = 64;

interface Viewport {
  width: number;
  height: number;
}

interface AssociationSample {
  missiles: { id: string; prompt: string; x: number; y: number }[];
  items: { marker: string; missileId: string; meaning: string }[];
  badges: {
    marker: string;
    cx: number;
    cy: number;
    box: { left: number; top: number; right: number; bottom: number };
  }[];
  leaders: number;
  controls: { left: number; top: number; right: number; bottom: number }[];
  canvas: { left: number; top: number; right: number; bottom: number } | null;
  coverShown: boolean;
}

const CASES: { viewport: Viewport; scales: number[]; helper: boolean[] }[] = [
  { viewport: { width: 320, height: 480 }, scales: [100], helper: [false, true] },
  { viewport: { width: 320, height: 568 }, scales: [100, 150], helper: [false, true] },
  { viewport: { width: 360, height: 640 }, scales: [100, 150], helper: [false, true] },
  { viewport: { width: 390, height: 844 }, scales: [100, 150], helper: [false, true] },
  { viewport: { width: 844, height: 390 }, scales: [100, 150], helper: [false, true] },
  { viewport: { width: 1280, height: 720 }, scales: [100, 150], helper: [false, true] },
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
  for (const page of sharedPages.values()) await page.close().catch(() => undefined);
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

async function mountGame(page: Page, helperOn: boolean): Promise<void> {
  const base = server!.resolvedUrls!.local[0]!;
  await page.goto(`${base}?qc=1&renderer=three&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
  if (helperOn) await page.locator('[data-helper]').check();
  else await page.locator('[data-helper]').uncheck();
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
    document.getElementById('assoc-pin-font')?.remove();
    const style = document.createElement('style');
    style.id = 'assoc-pin-font';
    style.textContent =
      `.md-rail-item, .md-rail-item b, .md-rail-item .md-meaning { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag b { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag small { font-size: ${(11 * scale) / 100}px !important; }`;
    document.head.append(style);
  }, percent);
  await page.waitForTimeout(600);
}

/** One shared page per Helper mode; every case resizes it. */
const sharedPages = new Map<boolean, Page>();
async function sharedSeededPage(helperOn: boolean): Promise<Page> {
  const kept = sharedPages.get(helperOn);
  if (kept && !kept.isClosed()) return kept;
  for (const other of sharedPages.values()) await other.close();
  sharedPages.clear();
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  onTestFinished(() => (sharedPages.get(helperOn) === page ? undefined : page.close()));
  await seedPage(page);
  await mountGame(page, helperOn);
  await playCorrectCasts(page, CORRECT_CASTS);
  await settle(page);
  await captureStage(page);
  sharedPages.set(helperOn, page);
  return page;
}

/** Projects every held missile and reads every marker badge and rail item. */
async function sampleAssociation(page: Page): Promise<AssociationSample> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const threeUrl = ' +
    JSON.stringify(THREE_URL) +
    '; const sceneUrl = ' +
    JSON.stringify(SCENE_URL) +
    '; const three = await import(threeUrl);' +
    ' const scene = await import(sceneUrl);' +
    ' const stage = window.__mdStage; const canvas = document.querySelector("canvas");' +
    ' const canvasRect = canvas.getBoundingClientRect();' +
    ' const state = window.__apk3dGame.sim.state;' +
    ' const places = scene.placesOf(state.castles.length);' +
    ' const missiles = (stage && stage.screenOfPoint) ? state.missiles.map((missile) => {' +
    ' const at = stage.screenOfPoint(new three.Vector3(' +
    ' places.castles[missile.castle][0], scene.SCENE_LAYOUT.missileHeight + 0.55,' +
    ' places.castles[missile.castle][2]));' +
    ' return { id: missile.id, prompt: missile.prompt, x: at.x + canvasRect.left, y: at.y + canvasRect.top }; }) : [];' +
    ' const items = [...document.querySelectorAll(".md-rail-item")].map((el) => {' +
    ' const b = el.querySelector("b, .md-meaning");' +
    ' return { marker: el.getAttribute("data-marker") ?? "",' +
    ' missileId: el.getAttribute("data-missile") ?? "",' +
    ' meaning: b ? (b.textContent ?? "") : (el.textContent ?? "") }; });' +
    ' const badges = [...document.querySelectorAll(".md-badge")].map((el) => {' +
    ' const r = el.getBoundingClientRect();' +
    ' return { marker: (el.getAttribute("data-marker") ?? el.textContent ?? "").trim(),' +
    ' cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2,' +
    ' box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }; });' +
    ' const controls = [...document.querySelectorAll(".md-status .place, .md-status .md-castles,' +
    ' .md-status button, .card.on button")].filter((e) => {' +
    ' const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((e) => {' +
    ' const r = e.getBoundingClientRect();' +
    ' return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; });' +
    ' const cover = document.querySelector(".apk3d-turn");' +
    ' const coverShown = !!cover && getComputedStyle(cover).display !== "none";' +
    ' return { missiles, items, badges,' +
    ' leaders: document.querySelectorAll(".md-leader").length' +
    ' + document.querySelectorAll(".apk3d-layer.md-game svg line, .apk3d-layer.md-game svg path").length,' +
    ' controls, canvas: { left: canvasRect.left, top: canvasRect.top,' +
    ' right: canvasRect.right, bottom: canvasRect.bottom }, coverShown }; })()';
  return (await page.evaluate(code)) as AssociationSample;
}

for (const helperOn of [false, true]) {
  for (const { viewport, scales } of CASES.filter((entry) => entry.helper.includes(helperOn))) {
    for (const percent of scales) {
      const mode = helperOn ? 'helper-on' : 'helper-off';
      const name = `marker association ${viewport.width}x${viewport.height} @ ${percent}% ${mode} links each missile to one rail item`;
      it(
        name,
        async () => {
          const page = await sharedSeededPage(helperOn);
          const failures: string[] = [];
          const label = `${viewport.width}x${viewport.height} @ ${percent}% ${mode} association`;
          await page.setViewportSize(viewport);
          await settle(page);
          const held = await page.locator('.md-rail-item').allInnerTexts();
          expect(
            held.some((text) => text.includes(LONGEST_LABEL)),
            `the longest Thai label is held at ${viewport.width}x${viewport.height} ${mode}`,
          ).toBe(true);
          await applyTextScale(page, percent);
          await settle(page);
          for (let i = 0; i < FRAMES; i += 1) {
            await page.evaluate(() => new Promise(requestAnimationFrame));
            const sample = await sampleAssociation(page);
            if (sample.coverShown) {
              failures.push(`${label} frame ${i}: the turn cover shows on a playable size`);
              continue;
            }
            expect(
              sample.missiles.length,
              `${label} frame ${i}: held missiles project to the scene (labeled count)`,
            ).toBeGreaterThan(0);
            if (!(sample.leaders === 0)) {
              failures.push(`${label} frame ${i}: ${sample.leaders} leader lines remain (no leader lines)`);
            }
            const markers = sample.items.map((item) => item.marker);
            if (!(markers.length === sample.missiles.length)) {
              failures.push(
                `${label} frame ${i}: ${markers.length} rail items for ${sample.missiles.length} held missiles`,
              );
            }
            if (!(new Set(markers).size === markers.length)) {
              failures.push(`${label} frame ${i}: rail markers are not unique (${markers.join(',')})`);
            }
            for (const missile of sample.missiles) {
              const item = sample.items.find((candidate) => candidate.missileId === missile.id);
              if (!item) {
                failures.push(`${label} frame ${i}: no rail item names missile ${missile.id}`);
                continue;
              }
              if (!item.meaning.includes(missile.prompt)) {
                failures.push(
                  `${label} frame ${i}: the item for ${missile.id} does not hold "${missile.prompt}"`,
                );
              }
              if (!(item.marker.length > 0)) {
                failures.push(`${label} frame ${i}: the item for ${missile.id} carries no marker`);
                continue;
              }
              const badge = sample.badges.filter((candidate) => candidate.marker === item.marker);
              if (!(badge.length === 1)) {
                failures.push(
                  `${label} frame ${i}: marker "${item.marker}" matches ${badge.length} badges (want exactly 1 rail item and 1 badge)`,
                );
                continue;
              }
              const at = badge[0]!;
              const distance = Math.hypot(at.cx - missile.x, at.cy - missile.y);
              if (!(distance <= BADGE_OWN_PX)) {
                failures.push(
                  `${label} frame ${i}: the badge for ${missile.id} sits` +
                    ` ${distance.toFixed(1)} px from its own missile (limit ${BADGE_OWN_PX})`,
                );
              }
              const canvas = sample.canvas!;
              const insideCanvas =
                at.box.left >= canvas.left - 0.5 &&
                at.box.top >= canvas.top - 0.5 &&
                at.box.right <= canvas.right + 0.5 &&
                at.box.bottom <= canvas.bottom + 0.5;
              if (!insideCanvas) {
                failures.push(`${label} frame ${i}: the badge for ${missile.id} leaves the scene`);
              }
              for (const zone of sample.controls) {
                const hit =
                  at.box.left < zone.right - 0.5 &&
                  at.box.right > zone.left + 0.5 &&
                  at.box.top < zone.bottom - 0.5 &&
                  at.box.bottom > zone.top + 0.5;
                if (hit) {
                  failures.push(`${label} frame ${i}: the badge for ${missile.id} covers a HUD control`);
                }
              }
            }
          }
          expect(
            failures,
            `each held missile links to one rail item by a shared marker at ${label} — failures:\n${failures.join('\n')}`,
          ).toEqual([]);
        },
        180_000,
      );
    }
  }
}
