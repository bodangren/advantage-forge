/**
 * The Thai look-back in the 3D renderer (track game_thai_localization_20260928, Phase 4 rows LB1 to LB5
 * and the capture rows of the 3D part). Real input from the selector to a running Monster Encounters
 * game, a wrong answer, and a tap on "Look in the story". The reader must open over the game, show the
 * pack's Thai text, and give the game back. No Thai literal is typed here (P4H4).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Capture,
  DEMO_DIR,
  OUT_ROOT,
  baseLevel,
  captureProblems,
  casesOfPart,
  closeLookBack,
  fontReport,
  gameCanvasSelector,
  hostState,
  loadCheckedIndex,
  loadPack,
  manifestProblems,
  openLookBack,
  openedParagraph,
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
  plannedRewrites,
  FIXTURE_DIR,
  type Dev,
  type Rig,
} from './thai-shots.js';

const { data, cases } = realCaseTable();
const STORY = data.lookbackStory;
const PART_CASES = casesOfPart(cases, 'lookback-3d');
const PACK = loadPack(DEMO_DIR, STORY);
const LEVEL = baseLevel(loadCheckedIndex(DEMO_DIR).find((row) => row.id === STORY)!.level);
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
  capture = new Capture('lookback-3d', PART_CASES);
  rig = await startRig();
  const saved = savedState(STORY, LEVEL);
  P = await rig.open('P', { saved });
  L = await rig.open('L', { saved });
  F = await rig.open('P', { saved, rewrites: plannedRewrites({ indexReviewed: false, packApproved: false }, STORY) });
}, 240000);

afterAll(async () => {
  await rig?.close();
});

async function ensureStarted(dev: Dev): Promise<void> {
  if (started.has(dev)) return;
  await startGame(dev, STORY, '3D');
  started.add(dev);
}

/** Starts the game once, then opens the look-back reader with real input. Returns the opened paragraph. */
async function lookBack(dev: Dev): Promise<number | null> {
  await ensureStarted(dev);
  expect(await openLookBack(dev, '3D'), `${dev.device}: the feedback card offers "Look in the story"`).toBe(true);
  return openedParagraph(dev.page);
}

describe('3D look-back rows (LB1 to LB5)', () => {
  it('LB1 the reader opens over the running 3D game and gives it back', async () => {
    for (const dev of [P, L]) {
      await ensureStarted(dev);
      const before = await hostState(dev.page);
      expect(before.renderer, `${dev.device}: the renderer after start`).toBe('three');
      if (dev.device === 'P') {
        // The HUD book button opens the story from the start of the story.
        await dev.page.locator('.book[data-story]').click();
        await dev.page.waitForSelector('.reader.on.over-game');
        const book = await readerGeometry(dev.page);
        expect(book.title, 'the HUD book opens the story').toBe(PACK.title);
        expect(book.centerInReader && book.backInReader, 'the HUD book reader is on top').toBe(true);
        await closeLookBack(dev.page);
      }
      await lookBack(dev);
      const open = await readerGeometry(dev.page);
      expect(open.classes, `${dev.device}: reader classes`).toMatch(/\bon\b/);
      expect(open.classes, `${dev.device}: reader classes`).toMatch(/\bover-game\b/);
      expect(open.title, `${dev.device}: title`).toBe(PACK.title);
      expect(open.centerInReader, `${dev.device}: the viewport center is inside the reader`).toBe(true);
      expect(open.backInReader, `${dev.device}: the back button is inside the reader`).toBe(true);
      await closeLookBack(dev.page);
      const after = await hostState(dev.page);
      expect(await dev.page.locator('.reader.over-game').count(), `${dev.device}: over-game removed`).toBe(0);
      expect(after.renderer, `${dev.device}: the renderer after the look-back`).toBe('three');
      expect((after.route as { name: string }).name, `${dev.device}: the route`).toBe('play');
      expect(after.errorDiagnostics, `${dev.device}: new error diagnostics`).toBeLessThanOrEqual(before.errorDiagnostics);
    }
  }, 240000);

  it('LB2 a forced unreviewed pack shows its warning in the look-back reader', async () => {
    await lookBack(F);
    const above = await F.page.evaluate(() => {
      const warning = document.querySelector('.reader.on .unreviewed') as HTMLElement | null;
      const top = document.querySelector('.reader.on .top') as HTMLElement;
      if (!warning) return null;
      const rect = warning.getBoundingClientRect();
      return rect.top >= top.getBoundingClientRect().bottom && rect.bottom <= window.innerHeight;
    });
    expect(above, 'the forced look-back reader holds a warning').not.toBeNull();
    capture.advisory['warning_above_fold_3d'] = above;
    const view = await warningInView(F.page);
    expect(view.visible, 'the warning is visible at scrollTop 0').toBe(true);
    expect(view.onTop, 'the warning is on top at its center').toBe(true);
    expect(view.before, 'the warning comes before the first paragraph').toBe(true);
    await closeLookBack(F.page);
  }, 240000);

  it('LB3 in look-back the Thai button, the gloss, and the Thai layout hold', async () => {
    for (const dev of [P, L]) {
      const n = await lookBack(dev);
      const translated = translatedParagraphs(PACK);
      const target = translated.find((t) => t.index === n) ?? translated[0]!;
      await dev.page.locator(`.reader.on [data-th="${target.index}"]`).click();
      const text = await dev.page.locator(`.reader.on [data-p="${target.index}"] .th`).evaluate((el) => ({ hidden: (el as HTMLElement).hidden, text: el.textContent }));
      expect(text.hidden, `${dev.device}: the Thai box is shown`).toBe(false);
      expect(text.text === target.text, `${dev.device}: the Thai text equals the pack translation`).toBe(true);
      expect(await showAllThai(dev.page), `${dev.device}: Thai boxes shown`).toBeGreaterThan(0);
      const word = sampleWords(PACK)!;
      await dev.page.locator(`.reader.on .vocab[data-word="${word.long}"]`).first().click();
      await dev.page.waitForSelector('.gloss.on');
      const onTop = await dev.page.evaluate(() => {
        const gloss = document.querySelector('.gloss.on') as HTMLElement;
        const rect = gloss.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return hit !== null && gloss.contains(hit);
      });
      expect(onTop, `${dev.device}: the gloss is above the reader`).toBe(true);
      const report = await thaiLayoutReport(dev.page, SAMPLE);
      expect(report.boxes, `${dev.device}: Thai boxes probed`).toBeGreaterThan(0);
      expect(report.probeFredokaLeaksMitr, `${dev.device}: the font probe control`).toBe(false);
      expect(report.mitr_missing, `${dev.device}: nodes with no Mitr glyph`).toBe(0);
      expect(report.fallback_glyphs, `${dev.device}: fallback_glyphs: ${report.fallback_glyphs}`).toBe(0);
      expect(report.break_before_nonstarter, `${dev.device}: break_before_nonstarter: ${report.break_before_nonstarter}`).toBe(0);
      expect(report.leading_vowel_stranded, `${dev.device}: leading_vowel_stranded: ${report.leading_vowel_stranded}`).toBe(0);
      expect(report.lineHeightProblems, `${dev.device}: line heights`).toEqual([]);
      expect(report.clipProblems, `${dev.device}: clipped nodes`).toEqual([]);
      await dev.page.locator('.gloss.on .close').click();
      await closeLookBack(dev.page);
    }
  }, 240000);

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
    // In 3D the game draws on the host stage canvas (`canvas.stage`); `.game-layer` holds no canvas.
    for (const dev of [P, L]) {
      await lookBack(dev);
      const under = await dev.page.evaluate((sel) => {
        const canvas = document.querySelector(sel) as HTMLCanvasElement | null;
        const rect = canvas?.getBoundingClientRect();
        return { canvases: canvas ? 1 : 0, width: rect?.width ?? 0, height: rect?.height ?? 0, renderer: (window as any).__apk3d.renderer() as string | null };
      }, gameCanvasSelector('3D'));
      expect(under.canvases, `${dev.device}: the game canvas under the reader`).toBe(1);
      expect(under.width * under.height, `${dev.device}: the game canvas has a box`).toBeGreaterThan(0);
      expect(under.renderer, `${dev.device}: the renderer under the reader`).toBe('three');
      await closeLookBack(dev.page);
      expect(await dev.page.locator(gameCanvasSelector('3D')).count(), `${dev.device}: the game canvas after back`).toBe(1);
      expect((await hostState(dev.page)).renderer, `${dev.device}: the renderer after back`).toBe('three');
    }
  }, 240000);
});

describe('capture (OG, WN) and capture rows (CP1 to CP3)', () => {
  it('CAP the 3D look-back screenshots are written', async () => {
    for (const dev of [P, L]) {
      const n = await lookBack(dev);
      const target = translatedParagraphs(PACK).find((t) => t.index === n) ?? translatedParagraphs(PACK)[0]!;
      const box = dev.page.locator(`.reader.on [data-p="${target.index}"] .th`);
      if (await box.evaluate((el) => (el as HTMLElement).hidden)) await dev.page.locator(`.reader.on [data-th="${target.index}"]`).click();
      await box.scrollIntoViewIfNeeded();
      const fonts = (await platformFonts(dev.page, '.reader.on .para .th:not([hidden])')).map((f) => fontReport(f));
      await capture.shoot(dev.page, `og-${STORY}-${dev.device.toLowerCase()}-3d`, { lang_view: 'th', warning: 'none', fonts });
      await closeLookBack(dev.page);
    }
    await lookBack(F);
    await warningInView(F.page);
    await capture.shoot(F.page, `wn-${STORY}-p-lookback-3d`, { lang_view: 'en', warning: 'shown' });
    await closeLookBack(F.page);
    expect(capture.items.length, 'captured images').toBe(PART_CASES.length);
  }, 240000);

  it('CP1 every case has a fresh, valid, distinct PNG of the expected size', () => {
    expect(PART_CASES.length, 'the 3D look-back part has cases').toBeGreaterThan(0);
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
