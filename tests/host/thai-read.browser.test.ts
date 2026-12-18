/**
 * The Thai reading flow in Chromium (track game_thai_localization_20260928, Phase 4 rows HX1 to HX3,
 * RF1 to RF10, the capture row, CP1 to CP3). Vite serves the demo, playwright drives real input, and
 * the real Mitr font files load. No Thai literal is typed here (P4H4): Thai comes from the packs.
 *
 * Run through the heavy runner. `THAI_P4_ROUND` names the screenshot round (default `scratch`).
 * The reader is host DOM and the same markup under both renderers; RF10 proves it for the
 * no-WebGL2 path. The look-back files cover the reader over a running game.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright';
import {
  Capture,
  captureProblems,
  DEMO_DIR,
  FIXTURE_DIR,
  FIXTURES_QUERY,
  OUT_ROOT,
  baseLevel,
  casesOfPart,
  fontProbeControl,
  fontReport,
  goRoute,
  loadCheckedIndex,
  loadPack,
  manifestProblems,
  openReader,
  platformFonts,
  readLineBreaks,
  realCaseTable,
  sampleParagraphs,
  sampleWords,
  savedState,
  showAllThai,
  startRig,
  thaiBearingSelectors,
  translatedParagraphs,
  treeHash,
  type Dev,
  type Pack,
  type Rig,
} from './thai-shots.js';

const { data, cases } = realCaseTable();
const READ_CASES = casesOfPart(cases, 'read');
const STORIES = data.stories;
const PACKS = new Map<string, Pack>(STORIES.map((id) => [id, loadPack(DEMO_DIR, id)]));
const INDEX = loadCheckedIndex(DEMO_DIR);
const pack = (id: string): Pack => PACKS.get(id)!;

let rig: Rig;
let P: Dev;
let L: Dev;
let capture: Capture;
let treeBefore = '';

beforeAll(async () => {
  treeBefore = treeHash([DEMO_DIR, FIXTURE_DIR]);
  capture = new Capture('read', READ_CASES);
  rig = await startRig();
  P = await rig.open('P');
  L = await rig.open('L');
}, 240000);

afterAll(async () => {
  await rig?.close();
});

const devices = (): Dev[] => [P, L];

/** The first story of the index and the level chip class of the selector. */
const selectorStories = async (page: Page): Promise<string[]> => {
  const levels = await page.locator('.selector [data-level]:not([disabled])').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.level!));
  const seen: string[] = [];
  for (const level of levels) {
    await page.locator(`.selector [data-level="${level}"]`).click();
    const here = await page.locator('.selector [data-story]').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.story!));
    for (const id of here) if (!seen.includes(id)) seen.push(id);
  }
  return seen;
};

/** Real clicks from the selector to the reader: level chip, story card, game card, read. */
async function clickToReader(dev: Dev, story: string): Promise<void> {
  const page = dev.page;
  await goRoute(page, { name: 'select' });
  await page.waitForSelector('.selector.on');
  const level = baseLevel(INDEX.find((row) => row.id === story)!.level);
  const chip = page.locator(`.selector [data-level="${level}"]`);
  if (!(await chip.evaluate((el) => el.classList.contains('on')))) await chip.click();
  await page.locator(`.selector [data-story="${story}"]`).click();
  await page.waitForSelector('.selector [data-game]:not(.soon)');
  await page.locator('.selector [data-game]:not(.soon)').first().click();
  await page.locator('.selector [data-read]').click();
  await page.waitForSelector('.reader.on .para');
}

/** Waits until a picture has decoded after it scrolled into view (the later pictures are lazy). */
async function picturesLoaded(page: Page): Promise<{ total: number; loaded: number }> {
  const total = await page.locator('.reader.on .para img').count();
  let loaded = 0;
  for (let i = 0; i < total; i++) {
    const img = page.locator('.reader.on .para img').nth(i);
    await img.scrollIntoViewIfNeeded();
    await page.waitForFunction((n) => {
      const el = document.querySelectorAll('.reader.on .para img')[n] as HTMLImageElement;
      return el.complete && el.naturalWidth > 0;
    }, i);
    loaded += 1;
  }
  return { total, loaded };
}

/** Runs `check` for each story on each device, with the reader open and the page at the top. */
async function eachStory(check: (dev: Dev, id: string, p: Pack) => Promise<void>): Promise<void> {
  expect(STORIES.length, 'the demo index lists stories').toBeGreaterThan(0);
  for (const dev of devices()) {
    for (const id of STORIES) {
      await openReader(dev.page, id);
      await check(dev, id, pack(id));
    }
  }
}

const viewportOf = (page: Page): Promise<{ w: number; h: number }> => page.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight }));

describe('harness (HX1 to HX3)', () => {
  it('HX1 the server starts, both devices reach the host, and the selector lists the stories of the index', async () => {
    for (const dev of devices()) {
      expect(dev.errors, `${dev.device}: page errors`).toEqual([]);
      expect(dev.consoleErrors, `${dev.device}: console errors`).toEqual([]);
    }
    const listed = await selectorStories(P.page);
    expect(listed.length, 'the demo selector lists stories').toBeGreaterThan(0);
    expect([...listed].sort(), 'the demo selector lists the stories of the index').toEqual(INDEX.map((row) => row.id).sort());
    const fixtures = await rig.open('P', { query: FIXTURES_QUERY, saved: savedState('pip-the-curious-puppy-feels', 'A0') });
    try {
      const fixtureIndex = loadCheckedIndex(FIXTURE_DIR);
      const fixtureListed = await selectorStories(fixtures.page);
      expect([...fixtureListed].sort(), 'the fixtures selector lists the fixture index').toEqual(fixtureIndex.map((row) => row.id).sort());
      expect(fixtures.errors, 'fixtures: page errors').toEqual([]);
      expect(fixtures.consoleErrors, 'fixtures: console errors').toEqual([]);
    } finally {
      await fixtures.close();
    }
    for (const dev of devices()) {
      expect(dev.errors, `${dev.device}: page errors after the selector walk`).toEqual([]);
      expect(dev.consoleErrors, `${dev.device}: console errors after the selector walk`).toEqual([]);
    }
  });

  it('HX2 no request goes to a host other than localhost', async () => {
    for (const dev of devices()) {
      const before = dev.aborted.length;
      expect(dev.aborted.slice(0, before), `${dev.device}: aborted before the control`).toEqual([]);
      const outcome = await dev.page.evaluate(() => fetch('https://example.invalid/control').then(() => 'passed', () => 'blocked'));
      expect(outcome, 'the control request to another host is blocked').toBe('blocked');
      expect(dev.aborted.length, 'the control request reached the route').toBe(before + 1);
      dev.aborted.splice(before, 1);
      expect(dev.aborted, `${dev.device}: aborted requests`).toEqual([]);
    }
  });

  it('HX3 the font probe is live: Latin and shown Thai report fonts, and a Fredoka-only Thai node does not report Mitr', async () => {
    for (const dev of devices()) {
      const id = STORIES[0]!;
      await openReader(dev.page, id);
      expect(await showAllThai(dev.page), 'Thai boxes are shown').toBeGreaterThan(0);
      const sample = translatedParagraphs(pack(id))[0]!.text;
      const { latin, thaiControl, mitrControl } = await fontProbeControl(dev.page, sample);
      expect(latin.families.length, `${dev.device}: the Latin node reports a font`).toBeGreaterThan(0);
      const shown = await platformFonts(dev.page, '.reader.on .para .th');
      expect(shown.length, `${dev.device}: shown Thai nodes`).toBeGreaterThan(0);
      for (const fonts of shown) expect(fontReport(fonts).mitr_glyphs, `${dev.device}: a shown Thai node reports Mitr glyphs (${JSON.stringify(fonts)})`).toBeGreaterThan(0);
      expect(thaiControl.mitr_glyphs, `${dev.device}: the Fredoka-only control reports no Mitr glyph`).toBe(0);
      expect(mitrControl.mitr_glyphs, `${dev.device}: the Mitr control reports Mitr glyphs (mitr_glyphs: ${mitrControl.mitr_glyphs})`).toBeGreaterThan(0);
    }
  });
});

describe('read flow (RF1 to RF10)', () => {
  it('RF1 real clicks open the reader with the title, the level, every paragraph, and every picture', async () => {
    for (const dev of devices()) {
      const first = STORIES[0]!;
      await clickToReader(dev, first);
      await dev.page.waitForFunction((id) => (window as unknown as { __apk3d: { story: () => { id: string } | null } }).__apk3d.story()?.id === id, first);
      for (const id of STORIES) {
        if (id !== first) await openReader(dev.page, id);
        const p = pack(id);
        const row = await dev.page.evaluate(() => ({
          title: document.querySelector('.reader.on h1')?.textContent ?? '',
          level: document.querySelector('.reader.on .top .pill')?.textContent ?? '',
          paras: document.querySelectorAll('.reader.on .para').length,
          warnings: document.querySelectorAll('.reader.on .unreviewed').length,
        }));
        expect(row.title, `${dev.device} ${id}: title`).toBe(p.title);
        expect(row.level, `${dev.device} ${id}: level pill`).toBe(p.level);
        expect(row.paras, `${dev.device} ${id}: paragraph count`).toBe(p.paragraphs.length);
        expect(row.warnings, `${dev.device} ${id}: warning count`).toBe(0);
        const pictures = await picturesLoaded(dev.page);
        expect(pictures.total, `${dev.device} ${id}: pictures`).toBe(p.images.length);
        expect(pictures.loaded, `${dev.device} ${id}: loaded pictures`).toBe(pictures.total);
      }
    }
  }, 200000);

  it('RF2 no Thai box shows before a tap, and the Thai buttons match the translated paragraphs', async () => {
    await eachStory(async (dev, id, p) => {
      const translated = translatedParagraphs(p);
      expect(translated.length, `${id}: translated paragraphs`).toBeGreaterThan(0);
      const row = await dev.page.evaluate(() => ({
        displays: [...document.querySelectorAll('.reader.on .para .th')].map((el) => getComputedStyle(el).display),
        buttons: document.querySelectorAll('.reader.on [data-th]').length,
      }));
      expect(row.displays.length, `${dev.device} ${id}: Thai boxes`).toBe(translated.length);
      expect(row.displays.every((d) => d === 'none'), `${dev.device} ${id}: every Thai box is hidden`).toBe(true);
      expect(row.buttons, `${dev.device} ${id}: Thai buttons`).toBe(translated.length);
    });
    // Control: a story with no translated paragraph has no Thai box and no Thai button.
    const control = await rig.open('P', { query: FIXTURES_QUERY, saved: savedState('the-new-student', 'A1') });
    try {
      const controlPack = loadPack(FIXTURE_DIR, 'the-new-student');
      expect(translatedParagraphs(controlPack).length, 'the control pack has no translated paragraph').toBe(0);
      await openReader(control.page, 'the-new-student');
      const row = await control.page.evaluate(() => ({
        boxes: document.querySelectorAll('.reader.on .para .th').length,
        buttons: document.querySelectorAll('.reader.on [data-th]').length,
        paras: document.querySelectorAll('.reader.on .para').length,
      }));
      expect(row.paras, 'the control reader shows its paragraphs').toBe(controlPack.paragraphs.length);
      expect(row.boxes, 'control: Thai boxes').toBe(0);
      expect(row.buttons, 'control: Thai buttons').toBe(0);
    } finally {
      await control.close();
    }
  });

  it('RF3 a tap shows the exact pack translation and a second tap hides it', async () => {
    await eachStory(async (dev, id, p) => {
      const translated = translatedParagraphs(p);
      expect(translated.length, `${id}: translated paragraphs`).toBeGreaterThan(0);
      for (const { index, text } of translated) {
        const button = dev.page.locator(`.reader.on [data-th="${index}"]`);
        const box = dev.page.locator(`.reader.on [data-p="${index}"] .th`);
        await button.click();
        const shown = await box.evaluate((el) => ({ hidden: (el as HTMLElement).hidden, display: getComputedStyle(el).display, text: el.textContent }));
        expect(shown.hidden, `${dev.device} ${id} p${index}: the box is shown`).toBe(false);
        expect(shown.display, `${dev.device} ${id} p${index}: display`).not.toBe('none');
        expect(shown.text === text, `${dev.device} ${id} p${index}: the text equals the pack translation`).toBe(true);
        await button.click();
        const hidden = await box.evaluate((el) => ({ hidden: (el as HTMLElement).hidden, display: getComputedStyle(el).display }));
        expect(hidden.hidden, `${dev.device} ${id} p${index}: the second tap hides`).toBe(true);
        expect(hidden.display, `${dev.device} ${id} p${index}: hidden display`).toBe('none');
      }
    });
  }, 240000);

  it('RF4 a word tap opens a gloss with the exact meaning and definition, inside the viewport and on top', async () => {
    await eachStory(async (dev, id, p) => {
      const sample = sampleWords(p);
      expect(sample, `${id}: sampled words`).not.toBeNull();
      expect(sample!.marks, `${id}: a second sampled word`).not.toBeNull();
      const firstVocab = await dev.page.locator('.reader.on .vocab').first().getAttribute('data-word');
      expect(firstVocab, `${id}: a first marked word`).toBeTruthy();
      for (const wordId of [sample!.long, sample!.marks!, firstVocab!]) {
        const word = p.vocabulary.find((w) => w.id === wordId)!;
        expect(word, `${id}: word ${wordId} exists`).toBeDefined();
        await dev.page.locator(`.reader.on .vocab[data-word="${wordId}"]`).first().click();
        await dev.page.waitForSelector('.gloss.on');
        const row = await dev.page.evaluate(() => {
          const gloss = document.querySelector('.gloss.on') as HTMLElement;
          const rect = gloss.getBoundingClientRect();
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return {
            thm: gloss.querySelector('.thm')?.textContent ?? null,
            def: gloss.querySelector('.def')?.textContent ?? null,
            inside: rect.left >= 0 && rect.top >= 0 && rect.right <= window.innerWidth && rect.bottom <= window.innerHeight,
            top: hit !== null && hit.closest('.gloss') !== null,
          };
        });
        expect(row.thm === (word.translation ?? ''), `${dev.device} ${id} ${wordId}: .thm equals the pack translation`).toBe(true);
        expect(row.def === (word.definition ?? ''), `${dev.device} ${id} ${wordId}: .def equals the definition`).toBe(true);
        expect(row.inside, `${dev.device} ${id} ${wordId}: the gloss lies inside the viewport`).toBe(true);
        expect(row.top, `${dev.device} ${id} ${wordId}: the gloss is on top at its center`).toBe(true);
        await dev.page.locator('.gloss.on .close').click();
        expect(await dev.page.locator('.gloss.on').count(), `${dev.device} ${id} ${wordId}: close hides the gloss`).toBe(0);
      }
    });
  }, 240000);

  it('RF5 with every Thai box shown, nothing overflows sideways', async () => {
    await eachStory(async (dev, id) => {
      expect(await showAllThai(dev.page), `${id}: Thai boxes shown`).toBeGreaterThan(0);
      const view = await viewportOf(dev.page);
      const row = await dev.page.evaluate(() => {
        const over = (el: Element | null): number => (el ? el.scrollWidth - el.clientWidth : 0);
        const boxes = [...document.querySelectorAll('.reader.on .para .th')].map((el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right };
        });
        return {
          reader: over(document.querySelector('.reader.on')),
          page: over(document.querySelector('.reader.on .page')),
          doc: over(document.scrollingElement),
          boxes,
        };
      });
      expect(row.boxes.length, `${id}: shown boxes`).toBeGreaterThan(0);
      expect(row.reader, `${dev.device} ${id}: .reader sideways overflow`).toBeLessThanOrEqual(1);
      expect(row.page, `${dev.device} ${id}: .page sideways overflow`).toBeLessThanOrEqual(1);
      expect(row.doc, `${dev.device} ${id}: document sideways overflow`).toBeLessThanOrEqual(1);
      row.boxes.forEach((box, i) => {
        expect(box.left, `${dev.device} ${id} box ${i}: left edge`).toBeGreaterThanOrEqual(0);
        expect(box.right, `${dev.device} ${id} box ${i}: right edge of ${view.w}px`).toBeLessThanOrEqual(view.w);
      });
    });
  }, 200000);

  it('RF6 every Thai node renders in Mitr with no fallback glyph', async () => {
    const sample = translatedParagraphs(pack(STORIES[0]!))[0]!.text;
    await eachStory(async (dev, id, p) => {
      expect(await showAllThai(dev.page), `${id}: Thai boxes shown`).toBeGreaterThan(0);
      const word = sampleWords(p)!;
      await dev.page.locator(`.reader.on .vocab[data-word="${word.long}"]`).first().click();
      await dev.page.waitForSelector('.gloss.on');
      const probe = await fontProbeControl(dev.page, sample);
      expect(probe.latin.families.length, `${dev.device} ${id}: HX3 control, a Latin node reports a font`).toBeGreaterThan(0);
      expect(probe.thaiControl.mitr_glyphs, `${dev.device} ${id}: HX3 control, a Fredoka-only node reports no Mitr glyph`).toBe(0);
      expect(probe.mitrControl.mitr_glyphs, `${dev.device} ${id}: HX3 control, a Mitr node reports Mitr glyphs`).toBeGreaterThan(0);
      const boxes = await platformFonts(dev.page, '.reader.on .para .th');
      const gloss = await platformFonts(dev.page, '.gloss.on .thm');
      expect(boxes.length, `${id}: Thai boxes probed`).toBeGreaterThan(0);
      expect(gloss.length, `${id}: the gloss meaning probed`).toBe(1);
      let fallback = 0;
      [...boxes, ...gloss].forEach((fonts, i) => {
        const report = fontReport(fonts);
        fallback += report.fallback_glyphs;
        expect(report.mitr_glyphs, `${dev.device} ${id} node ${i}: Mitr glyphs (${JSON.stringify(fonts)})`).toBeGreaterThan(0);
      });
      expect(fallback, `${dev.device} ${id}: fallback_glyphs: ${fallback}`).toBe(0);
    });
  }, 240000);

  it('RF7 no shown Thai line starts with a mark or ends with a leading vowel', async () => {
    const lines: Record<string, number> = { P: 0, L: 0 };
    let nonstarter = 0;
    let stranded = 0;
    await eachStory(async (dev, id) => {
      expect(await showAllThai(dev.page), `${id}: Thai boxes shown`).toBeGreaterThan(0);
      const readings = await readLineBreaks(dev.page, '.reader.on .para .th');
      expect(readings.length, `${dev.device} ${id}: boxes read`).toBeGreaterThan(0);
      for (const reading of readings) {
        expect(reading.items.length, `${dev.device} ${id}: a box has code points`).toBeGreaterThan(0);
        nonstarter += reading.report.break_before_nonstarter;
        stranded += reading.report.leading_vowel_stranded;
        lines[dev.device] = Math.max(lines[dev.device]!, reading.report.lines);
      }
    });
    expect(lines.P, 'control: a phone box wraps to 2 lines or more').toBeGreaterThanOrEqual(2);
    expect(lines.L, 'control: a wide box wraps to 2 lines or more').toBeGreaterThanOrEqual(2);
    expect(nonstarter, `break_before_nonstarter: ${nonstarter}`).toBe(0);
    expect(stranded, `leading_vowel_stranded: ${stranded}`).toBe(0);
  }, 240000);

  it('RF8 every Thai-bearing element keeps a line height of normal or 1.35 times its font size', async () => {
    await eachStory(async (dev, id, p) => {
      expect(await showAllThai(dev.page), `${id}: Thai boxes shown`).toBeGreaterThan(0);
      await dev.page.locator(`.reader.on .vocab[data-word="${sampleWords(p)!.long}"]`).first().click();
      await dev.page.waitForSelector('.gloss.on');
      const selectors = await thaiBearingSelectors(dev.page);
      expect(selectors.length, `${dev.device} ${id}: Thai-bearing elements`).toBeGreaterThan(0);
      for (const selector of selectors) {
        const row = await dev.page.locator(selector).evaluate((el) => {
          const style = getComputedStyle(el);
          return { lineHeight: style.lineHeight, fontSize: parseFloat(style.fontSize), tag: el.tagName.toLowerCase(), cls: el.className };
        });
        const ok = row.lineHeight === 'normal' || parseFloat(row.lineHeight) >= row.fontSize * 1.35;
        expect(ok, `${dev.device} ${id} <${row.tag} class="${row.cls}">: line-height ${row.lineHeight} at ${row.fontSize}px`).toBe(true);
      }
    });
  }, 240000);

  it('RF9 no Thai-bearing element or ancestor clips its content', async () => {
    await eachStory(async (dev, id, p) => {
      expect(await showAllThai(dev.page), `${id}: Thai boxes shown`).toBeGreaterThan(0);
      await dev.page.locator(`.reader.on .vocab[data-word="${sampleWords(p)!.long}"]`).first().click();
      await dev.page.waitForSelector('.gloss.on');
      const selectors = await thaiBearingSelectors(dev.page);
      expect(selectors.length, `${dev.device} ${id}: Thai-bearing elements`).toBeGreaterThan(0);
      const clipped = await dev.page.evaluate((list) => {
        const out: string[] = [];
        for (const selector of list) {
          let node: Element | null = document.querySelector(selector);
          const label = `${node?.tagName.toLowerCase()}.${node?.className}`;
          while (node) {
            const style = getComputedStyle(node);
            const clips = ['hidden', 'clip'].includes(style.overflowY) || ['hidden', 'clip'].includes(style.overflowX);
            if (clips && node.scrollHeight > node.clientHeight + 1) out.push(`${label} clipped by ${node.tagName.toLowerCase()}.${node.className}`);
            if (node.matches('.reader, .gloss')) break;
            node = node.parentElement;
          }
        }
        return out;
      }, selectors);
      expect(clipped, `${dev.device} ${id}: clipped nodes`).toEqual([]);
    });
  }, 240000);

  it('RF10 the reader markup and Thai text are the same without WebGL2', async () => {
    const noStage = await rig.open('P', { webgl2: false });
    try {
      const stories = [data.longestStory, data.shortestStory];
      expect(stories.length, 'two stories').toBe(2);
      const clean = (html: string): string => html.replace(/ src="[^"]*"/g, '').replace(/ data-thai-bearing="[^"]*"/g, '');
      const markup = (dev: Dev): Promise<string> => dev.page.evaluate(() => document.querySelector('.reader.on')!.innerHTML);
      const texts = (dev: Dev): Promise<string[]> => dev.page.evaluate(() => [...document.querySelectorAll('.reader.on .para .th')].map((el) => el.textContent ?? ''));
      for (const id of stories) {
        await openReader(P.page, id);
        await openReader(noStage.page, id);
        const a = clean(await markup(P));
        const b = clean(await markup(noStage));
        expect(a.length, `${id}: the 3D reader markup is not empty`).toBeGreaterThan(0);
        expect(b === a, `${id}: the no-webgl2 markup equals the 3D markup`).toBe(true);
        expect(await showAllThai(P.page), `${id}: 3D Thai boxes`).toBeGreaterThan(0);
        expect(await showAllThai(noStage.page), `${id}: no-webgl2 Thai boxes`).toBeGreaterThan(0);
        const ta = await texts(P);
        const tb = await texts(noStage);
        expect(ta.length, `${id}: Thai texts`).toBeGreaterThan(0);
        expect(tb, `${id}: the same Thai text`).toEqual(ta);
      }
      expect(noStage.errors, 'no-webgl2: page errors').toEqual([]);
    } finally {
      await noStage.close();
    }
  }, 200000);
});

describe('capture (PH, PG, WD) and capture rows (CP1 to CP3)', () => {
  it('CAP the phone and wide reader screenshots are written', async () => {
    const shown = async (dev: Dev, index: number): Promise<void> => {
      const box = dev.page.locator(`.reader.on [data-p="${index}"] .th`);
      if (await box.evaluate((el) => (el as HTMLElement).hidden)) await dev.page.locator(`.reader.on [data-th="${index}"]`).click();
    };
    const fontsOf = async (dev: Dev): Promise<unknown> => (await platformFonts(dev.page, '.reader.on .para .th:not([hidden])')).map((f) => fontReport(f));
    for (const id of STORIES) {
      const p = pack(id);
      const paras = sampleParagraphs(p.paragraphs)!;
      const words = sampleWords(p)!;
      expect(paras.marks, `${id}: a marks paragraph`).not.toBeNull();
      await openReader(P.page, id);
      await shown(P, paras.long);
      await P.page.locator(`.reader.on [data-p="${paras.long}"] .th`).scrollIntoViewIfNeeded();
      await capture.shoot(P.page, `ph-${id}-p-page`, { lang_view: 'th', warning: 'none', fonts: await fontsOf(P) });
      await capture.shoot(P.page, `ph-${id}-p-long`, { lang_view: 'th', warning: 'none', fonts: await fontsOf(P) }, P.page.locator(`.reader.on [data-p="${paras.long}"] .th`));
      await shown(P, paras.marks!);
      await capture.shoot(P.page, `ph-${id}-p-marks`, { lang_view: 'th', warning: 'none', fonts: await fontsOf(P) }, P.page.locator(`.reader.on [data-p="${paras.marks}"] .th`));
      for (const [state, wordId] of [['gloss-long', words.long], ['gloss-marks', words.marks!]] as const) {
        await P.page.locator(`.reader.on .vocab[data-word="${wordId}"]`).first().click();
        await P.page.waitForSelector('.gloss.on');
        await capture.shoot(P.page, `pg-${id}-p-${state}`, { lang_view: 'th', warning: 'none', fonts: await platformFonts(P.page, '.gloss.on .thm') });
        await P.page.locator('.gloss.on .close').click();
      }
    }
    for (const id of [data.longestStory, data.shortestStory]) {
      const p = pack(id);
      const paras = sampleParagraphs(p.paragraphs)!;
      const words = sampleWords(p)!;
      await openReader(L.page, id);
      await shown(L, paras.long);
      await L.page.locator(`.reader.on [data-p="${paras.long}"] .th`).scrollIntoViewIfNeeded();
      await capture.shoot(L.page, `wd-${id}-l-page`, { lang_view: 'th', warning: 'none', fonts: await fontsOf(L) });
      await L.page.locator(`.reader.on .vocab[data-word="${words.long}"]`).first().click();
      await L.page.waitForSelector('.gloss.on');
      await capture.shoot(L.page, `wd-${id}-l-gloss-long`, { lang_view: 'th', warning: 'none', fonts: await platformFonts(L.page, '.gloss.on .thm') });
      await L.page.locator('.gloss.on .close').click();
    }
    expect(capture.items.length, 'captured images').toBe(READ_CASES.length);
  }, 240000);

  it('CP1 every case has a fresh, valid, distinct PNG of the expected size', () => {
    expect(READ_CASES.length, 'the read part has cases').toBeGreaterThan(0);
    expect(captureProblems(capture, READ_CASES)).toEqual([]);
  });

  it('CP2 the manifest lists every image with its fields', () => {
    const path = capture.write();
    expect(path.startsWith(OUT_ROOT), 'the manifest lies under out/thai-p4').toBe(true);
    expect(manifestProblems(path, capture, READ_CASES)).toEqual([]);
  });

  it('CP3 the test wrote no file in the packs or the fixtures', () => {
    expect(treeHash([DEMO_DIR, FIXTURE_DIR])).toBe(treeBefore);
  });
});
