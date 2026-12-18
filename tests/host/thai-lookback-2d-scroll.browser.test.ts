/**
 * The Thai look-back in the 2D (Phaser) renderer, scroll rows (track game_thai_localization_20260928,
 * Phase 4 rows LB4 and LB5 of the 2D part). Split from thai-lookback-2d.browser.test.ts by row group
 * after the 2D look-back flake (run 12004/12016: the file timed out at 300 s twice and the 600 s run
 * failed with LB4/LB5/CAP stuck in wrongUntilLookBack waiting for a challenge). Every row is kept.
 * No Thai literal is typed here (P4H4).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Capture,
  DEMO_DIR,
  FIXTURE_DIR,
  OUT_ROOT,
  PINNED_2D_LOOKBACK_SEED,
  baseLevel,
  captureProblems,
  casesOfPart,
  closeLookBack,
  fontReport,
  hostState,
  loadCheckedIndex,
  loadPack,
  manifestProblems,
  openLookBack,
  openReader,
  openedParagraph,
  plannedRewrites,
  platformFonts,
  readerGeometry,
  realCaseTable,
  sampleWords,
  savedState,
  showAllThai,
  startGame,
  startRig,
  thaiLayoutReport,
  translatedParagraphs,
  treeHash,
  warningInView,
  type Dev,
  type Rig,
} from './thai-shots.js';

const { data, cases } = realCaseTable();
const STORY = data.lookbackStory;
const PART_CASES = casesOfPart(cases, 'lookback-2d');
const PACK = loadPack(DEMO_DIR, STORY);
const LEVEL = baseLevel(loadCheckedIndex(DEMO_DIR).find((row) => row.id === STORY)!.level);
const QUERY = '?qc=1&renderer=phaser';
const SAMPLE = translatedParagraphs(PACK)[0]!.text;

let rig: Rig;
let P: Dev;
let L: Dev;
let F: Dev;
let capture: Capture;
let treeBefore = '';
const started = new Set<Dev>();

beforeAll(async () => {
  treeBefore = treeHash([DEMO_DIR, FIXTURE_DIR]);
  capture = new Capture('lookback-2d', PART_CASES, `${process.env.THAI_P4_ROUND ?? 'scratch'}-scroll`);
  rig = await startRig();
  const saved = savedState(STORY, LEVEL);
  // Pin the seed: a random seed can place the sentence feedback action row below the 480x960 canvas.
  P = await rig.open('P', { saved, query: QUERY, seed: PINNED_2D_LOOKBACK_SEED });
  L = await rig.open('L', { saved, query: QUERY, seed: PINNED_2D_LOOKBACK_SEED });
  F = await rig.open('P', { saved, query: QUERY, seed: PINNED_2D_LOOKBACK_SEED, rewrites: plannedRewrites({ indexReviewed: false, packApproved: false }, STORY) });
}, 240000);

afterAll(async () => {
  await rig?.close();
});

async function ensureStarted(dev: Dev): Promise<void> {
  if (started.has(dev)) return;
  await startGame(dev, STORY, '2D');
  started.add(dev);
}

/** Starts the game once, then opens the look-back reader with real input. Returns the opened paragraph. */
async function lookBack(dev: Dev): Promise<number | null> {
  await ensureStarted(dev);
  expect(await openLookBack(dev, '2D'), `${dev.device}: the feedback card offers "Look in the story"`).toBe(true);
  return openedParagraph(dev.page);
}

describe('2D look-back scroll rows (LB4 to LB5)', () => {
  it('LB4 the paragraph of the look-back sits below the sticky header and inside the viewport', async () => {
    for (const dev of [P, L]) {
      const n = await lookBack(dev);
      expect(n, `${dev.device}: the reader opened at a paragraph`).not.toBeNull();
      const row = await dev.page.evaluate((index) => {
        const para = document.querySelector(`.reader.on .para[data-p="${index}"]`) as HTMLElement;
        const top = (document.querySelector('.reader.on .top') as HTMLElement).getBoundingClientRect();
        const rect = para.getBoundingClientRect();
        return { paraTop: rect.top, headerBottom: top.bottom, height: window.innerHeight };
      }, n);
      expect(row.paraTop, `${dev.device}: paragraph top ${row.paraTop} against header bottom ${row.headerBottom}`).toBeGreaterThanOrEqual(row.headerBottom - 1);
      expect(row.paraTop, `${dev.device}: paragraph top ${row.paraTop} inside the ${row.height}px viewport`).toBeLessThan(row.height);
      await closeLookBack(dev.page);
    }
  }, 240000);

  it('LB5 the game keeps its renderer and canvas under the reader and after back', async () => {
    for (const dev of [P, L]) {
      await lookBack(dev);
      const under = await dev.page.evaluate(() => ({
        canvases: document.querySelectorAll('.game-layer canvas').length,
        renderer: (window as any).__apk3d.renderer() as string | null,
      }));
      expect(under.canvases, `${dev.device}: the game canvas under the reader`).toBeGreaterThan(0);
      expect(under.renderer, `${dev.device}: the renderer under the reader`).toBe('phaser');
      await closeLookBack(dev.page);
      expect(await dev.page.locator('.game-layer.on canvas').count(), `${dev.device}: the game canvas after back`).toBeGreaterThan(0);
    }
  }, 240000);
});

describe('capture (OG, WN) and capture rows (CP1 to CP3)', () => {
  it('CAP the 2D look-back screenshots are written', async () => {
    for (const dev of [P, L]) {
      const n = await lookBack(dev);
      const target = translatedParagraphs(PACK).find((t) => t.index === n) ?? translatedParagraphs(PACK)[0]!;
      const box = dev.page.locator(`.reader.on [data-p="${target.index}"] .th`);
      if (await box.evaluate((el) => (el as HTMLElement).hidden)) await dev.page.locator(`.reader.on [data-th="${target.index}"]`).click();
      await box.scrollIntoViewIfNeeded();
      const fonts = (await platformFonts(dev.page, '.reader.on .para .th:not([hidden])')).map((f) => fontReport(f));
      await capture.shoot(dev.page, `og-${STORY}-${dev.device.toLowerCase()}-2d`, { lang_view: 'th', warning: 'none', fonts });
      await closeLookBack(dev.page);
    }
    await lookBack(F);
    await warningInView(F.page);
    await capture.shoot(F.page, `wn-${STORY}-p-lookback-2d`, { lang_view: 'en', warning: 'shown' });
    await closeLookBack(F.page);
    expect(capture.items.length, 'captured images').toBe(PART_CASES.length);
  }, 240000);

  it('CP1 every case has a fresh, valid, distinct PNG of the expected size', () => {
    expect(PART_CASES.length, 'the 2D look-back part has cases').toBeGreaterThan(0);
    expect(captureProblems(capture, PART_CASES)).toEqual([]);
  });

  it('CP2 the manifest lists every image with its fields', () => {
    const path = capture.write();
    expect(path.startsWith(OUT_ROOT), 'the manifest lies under out/thai-p4').toBe(true);
    expect(manifestProblems(path, capture, PART_CASES)).toEqual([]);
  });

  it('CP3 the test wrote no file in the packs or the fixtures', () => {
    expect(treeHash([DEMO_DIR, FIXTURE_DIR])).toBe(treeBefore);
  });
});
