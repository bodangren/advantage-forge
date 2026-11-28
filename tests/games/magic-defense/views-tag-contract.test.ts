import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, expect, it } from 'vitest';

/**
 * Thai tag placement contract for the Magic Defense 3D HUD (FR-10).
 *
 * Thirteen remediation rounds each fixed one placement case of the held Thai tags and opened
 * the next. This file pins ONE contract over the whole matrix, so Green replaces the patchwork
 * with a placement that cannot overlap: for every viewport x text-scale case, with the seed-7
 * sequence (Helper off, pip-and-the-red-car, eight correct casts; a rotation where the case is
 * a landscape size) and the crowded longest-label holds, every sampled frame over at least
 * eight settled frames keeps every Thai tag (1) fully inside the viewport and inside the free
 * scene rect, (2) overlapping no other tag, no held meaning, the spell instruction, any HUD
 * control, or any mage (0 px intersection), (3) rendering text at >= 11 CSS px, and (4) stable
 * (the same box across the settled frames).
 *
 * The file never asserts a specific layout (no tray position), only the contract. Cases that
 * already pass keep passing; the broken cases below fail now with an AssertionError each:
 * C-R13-1 (held tags cover the spell instruction in compact landscape), C-R13-2 (the active
 * tag covers another held Thai meaning at 320x480 with 150% text), A-R13-FALLBACK (the
 * fallback applies an unclamped vertical position), A-R13-FONT (the shrink floor renders
 * 9.9 CSS px text).
 *
 * The matrix reuses one mounted page: the seed-7 round is mounted once at 390x844 with
 * eight correct casts (the crowded longest-label holds), and every case resizes that page
 * to its viewport (the rotation for landscape sizes) before sampling at its text scale.
 * The placement starts fresh on every size change, so each case sees the layout a fresh
 * mount would pick, while the whole file stays near two minutes.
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

interface TagSample {
  text: string;
  box: Box;
  fontPx: number;
  scale: number;
  renderedPx: number;
}

interface FrameSample {
  tags: TagSample[];
  texts: Box[];
  controls: Box[];
  mages: Box[];
  held: ({ tag: number; owner: string } & Box)[];
}

const CASES: { viewport: Viewport; scales: number[] }[] = [
  { viewport: { width: 320, height: 480 }, scales: [100, 125, 150] },
  { viewport: { width: 360, height: 640 }, scales: [100, 150] },
  { viewport: { width: 390, height: 844 }, scales: [100, 150] },
  { viewport: { width: 480, height: 320 }, scales: [100, 150] },
  { viewport: { width: 568, height: 320 }, scales: [100, 125, 150] },
  { viewport: { width: 640, height: 360 }, scales: [100, 150] },
  { viewport: { width: 844, height: 390 }, scales: [100, 150] },
  { viewport: { width: 1280, height: 720 }, scales: [100, 150] },
];

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

const STAGE_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/stage/stage.ts')}`;
const THREE_URL = `/@fs${resolve(process.cwd(), 'node_modules/three/build/three.module.js')}`;
const HUD_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view/hud.ts')}`;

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

/** The free scene rect in viewport pixels (mirrors FREE_PORTRAIT / FREE_WIDE in view/game.ts). */
function freeRectOf(viewport: Viewport): Box {
  if (viewport.height >= viewport.width) {
    return { left: 0, top: 0, right: viewport.width, bottom: viewport.height * 0.55 };
  }
  return { left: 0, top: 0, right: viewport.width * 0.56, bottom: viewport.height };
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

async function sampleFrame(page: Page): Promise<FrameSample> {
  // The browser code runs from a string so vitest never rewrites its native import().
  const code =
    '(async () => { const threeUrl = ' +
    JSON.stringify(THREE_URL) +
    '; const boxOf = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });' +
    ' const tags = [...document.querySelectorAll(".md-tag")].map((el) => {' +
    ' const r = el.getBoundingClientRect(); const b = el.querySelector("b");' +
    ' const fontPx = b ? parseFloat(getComputedStyle(b).fontSize) || 0 : 0;' +
    ' const scale = new DOMMatrix(getComputedStyle(el).transform).a || 1;' +
    ' return { text: el.textContent ?? "", box: boxOf(r), fontPx, scale,' +
    ' renderedPx: fontPx * (Number.isFinite(scale) && scale !== 0 ? scale : 1) }; });' +
    ' const texts = [...document.querySelectorAll(".card.on .prompt, .card.on .ask")].flatMap((e) => {' +
    ' const range = document.createRange(); range.selectNodeContents(e);' +
    ' return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0).map(boxOf); });' +
    ' const controls = [...document.querySelectorAll(".md-status .place, .md-status .md-castles,' +
    ' .md-status button, .card.on button")].filter((e) => {' +
    ' const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((e) => boxOf(e.getBoundingClientRect()));' +
    ' const stage = window.__mdStage; const canvas = document.querySelector("canvas");' +
    ' let mages = []; if (stage && canvas && stage.screenOfPoint) {' +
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
    ' const held = []; [...document.querySelectorAll(".md-tag")].forEach((tag, tagIndex) => {' +
    ' const meaning = tag.querySelector("b"); if (!meaning) return;' +
    ' const walker = document.createTreeWalker(meaning, NodeFilter.SHOW_TEXT);' +
    ' while (walker.nextNode()) { const range = document.createRange();' +
    ' range.selectNodeContents(walker.currentNode);' +
    ' for (const r of range.getClientRects())' +
    ' if (r.width > 0 && r.height > 0)' +
    ' held.push({ tag: tagIndex, owner: meaning.textContent ?? "", ...boxOf(r) }); } });' +
    ' return { tags, texts, controls, mages, held }; })()';
  return (await page.evaluate(code)) as FrameSample;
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

/** Every contract check for one settled frame; failures accumulate as readable lines. */
function checkFrame(
  frame: FrameSample,
  viewport: Viewport,
  label: string,
  frameIndex: number,
  failures: string[],
): void {
  const view: Box = { left: 0, top: 0, right: viewport.width, bottom: viewport.height };
  const free = freeRectOf(viewport);
  const thai = frame.tags.filter((tag) => /[ก-๙]/.test(tag.text));
  if (thai.length === 0) {
    failures.push(`${label} frame ${frameIndex}: no held Thai tag is shown`);
    return;
  }
  for (const [tagIndex, tag] of frame.tags.entries()) {
    if (!/[ก-๙]/.test(tag.text)) continue;
    const id =
      `${label} frame ${frameIndex} tag "${tag.text}"` +
      ` [${tag.box.left.toFixed(1)}..${tag.box.right.toFixed(1)}` +
      ` x ${tag.box.top.toFixed(1)}..${tag.box.bottom.toFixed(1)}]`;
    if (!inside(tag.box, view))
      failures.push(`${id} leaves the viewport ${viewport.width}x${viewport.height}`);
    if (!inside(tag.box, free)) {
      failures.push(
        `${id} leaves the free scene [${free.left}..${free.right} x ${free.top}..${free.bottom.toFixed(1)}]`,
      );
    }
    if (!(tag.renderedPx >= MIN_TEXT_PX)) {
      failures.push(`${id} renders ${tag.renderedPx.toFixed(1)} CSS px text, below the ${MIN_TEXT_PX} floor`);
    }
    for (const other of thai) {
      if (other !== tag && overlaps(tag.box, other.box)) {
        failures.push(`${id} overlaps another tag "${other.text}"`);
      }
    }
    for (const zone of frame.held) {
      if (zone.tag !== tagIndex && overlaps(tag.box, zone)) {
        failures.push(`${id} covers the held Thai meaning "${zone.owner}"`);
      }
    }
    for (const zone of frame.texts) {
      if (overlaps(tag.box, zone)) failures.push(`${id} covers the spell instruction`);
    }
    for (const zone of frame.controls) {
      if (overlaps(tag.box, zone)) failures.push(`${id} overlaps a HUD control or answer`);
    }
    for (const zone of frame.mages) {
      if (overlaps(tag.box, zone)) failures.push(`${id} overlaps a mage`);
    }
  }
}

/** The same box across the settled frames (matched by tag text). */
function checkStability(frames: FrameSample[], label: string, failures: string[]): void {
  const first = frames[0]!.tags.filter((tag) => /[ก-๙]/.test(tag.text));
  for (const tag of first) {
    for (let i = 1; i < frames.length; i += 1) {
      const mate = frames[i]!.tags.find((other) => other.text === tag.text);
      if (!mate) {
        failures.push(`${label}: tag "${tag.text}" vanishes in settled frame ${i}`);
        continue;
      }
      const drift = Math.max(
        Math.abs(mate.box.left - tag.box.left),
        Math.abs(mate.box.top - tag.box.top),
        Math.abs(mate.box.right - tag.box.right),
        Math.abs(mate.box.bottom - tag.box.bottom),
      );
      if (drift > STABLE_TOL_PX) {
        failures.push(`${label}: tag "${tag.text}" moves ${drift.toFixed(2)} px between settled frames`);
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
    document.getElementById('tag-contract-font')?.remove();
    const style = document.createElement('style');
    style.id = 'tag-contract-font';
    style.textContent =
      `.md-tag b { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag small { font-size: ${(11 * scale) / 100}px !important; }`;
    document.head.append(style);
  }, percent);
  await page.waitForTimeout(600);
}

/** Mounts the seed-7 round once and shares the page across the matrix cases. */
let sharedPage: Page | undefined;
async function sharedSeededPage(): Promise<Page> {
  if (sharedPage && !sharedPage.isClosed()) return sharedPage;
  sharedPage = undefined;
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await seedPage(page);
  await mountGame(page);
  await playCorrectCasts(page, CORRECT_CASTS);
  await settle(page);
  await captureStage(page);
  sharedPage = page;
  return page;
}

for (const { viewport, scales } of CASES) {
  const landscape = viewport.height < viewport.width;
  for (const percent of scales) {
    const name =
      `tag contract ${viewport.width}x${viewport.height} @ ${percent}%` +
      (landscape ? ' (seed-7 rotation)' : '');
    it(
      name,
      async () => {
        // The shared page keeps the seed-7 holds; each case only resizes (the rotation for
        // landscape sizes) and re-samples at its text scale. The page is closed in afterAll.
        const page = await sharedSeededPage();
        const failures: string[] = [];
        await page.setViewportSize(viewport);
        await settle(page);
        const held = await page.locator('.md-tag b').allInnerTexts();
        expect(
          held.some((text) => text.includes(LONGEST_LABEL)),
          `the longest Thai label is held at ${viewport.width}x${viewport.height}`,
        ).toBe(true);
        await applyTextScale(page, percent);
        await settle(page);
        const frames: FrameSample[] = [];
        for (let i = 0; i < FRAMES; i += 1) {
          await page.evaluate(() => new Promise(requestAnimationFrame));
          frames.push(await sampleFrame(page));
        }
        frames.forEach((frame, i) =>
          checkFrame(frame, viewport, `${viewport.width}x${viewport.height} @ ${percent}%`, i, failures),
        );
        checkStability(frames, `${viewport.width}x${viewport.height} @ ${percent}%`, failures);
        expect(
          failures,
          `Thai tag placement contract holds at ${viewport.width}x${viewport.height} @ ${percent}%` +
            ` — failures:\n${failures.join('\n')}`,
        ).toEqual([]);
      },
      180_000,
    );
  }
}

it('tag contract 320x480 @ 150% crowded long-label stress: no tag covers a held meaning', async () => {
  // Review C C-R13-2: with four long entries the active tag covers another held Thai meaning
  // in every sampled frame. The input below reuses four long vocabulary entries from the
  // existing story fixtures (the manifest minimum is four).
  const page = await browser!.newPage({ viewport: { width: 320, height: 480 }, hasTouch: true });
  const failures: string[] = [];
  try {
    await seedPage(page);
    const readStory = (id: string): { vocabulary: { term: string }[] } =>
      JSON.parse(readFileSync(`tests/fixtures/stories/${id}/story.json`, 'utf8'));
    const base = readStory(STORY_ID) as { vocabulary: { term: string; prompt: string }[] };
    const byTerm = (story: string, term: string): { term: string; prompt: string } => {
      const entry = (readStory(story) as { vocabulary: { term: string; prompt: string }[] }).vocabulary.find(
        (word) => word.term === term,
      );
      if (!entry) throw new Error(`missing fixture entry ${story}/${term}`);
      return entry;
    };
    const entries = [
      base.vocabulary.find((word) => word.term === 'Teamwork')!,
      byTerm('the-new-student', 'introduce'),
      byTerm('pip-sees-colors', 'park'),
      byTerm('pip-is-brave', 'comfort'),
    ];
    await page.route('**/stories/pip-and-the-red-car/story.json', (route) =>
      route.fulfill({ json: { ...base, vocabulary: entries } }),
    );
    await mountGame(page);
    // No casts: the crowded initial mount already holds the long meanings, exactly as
    // Review C sampled it. Casting would shrink the held set and hide the overlap.
    await settle(page);
    const heldStress = await page.locator('.md-tag b').allInnerTexts();
    expect(
      heldStress.filter((text) => /[ก-๙]/.test(text)).length,
      'the crowded stress mount holds at least two long Thai meanings',
    ).toBeGreaterThanOrEqual(2);
    await applyTextScale(page, 150);
    await settle(page);
    const frames: FrameSample[] = [];
    for (let i = 0; i < FRAMES; i += 1) {
      await page.evaluate(() => new Promise(requestAnimationFrame));
      frames.push(await sampleFrame(page));
    }
    frames.forEach((frame, i) =>
      checkFrame(frame, { width: 320, height: 480 }, '320x480 @ 150% stress', i, failures),
    );
    checkStability(frames, '320x480 @ 150% stress', failures);
    expect(failures, `crowded long-label stress holds the contract:\n${failures.join('\n')}`).toEqual([]);
  } finally {
    await page.close();
  }
}, 180_000);

it('controlled HUD fallback keeps every held tag inside the free scene', async () => {
  // Review A A-R13-FALLBACK: the fallback checks clamped coordinates but applies an unclamped
  // vertical position. This deterministic fixture imports the real MagicHud from Vite, hides
  // the status bar, and places two 96x35 tags from the same desired point (183,166) with hard
  // keep-outs [0,0,125,176] and [233,0,568,176] over the free area [0,0,1,0.55] of a 568x320
  // root. A full-size clear point exists at (183,121); the second tag must stay above the
  // free bottom (176) instead of dropping into the answer-card region.
  const page = await browser!.newPage({ viewport: { width: 568, height: 320 } });
  try {
    await page.goto(`${server!.resolvedUrls!.local[0]!}/`);
    // The browser code runs from a string so vitest never rewrites its native import().
    const result = (await page.evaluate(
      '(async () => { const hudUrl = ' +
        JSON.stringify(HUD_URL) +
        '; const { MagicHud } = await import(hudUrl);' +
        ' const style = document.createElement("style");' +
        ' style.textContent = ".md-tag{width:96px !important;height:35px !important;}";' +
        ' document.head.append(style);' +
        ' const el = document.createElement("div");' +
        ' el.style.cssText = "position:relative;width:568px;height:320px;";' +
        ' document.body.append(el);' +
        ' const callbacks = new Map();' +
        ' const root = { el, card: { el: document.createElement("div") },' +
        ' anchor(target, where) { el.append(target); callbacks.set(target, where); return target; },' +
        ' unanchor(target) { callbacks.delete(target); target.remove(); } };' +
        ' const i18n = { scope: () => ({ t: (k) => k }) };' +
        ' const hud = new MagicHud(root, {}, i18n, { play() {} }, {}, 44);' +
        ' root.el.querySelector(".md-status").style.display = "none";' +
        ' const hard = [{ left: 0, top: 0, right: 125, bottom: 176 },' +
        ' { left: 233, top: 0, right: 568, bottom: 176 }];' +
        ' const free = () => [0, 0, 1, 0.55];' +
        ' hud.addMissile("m1", "เศร้า",' +
        ' () => ({ x: 183, y: 166, visible: true, keepOut: hard }), free);' +
        ' hud.addMissile("m2", "เล็ก",' +
        ' () => ({ x: 183, y: 166, visible: true, keepOut: hard }), free);' +
        ' const samples = [];' +
        ' for (let s = 0; s < 5; s++) {' +
        ' const boxes = [];' +
        ' for (const [target, where] of callbacks) {' +
        ' const at = where(); target.style.left = at.x + "px"; target.style.top = at.y + "px";' +
        ' const r = target.getBoundingClientRect();' +
        ' const rootBox = el.getBoundingClientRect();' +
        ' boxes.push({ left: r.left - rootBox.left, top: r.top - rootBox.top,' +
        ' right: r.right - rootBox.left, bottom: r.bottom - rootBox.top }); }' +
        ' samples.push(boxes); }' +
        ' return samples; })()',
    )) as Box[][];
    expect(result.length, 'the controlled fixture samples five frames').toBe(5);
    const failures: string[] = [];
    result.forEach((boxes, index) => {
      boxes.forEach((box, tag) => {
        if (!(box.top >= 0 && box.bottom <= 176)) {
          failures.push(
            `sample ${index} tag ${tag} leaves the free scene: ` +
              `${box.top.toFixed(2)}..${box.bottom.toFixed(2)} vs free bottom 176`,
          );
        }
      });
      if (boxes.length === 2) {
        const [first, second] = boxes as [Box, Box];
        if (
          first!.left < second!.right - OVERLAP_TOL_PX &&
          first!.right > second!.left + OVERLAP_TOL_PX &&
          first!.top < second!.bottom - OVERLAP_TOL_PX &&
          first!.bottom > second!.top + OVERLAP_TOL_PX
        ) {
          failures.push(`sample ${index}: the second held tag overlaps the first held tag`);
        }
      }
    });
    expect(failures, `the fallback keeps held tags inside the free scene:\n${failures.join('\n')}`).toEqual(
      [],
    );
  } finally {
    await page.close();
  }
}, 120_000);

it('controlled HUD shrink floor keeps rendered Thai text at or above 11 CSS px', async () => {
  // Review A A-R13-FONT: the 0.55 shrink floor turns an 18 px Thai meaning into 9.9 CSS px
  // text. This fixture squeezes one tag between two full-width hard rectangles (y 0..90 and
  // y 110..176) on a 568x320 root; whatever scale the placement picks, the rendered Thai
  // text must stay at or above the 11 CSS px floor.
  const page = await browser!.newPage({ viewport: { width: 568, height: 320 } });
  try {
    await page.goto(`${server!.resolvedUrls!.local[0]!}/`);
    // The browser code runs from a string so vitest never rewrites its native import().
    const result = (await page.evaluate(
      '(async () => { const hudUrl = ' +
        JSON.stringify(HUD_URL) +
        '; const { MagicHud } = await import(hudUrl);' +
        ' const el = document.createElement("div");' +
        ' el.style.cssText = "position:relative;width:568px;height:320px;";' +
        ' document.body.append(el);' +
        ' const callbacks = new Map();' +
        ' const root = { el, card: { el: document.createElement("div") },' +
        ' anchor(target, where) { el.append(target); callbacks.set(target, where); return target; },' +
        ' unanchor(target) { callbacks.delete(target); target.remove(); } };' +
        ' const i18n = { scope: () => ({ t: (k) => k }) };' +
        ' const hud = new MagicHud(root, {}, i18n, { play() {} }, {}, 44);' +
        ' root.el.querySelector(".md-status").style.display = "none";' +
        ' const hard = [{ left: 0, top: 0, right: 568, bottom: 90 },' +
        ' { left: 0, top: 110, right: 568, bottom: 176 }];' +
        ' const free = () => [0, 0, 1, 0.55];' +
        ' hud.addMissile("m1", "เศร้า",' +
        ' () => ({ x: 284, y: 110, visible: true, keepOut: hard }), free);' +
        ' for (const [target, where] of callbacks) {' +
        ' const at = where(); target.style.left = at.x + "px"; target.style.top = at.y + "px"; }' +
        ' const tag = el.querySelector(".md-tag");' +
        ' const b = tag.querySelector("b");' +
        ' const fontPx = parseFloat(getComputedStyle(b).fontSize) || 0;' +
        ' const scale = new DOMMatrix(getComputedStyle(tag).transform).a || 1;' +
        ' const r = tag.getBoundingClientRect();' +
        ' return { fontPx, scale, renderedPx: fontPx * scale,' +
        ' box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }; })()',
    )) as { fontPx: number; scale: number; renderedPx: number; box: Box };
    expect(
      result.renderedPx,
      `the squeezed Thai tag renders ${result.renderedPx.toFixed(1)} CSS px` +
        ` (${result.fontPx.toFixed(1)} px at scale ${result.scale.toFixed(2)}), floor ${MIN_TEXT_PX}`,
    ).toBeGreaterThanOrEqual(MIN_TEXT_PX);
  } finally {
    await page.close();
  }
}, 120_000);
