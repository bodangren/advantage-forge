// Static UX pass (run 12376): selector, reader, Thai boxes, gloss, warning. Audit-only; no product file is touched.
import { launch, open, settle, shot, aria, save, log, savedState } from './ux-browser-review-7815238-lib.mjs';

const DEV = process.argv[2] || 'P';
const STORIES = [
  { id: 'lilys-toy-box', level: 'Pre-A1' },
  { id: 'mias-balloon-animals', level: 'A0' },
  { id: 'mia-is-a-big-bear', level: 'A0' },
  { id: 'aunt-anna-and-the-band', level: 'A1' },
];
const result = { device: DEV, selector: {}, readers: {}, warnings: {}, keyboard: {}, errors: [] };

const lum = (rgb) => {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
};

/** In-page probe: geometry, contrast and sizes of the visible interactive parts under a root. */
async function pageProbe(page, rootSel) {
  return page.evaluate((root) => {
    const rootEl = document.querySelector(root);
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0.5) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const L = (c) => 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
    const small = [];
    const controls = [...rootEl.querySelectorAll('button, [role=button], a, input, select')].filter(vis);
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30);
      const name = `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]}[${label}]`;
      if (Math.min(r.width, r.height) < 44) small.push({ name, w: Math.round(r.width), h: Math.round(r.height) });
    }
    const unnamed = controls.filter((el) => !((el.getAttribute('aria-label') || el.textContent || '').trim())).map((el) => `${el.tagName}.${el.className}`);
    const doc = document.documentElement;
    return {
      viewport: { w: innerWidth, h: innerHeight },
      pageOverflowX: doc.scrollWidth > innerWidth,
      rootOverflowX: rootEl.scrollWidth > rootEl.clientWidth,
      controls: controls.length,
      under44: small,
      unnamed,
      ratioOf: undefined,
    };
  }, rootSel);
}

async function textStyle(page, sel) {
  return page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const cs = getComputedStyle(el);
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const bgOf = (n) => { for (; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0.5) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const Lm = (c) => 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    const fg = parse(cs.color); const bg = bgOf(el);
    const r = el.getBoundingClientRect();
    return {
      fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontFamily: cs.fontFamily.slice(0, 60), lineHeight: cs.lineHeight, letterSpacing: cs.letterSpacing,
      color: cs.color, background: cs.backgroundColor, border: cs.border, display: cs.display,
      contrast: Math.round(((Math.max(Lm(fg), Lm(bg)) + 0.05) / (Math.min(Lm(fg), Lm(bg)) + 0.05)) * 100) / 100,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) },
      text: (el.textContent || '').trim().slice(0, 80),
    };
  }, sel);
}

/** Tab walk: record each focus stop with its focus-ring state. */
async function tabWalk(page, scopeSel, maxStops) {
  const stops = [];
  await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); window.scrollTo(0, 0); });
  for (let i = 0; i < maxStops; i++) {
    await page.keyboard.press('Tab');
    const s = await page.evaluate((scope) => {
      const el = document.activeElement;
      if (!el || el === document.body) return { none: true };
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const inScope = !!el.closest(scope);
      return {
        tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 40), data: Object.keys(el.dataset || {}).join(','),
        label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 28),
        outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, boxShadow: cs.boxShadow.slice(0, 40),
        focusVisible: el.matches(':focus-visible'),
        inViewport: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 0,
        inScope,
      };
    }, scopeSel);
    stops.push(s);
  }
  return stops;
}

async function selectStory(page, story, level) {
  const chip = page.locator(`.selector [data-level="${level}"]`);
  if (!(await chip.evaluate((el) => el.classList.contains('on')))) await chip.click();
  await page.locator(`.selector [data-story="${story}"]`).click();
  await page.locator('.selector [data-game="monster-encounters"]:not(.soon)').click();
}

async function readerMetrics(page) {
  return page.evaluate(() => {
    const reader = document.querySelector('.reader.on');
    const boxes = [...reader.querySelectorAll('.para .th')];
    const out = [];
    for (const box of boxes) {
      const wasHidden = box.hidden;
      box.hidden = false;
      const cs = getComputedStyle(box);
      const r = box.getBoundingClientRect();
      const page = reader.querySelector('.page').getBoundingClientRect();
      // lines: group client rects of the text range by top
      const range = document.createRange();
      range.selectNodeContents(box);
      const tops = new Set([...range.getClientRects()].map((q) => Math.round(q.top)));
      const lines = tops.size;
      const o = {
        p: box.parentElement.dataset.p,
        fontSize: cs.fontSize, letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight,
        lines, height: Math.round(r.height), width: Math.round(r.width),
        overflowX: box.scrollWidth > box.clientWidth + 1, overflowY: box.scrollHeight > box.clientHeight + 1,
        insidePage: r.left >= page.left - 0.5 && r.right <= page.right + 0.5,
        chars: box.textContent.length,
      };
      // comparison with the previous rules: line-height 1.6 and no letter spacing
      const sv = { ls: box.style.letterSpacing, lh: box.style.lineHeight };
      box.style.letterSpacing = 'normal'; box.style.lineHeight = '1.6';
      const r2 = box.getBoundingClientRect();
      const range2 = document.createRange(); range2.selectNodeContents(box);
      o.old = { height: Math.round(r2.height), lines: new Set([...range2.getClientRects()].map((q) => Math.round(q.top))).size };
      box.style.letterSpacing = sv.ls; box.style.lineHeight = sv.lh;
      box.hidden = wasHidden;
      out.push(o);
    }
    return out;
  });
}

async function run() {
  const browser = await launch();
  try {
    // ---------- 1. selector, demo mode, no warning expected
    {
      const dev = await open(browser, DEV, { saved: savedState('aunt-anna-and-the-band', 'A1') });
      const { page } = dev;
      await settle(page);
      await shot(page, `${DEV}-selector-demo-A1`);
      await shot(page, `${DEV}-selector-demo-A1-full`, { fullPage: true });
      result.selector.demo = { probe: await pageProbe(page, '.selector'), warnings: await page.locator('.selector .unreviewed:visible').count(), cards: await page.locator('.selector .story-card').count() };
      result.selector.aria = (await aria(page, `${DEV}-selector-demo`, '.selector')).path;
      // keyboard walk through the selector
      result.keyboard.selector = await tabWalk(page, '.selector', 14);
      await shot(page, `${DEV}-selector-focus-after-14-tabs`);
      result.errors.push(...dev.errors, ...dev.consoleErrors);
      await dev.ctx.close();
    }

    // ---------- 2. readers, one per story, with the Thai boxes shown
    for (const s of STORIES) {
      const dev = await open(browser, DEV, { saved: savedState(s.id, s.level) });
      const { page } = dev;
      await settle(page);
      await selectStory(page, s.id, s.level);
      await page.locator('.selector [data-read]').click();
      await page.waitForSelector('.reader.on .para');
      await settle(page);
      await shot(page, `${DEV}-reader-${s.id}-top`);
      const entry = { warningCount: await page.locator('.reader.on .unreviewed:visible').count() };
      entry.probe = await pageProbe(page, '.reader');
      // open the first Thai box with a real click, then all
      const firstBtn = page.locator('.reader.on [data-th]').first();
      const btnBox = await firstBtn.boundingBox();
      entry.firstThaiButton = btnBox && { w: Math.round(btnBox.width), h: Math.round(btnBox.height) };
      await firstBtn.scrollIntoViewIfNeeded();
      await firstBtn.click();
      await page.waitForTimeout(150);
      const th0 = page.locator('.reader.on .para[data-p="0"] .th');
      entry.firstThaiShown = !(await th0.evaluate((el) => el.hidden));
      await settle(page);
      await shot(page, `${DEV}-reader-${s.id}-thai0`, { clip: undefined });
      // crop of the first paragraph (picture, English text, Thai box, buttons)
      await page.locator('.reader.on .para[data-p="0"]').screenshot({ path: `/home/daniebo/.cache/opencode-scratch/ux-p4/${DEV}-reader-${s.id}-para0.png` });
      // toggle by keyboard: focus button, Enter hides, Space shows
      await firstBtn.focus();
      await page.keyboard.press('Enter');
      const afterEnter = await th0.evaluate((el) => el.hidden);
      await page.keyboard.press('Space');
      const afterSpace = await th0.evaluate((el) => el.hidden);
      entry.keyboardToggle = { afterEnterHidden: afterEnter, afterSpaceHidden: afterSpace };
      entry.thaiButtonAria = await firstBtn.evaluate((el) => ({ pressed: el.getAttribute('aria-pressed'), expanded: el.getAttribute('aria-expanded') }));
      // show every Thai box
      for (const b of await page.locator('.reader.on [data-th]').all()) { await b.scrollIntoViewIfNeeded(); const i = await b.getAttribute('data-th'); const hid = await page.locator(`.reader.on .para[data-p="${i}"] .th`).evaluate((el) => el.hidden); if (hid) await b.click(); }
      entry.thai = await readerMetrics(page);
      // full reader page picture (scroll container is .reader)
      await page.evaluate(() => { document.querySelector('.reader.on').scrollTop = 0; });
      await settle(page);
      // the gloss: pick the vocab word in a paragraph that has a Thai box shown
      const vocab = page.locator('.reader.on .vocab').first();
      await vocab.scrollIntoViewIfNeeded();
      await vocab.click();
      await page.waitForSelector('.gloss.on');
      await settle(page);
      await shot(page, `${DEV}-reader-${s.id}-gloss`);
      entry.gloss = await page.evaluate(() => {
        const g = document.querySelector('.gloss.on'); const r = g.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const close = g.querySelector('.close').getBoundingClientRect();
        return { rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, insideViewport: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top >= 0, aboveReader: hit !== null && g.contains(hit), closeSize: { w: Math.round(close.width), h: Math.round(close.height) } };
      });
      entry.glossThm = await textStyle(page, '.gloss.on .thm');
      // keyboard: does Escape close the gloss? is the close button reachable by Tab?
      await page.keyboard.press('Escape');
      entry.glossClosedByEscape = (await page.locator('.gloss.on').count()) === 0;
      if (!entry.glossClosedByEscape) { await page.locator('.gloss.on .close').click(); }
      entry.glossClosedByCloseClick = (await page.locator('.gloss.on').count()) === 0;
      result.readers[s.id] = entry;
      result.errors.push(...dev.errors, ...dev.consoleErrors);
      if (s.id === 'aunt-anna-and-the-band') {
        result.keyboard.reader = await tabWalk(page, '.reader', 12);
        await shot(page, `${DEV}-reader-${s.id}-focus`);
        result.selector.readerAria = (await aria(page, `${DEV}-reader-${s.id}`, '.reader.on')).path;
      }
      await dev.ctx.close();
    }

    // ---------- 3. warning in the selector (fixtures: A0 one, A1 two) and in the reader
    for (const lvl of ['A0', 'A1']) {
      const dev = await open(browser, DEV, { query: '?qc=1&stories=fixtures', saved: savedState('pip-the-curious-puppy-feels', lvl) });
      const { page } = dev;
      await settle(page);
      const chip = page.locator(`.selector [data-level="${lvl}"]`);
      if (!(await chip.evaluate((el) => el.classList.contains('on')))) await chip.click();
      await settle(page);
      await shot(page, `${DEV}-warn-selector-${lvl}`);
      await shot(page, `${DEV}-warn-selector-${lvl}-full`, { fullPage: true });
      const w = await page.evaluate(() => [...document.querySelectorAll('.selector .unreviewed')].map((el) => {
        const card = el.closest('.story-card'); const r = el.getBoundingClientRect(); const c = card.getBoundingClientRect(); const cs = getComputedStyle(el);
        const pill = card.querySelector('.pill'); const pc = getComputedStyle(pill);
        return { card: card.dataset.story, fontSize: cs.fontSize, fontWeight: cs.fontWeight, color: cs.color, background: cs.backgroundColor, border: cs.border, insideCard: r.left >= c.left && r.right <= c.right && r.top >= c.top && r.bottom <= c.bottom, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, pillFont: pc.fontSize, pillBg: pc.backgroundColor, inViewport: r.bottom > 0 && r.top < innerHeight, text: el.textContent.trim().slice(0, 60) };
      }));
      result.warnings[`selector-${lvl}`] = w;
      result.warnings[`selector-${lvl}-probe`] = await pageProbe(page, '.selector');
      for (const el of await page.locator('.selector .story-card:has(.unreviewed)').all()) {
        const id = await el.getAttribute('data-story');
        await el.scrollIntoViewIfNeeded();
        await el.screenshot({ path: `/home/daniebo/.cache/opencode-scratch/ux-p4/${DEV}-warn-card-${id}.png` });
      }
      // open an unreviewed story's reader
      const firstId = w[0] && w[0].card;
      if (firstId) {
        await page.locator(`.selector [data-story="${firstId}"]`).click();
        await page.locator('.selector [data-game="monster-encounters"]:not(.soon)').click();
        await page.locator('.selector [data-read]').click();
        await page.waitForSelector('.reader.on .para');
        await settle(page);
        await shot(page, `${DEV}-warn-reader-${firstId}`);
        result.warnings[`reader-${firstId}`] = {
          warning: await textStyle(page, '.reader.on .unreviewed'),
          hint: await textStyle(page, '.reader.on .hint'),
          pill: await textStyle(page, '.reader.on .top .pill'),
          top: await textStyle(page, '.reader.on .top'),
          firstPara: await textStyle(page, '.reader.on .para'),
          probe: await pageProbe(page, '.reader'),
          warnCount: await page.locator('.reader.on .unreviewed:visible').count(),
          role: await page.locator('.reader.on .unreviewed').first().getAttribute('role'),
        };
        // a11y snapshot of the reader header with the warning
        result.warnings.readerAria = (await aria(page, `${DEV}-warn-reader-${firstId}`, '.reader.on')).path;
      }
      result.errors.push(...dev.errors, ...dev.consoleErrors);
      await dev.ctx.close();
    }

    // ---------- 4. forced unreviewed on a shipped story: selector + reader warning with Thai box
    {
      const dev = await open(browser, DEV, { saved: savedState('aunt-anna-and-the-band', 'A1'), rewrites: ['index-unreviewed:aunt-anna-and-the-band', 'pack-unapproved:aunt-anna-and-the-band'] });
      const { page } = dev;
      await settle(page);
      await shot(page, `${DEV}-forced-selector-A1`);
      result.warnings.forcedSelectorCount = await page.locator('.selector .unreviewed:visible').count();
      await selectStory(page, 'aunt-anna-and-the-band', 'A1');
      await page.locator('.selector [data-read]').click();
      await page.waitForSelector('.reader.on .para');
      await settle(page);
      await shot(page, `${DEV}-forced-reader-top`);
      await page.locator('.reader.on [data-th]').first().click();
      await settle(page);
      await shot(page, `${DEV}-forced-reader-thai`);
      result.warnings.forcedReader = { warning: await textStyle(page, '.reader.on .unreviewed'), count: await page.locator('.reader.on .unreviewed:visible').count() };
      result.errors.push(...dev.errors, ...dev.consoleErrors);
      await dev.ctx.close();
    }
  } finally {
    await browser.close();
  }
  save(`static-${DEV}`, result);
  log(JSON.stringify(result, null, 1).slice(0, 200));
  log('saved', `static-${DEV}.json`);
}

run().catch((e) => { result.fatal = String(e && e.stack || e); save(`static-${DEV}`, result); console.error(e); process.exit(1); });
