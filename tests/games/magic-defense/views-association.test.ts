import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';

/**
 * Missile-to-meaning association for the held Thai tags (C-R14-1, FR-10).
 *
 * Each floating tag belongs visibly to its own missile: its box centre is nearer to
 * its own missile's screen point than to any other held missile's point, or the tag
 * carries a visible leader line to its own missile. The current UI draws no leader
 * lines, so the nearest-own-missile rule applies. The file asserts the outcome only:
 * box centres against projected missile points, matched by meaning text.
 *
 * The case runs on the playable sizes, where the game stays interactive. Compact
 * landscape is out of play (the kit turn cover shows there instead).
 */

const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const CORRECT_CASTS = 8;
const FRAMES = 8;
const NEAREST_TOL_PX = 1;

interface Viewport {
  width: number;
  height: number;
}

interface MissilePoint {
  prompt: string;
  x: number;
  y: number;
}

interface TagBox {
  text: string;
  cx: number;
  cy: number;
  leader: boolean;
}

interface AssociationSample {
  missiles: MissilePoint[];
  tags: TagBox[];
  coverShown: boolean;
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
    document.getElementById('assoc-pin-font')?.remove();
    const style = document.createElement('style');
    style.id = 'assoc-pin-font';
    style.textContent =
      `.md-tag b { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag small { font-size: ${(11 * scale) / 100}px !important; }`;
    document.head.append(style);
  }, percent);
  await page.waitForTimeout(600);
}

/** Mounts the seed-7 round once and shares the page across the association cases. */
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

/** Projects every held missile and reads every floating tag of one settled frame. */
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
    ' const missiles = state.missiles.map((missile) => {' +
    ' const at = stage.screenOfPoint(new three.Vector3(' +
    ' places.castles[missile.castle][0], scene.SCENE_LAYOUT.missileHeight + 0.55,' +
    ' places.castles[missile.castle][2]));' +
    ' return { prompt: missile.prompt, x: at.x + canvasRect.left, y: at.y + canvasRect.top }; });' +
    ' const tags = [...document.querySelectorAll(".md-tag")].map((el) => {' +
    ' const r = el.getBoundingClientRect(); const b = el.querySelector("b");' +
    ' const text = b ? b.textContent ?? "" : "";' +
    ' const link = el.querySelector("svg, canvas, .md-leader");' +
    ' const leader = !!link && link.getBoundingClientRect().width > 0 &&' +
    ' link.getBoundingClientRect().height > 0;' +
    ' return { text, cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, leader }; });' +
    ' const cover = document.querySelector(".apk3d-turn");' +
    ' const coverShown = !!cover && getComputedStyle(cover).display !== "none";' +
    ' return { missiles, tags, coverShown }; })()';
  return (await page.evaluate(code)) as AssociationSample;
}

for (const { viewport, scales } of CASES) {
  for (const percent of scales) {
    const name = `tag association ${viewport.width}x${viewport.height} @ ${percent}% keeps each meaning next to its own missile`;
    it(
      name,
      async () => {
        const page = await sharedSeededPage();
        const failures: string[] = [];
        const label = `${viewport.width}x${viewport.height} @ ${percent}% association`;
        await page.setViewportSize(viewport);
        await settle(page);
        const held = await page.locator('.md-tag b').allInnerTexts();
        expect(
          held.some((text) => text.includes(LONGEST_LABEL)),
          `the longest Thai label is held at ${viewport.width}x${viewport.height}`,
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
          for (const tag of sample.tags) {
            if (!/[ก-๙]/.test(tag.text)) continue;
            const own = sample.missiles.find(
              (missile) => tag.text === missile.prompt || tag.text.endsWith(missile.prompt),
            );
            if (!own) {
              failures.push(`${label} frame ${i}: no held missile owns the tag "${tag.text}"`);
              continue;
            }
            if (tag.leader) continue;
            const dist = (x: number, y: number): number => Math.hypot(tag.cx - x, tag.cy - y);
            const ownDist = dist(own.x, own.y);
            for (const other of sample.missiles) {
              if (other === own) continue;
              if (dist(other.x, other.y) + NEAREST_TOL_PX < ownDist) {
                failures.push(
                  `${label} frame ${i}: the tag "${tag.text}" sits nearer another missile ` +
                    `(${dist(other.x, other.y).toFixed(1)} px) than its own (${ownDist.toFixed(1)} px)`,
                );
              }
            }
          }
        }
        expect(
          failures,
          `each floating tag belongs to its own missile at ${label} — failures:\n${failures.join('\n')}`,
        ).toEqual([]);
      },
      180_000,
    );
  }
}
