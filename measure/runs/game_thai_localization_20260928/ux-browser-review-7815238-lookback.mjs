// Look-back UX pass (run 12376): real-input flow from the selector to a wrong answer, "Look in the story", the reader over the game,
// back, and continue. Usage: node <file> <P|L> <3D|2D> [forced]. Audit-only; no product file is touched.
import { launch, open, settle, shot, save, log, savedState } from './ux-browser-review-7815238-lib.mjs';

const DEV = process.argv[2] || 'P';
const REN = process.argv[3] || '3D';
const FORCED = process.argv[4] === 'forced';
const STORY = 'mias-balloon-animals';
const LEVEL = 'A0';
const tag = `${DEV}-lb${REN}${FORCED ? '-forced' : ''}`;
const result = { device: DEV, renderer: REN, forced: FORCED, steps: [], errors: [] };
const step = (name, data) => { result.steps.push({ name, ...data }); log(name, JSON.stringify(data).slice(0, 300)); };

const raf2 = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

async function tapPoint(page, css) {
  if (page.viewportSize().width < 700) await page.touchscreen.tap(css.x, css.y);
  else await page.mouse.click(css.x, css.y);
}

/** 2D: read a card target and map it to a CSS point. */
async function readTap(page, kind, id) {
  return page.evaluate(([k, i]) => {
    const w = window;
    const game = w.__apk3d?.game?.();
    const card = game?.card?.();
    const t = card?.targets?.find((x) => x.kind === k && x.id === i) ?? null;
    const canvas = document.querySelector('.game-layer canvas');
    const rect = canvas?.getBoundingClientRect() ?? null;
    const size = game?.size?.() ?? null;
    let css = null; let hit = null;
    if (t && rect && size) {
      css = { x: rect.x + (t.x * rect.width) / size.width, y: rect.y + (t.y * rect.height) / size.height };
      const el = document.elementFromPoint(css.x, css.y);
      hit = el ? `${el.tagName.toLowerCase()}.${el.className || ''}` : null;
    }
    return { awaiting: card?.awaiting ?? null, target: t ? { x: t.x, y: t.y } : null, css, hit, inViewport: css ? css.x >= 0 && css.y >= 0 && css.x <= innerWidth && css.y <= innerHeight : null, canvas: rect ? { w: Math.round(rect.width), h: Math.round(rect.height), y: Math.round(rect.y) } : null, targets: (card?.targets ?? []).map((x) => `${x.kind}:${x.id}`) };
  }, [kind, id]);
}
async function stableTap(page, kind, id) {
  let prev = null; const t0 = Date.now();
  for (;;) {
    const now = await readTap(page, kind, id);
    if (now.target && prev && now.target.x === prev.x && now.target.y === prev.y) return now;
    prev = now.target;
    if (Date.now() - t0 > 8000) return now;
    await raf2(page);
  }
}
async function tapCard(page, kind, id) {
  const t = await stableTap(page, kind, id);
  if (!t.css) throw new Error(`no ${kind}:${id} on the card`);
  await tapPoint(page, t.css);
  await page.waitForTimeout(180);
  return t;
}

async function answer(page, wrong) {
  const key = REN === '3D' ? '__apk3dGame' : '__apk3d';
  const plan = await page.evaluate(([wrongArg, ren]) => {
    const w = window;
    const c = ren === '3D' ? w.__apk3dGame.quest.state.challenge : w.__apk3d.game().state().challenge;
    const story = ren === '3D' ? w.__apk3dGame.story : w.__apk3d.story();
    if (c.kind === 'sentence') {
      const s = story.sentences.find((x) => x.id === c.itemId);
      const used = new Set();
      const ids = s.words.map((word) => { const t = c.tokens.find((k) => k.text === word && !used.has(k.id)); used.add(t.id); return t.id; });
      if (wrongArg) ids.reverse();
      return { kind: 'sentence', ids };
    }
    let right = '';
    if (c.kind === 'word') right = story.vocabulary.find((x) => x.id === c.itemId).translation;
    else if (c.kind === 'fill') right = story.fills.find((f) => f.id === c.itemId).answer.toLowerCase();
    else { const q = story.questions.find((x) => x.id === c.itemId); right = q.options[q.answer]; }
    const opt = c.options.find((o) => (wrongArg ? o.text.toLowerCase() !== right.toLowerCase() : o.text.toLowerCase() === right.toLowerCase()));
    return { kind: c.kind, ids: [opt.id] };
  }, [wrong, REN]);
  if (REN === '3D') {
    if (plan.kind === 'sentence') { for (const id of plan.ids) await page.click(`.card [data-tok="${id}"]`); await page.click('.card [data-check]'); }
    else await page.click(`.card [data-opt="${plan.ids[0]}"]`);
  } else if (plan.kind === 'sentence') { for (const id of plan.ids) await tapCard(page, 'token', id); await tapCard(page, 'check', 'check'); }
  else await tapCard(page, 'option', plan.ids[0]);
  return plan.kind;
}

async function challengeNamesParagraph(page) {
  return page.evaluate((ren) => {
    const w = window;
    const c = ren === '3D' ? w.__apk3dGame.quest.state.challenge : w.__apk3d.game().state().challenge;
    const story = ren === '3D' ? w.__apk3dGame.story : w.__apk3d.story();
    const list = c.kind === 'fill' ? story.fills : c.kind === 'sentence' ? story.sentences : c.kind === 'word' ? story.vocabulary : story.questions;
    const item = list.find((x) => x.id === c.itemId);
    return { kind: c.kind, names: item !== undefined && item.paragraph !== undefined };
  }, REN);
}

async function waitChoice(page) {
  if (REN === '3D') await page.waitForFunction(() => { const c = document.querySelector('.card.on'); return c !== null && c.querySelector('.feedback') === null; }, undefined, { timeout: 45000, polling: 200 });
  else await page.waitForFunction(() => { const w = window.__apk3d.game()?.card().awaiting; return w === 'choice' || w === 'order'; }, undefined, { timeout: 45000, polling: 200 });
  await page.waitForTimeout(400);
}
async function feedbackState(page) {
  if (REN === '3D') return page.evaluate(() => { const c = document.querySelector('.card.on'); if (!c || !c.querySelector('.feedback')) return null; return { look: !!c.querySelector('[data-action="look"]'), go: !!c.querySelector('[data-action="go"]'), bad: !!c.querySelector('.feedback.bad') }; });
  return page.evaluate(() => { const card = window.__apk3d.game()?.card(); if (card?.awaiting !== 'feedback') return null; return { look: card.targets.some((x) => x.kind === 'action' && x.id === 'look'), go: card.targets.some((x) => x.kind === 'action' && x.id === 'go'), bad: true }; });
}

async function run() {
  const browser = await launch();
  let dev;
  try {
    dev = await open(browser, DEV, {
      query: REN === '2D' ? '?qc=1&renderer=phaser' : '?qc=1',
      saved: savedState(STORY, LEVEL),
      seed: REN === '2D' ? 2 : undefined, // the pinned seed of the test rig is for 2D only; in 3D the pin stalls the intro card (probe of this run)
      rewrites: FORCED ? [`index-unreviewed:${STORY}`, `pack-unapproved:${STORY}`] : [],
    });
    const { page } = dev;
    await settle(page);
    // real clicks from the selector to the running game
    await page.locator(`.selector [data-level="${LEVEL}"]`).click().catch(() => {});
    await page.locator(`.selector [data-story="${STORY}"]`).click();
    await page.locator('.selector [data-game="monster-encounters"]:not(.soon)').click();
    await shot(page, `${tag}-01-selector-ready`);
    step('selector-selected', { warnings: await page.locator('.selector .unreviewed:visible').count() });
    await page.locator('.selector [data-read]').click();
    await page.waitForSelector('.reader.on .para');
    await settle(page);
    await shot(page, `${tag}-02-read-reader`);
    await page.click('.reader [data-next]');
    await page.click('[data-start]');
    const want = REN === '3D' ? 'three' : 'phaser';
    await page.waitForFunction((r) => window.__apk3d.renderer() === r, want, { timeout: 120000, polling: 250 });
    await page.waitForSelector(REN === '3D' ? 'canvas.stage:not(.off)' : '.game-layer.on canvas');
    if (REN === '2D') await page.waitForTimeout(6000);
    await settle(page);
    await shot(page, `${tag}-03-game-started`);
    step('game-started', { renderer: await page.evaluate(() => window.__apk3d.renderer()) });

    // 3D only: the HUD book button opens the story over the running game with a real tap (the fast path of the 3D pass)
    if (REN === '3D') {
      await waitChoice(page); // the first choice card is up: the detour starts from a running quest, not from the intro card
      await page.locator('.book[data-story]').click();
      await page.waitForSelector('.reader.on.over-game', { timeout: 10000 });
      await page.waitForSelector('.reader.on .para');
      await settle(page);
      await shot(page, `${tag}-03b-hud-book-reader`);
      step('hud-book-reader', await page.evaluate(() => {
        const r = document.querySelector('.reader.on'); const top = r.querySelector('.top').getBoundingClientRect();
        const mid = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
        const back = r.querySelector('.top [data-back]'); const br = back.getBoundingClientRect(); const bh = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
        const warn = r.querySelector('.unreviewed'); let w = null;
        if (warn) { const wr = warn.getBoundingClientRect(); w = { y: Math.round(wr.y), inViewport: wr.top >= top.bottom && wr.bottom <= innerHeight, fontSize: getComputedStyle(warn).fontSize, fontWeight: getComputedStyle(warn).fontWeight, color: getComputedStyle(warn).color, background: getComputedStyle(warn).backgroundColor, onTop: warn.contains(document.elementFromPoint(wr.left + wr.width / 2, wr.top + wr.height / 2)) }; }
        return { classes: r.className, centerInReader: r.contains(mid), backInReader: r.contains(bh), headerBottom: Math.round(top.bottom), warning: w, title: (r.querySelector('h1') || {}).textContent };
      }));
      await page.locator('.reader.on [data-th]').first().click();
      await settle(page);
      await page.locator('.reader.on .para .th:not([hidden])').first().scrollIntoViewIfNeeded();
      await shot(page, `${tag}-03c-hud-book-thai`);
      step('hud-book-thai', await page.evaluate(() => { const th = document.querySelector('.reader.on .para .th:not([hidden])'); const cs = getComputedStyle(th); return { letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight, overflowX: th.scrollWidth > th.clientWidth + 1, overflowY: th.scrollHeight > th.clientHeight + 1 }; }));
      await page.locator('.reader.on .top [data-back]').click();
      await page.waitForFunction(() => document.querySelector('.reader.on') === null);
      await page.waitForTimeout(600);
      await raf2(page);
      await shot(page, `${tag}-03d-hud-book-after-back`);
      step('hud-book-after-back', await page.evaluate(() => ({ renderer: window.__apk3d.renderer(), route: window.__apk3d.route(), overGame: document.querySelectorAll('.reader.over-game').length, canvas: !!document.querySelector('canvas.stage:not(.off)') })));
    }

    // play: wrong only when the challenge names a paragraph
    let offered = false; let turns = 0; let wrongKind = null;
    const deadline = Date.now() + 150000;
    for (turns = 1; turns <= 120 && !offered && Date.now() < deadline; turns++) {
      const fb = await feedbackState(page);
      if (fb) {
        if (fb.look) { offered = true; break; }
        if (fb.go) { if (REN === '3D') await page.click('[data-action="go"]'); else await tapCard(page, 'action', 'go'); await page.waitForTimeout(1600); }
        else await page.waitForTimeout(700); // an auto-advancing "Great" card: wait for it to leave
        continue;
      }
      await waitChoice(page);
      const c = await challengeNamesParagraph(page);
      log('turn', turns, c.kind, c.names ? 'wrong' : 'right', `${Math.round((Date.now() - (deadline - 150000)) / 1000)}s`);
      const kind = await answer(page, c.names);
      if (!c.names) { await page.waitForTimeout(1200); continue; }
      wrongKind = kind;
      await page.waitForTimeout(500);
      if (REN === '3D') await page.waitForSelector('.feedback.bad', { timeout: 15000 }).catch(() => {});
      else await page.waitForFunction(() => window.__apk3d.game().card().awaiting === 'feedback', undefined, { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(400);
      const fb2 = await feedbackState(page);
      if (fb2 && fb2.look) { offered = true; break; }
      if (fb2 && fb2.go) { if (REN === '3D') await page.click('[data-action="go"]'); else await tapCard(page, 'action', 'go'); await page.waitForTimeout(1600); }
    }
    step('wrong-answer-loop', { offered, turns, wrongKind });
    if (!offered) throw new Error('feedback card never offered Look in the story');
    await settle(page);
    await shot(page, `${tag}-04-feedback-card`);
    if (REN === '3D') {
      result.feedbackCard = await page.evaluate(() => { const c = document.querySelector('.card.on'); const r = c.getBoundingClientRect(); const look = c.querySelector('[data-action="look"]').getBoundingClientRect(); const go = c.querySelector('[data-action="go"]').getBoundingClientRect(); return { card: { y: Math.round(r.y), h: Math.round(r.height), bottom: Math.round(r.bottom) }, look: { w: Math.round(look.width), h: Math.round(look.height), bottom: Math.round(look.bottom) }, go: { w: Math.round(go.width), h: Math.round(go.height) }, viewportH: innerHeight, lookInView: look.bottom <= innerHeight && look.top >= 0, text: c.textContent.trim().slice(0, 140) }; });
    } else {
      result.feedbackCard = await readTap(page, 'action', 'look');
    }
    step('feedback-card', result.feedbackCard);

    // keyboard reachability of the look action in 3D (DOM buttons)
    if (REN === '3D') {
      await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
      const stops = [];
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Tab');
        stops.push(await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return 'body'; return `${e.tagName.toLowerCase()}.${(e.className || '').toString().split(' ')[0]}[${(e.dataset && (e.dataset.action || e.dataset.opt || e.dataset.tok)) || (e.textContent || '').trim().slice(0, 18)}] fv=${e.matches(':focus-visible')} out=${getComputedStyle(e).outlineStyle}`; }));
      }
      step('feedback-tab-stops-3D', { stops });
      await shot(page, `${tag}-04b-feedback-focus`);
    }

    // tap Look in the story
    if (REN === '3D') await page.click('[data-action="look"]');
    else { const t = await stableTap(page, 'action', 'look'); step('2d-look-target', t); await tapPoint(page, t.css); }
    const opened = await page.waitForSelector('.reader.on.over-game', { timeout: 10000 }).then(() => true, () => false);
    step('look-tapped', { opened });
    if (!opened) throw new Error('reader did not open after the look tap');
    await page.waitForSelector('.reader.on .para');
    await settle(page);
    await shot(page, `${tag}-05-lookback-reader`);
    const geo = await page.evaluate(() => {
      const r = document.querySelector('.reader.on'); const top = r.querySelector('.top').getBoundingClientRect();
      const mid = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      const back = r.querySelector('.top [data-back]'); const br = back.getBoundingClientRect(); const bh = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
      const flash = r.querySelector('.para.flash');
      const warn = r.querySelector('.unreviewed');
      let w = null;
      if (warn) { const wr = warn.getBoundingClientRect(); w = { y: Math.round(wr.y), bottom: Math.round(wr.bottom), inViewport: wr.top >= top.bottom && wr.bottom <= innerHeight, fontSize: getComputedStyle(warn).fontSize }; }
      const p = flash || r.querySelector('.para'); const pr = p.getBoundingClientRect();
      return { centerInReader: r.contains(mid), backInReader: r.contains(bh), headerBottom: Math.round(top.bottom), flashedPara: flash ? flash.dataset.p : null, paraTop: Math.round(pr.top), paraBelowHeader: pr.top >= top.bottom - 1 && pr.top < innerHeight, warning: w, hint: (r.querySelector('.hint') || {}).textContent, scrollTop: Math.round(r.scrollTop), backSize: { w: Math.round(br.width), h: Math.round(br.height) } };
    });
    step('lookback-geometry', geo);
    if (FORCED) {
      // the look-back reader opens at the paragraph (D9); show the top of the page with the warning, as a student would after scrolling up
      await page.evaluate(() => { document.querySelector('.reader.on').scrollTop = 0; });
      await settle(page);
      await shot(page, `${tag}-05b-lookback-warning-top`);
      step('lookback-warning-at-top', await page.evaluate(() => {
        const r = document.querySelector('.reader.on'); const warn = r.querySelector('.unreviewed'); const top = r.querySelector('.top').getBoundingClientRect(); const wr = warn.getBoundingClientRect(); const cs = getComputedStyle(warn);
        const hit = document.elementFromPoint(wr.left + wr.width / 2, wr.top + wr.height / 2);
        return { fontSize: cs.fontSize, fontWeight: cs.fontWeight, color: cs.color, background: cs.backgroundColor, rect: { y: Math.round(wr.y), h: Math.round(wr.height), w: Math.round(wr.width) }, belowHeader: wr.top >= top.bottom, inViewport: wr.bottom <= innerHeight, onTop: warn.contains(hit), text: warn.textContent.trim().slice(0, 70) };
      }));
    }
    // Thai box + gloss in look-back
    const thaiBtn = page.locator('.reader.on [data-th]').first();
    const para = await thaiBtn.getAttribute('data-th');
    await thaiBtn.scrollIntoViewIfNeeded();
    await thaiBtn.click();
    await settle(page);
    await page.locator(`.reader.on .para[data-p="${para}"]`).scrollIntoViewIfNeeded();
    await shot(page, `${tag}-06-lookback-thai`);
    const vocab = page.locator('.reader.on .vocab').first();
    await vocab.scrollIntoViewIfNeeded();
    await vocab.click();
    await page.waitForSelector('.gloss.on');
    await settle(page);
    await shot(page, `${tag}-07-lookback-gloss`);
    step('gloss-above-reader', await page.evaluate(() => { const g = document.querySelector('.gloss.on'); const r = g.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { above: g.contains(hit), insideViewport: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; }));
    await page.locator('.gloss.on .close').click();
    // keyboard in look-back: Tab stops from the top
    await page.evaluate(() => { document.querySelector('.reader.on').scrollTop = 0; document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
    const rstops = [];
    for (let i = 0; i < 5; i++) { await page.keyboard.press('Tab'); rstops.push(await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return 'body'; const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()}.${(e.className || '').toString().split(' ')[0]}[${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 16)}] inReader=${!!e.closest('.reader.on')} fv=${e.matches(':focus-visible')} inView=${r.bottom > 0 && r.top < innerHeight}`; })); }
    step('lookback-tab-stops', { stops: rstops });

    // back
    await page.locator('.reader.on .top [data-back]').click();
    await page.waitForFunction(() => document.querySelector('.reader.on') === null);
    await page.waitForTimeout(600);
    await raf2(page);
    await shot(page, `${tag}-08-after-back`);
    const after = await page.evaluate(() => ({ renderer: window.__apk3d.renderer(), route: window.__apk3d.route(), overGame: document.querySelectorAll('.reader.over-game').length, errorDiagnostics: window.__apk3d.diagnostics.filter((d) => d.level === 'error').length }));
    step('after-back', after);
    const fb3 = await feedbackState(page);
    step('feedback-after-back', fb3 || { none: true });

    // continue: take "go" and wait for the next choice card
    if (fb3 && fb3.go) {
      if (REN === '3D') await page.click('[data-action="go"]'); else await tapCard(page, 'action', 'go');
      await page.waitForTimeout(1800);
      await waitChoice(page);
      await settle(page);
      await shot(page, `${tag}-09-continued`);
      step('continued', { nextCardShown: true });
    } else if (fb3 && fb3.look) {
      // the card still offers Look; the go action must be reachable too
      step('go-missing-after-back', { fb3 });
    }
    result.errors.push(...dev.errors, ...dev.consoleErrors);
    result.aborted = dev.aborted;
  } catch (e) {
    result.fatal = String(e && e.stack || e).slice(0, 800);
    if (dev) { try { await shot(dev.page, `${tag}-ZZ-failure`); } catch {} }
    console.error(e);
  } finally {
    await browser.close();
    save(`lookback-${tag}`, result);
  }
}
run();
