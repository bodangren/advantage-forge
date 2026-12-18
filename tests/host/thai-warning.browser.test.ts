/**
 * The unreviewed warning in Chromium (track game_thai_localization_20260928, Phase 4 rows WR1 to WR7
 * and the capture rows). The shipped demo shows no warning. Three fixture packs read unreviewed;
 * the rows force the other states in flight with `page.route` (metadata only, P4H2).
 *
 * Expected at Red: WR2, WR3a, and WR3b fail, because `src/host/host.css` has no `.unreviewed` rule.
 * Every other row is a guard that passes.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright';
import { parseStoryInput, toStoryIndexEntry } from '../../src/apk3d/contracts/index.js';
import {
  Capture,
  DEMO_DIR,
  FIXTURE_DIR,
  FIXTURES_QUERY,
  OUT_ROOT,
  baseLevel,
  captureProblems,
  casesOfPart,
  countVisible,
  goRoute,
  hasThai,
  hostText,
  loadCheckedIndex,
  manifestProblems,
  openReader,
  plannedRewrites,
  projectionHash,
  readStory,
  realCaseTable,
  savedState,
  settle,
  startRig,
  styleVersusProbe,
  textContrast,
  thaiHash,
  treeHash,
  type Dev,
  type Rig,
} from './thai-shots.js';

const { data, cases } = realCaseTable();
const WARN_CASES = casesOfPart(cases, 'warning');
const DEMO_INDEX = loadCheckedIndex(DEMO_DIR);
const FIXTURE_INDEX = loadCheckedIndex(FIXTURE_DIR);
const FORCED = data.forcedStory;
const FIXTURE_WARN = data.fixtureWarnStory;
const FORCED_LEVEL = baseLevel(DEMO_INDEX.find((row) => row.id === FORCED)!.level);

let rig: Rig;
let capture: Capture;
let treeBefore = '';
let fixP: Dev;
let fixL: Dev;
let forcedP: Dev;
let forcedL: Dev;
let demoP: Dev;

beforeAll(async () => {
  treeBefore = treeHash([DEMO_DIR, FIXTURE_DIR]);
  capture = new Capture('warning', WARN_CASES);
  rig = await startRig();
  const fixed = { query: FIXTURES_QUERY, saved: savedState(FIXTURE_WARN, 'A0') };
  fixP = await rig.open('P', fixed);
  fixL = await rig.open('L', fixed);
  const forced = { saved: savedState(FORCED, FORCED_LEVEL), rewrites: plannedRewrites({ indexReviewed: false, packApproved: false }, FORCED) };
  forcedP = await rig.open('P', forced);
  forcedL = await rig.open('L', forced);
  demoP = await rig.open('P', { webgl2: false });
}, 240000);

afterAll(async () => {
  await rig?.close();
});

/** The selector screen with the level chip chosen by a real click. */
async function openSelector(page: Page, level?: string): Promise<void> {
  await goRoute(page, { name: 'select' });
  await page.waitForSelector('.selector.on');
  if (level) {
    const chip = page.locator(`.selector [data-level="${level}"]`);
    if (!(await chip.evaluate((el) => el.classList.contains('on')))) await chip.click();
  }
  await settle(page);
}

const levelsOf = (rows: { level: string }[]): string[] => [...new Set(rows.map((row) => baseLevel(row.level)))];

describe('warning rows (WR1 to WR7)', () => {
  it('WR1 the shipped demo shows no warning and the fixtures show one for each unreviewed row', async () => {
    expect(DEMO_INDEX.every((row) => row.reviewed), 'control: every demo row reads reviewed').toBe(true);
    const demoLevels = levelsOf(DEMO_INDEX);
    expect(demoLevels.length, 'the demo has levels').toBeGreaterThan(0);
    for (const level of demoLevels) {
      await openSelector(demoP.page, level);
      expect(await demoP.page.locator('.selector [data-story]').count(), `demo ${level}: story cards`).toBeGreaterThan(0);
      expect(await countVisible(demoP.page, '.selector .unreviewed'), `demo ${level}: visible selector warnings`).toBe(0);
    }
    for (const row of DEMO_INDEX) {
      await openReader(demoP.page, row.id);
      expect(await countVisible(demoP.page, '.reader.on .unreviewed'), `demo ${row.id}: visible reader warnings`).toBe(0);
    }

    const unreviewed = FIXTURE_INDEX.filter((row) => !row.reviewed);
    expect(unreviewed.length, 'control: the fixtures hold unreviewed rows').toBeGreaterThan(0);
    for (const level of levelsOf(FIXTURE_INDEX)) {
      await openSelector(fixP.page, level);
      const expected = unreviewed.filter((row) => baseLevel(row.level) === level).length;
      expect(await fixP.page.locator('.selector [data-story]').count(), `fixtures ${level}: story cards`).toBeGreaterThan(0);
      expect(await countVisible(fixP.page, '.selector .unreviewed'), `fixtures ${level}: visible selector warnings`).toBe(expected);
    }
    for (const row of unreviewed) {
      await openReader(fixP.page, row.id);
      expect(await countVisible(fixP.page, '.reader.on .unreviewed'), `fixtures ${row.id}: visible reader warnings`).toBe(1);
    }
    const reviewed = FIXTURE_INDEX.find((row) => row.reviewed)!;
    await openReader(fixP.page, reviewed.id);
    expect(await countVisible(fixP.page, '.reader.on .unreviewed'), `fixtures ${reviewed.id}: a reviewed pack shows no reader warning`).toBe(0);
  }, 200000);

  it('WR2 the reader warning is readable and set apart from the plain text', async () => {
    await openReader(fixP.page, FIXTURE_WARN);
    const control = await styleVersusProbe(fixP.page, '.reader.on .hint');
    expect(control.differing.length, `control: .hint differs from a plain div in ${control.differing.join(',')}`).toBeGreaterThanOrEqual(2);
    expect(await countVisible(fixP.page, '.reader.on .unreviewed'), 'the reader warning is visible').toBe(1);
    const style = await styleVersusProbe(fixP.page, '.reader.on .unreviewed');
    expect(style.fontSize, `font size ${style.fontSize}px`).toBeGreaterThanOrEqual(14);
    const contrast = await textContrast(fixP.page, '.reader.on .unreviewed');
    expect(contrast, `contrast ${contrast.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    expect(style.differing.length, `the warning differs from a plain div in [${style.differing.join(',')}]`).toBeGreaterThanOrEqual(2);
  });

  it('WR3a the selector warning is not smaller than the level pill', async () => {
    await openSelector(fixP.page, 'A0');
    const card = `.selector [data-story="${FIXTURE_WARN}"]`;
    const pill = await fixP.page.locator(`${card} .pill`).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(pill, `control: the pill of the same card is ${pill}px`).toBeGreaterThanOrEqual(11);
    expect(await countVisible(fixP.page, `${card} .unreviewed`), 'the selector warning is in the card').toBe(1);
    const style = await styleVersusProbe(fixP.page, `${card} .unreviewed`);
    expect(style.fontSize, `selector warning font size ${style.fontSize}px`).toBeGreaterThanOrEqual(11);
  });

  it('WR3b the selector warning is set apart, readable, and inside its card', async () => {
    await openSelector(fixP.page, 'A0');
    const card = `.selector [data-story="${FIXTURE_WARN}"]`;
    const style = await styleVersusProbe(fixP.page, `${card} .unreviewed`);
    expect(style.differing.length, `the selector warning differs from a plain div in [${style.differing.join(',')}]`).toBeGreaterThanOrEqual(2);
    const contrast = await textContrast(fixP.page, `${card} .unreviewed`);
    expect(contrast, `selector contrast ${contrast.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    const inside = await fixP.page.evaluate((sel) => {
      const warning = document.querySelector(`${sel} .unreviewed`)!.getBoundingClientRect();
      const box = document.querySelector(sel)!.getBoundingClientRect();
      return warning.left >= box.left - 0.5 && warning.right <= box.right + 0.5 && warning.top >= box.top - 0.5 && warning.bottom <= box.bottom + 0.5;
    }, card);
    expect(inside, 'the warning lies inside its card').toBe(true);
  });

  const SPEC_ROWS = [
    { name: '(false, approved)', indexReviewed: false, packApproved: true, selector: 1, reader: 0 },
    { name: '(true, not approved)', indexReviewed: true, packApproved: false, selector: 0, reader: 1 },
    { name: '(false, not approved)', indexReviewed: false, packApproved: false, selector: 1, reader: 1 },
    { name: '(true, approved)', indexReviewed: true, packApproved: true, selector: 0, reader: 0 },
  ] as const;
  for (const row of SPEC_ROWS) {
    it(`WR4 spec table row ${row.name}: the selector reads the index row and the reader reads the pack`, async () => {
      const rewrites = plannedRewrites({ indexReviewed: row.indexReviewed, packApproved: row.packApproved }, FORCED);
      const dev = await rig.open('P', { webgl2: false, saved: savedState(FORCED, FORCED_LEVEL), rewrites });
      try {
        await openSelector(dev.page, FORCED_LEVEL);
        const card = `.selector [data-story="${FORCED}"]`;
        expect(await dev.page.locator(card).count(), 'the story card exists').toBe(1);
        expect(await countVisible(dev.page, `${card} .unreviewed`), `${row.name}: selector warnings in the card`).toBe(row.selector);
        await openReader(dev.page, FORCED);
        expect(await countVisible(dev.page, '.reader.on .unreviewed'), `${row.name}: reader warnings`).toBe(row.reader);
      } finally {
        await dev.close();
      }
    });
  }

  it('WR5 the forced rewrite changes metadata only', async () => {
    const dev = await rig.open('P', { webgl2: false, rewrites: [{ kind: 'pack-unapproved', story: '*' }] });
    try {
      const sources = [
        ...DEMO_INDEX.map((row) => ({ dir: DEMO_DIR, url: `/stories/${row.id}/story.json`, id: row.id })),
        ...FIXTURE_INDEX.map((row) => ({ dir: FIXTURE_DIR, url: `/tests/fixtures/stories/${row.id}/story.json`, id: row.id })),
      ];
      expect(sources.length, 'stories to compare').toBeGreaterThan(0);
      let reviewedOnDisk = 0;
      for (const source of sources) {
        const served = (await dev.page.evaluate((url) => fetch(url).then((r) => r.json()), source.url)) as Record<string, unknown>;
        const disk = readStory(source.dir, source.id);
        expect(projectionHash(served as never), `${source.id}: projection hash`).toBe(projectionHash(disk));
        expect(thaiHash(served as never), `${source.id}: Thai hash`).toBe(thaiHash(disk));
        const strings = (story: { paragraphs: { translation?: string }[]; vocabulary: { translation?: string }[]; sentences: { translation?: string }[] }): (string | null)[] => [
          ...story.paragraphs.map((p) => p.translation ?? null),
          ...story.vocabulary.map((w) => w.translation ?? null),
          ...story.sentences.map((s) => s.translation ?? null),
        ];
        const servedStrings = strings(served as never);
        const diskStrings = strings(disk as never);
        expect(servedStrings.length, `${source.id}: Thai string slots`).toBeGreaterThan(0);
        servedStrings.forEach((text, i) => expect(text === diskStrings[i], `${source.id}: Thai string ${i} is equal`).toBe(true));
        expect(toStoryIndexEntry(parseStoryInput(served, source.id)).reviewed, `${source.id}: the forced pack reads unreviewed`).toBe(false);
        if (toStoryIndexEntry(parseStoryInput(disk, source.id)).reviewed) reviewedOnDisk += 1;
      }
      expect(reviewedOnDisk, 'control: some pack reads reviewed on disk and unreviewed when served').toBeGreaterThan(0);
    } finally {
      await dev.close();
    }
  }, 200000);

  it('WR6 the reader warning is in view, on top, and before the first paragraph', async () => {
    for (const dev of [forcedP, forcedL]) {
      await openReader(dev.page, FORCED);
      const row = await dev.page.evaluate(() => {
        const warning = document.querySelector('.reader.on .unreviewed') as HTMLElement | null;
        const para = document.querySelector('.reader.on .para') as HTMLElement | null;
        if (!warning || !para) return null;
        const rect = warning.getBoundingClientRect();
        const first = para.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return {
          scrollTop: (document.querySelector('.reader.on') as HTMLElement).scrollTop,
          inView: rect.top >= 0 && rect.left >= 0 && rect.bottom <= window.innerHeight && rect.right <= window.innerWidth && rect.width > 0 && rect.height > 0,
          onTop: hit !== null && warning.contains(hit),
          before: (warning.compareDocumentPosition(para) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
          above: rect.bottom <= first.top + 1,
        };
      });
      expect(row, `${dev.device}: the forced reader shows a warning and a paragraph`).not.toBeNull();
      expect(row!.scrollTop, `${dev.device}: scrollTop`).toBe(0);
      expect(row!.inView, `${dev.device}: the warning lies inside the viewport`).toBe(true);
      expect(row!.onTop, `${dev.device}: the warning is on top at its center`).toBe(true);
      expect(row!.before, `${dev.device}: the warning comes before the first paragraph in document order`).toBe(true);
      expect(row!.above, `${dev.device}: the warning lies above the first paragraph`).toBe(true);
    }
  });

  it('WR7 an unreviewed page carries no approved look', async () => {
    const MARKS = [0x2713, 0x2714, 0x2705].map((cp) => String.fromCodePoint(cp));
    const clean = (text: string, catalog: string): string => text.split(catalog).join('');
    const cardText = (page: Page, id: string): Promise<string> => page.locator(`.selector [data-story="${id}"]`).evaluate((el) => el.textContent ?? '');

    await openSelector(demoP.page, baseLevel(DEMO_INDEX[0]!.level));
    const reviewedCard = await cardText(demoP.page, DEMO_INDEX[0]!.id);
    expect(reviewedCard.length, 'control: a reviewed demo card has text').toBeGreaterThan(0);
    expect(reviewedCard, 'control: a reviewed demo card has no "approved"').not.toMatch(/approved/i);
    for (const mark of MARKS) expect(reviewedCard.includes(mark), `control: a reviewed demo card has no ${mark.codePointAt(0)!.toString(16)}`).toBe(false);

    await openSelector(fixP.page, 'A0');
    const selectorCatalog = hostText('host.selector.unreviewed');
    const raw = await cardText(fixP.page, FIXTURE_WARN);
    expect(raw.includes(selectorCatalog), 'the unreviewed card holds the catalog warning').toBe(true);
    const text = clean(raw, selectorCatalog);
    expect(text, 'the unreviewed card has no "approved"').not.toMatch(/approved/i);
    for (const mark of MARKS) expect(text.includes(mark), `the unreviewed card has no ${mark.codePointAt(0)!.toString(16)}`).toBe(false);

    await openReader(forcedP.page, FORCED);
    const readerCatalog = hostText('host.reader.unreviewed');
    const page = await forcedP.page.locator('.reader.on').evaluate((el) => el.textContent ?? '');
    expect(page.includes(readerCatalog), 'the unreviewed reader holds the catalog warning').toBe(true);
    const pageText = clean(page, readerCatalog);
    expect(pageText, 'the unreviewed reader has no "approved"').not.toMatch(/approved/i);
    for (const mark of MARKS) expect(pageText.includes(mark), `the unreviewed reader has no ${mark.codePointAt(0)!.toString(16)}`).toBe(false);
    expect(hasThai(selectorCatalog) || hasThai(readerCatalog), 'the warning texts are English').toBe(false);
  });
});

describe('capture (WN) and capture rows (CP1 to CP3)', () => {
  it('CAP the warning screenshots are written', async () => {
    for (const dev of [fixP, fixL]) {
      await openSelector(dev.page, 'A0');
      await dev.page.locator(`.selector [data-story="${FIXTURE_WARN}"] .unreviewed`).scrollIntoViewIfNeeded();
      await capture.shoot(dev.page, `wn-fixtures-a0-${dev.device.toLowerCase()}-selector`, { lang_view: 'en', warning: 'shown' });
    }
    await openReader(fixP.page, FIXTURE_WARN);
    await capture.shoot(fixP.page, `wn-${FIXTURE_WARN}-p-reader`, { lang_view: 'en', warning: 'shown' });
    for (const dev of [forcedP, forcedL]) {
      await openReader(dev.page, FORCED);
      await capture.shoot(dev.page, `wn-${FORCED}-${dev.device.toLowerCase()}-forced`, { lang_view: 'en', warning: 'shown' });
    }
    expect(capture.items.length, 'captured images').toBe(WARN_CASES.length);
  }, 200000);

  it('CP1 every case has a fresh, valid, distinct PNG of the expected size', () => {
    expect(WARN_CASES.length, 'the warning part has cases').toBeGreaterThan(0);
    expect(captureProblems(capture, WARN_CASES)).toEqual([]);
  });

  it('CP2 the manifest lists every image with its fields', () => {
    const path = capture.write();
    expect(path.startsWith(OUT_ROOT), 'the manifest lies under out/thai-p4').toBe(true);
    expect(manifestProblems(path, capture, WARN_CASES)).toEqual([]);
  });

  it('CP3 the test wrote no file in the packs or the fixtures', () => {
    expect(treeHash([DEMO_DIR, FIXTURE_DIR])).toBe(treeBefore);
  });
});
