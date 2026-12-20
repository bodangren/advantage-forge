/**
 * Adversarial browser rows of Phase 4 (track game_thai_localization_20260928).
 *
 * ADV-P4-B1: `DevOpts.seed` pins the single game-seed draw in the browser context
 * (`seedInitScript` in tests/host/thai-shots.ts), so a row that needs a fixed seed (Row b of the
 * Card2D over-tall track) runs a deterministic draw. ADV-P4-B1 asserts the pin: the
 * single-entry draw returns the chosen seed, later draws stay pinned, and a multi-entry draw
 * still goes to the real generator.
 *
 * Round 2 (run 12352): removing or weakening `letter-spacing: 0.05em` on `.para .th` (mutations
 * YA1 to YA4) and setting `line-height: normal` (YA6) left all 17 rows of thai-read.browser.test.ts
 * green. ADV-P4-B2 asserts the computed letter-spacing (at least 0.04em) and a numeric line-height
 * of at least 1.35em on every shown reader Thai box on phone and desktop. ADV-P4-B4 shoots real
 * element crops of the Thai boxes on phone and desktop and checks them with captureProblems (CP1),
 * covering the TD-89 crop coupling on desktop too. ADV-P4-B3 is an it.fails pin for the known
 * latent TD-90 gap (.gloss .thm has no letter-spacing). ADV-P4-B5 closes the visibility, font-size,
 * and contrast gap (YC5 to YC10 survived with hidden, transparent, or 9px Thai text). ADV-P4-B6
 * adds the missing line-height floor on the selector and reader unreviewed warnings (YC1, YC2).
 *
 * No row holds a Thai character (P4H4): Thai text comes from the packs at run time.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright';
import {
  Capture,
  DEMO_DIR,
  FIXTURES_QUERY,
  FIXTURE_DIR,
  baseLevel,
  captureProblems,
  countVisible,
  goRoute,
  loadCheckedIndex,
  loadPack,
  openReader,
  realCaseTable,
  sampleParagraphs,
  sampleWords,
  settle,
  showAllThai,
  startRig,
  textContrast,
  type CaseDef,
  type Rig,
} from './thai-shots.js';

const { data: READ_DATA } = realCaseTable();
const SHIPPED_STORIES = READ_DATA.stories;
const FIXTURE_WARN = READ_DATA.fixtureWarnStory;
const FIXTURE_WARN_LEVEL = baseLevel(loadCheckedIndex(FIXTURE_DIR).find((row) => row.id === FIXTURE_WARN)!.level);

interface ThaiBoxStyle {
  index: number;
  fontSize: number;
  letterSpacing: number;
  lineHeight: string;
}

const readThaiBoxStyles = (page: Page): Promise<ThaiBoxStyle[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.reader.on .para .th:not([hidden])')].map((el, index) => {
      const cs = getComputedStyle(el);
      return {
        index,
        fontSize: parseFloat(cs.fontSize),
        letterSpacing: cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing),
        lineHeight: cs.lineHeight,
      };
    }),
  );

let rig: Rig;
/** The local seed of the ADV-P4-B1 probe: `DevOpts.seed` must make the single draw return it. */
const SEED_PROBE = 2;

beforeAll(async () => {
  rig = await startRig();
}, 120000);

afterAll(async () => {
  await rig?.close();
});

interface SeedDraws {
  one: number;
  again: number;
  twoIsArray: boolean;
  two: number[];
}

describe('Phase 4 adversarial browser rows', () => {
  it('ADV-P4-B1 DevOpts.seed pins a single-entry draw and a multi-entry draw still uses the real generator', async () => {
    const readDraws = async (seed: number): Promise<{ devSeed: number; draws: SeedDraws }> => {
      const dev = await rig.open('P', { seed });
      try {
        const draws = await dev.page.evaluate(() => {
          const one = crypto.getRandomValues(new Uint32Array(1));
          const again = crypto.getRandomValues(new Uint32Array(1));
          const two = crypto.getRandomValues(new Uint32Array(2));
          return { one: one[0]!, again: again[0]!, twoIsArray: two instanceof Uint32Array, two: [...two] };
        });
        return { devSeed: seed, draws };
      } finally {
        await dev.close();
      }
    };
    const pinned = await readDraws(SEED_PROBE);
    expect(pinned.draws.one, 'the pinned single draw returns the seed').toBe(SEED_PROBE);
    expect(pinned.draws.again, 'a later single draw stays pinned').toBe(SEED_PROBE);
    expect(pinned.draws.twoIsArray, 'a two-entry draw returns a Uint32Array').toBe(true);
    expect(
      pinned.draws.two.every((v) => v === SEED_PROBE),
      'a two-entry draw is not pinned (the real generator is kept)',
    ).toBe(false);
    const otherSeed = SEED_PROBE + 5;
    const other = await readDraws(otherSeed);
    expect(other.draws.one, 'the pin follows the seed option, not a constant').toBe(otherSeed);
  }, 120000);

  it('ADV-P4-B2 every shown reader Thai box keeps 0.04em letter-spacing and a numeric line-height of 1.35em on phone and desktop', async () => {
    expect(SHIPPED_STORIES.length, 'the demo index lists stories').toBeGreaterThan(0);
    for (const device of ['P', 'L'] as const) {
      const dev = await rig.open(device);
      try {
        let boxesChecked = 0;
        for (const id of SHIPPED_STORIES) {
          await openReader(dev.page, id);
          const shown = await showAllThai(dev.page);
          expect(shown, `${device} ${id}: Thai boxes shown`).toBeGreaterThan(0);
          const styles = await readThaiBoxStyles(dev.page);
          expect(styles.length, `${device} ${id}: computed styles read`).toBe(shown);
          for (const row of styles) {
            const label = `${device} ${id} box ${row.index}`;
            expect(row.fontSize, `${label}: font size`).toBeGreaterThan(0);
            // 0.039 allows 1/64 CSS px subpixel rounding of 0.04em; 0.01em, 0, and normal fail.
            expect(row.letterSpacing / row.fontSize, `${label}: letter-spacing ${row.letterSpacing}px at ${row.fontSize}px`).toBeGreaterThanOrEqual(0.039);
            expect(row.lineHeight, `${label}: line-height must be an explicit length, not normal`).not.toBe('normal');
            expect(parseFloat(row.lineHeight), `${label}: line-height ${row.lineHeight} at ${row.fontSize}px`).toBeGreaterThanOrEqual(row.fontSize * 1.35);
          }
          boxesChecked += styles.length;
        }
        expect(boxesChecked, `${device}: boxes checked across stories`).toBeGreaterThanOrEqual(SHIPPED_STORIES.length);
        expect(dev.errors, `${device}: page errors`).toEqual([]);
      } finally {
        await dev.close();
      }
    }
  }, 120000);

  it.fails('ADV-P4-B3 [it.fails, TD-90 pin] the gloss Thai meaning keeps 0.04em letter-spacing on phone and desktop', async () => {
    expect(SHIPPED_STORIES.length, 'the demo index lists stories').toBeGreaterThan(0);
    for (const device of ['P', 'L'] as const) {
      const dev = await rig.open(device);
      try {
        const story = SHIPPED_STORIES[0]!;
        const pack = loadPack(DEMO_DIR, story);
        const wordId = sampleWords(pack)!.long;
        await openReader(dev.page, story);
        await dev.page.locator(`.reader.on .vocab[data-word="${wordId}"]`).first().click();
        await dev.page.waitForSelector('.gloss.on');
        const style = await dev.page.locator('.gloss.on .thm').evaluate((el) => {
          const cs = getComputedStyle(el);
          return {
            textLength: (el.textContent ?? '').length,
            fontSize: parseFloat(cs.fontSize),
            letterSpacing: cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing),
          };
        });
        expect(style.textLength, `${device}: the gloss meaning is non-empty`).toBeGreaterThan(0);
        expect(style.fontSize, `${device}: the gloss meaning font size`).toBeGreaterThan(0);
        expect(
          style.letterSpacing / style.fontSize,
          `${device}: .gloss .thm letter-spacing ${style.letterSpacing}px at ${style.fontSize}px (TD-90)`,
        ).toBeGreaterThanOrEqual(0.039);
      } finally {
        await dev.close();
      }
    }
  }, 120000);

  it('ADV-P4-B4 real element crops of the reader Thai boxes on phone and desktop stay inside the CP1 tolerance', async () => {
    const base = mkdtempSync(join(tmpdir(), 'thai-p4-adv-crop-'));
    try {
      expect(SHIPPED_STORIES.length, 'the demo index lists stories').toBeGreaterThan(0);
      for (const device of ['P', 'L'] as const) {
        const dev = await rig.open(device);
        try {
          for (const story of SHIPPED_STORIES) {
            const pack = loadPack(DEMO_DIR, story);
            const paras = sampleParagraphs(pack.paragraphs)!;
            expect(paras.marks, `${story}: a marks paragraph`).not.toBeNull();
            const cases: CaseDef[] = (['long', 'marks'] as const).map((state): CaseDef => ({
              id: `adv-crop-${story}-${device.toLowerCase()}-${state}`,
              set: 'PH',
              part: 'read',
              story,
              device,
              state,
              renderer: '3D',
              forced: false,
            }));
            const capture = new Capture('read', cases, 'r-adv', base);
            await openReader(dev.page, story);
            // Reveal the long box first, as CAP does, so fractional offsets of later boxes occur.
            const showOne = async (index: number): Promise<void> => {
              const box = dev.page.locator(`.reader.on [data-p="${index}"] .th`);
              if (await box.evaluate((el) => (el as HTMLElement).hidden)) await dev.page.locator(`.reader.on [data-th="${index}"]`).click();
              await settle(dev.page);
            };
            await showOne(paras.long);
            await capture.shoot(dev.page, cases[0]!.id, { lang_view: 'th', warning: 'none' }, dev.page.locator(`.reader.on [data-p="${paras.long}"] .th`));
            await showOne(paras.marks!);
            await capture.shoot(dev.page, cases[1]!.id, { lang_view: 'th', warning: 'none' }, dev.page.locator(`.reader.on [data-p="${paras.marks}"] .th`));
            expect(capture.items.length, `${device} ${story}: two Thai box crops written`).toBe(2);
            expect(captureProblems(capture, cases), `${device} ${story}: real Thai box crops stay inside CP1 tolerance`).toEqual([]);
          }
          expect(dev.errors, `${device}: page errors`).toEqual([]);
        } finally {
          await dev.close();
        }
      }
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  }, 120000);

  it('ADV-P4-B5 shown Thai boxes and gloss meanings are visible, at least 14px, and meet WCAG AA contrast on phone and desktop', async () => {
    expect(SHIPPED_STORIES.length, 'the demo index lists stories').toBeGreaterThan(0);
    for (const device of ['P', 'L'] as const) {
      const dev = await rig.open(device);
      try {
        for (const id of SHIPPED_STORIES) {
          const pack = loadPack(DEMO_DIR, id);
          await openReader(dev.page, id);
          const shown = await showAllThai(dev.page);
          expect(shown, `${device} ${id}: Thai boxes shown`).toBeGreaterThan(0);
          const boxSelector = '.reader.on .para .th:not([hidden])';
          expect(await countVisible(dev.page, boxSelector), `${device} ${id}: every shown Thai box is visible`).toBe(shown);
          const sizes = await dev.page.locator(boxSelector).evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)));
          expect(sizes.length, `${device} ${id}: font sizes read`).toBe(shown);
          for (const [i, size] of sizes.entries()) {
            expect(size, `${device} ${id} box ${i}: font size ${size}px`).toBeGreaterThanOrEqual(14);
          }
          const boxContrast = await textContrast(dev.page, boxSelector);
          expect(boxContrast, `${device} ${id}: Thai box contrast ${boxContrast.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);

          const wordId = sampleWords(pack)!.long;
          await dev.page.locator(`.reader.on .vocab[data-word="${wordId}"]`).first().click();
          await dev.page.waitForSelector('.gloss.on');
          expect(await countVisible(dev.page, '.gloss.on .thm'), `${device} ${id}: the gloss meaning is visible`).toBe(1);
          const glossStyle = await dev.page.locator('.gloss.on .thm').evaluate((el) => {
            const cs = getComputedStyle(el);
            return { fontSize: parseFloat(cs.fontSize), fontWeight: Number(cs.fontWeight) };
          });
          expect(glossStyle.fontSize, `${device} ${id}: gloss meaning font size ${glossStyle.fontSize}px`).toBeGreaterThanOrEqual(14);
          // WCAG AA: 22px bold is large text (at least 18.66px bold), so the floor is 3.0:1.
          expect(glossStyle.fontSize >= 18.66 && glossStyle.fontWeight >= 700, `${device} ${id}: gloss meaning is large bold text`).toBe(true);
          const glossContrast = await textContrast(dev.page, '.gloss.on .thm');
          expect(glossContrast, `${device} ${id}: gloss meaning contrast ${glossContrast.toFixed(2)}`).toBeGreaterThanOrEqual(3);
          await dev.page.locator('.gloss.on .close').click();
        }
        expect(dev.errors, `${device}: page errors`).toEqual([]);
      } finally {
        await dev.close();
      }
    }
  }, 120000);

  it('ADV-P4-B6 the selector and reader unreviewed warnings keep a line height of at least 1.25em', async () => {
    for (const device of ['P', 'L'] as const) {
      const dev = await rig.open(device, { query: FIXTURES_QUERY });
      try {
        await goRoute(dev.page, { name: 'select' });
        await dev.page.waitForSelector('.selector.on');
        const chip = dev.page.locator(`.selector [data-level="${FIXTURE_WARN_LEVEL}"]`);
        if (!(await chip.evaluate((el) => el.classList.contains('on')))) await chip.click();
        await settle(dev.page);
        const cardWarning = `.selector [data-story="${FIXTURE_WARN}"] .unreviewed`;
        expect(await countVisible(dev.page, cardWarning), `${device}: selector warning visible`).toBe(1);
        const cardStyle = await dev.page.locator(cardWarning).evaluate((el) => {
          const cs = getComputedStyle(el);
          return { fontSize: parseFloat(cs.fontSize), lineHeight: cs.lineHeight };
        });
        expect(cardStyle.fontSize, `${device}: selector warning font size`).toBeGreaterThan(0);
        expect(cardStyle.lineHeight, `${device}: selector warning line-height must be a length`).not.toBe('normal');
        expect(
          parseFloat(cardStyle.lineHeight) / cardStyle.fontSize,
          `${device}: selector warning line-height ${cardStyle.lineHeight} at ${cardStyle.fontSize}px`,
        ).toBeGreaterThanOrEqual(1.25);

        await openReader(dev.page, FIXTURE_WARN);
        const readerWarning = '.reader.on .unreviewed';
        expect(await countVisible(dev.page, readerWarning), `${device}: reader warning visible`).toBe(1);
        const readerStyle = await dev.page.locator(readerWarning).evaluate((el) => {
          const cs = getComputedStyle(el);
          return { fontSize: parseFloat(cs.fontSize), lineHeight: cs.lineHeight };
        });
        expect(readerStyle.fontSize, `${device}: reader warning font size`).toBeGreaterThan(0);
        expect(readerStyle.lineHeight, `${device}: reader warning line-height must be a length`).not.toBe('normal');
        expect(
          parseFloat(readerStyle.lineHeight) / readerStyle.fontSize,
          `${device}: reader warning line-height ${readerStyle.lineHeight} at ${readerStyle.fontSize}px`,
        ).toBeGreaterThanOrEqual(1.25);
        expect(dev.errors, `${device}: page errors`).toEqual([]);
      } finally {
        await dev.close();
      }
    }
  }, 120000);
});
