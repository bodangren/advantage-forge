/**
 * The phone pictures of the sentence panel (track `sentence_panel_20261223`, strategy section 7):
 * each of the 18 games in its 3D view and its 2D view, on a phone browser with a Thai story, at the
 * point where the panel shows. One page is open at a time. The story keeps its longest sentences, so
 * the panel has its largest size.
 *
 * Output: `out/sentence-panel/<game>-phone.png` (3D), `<game>-phone-2d.png` (2D), `<game>-short*.png`
 * (360 x 640), and `report.json` with the 3D panel measures.
 *
 * `SHOT_GAMES`, `SHOT_VIEWS` (`3d,2d`), and `SHOT_SIZES` (`phone,short`) narrow a run.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DEMO_DIR,
  DEVICES,
  ROOT,
  baseLevel,
  loadIndex,
  readLineBreaks,
  savedState,
  settle,
  startRig,
  type Rig,
} from './thai-shots.js';

const GAMES = [
  'abyssal-well',
  'astral-mage',
  'castle-defense',
  'devourer-slime',
  'dungeon-liberator',
  'griffin-riders-escape',
  'griffin-sky-joust',
  'gryphon-patrol',
  'haunted-library',
  'labyrinth',
  'potion-rush',
  'realm-carver',
  'rune-forge-chamber',
  'shadow-gate-dungeon',
  'sorcerer-ziggurat',
  'spellweavers-run',
  'storm-castle-tower',
  'village-guardian',
] as const;

const STORY = 'aunt-anna-and-the-band';
const SEED = 7;
const OUT = join(ROOT, 'out', 'sentence-panel');
const SIZES = {
  phone: DEVICES.P,
  short: { ...DEVICES.P, viewport: { width: 360, height: 640 } },
} as const;

const list = <T extends string>(value: string | undefined, all: readonly T[]): T[] =>
  value ? all.filter((item) => value.split(',').includes(item)) : [...all];
const games = list(process.env.SHOT_GAMES, GAMES);
const views = list(process.env.SHOT_VIEWS, ['3d', '2d'] as const);
const sizes = list(process.env.SHOT_SIZES, ['phone', 'short'] as const);

/** Keeps the sentences with the most words and the longest meaning: the tallest panel. */
function longestSentences(pack: { sentences: { text: string; translation?: string }[] }): unknown {
  const weight = (s: { text: string; translation?: string }): number =>
    s.text.length + (s.translation ?? '').length;
  return { ...pack, sentences: [...pack.sentences].sort((a, b) => weight(b) - weight(a)).slice(0, 4) };
}

/** Plays with the view's own bot until the power badge of Devourer Slime shows. */
async function powerUp(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const game = (window as any).__apk3d.game();
      if (game.state().slime.poweredMs > 5000) return true;
      game.auto();
      return false;
    },
    undefined,
    { timeout: 90000, polling: 100 },
  );
  await page.waitForTimeout(900);
}

/** The 3D panel: its box, its text, the line breaks of the meaning, and the HUD parts on top of it. */
async function measure3d(page: Page): Promise<Record<string, unknown>> {
  const dom = await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>(
      '.game-layer [data-sentence-panel], [data-sentence-panel]',
    )!;
    const host = panel.closest<HTMLElement>('.sentence-bar') ?? panel;
    const box = host.getBoundingClientRect();
    const meaning = panel.querySelector<HTMLElement>('[data-sentence-meaning]');
    const covered: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(
      'button, .arena-tag, .anchored, .power-badge.on, .status > *, .hp',
    )) {
      if (el.contains(host) || host.contains(el)) continue;
      const style = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        Number(style.opacity) < 0.1 ||
        !r.width ||
        !r.height
      )
        continue;
      if (r.right <= box.left || r.left >= box.right || r.bottom <= box.top || r.top >= box.bottom) continue;
      covered.push(
        `${el.tagName.toLowerCase()}.${el.className} "${(el.textContent ?? '').trim().slice(0, 24)}"`,
      );
    }
    return {
      panel: {
        x: Math.round(box.x),
        y: Math.round(box.y),
        width: Math.round(box.width),
        height: Math.round(box.height),
      },
      text: panel.innerText,
      overflow:
        host.scrollWidth > host.clientWidth + 1 ||
        (meaning !== null && meaning.scrollWidth > meaning.clientWidth + 1),
      overlaps: covered,
    };
  });
  const [lines] = await readLineBreaks(page, '[data-sentence-meaning]');
  return { ...dom, meaningLines: lines?.report };
}

let rig: Rig;
const report: Record<string, unknown> = {};

beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  rig = await startRig();
}, 240000);

afterAll(async () => {
  await rig?.close();
  const file = join(OUT, 'report.json');
  const old = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>) : {};
  writeFileSync(file, `${JSON.stringify({ ...old, ...report }, null, 2)}\n`);
});

describe('sentence panel pictures', () => {
  for (const size of sizes) {
    for (const view of views) {
      for (const game of games) {
        it(`${size} ${view} ${game}`, async () => {
          const level = baseLevel(loadIndex(DEMO_DIR).find((row) => row.id === STORY)!.level);
          const spec = SIZES[size];
          const context = await rig.browser.newContext({ ...spec });
          const errors: string[] = [];
          try {
            await context.addInitScript(`{
              const real = crypto.getRandomValues.bind(crypto);
              crypto.getRandomValues = (a) => (a instanceof Uint32Array && a.length === 1 ? ((a[0] = ${SEED}), a) : real(a));
              localStorage.setItem('chibi-quest', '${JSON.stringify(savedState(STORY, level, game))}');
            }`);
            const page = await context.newPage();
            page.setDefaultTimeout(90000);
            page.on('pageerror', (error) => errors.push(String(error)));
            await page.route(`**/stories/${STORY}/story.json`, async (route) => {
              const response = await route.fetch();
              await route.fulfill({ response, json: longestSentences(await response.json()) });
            });
            await page.goto(`${rig.base}?qc=1&renderer=${view === '2d' ? 'phaser' : 'three'}`);
            await page.waitForFunction(() => (window as any).__apk3dReady === true, undefined, {
              polling: 250,
            });
            await page.evaluate(
              ([story, id]) => void (window as any).__apk3d.go({ name: 'read', story, game: id }),
              [STORY, game],
            );
            await page.waitForSelector('.reader.on .para');
            await page.click('.reader [data-next]');
            await page.click('[data-start]');
            await page.waitForFunction(
              (want) => (window as any).__apk3d.renderer() === want && (window as any).__apk3d.game() != null,
              view === '2d' ? 'phaser' : 'three',
              { polling: 250 },
            );
            if (view === '3d') await page.waitForSelector('[data-sentence-meaning]', { state: 'visible' });
            await page.waitForTimeout(view === '2d' ? 6500 : 4500);
            if (game === 'devourer-slime') await powerUp(page);
            if (view === '3d') await settle(page);
            const name = `${game}-${size}${view === '2d' ? '-2d' : ''}`;
            if (view === '3d') report[name] = await measure3d(page);
            await page.screenshot({ path: join(OUT, `${name}.png`) });
          } finally {
            await context.close();
          }
          expect(errors, 'page errors').toEqual([]);
        });
      }
    }
  }
});
