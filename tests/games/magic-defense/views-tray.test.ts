import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, it, onTestFinished } from 'vitest';
import { visibleItemBox, type RailClip } from './rail-frame-check.js';

/**
 * Crowded meaning rail pin (A-R14-TRAY, C-R14-2).
 *
 * Orchestrator decision 2026-11-29: held meanings live in one reserved meaning rail, not
 * in floating tags. The crowded holds (every fixture translation repeated three times, as
 * Review A sampled it) must fit that rail: with Helper off and on, at every playable
 * size and scale, the rail stays inside the viewport, every rail item stays inside the
 * rail's scroll box (reachable by scrolling when the rail scrolls), Thai text renders at
 * >= 11 CSS px, and the rail and every item keep 0 px overlap with every mage, every HUD
 * control, the answer card, and the spell instruction. Item boxes stay stable across
 * eight settled frames, and no floating tag or leader line appears. Portrait 150% text
 * starts at 320x568 (smallest iOS 15 phone); 320x480 stays at 100% only.
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const CORRECT_CASTS = 8;
const FRAMES = 8;
const MIN_TEXT_PX = 11;
const STABLE_TOL_PX = 0.5;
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

interface RailItem {
  marker: string;
  meaning: string;
  box: Box;
  renderedPx: number;
  visible: boolean;
}

interface CrowdedSample {
  rail: Box;
  railClip: RailClip | null;
  scrollable: boolean;
  items: RailItem[];
  floatingTags: number;
  thaiOutside: number;
  leaders: number;
  controls: Box[];
  card: Box | null;
  mages: Box[];
  texts: Box[];
  heldCount: number;
}

const CASES: { viewport: Viewport; scales: number[] }[] = [
  { viewport: { width: 320, height: 480 }, scales: [100] },
  { viewport: { width: 320, height: 568 }, scales: [100, 150] },
  { viewport: { width: 360, height: 640 }, scales: [100, 150] },
  { viewport: { width: 390, height: 844 }, scales: [100, 150] },
  { viewport: { width: 844, height: 390 }, scales: [100, 150] },
  { viewport: { width: 1280, height: 720 }, scales: [100, 150] },
];

const HELPERS = [false, true] as const;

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
  for (const page of sharedCrowded.values()) await page.close().catch(() => undefined);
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

async function mountCrowded(page: Page, helper: boolean): Promise<void> {
  // The crowded fixture: every translation repeated three times, as Review A sampled it.
  const base = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8')) as {
    vocabulary: { translation: string }[];
  };
  const crowded = {
    ...base,
    vocabulary: base.vocabulary.map((word: { translation: string }) => ({
      ...word,
      translation: `${word.translation}/${word.translation}/${word.translation}`,
    })),
  };
  await page.route('**/stories/pip-and-the-red-car/story.json', (route) => route.fulfill({ json: crowded }));
  const root = server!.resolvedUrls!.local[0]!;
  await page.goto(`${root}?qc=1&renderer=three&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
  if (helper) await page.locator('[data-helper]').check();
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
      `.md-rail-item, .md-rail-item b, .md-rail-item .md-meaning { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag b { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag small { font-size: ${(11 * scale) / 100}px !important; }`;
    document.head.append(style);
  }, percent);
  await page.waitForTimeout(600);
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

/** Reads the crowded rail and every keep-out of one settled frame. */
async function sampleCrowded(page: Page): Promise<CrowdedSample> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const threeUrl = ' +
    JSON.stringify(THREE_URL) +
    '; const boxOf = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });' +
    ' const rail = document.querySelector(".md-rail");' +
    ' const railBox = rail ? boxOf(rail.getBoundingClientRect()) : { left: 0, top: 0, right: 0, bottom: 0 };' +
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
    ' return { marker: el.getAttribute("data-marker") ?? "",' +
    ' meaning: b ? (b.textContent ?? "") : (el.textContent ?? ""),' +
    ' box: boxOf(r), renderedPx: fontPx,' +
    ' visible: r.width > 0 && r.height > 0 }; });' +
    ' let thaiOutside = 0;' +
    ' const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);' +
    ' while (walker.nextNode()) {' +
    ' const node = walker.currentNode; const text = node.textContent ?? "";' +
    ' if (!/[ก-๙]/.test(text)) continue;' +
    ' const parent = node.parentElement; if (!parent) continue;' +
    ' if (parent.closest(".md-rail") || parent.closest(".card")) continue;' +
    ' const r = parent.getBoundingClientRect();' +
    ' if (r.width > 0 && r.height > 0) thaiOutside++; }' +
    ' const controls = [...document.querySelectorAll(".md-status .place, .md-status .md-castles,' +
    ' .md-status button, .card.on button")].filter((e) => {' +
    ' const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((e) => boxOf(e.getBoundingClientRect()));' +
    ' const cardEl = document.querySelector(".card.on");' +
    ' const card = cardEl ? boxOf(cardEl.getBoundingClientRect()) : null;' +
    ' const texts = [...document.querySelectorAll(".card.on .prompt, .card.on .ask")].flatMap((e) => {' +
    ' const range = document.createRange(); range.selectNodeContents(e);' +
    ' return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0).map(boxOf); });' +
    ' const mages = []; const stage = window.__mdStage; const canvas = document.querySelector("canvas");' +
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
    ' right: Math.max(...xs), bottom: Math.max(...ys) }); } }' +
    ' return { rail: railBox,' +
    ' railClip,' +
    ' scrollable: rail ? (rail.scrollHeight > rail.clientHeight + 1 || rail.scrollWidth > rail.clientWidth + 1) : false,' +
    ' items, floatingTags: document.querySelectorAll(".md-tag").length, thaiOutside,' +
    ' leaders: document.querySelectorAll(".md-leader").length,' +
    ' controls, card, mages, texts,' +
    ' heldCount: window.__apk3dGame.sim.state.missiles.length }; })()';
  return (await page.evaluate(code)) as CrowdedSample;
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

/** One shared crowded page per Helper mode; every case only resizes it. */
const sharedCrowded = new Map<boolean, Page>();
async function sharedCrowdedPage(helperOn: boolean): Promise<Page> {
  const kept = sharedCrowded.get(helperOn);
  if (kept && !kept.isClosed()) return kept;
  for (const other of sharedCrowded.values()) await other.close();
  sharedCrowded.clear();
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  onTestFinished(() => (sharedCrowded.get(helperOn) === page ? undefined : page.close()));
  await seedPage(page);
  await mountCrowded(page, helperOn);
  await playCorrectCasts(page, CORRECT_CASTS);
  await settle(page);
  await captureStage(page);
  sharedCrowded.set(helperOn, page);
  return page;
}

for (const helperOn of HELPERS) {
  for (const { viewport, scales } of CASES) {
    for (const percent of scales) {
      const mode = helperOn ? 'helper-on' : 'helper-off';
      const name = `crowded rail ${viewport.width}x${viewport.height} @ ${percent}% ${mode} keeps every meaning clear`;
      it(
        name,
        async () => {
          const page = await sharedCrowdedPage(helperOn);
          await page.setViewportSize(viewport);
          await settle(page);
          const failures: string[] = [];
          const label = `${viewport.width}x${viewport.height} @ ${percent}% ${mode} crowded rail`;
          await applyTextScale(page, 100);
          const held = await page.locator('.md-rail-item').allInnerTexts();
          expect(
            held.some((text) => text.includes(LONGEST_LABEL)),
            `the longest Thai label is held at ${label}`,
          ).toBe(true);
          await applyTextScale(page, percent);
          await settle(page);
          const first = await sampleCrowded(page);
          expect(
            first.items.length,
            `${label}: the crowded rail holds one item per held missile (labeled count)`,
          ).toBe(first.heldCount);
          expect(first.mages.length, `${label}: visible mages are sampled (labeled count)`).toBeGreaterThan(
            0,
          );
          const frames: CrowdedSample[] = [first];
          for (let i = 1; i < FRAMES; i += 1) {
            await page.evaluate(() => new Promise(requestAnimationFrame));
            frames.push(await sampleCrowded(page));
          }
          const view: Box = { left: 0, top: 0, right: viewport.width, bottom: viewport.height };
          frames.forEach((frame, i) => {
            if (!(frame.rail.left >= 0 && frame.rail.top >= 0)) {
              failures.push(`${label} frame ${i}: the rail leaves the viewport at the top or left`);
            }
            if (!(frame.rail.right <= viewport.width && frame.rail.bottom <= viewport.height)) {
              failures.push(
                `${label} frame ${i}: the rail [${frame.rail.left.toFixed(1)}..${frame.rail.right.toFixed(1)}` +
                  ` x ${frame.rail.top.toFixed(1)}..${frame.rail.bottom.toFixed(1)}] leaves` +
                  ` ${viewport.width}x${viewport.height}`,
              );
            }
            if (!(frame.floatingTags === 0)) {
              failures.push(`${label} frame ${i}: ${frame.floatingTags} floating tags remain`);
            }
            if (!(frame.thaiOutside === 0)) {
              failures.push(`${label} frame ${i}: Thai text outside the rail and card`);
            }
            if (!(frame.leaders === 0)) {
              failures.push(`${label} frame ${i}: ${frame.leaders} leader lines remain`);
            }
            for (const zone of frame.controls) {
              if (overlaps(frame.rail, zone))
                failures.push(`${label} frame ${i}: the rail overlaps a control`);
            }
            if (frame.card && overlaps(frame.rail, frame.card)) {
              failures.push(`${label} frame ${i}: the rail overlaps the answer card`);
            }
            for (const zone of frame.texts) {
              if (overlaps(frame.rail, zone))
                failures.push(`${label} frame ${i}: the rail covers the spell instruction`);
            }
            for (const zone of frame.mages) {
              if (overlaps(frame.rail, zone)) failures.push(`${label} frame ${i}: the rail overlaps a mage`);
            }
            for (const item of frame.items) {
              const id = `${label} frame ${i} marker "${item.marker}"`;
              if (!item.visible) failures.push(`${id} is not visible`);
              if (!(item.renderedPx >= MIN_TEXT_PX)) {
                failures.push(`${id} renders ${item.renderedPx.toFixed(1)} CSS px, below ${MIN_TEXT_PX}`);
              }
              if (!inside(item.box, view) && !frame.scrollable) {
                failures.push(`${id} leaves the viewport and the rail does not scroll`);
              }
              for (const other of frame.items) {
                if (other !== item && overlaps(item.box, other.box)) {
                  failures.push(`${id} overlaps rail item marker "${other.marker}"`);
                }
              }
              // Option A: an offscreen scroll child renders no pixel outside
              // the rail's clipping viewport, so the keep-out loops test the
              // visible portion. Without clip data the strict raw-box behavior
              // stands. Overflow must be clipped and each item must fit the
              // rail viewport so a scroll can reveal it whole.
              if (frame.railClip) {
                const clip = frame.railClip;
                if (clip.overflowX === 'visible' || clip.overflowY === 'visible') {
                  failures.push(`${id} the rail overflow is not clipped`);
                }
                const itemHeight = item.box.bottom - item.box.top;
                const itemWidth = item.box.right - item.box.left;
                const clipHeight = clip.contentBox.bottom - clip.contentBox.top;
                const clipWidth = clip.contentBox.right - clip.contentBox.left;
                if (!(itemHeight <= clipHeight + 1)) {
                  failures.push(
                    `${id} stands ${itemHeight.toFixed(1)} px tall in a` +
                      ` ${clipHeight.toFixed(1)} px rail viewport,` +
                      ` so no scroll can reveal the whole meaning`,
                  );
                }
                if (!(itemWidth <= clipWidth + 1)) {
                  failures.push(
                    `${id} stands ${itemWidth.toFixed(1)} px wide in a` +
                      ` ${clipWidth.toFixed(1)} px rail viewport,` +
                      ` so no scroll can reveal the whole meaning`,
                  );
                }
                const seen = visibleItemBox(item.box, clip);
                if (seen) {
                  for (const zone of frame.controls) {
                    if (overlaps(seen, zone)) failures.push(`${id} overlaps a HUD control or answer`);
                  }
                  if (frame.card && overlaps(seen, frame.card)) {
                    failures.push(`${id} overlaps the answer card`);
                  }
                  for (const zone of frame.texts) {
                    if (overlaps(seen, zone)) failures.push(`${id} covers the spell instruction`);
                  }
                  for (const zone of frame.mages) {
                    if (overlaps(seen, zone)) failures.push(`${id} overlaps a mage`);
                  }
                }
              } else {
                for (const zone of frame.controls) {
                  if (overlaps(item.box, zone)) failures.push(`${id} overlaps a HUD control or answer`);
                }
                if (frame.card && overlaps(item.box, frame.card)) {
                  failures.push(`${id} overlaps the answer card`);
                }
                for (const zone of frame.texts) {
                  if (overlaps(item.box, zone)) failures.push(`${id} covers the spell instruction`);
                }
                for (const zone of frame.mages) {
                  if (overlaps(item.box, zone)) failures.push(`${id} overlaps a mage`);
                }
              }
            }
          });
          const head = frames[0]!.items;
          for (const item of head) {
            for (let i = 1; i < frames.length; i += 1) {
              const mate = frames[i]!.items.find((other) => other.marker === item.marker);
              if (!mate) {
                failures.push(`${label}: rail item marker "${item.marker}" vanishes in frame ${i}`);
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
                  `${label}: rail item marker "${item.marker}" moves ${drift.toFixed(2)} px between frames`,
                );
              }
            }
          }
          expect(
            failures,
            `the crowded rail keeps every meaning clear at ${label}:\n${failures.join('\n')}`,
          ).toEqual([]);
        },
        180_000,
      );
    }
  }
}
