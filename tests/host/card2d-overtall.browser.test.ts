/**
 * Card2D over-tall card: the Red rows of file 1 (track game_card2d_overtall_card_20261219, Phase 1).
 *
 * The defect: after Check resolves, a tap on Clear runs the `arrange()` redraw while the feedback is
 * open. The redraw sets `this.y` back to the tray and `fit()` moves the card to that shorter content.
 * The feedback text and the action row keep their old positions, so the action row lands below the
 * 480x960 phone canvas and a real tap cannot reach it. A second part: a card whose content is taller
 * than the canvas is pinned at top 8, so its bottom lies below the canvas.
 *
 * Rows of this file (strategy section 6.1):
 *   A-P, A-Q, D-L   Row a: the tallest card, Clear, then one token, on DEVICES.P, PHONE_780, DEVICES.L.
 *   C-P, C-L        Row c: a synthetic card whose height is H + 1 (H is the game height).
 *   K-P             Control row: a default card that fits and never redraws keeps its geometry.
 *   V4-P            Second generation: Look, a second buttons(), then Clear, a token, and Clear again.
 *   B-1 to B-3      Row b: the live look-back flow with fixed seeds 1 to 3 (seeds 4 to 8: the sweep file).
 *
 * The injected rows put content on the live Card2D with its public methods, so the game's own ask()
 * stays pending. They assert reachability only. Row b alone asserts the game-level results (the reader
 * opens, Continue ends the card). Every tap is a real pointer tap. No Thai text and no seed pin.
 */
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright';
import {
  DEMO_DIR,
  baseLevel,
  closeLookBack,
  loadCheckedIndex,
  lookTapFailure,
  savedState,
  startGame,
  startRig,
  tapLookUntilReader,
  wrongUntilLookBack,
  type Dev,
  type Rig,
} from './thai-shots.js';

const STORY = 'aunt-anna-and-the-band';
const LEVEL = baseLevel(loadCheckedIndex(DEMO_DIR).find((row) => row.id === STORY)!.level);
const B_STORY = 'mias-balloon-animals';
const B_LEVEL = baseLevel(loadCheckedIndex(DEMO_DIR).find((row) => row.id === B_STORY)!.level);
const QUERY = '?qc=1&renderer=phaser';
const CARD2D_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/view2d/card2d.ts')}`;
/** The seeds of Row b in this file. The sweep file holds seeds 4 to 8 (the split follows the run time of each file). */
const SEEDS = [1, 2, 3];
/** GAP of `card2d.ts`: the space between the feedback box and the action row, in game px. */
const GAP = 8;
const LOOK_LABEL = '📖 Look in the story';
const GO_LABEL = 'Continue';

const round2 = (n: number): number => Math.round(n * 100) / 100;
/** The control card, pinned at the base HEAD: the box top and the target list (kind, id, x, y). */
const CONTROL: { boxTop: number; targets: { kind: string; id: string; x: number; y: number }[] } = {
  boxTop: 637,
  targets: [
    { kind: 'option', id: 'o1', x: 130, y: 768 },
    { kind: 'option', id: 'o2', x: 350, y: 768 },
    { kind: 'option', id: 'o3', x: 130, y: 818 },
    { kind: 'action', id: 'look', x: 130, y: 915 },
    { kind: 'action', id: 'go', x: 350, y: 915 },
  ],
};

/** The phone with a 390x780 viewport (not a DEVICES entry; the adversarial file copies it). */
const PHONE_780 = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

// ---------------------------------------------------------------- the page side

/**
 * Runs in the page. It holds the tools of the rows: the recorder of the drawn papers, the content
 * injection through the public methods of the live card, and the readers of the layout and of a target.
 * The code is a string, so vitest never rewrites it.
 */
const PAGE_API = `(() => {
  const w = window;
  const co = (w.__co = {});
  co.cur = null;
  co.arrangeDone = false;
  // The recorder: the last fillRoundedRect call of each Graphics object, and whether it was stroked.
  co.install = (card) => {
    if (co.installed) return;
    const g = card.scene.add.graphics();
    const proto = Object.getPrototypeOf(g);
    g.destroy();
    co.installed = true;
    const fill = proto.fillRoundedRect;
    proto.fillRoundedRect = function (x, y, width, height, radius) {
      this.__rr = { x: x, y: y, w: width, h: height };
      return fill.call(this, x, y, width, height, radius);
    };
    const stroke = proto.strokeRoundedRect;
    proto.strokeRoundedRect = function () {
      this.__stroked = true;
      return stroke.apply(this, arguments);
    };
    const clear = proto.clear;
    proto.clear = function () {
      this.__rr = null;
      this.__stroked = false;
      return clear.call(this);
    };
  };
  co.track = (promise) => {
    const rec = { value: undefined, settled: false };
    co.cur = rec;
    Promise.resolve(promise).then((v) => { rec.value = v; rec.settled = true; });
    return rec;
  };
  co.begin = (words, spacer, pillText, askText) => {
    const card = w.__card2dLive;
    card.begin();
    card.pill(pillText, 0x7a5af8, '');
    if (spacer) card.line(' ', spacer);
    card.line(askText, 15, '#6a5a8a', { bold: false });
    const tokens = words.map((text, i) => ({ id: 't' + (i + 1), text: text }));
    co.arrangeDone = false;
    card.arrange(tokens, { empty: 'Tap the words in order', clear: 'Clear', check: 'Check \\u2713' }).then(() => { co.arrangeDone = true; });
    return tokens;
  };
  co.actions = (look, go) => [{ id: 'look', label: look, soft: true }, { id: 'go', label: go }];
  co.feedback = (markup, look, go) => co.track(w.__card2dLive.feedback(false, markup, co.actions(look, go)));
  co.buttons = (look, go) => co.track(w.__card2dLive.buttons(co.actions(look, go)));
  co.spacerAdd = (sizes) => {
    const card = w.__card2dLive;
    const out = {};
    for (const s of sizes) {
      card.begin();
      const before = card.y;
      card.line(' ', s);
      out[s] = card.y - before;
    }
    return out;
  };
  co.texts = () => {
    const out = [];
    const walk = (list) => {
      for (const o of list) {
        if (o.type === 'Text') out.push({ text: o.text, size: o.style.fontSize });
        else if (o.list) walk(o.list);
      }
    };
    walk(w.__card2dLive.box.list);
    return out;
  };
  co.layout = () => {
    const card = w.__card2dLive;
    const box = card.box;
    const bg = card.bg;
    const rr = (o) => (o && o.__rr ? { x: o.__rr.x, y: o.__rr.y, w: o.__rr.w, h: o.__rr.h } : null);
    const cardW = card.width;
    const papers = box.list
      .filter((o) => o.type === 'Graphics' && o !== bg && o.__rr && !o.__stroked && Math.abs(o.__rr.x - 10) < 0.01 && Math.abs(o.__rr.w - (cardW - 20)) < 0.01)
      .map(rr);
    const chipHeight = (t) => {
      const c = box.list.find((o) => o.type === 'Container' && o.x === t.x && o.y === t.y);
      return c ? c.height : null;
    };
    const local = card.local.map((t) => ({ kind: t.kind, id: t.id, x: t.x, y: t.y, chipHeight: t.kind === 'action' ? chipHeight(t) : null }));
    const targets = card.targets.map((t) => ({ kind: t.kind, id: t.id, x: t.x, y: t.y }));
    return { box: { x: box.x, y: box.y }, y: card.y, cardW: cardW, bgRect: rr(bg), papers: papers, local: local, targets: targets, answerLayers: document.querySelectorAll('.apk2d-answers').length };
  };
  co.control = (look, go) => {
    const card = w.__card2dLive;
    card.begin();
    card.pill('Your turn', 0x7a5af8, '');
    card.line('Which word goes in the gap?', 15, '#6a5a8a', { bold: false });
    card.line('The cat ___ on the mat.', 20);
    card.choose([{ id: 'o1', text: 'sat' }, { id: 'o2', text: 'ran' }, { id: 'o3', text: 'ate' }]);
    co.track(card.feedback(false, 'Not quite. The answer is <b>sat</b>', co.actions(look, go)));
  };
  return true;
})()`;

/** Patches Card2D.begin once so the live card is reachable, and installs the paper recorder. */
const CAPTURE = `(async () => {
  const mod = await import(${JSON.stringify(CARD2D_URL)});
  const proto = mod.Card2D.prototype;
  if (!proto.__coPatched) {
    proto.__coPatched = true;
    const original = proto.begin;
    proto.begin = function (...args) {
      window.__card2dLive = this;
      const result = original.apply(this, args);
      window.__co.install(this);
      return result;
    };
  }
  return true;
})()`;

// ---------------------------------------------------------------- the node side

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Reach {
  id: string;
  found: boolean;
  game: { x: number; y: number } | null;
  css: { x: number; y: number } | null;
  rect: Rect | null;
  viewport: { width: number; height: number };
  size: { width: number; height: number } | null;
  hit: { tag: string; cls: string; isCanvas: boolean; inCanvas: boolean } | null;
}
interface LayoutTarget {
  kind: string;
  id: string;
  x: number;
  y: number;
}
interface Layout {
  box: { x: number; y: number };
  y: number;
  cardW: number;
  bgRect: { x: number; y: number; w: number; h: number } | null;
  papers: { x: number; y: number; w: number; h: number }[];
  local: (LayoutTarget & { chipHeight: number | null })[];
  targets: LayoutTarget[];
  answerLayers: number;
}
interface Sentence {
  text: string;
  words: string[];
}
interface Session {
  dev: Dev;
  page: Page;
  device: string;
  H: number;
  W: number;
  sentence: Sentence;
  awaiting0: string;
}

const record = (row: string, data: Record<string, unknown>): void => {
  console.log(`[card2d-overtall] ${row} ${JSON.stringify(data)}`);
};

// The four tap helpers are copied from tests/host/thai-shots.ts (private there; Red does not edit that file).

interface TapReading {
  awaiting: string | null;
  target: { x: number; y: number } | null;
  css: { x: number; y: number } | null;
}

/** Reads a card target of the 2D canvas: the game point and the CSS point. */
async function readTap(page: Page, kind: string, id: string): Promise<TapReading> {
  return page.evaluate(
    ([k, i]) => {
      const w = window as any;
      const game = w.__apk3d?.game?.();
      const card = game?.card?.();
      const t = card?.targets?.find((x: any) => x.kind === k && x.id === i) ?? null;
      const canvas = document.querySelector('.game-layer canvas') as HTMLCanvasElement | null;
      const rect = canvas?.getBoundingClientRect() ?? null;
      const size = game?.size?.() ?? null;
      let css: { x: number; y: number } | null = null;
      if (t && rect && size) css = { x: rect.x + (t.x * rect.width) / size.width, y: rect.y + (t.y * rect.height) / size.height };
      return { awaiting: card?.awaiting ?? null, target: t ? { x: t.x, y: t.y } : null, css };
    },
    [kind, id],
  );
}

/** The target reading after two animation frames report the same target point. */
async function stableTap(page: Page, kind: string, id: string, timeoutMs = 8000): Promise<TapReading> {
  const start = Date.now();
  let prev: { x: number; y: number } | null = null;
  for (;;) {
    const now = await readTap(page, kind, id);
    if (now.target && prev && now.target.x === prev.x && now.target.y === prev.y) return now;
    prev = now.target;
    if (Date.now() - start > timeoutMs) return now;
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  }
}

/** Taps a CSS point with real input: a finger on a phone, the mouse on a wide screen. */
async function tapPoint(page: Page, css: { x: number; y: number }): Promise<void> {
  if (page.viewportSize()!.width < 700) await page.touchscreen.tap(css.x, css.y);
  else await page.mouse.click(css.x, css.y);
}

/** Taps the card target of a kind and id on the 2D canvas, at its stable centre. */
async function tapCard(page: Page, kind: string, id: string): Promise<void> {
  const t = await stableTap(page, kind, id);
  if (!t.target || !t.css) throw new Error(`No ${kind} ${id} on the card`);
  await tapPoint(page, t.css);
  await page.waitForTimeout(160);
}

/** A tap that reports a missing target as a string, so a row can assert on the result. */
async function tryTap(page: Page, kind: string, id: string): Promise<string> {
  try {
    await tapCard(page, kind, id);
    return 'tapped';
  } catch (error) {
    return String(error);
  }
}

// ---------------------------------------------------------------- sessions

let rig: Rig;
const sessions = new Map<string, Promise<Session>>();

/** Waits until the game asks (choice or order); the game then runs nothing timed. */
async function waitForAsk(page: Page): Promise<string> {
  await page.waitForFunction(
    () => {
      const w = (window as any).__apk3d.game()?.card().awaiting;
      return w === 'choice' || w === 'order';
    },
    undefined,
    { timeout: 120000, polling: 200 },
  );
  return page.evaluate(() => (window as any).__apk3d.game().card().awaiting as string);
}

async function prepare(dev: Dev, device: string): Promise<Session> {
  const page = dev.page;
  await page.evaluate(PAGE_API);
  await page.evaluate(CAPTURE);
  await startGame(dev, STORY, '2D');
  const awaiting0 = await waitForAsk(page);
  const live = await page.evaluate(() => (window as any).__card2dLive != null);
  expect(live, `${device}: the prototype patch of Card2D.begin captured no live card`).toBe(true);
  const size = await page.evaluate(() => (window as any).__apk3d.game().size() as { width: number; height: number });
  const sentence = await page.evaluate(() => {
    const s = (window as any).__apk3d.story().sentences.find((x: any) => x.id === 's-1');
    return { text: s.text as string, words: s.words as string[] };
  });
  return { dev, page, device, H: size.height, W: size.width, sentence, awaiting0 };
}

/** Opens an own context (the PHONE_780 case): the recipe of `rig.open`, without a seed. */
async function openOwn(saved: Record<string, unknown>, query: string): Promise<Dev> {
  const ctx = await rig.browser.newContext(PHONE_780);
  await ctx.addInitScript(`localStorage.setItem('chibi-quest', '${JSON.stringify(saved)}');`);
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') return route.abort();
    return route.continue();
  });
  await page.goto(`${rig.base}${query}`);
  await page.waitForFunction(() => (window as unknown as { __apk3dReady?: boolean }).__apk3dReady === true, undefined, { timeout: 120000, polling: 250 });
  return {
    device: 'P',
    ctx,
    page,
    errors,
    consoleErrors: [],
    aborted: [],
    requested: [],
    close: async () => {
      await ctx.close().catch(() => {});
    },
  };
}

function session(key: 'P' | 'Q' | 'L'): Promise<Session> {
  let open = sessions.get(key);
  if (!open) {
    open = (async () => {
      const saved = savedState(STORY, LEVEL);
      const dev = key === 'Q' ? await openOwn(saved, QUERY) : await rig.open(key, { saved, query: QUERY });
      return prepare(dev, key === 'Q' ? 'PHONE_780' : `DEVICES.${key}`);
    })();
    sessions.set(key, open);
  }
  return open;
}

beforeAll(async () => {
  rig = await startRig();
}, 240000);

afterAll(async () => {
  for (const open of sessions.values()) await (await open.catch(() => null))?.dev.close();
  await rig?.close();
});

// ---------------------------------------------------------------- injection and observation

/** The feedback markup of a wrong sentence answer: the two sources joined by a newline (game.ts:149). */
const wrongMarkup = (s: Sentence): string => `Not quite. The answer is <b>${s.text}</b>`;
const explanation = (s: Sentence): string => `The sentence is "${s.text}". Tap the words in this order.`;
const feedbackMarkup = (s: Sentence, repeat = 1, blanks = 0): string =>
  wrongMarkup(s) + `\n${explanation(s)}`.repeat(repeat) + '\n'.repeat(blanks);

const layoutOf = (page: Page): Promise<Layout> => page.evaluate(() => (window as any).__co.layout() as Layout);
/** Reads one action target from the game hook: the game point, the CSS point, and what stands at that point. */
const reachOf = (page: Page, id: string): Promise<Reach> =>
  page.evaluate((i) => {
    const w = window as any;
    const size = w.__apk3d.game().size() as { width: number; height: number };
    const t = (w.__apk3d.game().card().targets as { kind: string; id: string; x: number; y: number }[]).find((x) => x.kind === 'action' && x.id === i) ?? null;
    const canvas = document.querySelector('.game-layer canvas') as HTMLCanvasElement | null;
    const rect = canvas ? canvas.getBoundingClientRect() : null;
    const out: Reach = {
      id: i,
      found: t !== null,
      game: null,
      css: null,
      rect: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
      viewport: { width: innerWidth, height: innerHeight },
      size,
      hit: null,
    };
    if (!t || !rect || !canvas) return out;
    out.game = { x: t.x, y: t.y };
    out.css = { x: rect.x + (t.x * rect.width) / size.width, y: rect.y + (t.y * rect.height) / size.height };
    const el = document.elementFromPoint(out.css.x, out.css.y);
    if (el) out.hit = { tag: el.tagName.toLowerCase(), cls: String(el.className || ''), isCanvas: el === canvas, inCanvas: canvas.contains(el) };
    return out;
  }, id);
const kindCount = (layout: Layout, kind: string): number => layout.targets.filter((t) => t.kind === kind).length;
const textsOf = (page: Page): Promise<{ text: string; size: string }[]> => page.evaluate(() => (window as any).__co.texts());

/** Starts the card: the pill, the ask line, the tray, and the real taps that place every word. */
async function buildTray(s: Session, spacer = 0): Promise<void> {
  const { page } = s;
  const tokens = await page.evaluate(
    ([words, sp]) => (window as any).__co.begin(words, sp, 'Your turn', 'Tap the words to make the sentence.') as { id: string; text: string }[],
    [s.sentence.words, spacer] as [string[], number],
  );
  const used = new Set<string>();
  for (const word of s.sentence.words) {
    const token = tokens.find((t) => t.text === word && !used.has(t.id));
    if (!token) throw new Error(`No token for the word ${word}`);
    used.add(token.id);
    await tapCard(page, 'token', token.id);
  }
  // Precondition (hard): the tray holds every word, on 2 or more rows. The row names what it read.
  const pre = await layoutOf(page);
  const trayRows = new Set(pre.targets.filter((t) => t.kind === 'tray').map((t) => Math.round(t.y)));
  expect(kindCount(pre, 'tray'), `${s.device}: the tray holds ${kindCount(pre, 'tray')} words, expected ${s.sentence.words.length}`).toBe(s.sentence.words.length);
  expect(trayRows.size, `${s.device}: the tray stands on ${trayRows.size} row(s), expected 2 or more`).toBeGreaterThanOrEqual(2);
}

/** Check, then the feedback card with the look and go actions. */
async function checkAndFeedback(s: Session, markup: string): Promise<{ textsBefore: number }> {
  const { page } = s;
  await tapCard(page, 'check', 'check');
  await page.waitForFunction(() => (window as any).__co.arrangeDone === true, undefined, { timeout: 5000, polling: 100 });
  const textsBefore = (await textsOf(page)).length;
  await page.evaluate(([m, l, g]) => (window as any).__co.feedback(m, l, g), [markup, LOOK_LABEL, GO_LABEL] as [string, string, string]);
  return { textsBefore };
}

/** Builds the card up to the open feedback. */
async function buildCard(
  s: Session,
  options: { repeat?: number; blanks?: number; spacer?: number } = {},
): Promise<{ textsBefore: number; markup: string }> {
  const markup = feedbackMarkup(s.sentence, options.repeat ?? 1, options.blanks ?? 0);
  await buildTray(s, options.spacer ?? 0);
  const { textsBefore } = await checkAndFeedback(s, markup);
  return { textsBefore, markup };
}

/** Reachability facts of one action target (soft). The message names the target, the point, and the rectangle. */
function expectReach(r: Reach, label: string): void {
  const where = `${label}: ${r.id} action game ${JSON.stringify(r.game)} css ${JSON.stringify(r.css)} canvas ${JSON.stringify(r.rect)} viewport ${JSON.stringify(r.viewport)} game size ${JSON.stringify(r.size)} hit ${JSON.stringify(r.hit)}`;
  expect.soft(r.found, `${where}: no ${r.id} action target on the card`).toBe(true);
  if (!r.found || !r.game || !r.css || !r.rect) return;
  const finite = [r.game.x, r.game.y, r.css.x, r.css.y].every((n) => Number.isFinite(n));
  expect.soft(finite, `${where}: a coordinate is not finite`).toBe(true);
  const inCanvas = r.css.x >= r.rect.x && r.css.x <= r.rect.x + r.rect.width && r.css.y >= r.rect.y && r.css.y <= r.rect.y + r.rect.height;
  expect.soft(inCanvas, `${where}: the ${r.id} point lies outside the canvas rectangle (game y ${r.game.y} against game height ${r.size?.height})`).toBe(true);
  const inViewport = r.css.x >= 0 && r.css.x <= r.viewport.width && r.css.y >= 0 && r.css.y <= r.viewport.height;
  expect.soft(inViewport, `${where}: the ${r.id} point lies outside the viewport`).toBe(true);
  expect.soft(r.hit !== null, `${where}: elementFromPoint returned null at the ${r.id} point`).toBe(true);
  expect.soft(r.hit?.isCanvas === true || r.hit?.inCanvas === true, `${where}: elementFromPoint did not return the game canvas`).toBe(true);
}

/** The redraw checks of harness item 7: the gap and the exact target counts. */
function expectGapAndCounts(layout: Layout, label: string): void {
  expect.soft(layout.papers.length, `${label}: the card holds ${layout.papers.length} feedback paper(s), expected 1`).toBe(1);
  const paper = layout.papers[layout.papers.length - 1];
  const look = layout.local.find((t) => t.kind === 'action' && t.id === 'look');
  const half = look?.chipHeight != null ? look.chipHeight / 2 : Number.NaN;
  const found = Number.isFinite(half) && paper !== undefined && look !== undefined;
  expect.soft(found, `${label}: the recorder found no feedback paper or no look chip`).toBe(true);
  if (found) {
    const gap = look!.y - half - (paper!.y + paper!.h);
    expect.soft(Math.abs(gap - GAP) <= 0.01, `${label}: the action row top minus the feedback box bottom is ${gap} game px (look centre ${look!.y}, half chip ${half}, paper y ${paper!.y} height ${paper!.h}); expected ${GAP}`).toBe(true);
  }
  const looks = layout.targets.filter((t) => t.kind === 'action' && t.id === 'look').length;
  const goes = layout.targets.filter((t) => t.kind === 'action' && t.id === 'go').length;
  const actions = kindCount(layout, 'action');
  expect.soft(looks, `${label}: ${looks} look targets`).toBe(1);
  expect.soft(goes, `${label}: ${goes} go targets`).toBe(1);
  expect.soft(actions, `${label}: ${actions} action targets`).toBe(2);
}

/** Reads the state: the layout, both action targets, the gap, the counts. Returns the layout. */
async function observe(page: Page, label: string): Promise<Layout> {
  const layout = await layoutOf(page);
  expectReach(await reachOf(page, 'look'), label);
  expectReach(await reachOf(page, 'go'), label);
  expectGapAndCounts(layout, label);
  return layout;
}

async function settledValue(page: Page, ms = 5000): Promise<{ settled: boolean; value: string | null | undefined }> {
  await page.waitForFunction(() => (window as any).__co.cur?.settled === true, undefined, { timeout: ms, polling: 100 }).catch(() => undefined);
  return page.evaluate(() => {
    const c = (window as any).__co.cur;
    return { settled: c.settled as boolean, value: c.value as string | null | undefined };
  });
}

/**
 * The real-tap flow of an injected row (harness item 6): a look tap resolves the stored promise to
 * `look`; the harness calls buttons([look, go]) again; a go tap resolves the new promise to `go`.
 * Asserts no reader open and no card end.
 */
async function tapFlow(s: Session, label: string): Promise<void> {
  const { page } = s;
  const lookTap = await tryTap(page, 'action', 'look');
  const first = await settledValue(page);
  expect.soft(first.value, `${label}: a real tap on look did not resolve the stored feedback promise to look (tap: ${lookTap}, settled: ${first.settled}, value: ${String(first.value)})`).toBe('look');
  if (first.value === 'look') {
    await page.evaluate(([l, g]) => (window as any).__co.buttons(l, g), [LOOK_LABEL, GO_LABEL] as [string, string]);
    expectReach(await reachOf(page, 'look'), `${label} (second row)`);
    expectReach(await reachOf(page, 'go'), `${label} (second row)`);
  }
  const goTap = await tryTap(page, 'action', 'go');
  const second = await settledValue(page);
  expect.soft(second.value, `${label}: a real tap on go did not resolve the pending feedback promise to go (tap: ${goTap}, settled: ${second.settled}, value: ${String(second.value)})`).toBe('go');
  const state = await page.evaluate(() => ({
    reader: document.querySelectorAll('.reader.on').length,
    awaiting: (window as any).__apk3d.game().card().awaiting as string | null,
  }));
  expect.soft(state.reader, `${label}: a reader opened during an injected row`).toBe(0);
  expect.soft(state.awaiting, `${label}: the game card state changed during an injected row`).toBe(s.awaiting0);
}

/** Clear, then one token, while the feedback is open. Each state gets the reach, gap, and count checks. */
async function clearThenToken(s: Session, name: string, from: string): Promise<{ afterClear: Layout; afterToken: Layout }> {
  const { page } = s;
  const n = s.sentence.words.length;
  await tapCard(page, 'clear', 'clear');
  const cleared = await layoutOf(page);
  expect(kindCount(cleared, 'tray'), `${name} ${from} after Clear: ${kindCount(cleared, 'tray')} tray targets, the redraw proof needs 0`).toBe(0);
  expect(kindCount(cleared, 'token'), `${name} ${from} after Clear: ${kindCount(cleared, 'token')} token targets, the redraw proof needs ${n}`).toBe(n);
  const afterClear = await observe(page, `${name} ${from} after Clear`);
  record(name, { phase: `${from}-after-clear`, y: afterClear.y, boxTop: afterClear.box.y, actions: afterClear.targets.filter((t) => t.kind === 'action'), paper: afterClear.papers });
  const token = afterClear.targets.find((t) => t.kind === 'token');
  expect(token, `${name} ${from}: no token target after Clear`).toBeDefined();
  await tapCard(page, 'token', token!.id);
  const placed = await layoutOf(page);
  expect(kindCount(placed, 'token'), `${name} ${from} after the token tap: ${kindCount(placed, 'token')} token targets, the redraw proof needs ${n - 1}`).toBe(n - 1);
  expect(kindCount(placed, 'tray'), `${name} ${from} after the token tap: ${kindCount(placed, 'tray')} tray targets, the redraw proof needs 1`).toBe(1);
  const afterToken = await observe(page, `${name} ${from} after the token tap`);
  record(name, { phase: `${from}-after-token`, y: afterToken.y, boxTop: afterToken.box.y, actions: afterToken.targets.filter((t) => t.kind === 'action'), paper: afterToken.papers });
  return { afterClear, afterToken };
}

// ---------------------------------------------------------------- Row a: the tallest card, Clear, one token

async function rowA(s: Session, name: string): Promise<void> {
  const { page } = s;
  const { textsBefore } = await buildCard(s);
  expect(textsBefore, `${name}: no text before the feedback`).toBeGreaterThan(0);
  const first = await observe(page, `${name} first layout`);
  record(name, { phase: 'first-layout', H: s.H, W: s.W, y: first.y, boxTop: first.box.y, actions: first.targets.filter((t) => t.kind === 'action'), paper: first.papers });
  await clearThenToken(s, name, 'first');
  await tapFlow(s, `${name} after the token tap`);
}

// ---------------------------------------------------------------- Row c: the synthetic over-tall card

/** The height `this.y` of the live card. */
const heightOf = async (page: Page): Promise<number> => (await layoutOf(page)).y;

/**
 * Builds the tallest card with a feedback text long enough that the card height is H + 1.
 * Method: two builds measure the height with 1 and 2 explanation repeats (the slope is the height of
 * one repeat). A third build uses the repeats, trailing blank rows (25 px each), and one spacer line
 * (a line of a space at a font size, measured in the page) that give the height H + 1. When no
 * combination gives it exactly, the build takes the nearest height above H + 1.
 */
async function buildOverTall(s: Session, name: string): Promise<{ y: number; textsBefore: number; markup: string; target: number }> {
  const { page } = s;
  const target = s.H + 1;
  await buildCard(s, { repeat: 1 });
  const y1 = await heightOf(page);
  await buildCard(s, { repeat: 2 });
  const y2 = await heightOf(page);
  const slope = y2 - y1;
  expect(slope, `${name}: one explanation repeat adds ${slope} game px`).toBeGreaterThan(0);
  const sizes = Array.from({ length: 33 }, (_, i) => i + 8);
  const add = await page.evaluate((list) => (window as any).__co.spacerAdd(list) as Record<string, number>, sizes);
  let best: { n: number; blanks: number; spacer: number; height: number } | null = null;
  for (let n = 1; n <= 40; n++) {
    for (let blanks = 0; blanks <= 3; blanks++) {
      for (const spacer of [0, ...sizes]) {
        const height = y1 + (n - 1) * slope + blanks * 25 + (spacer ? add[String(spacer)]! : 0);
        if (height < target) continue;
        if (best === null || height < best.height) best = { n, blanks, spacer, height };
      }
    }
  }
  expect(best, `${name}: no combination reaches ${target}`).not.toBeNull();
  const built = await buildCard(s, { repeat: best!.n, blanks: best!.blanks, spacer: best!.spacer });
  const y = await heightOf(page);
  record(name, { phase: 'over-tall-build', H: s.H, target, y1, y2, slope, predicted: best!.height, y, repeats: best!.n, blanks: best!.blanks, spacer: best!.spacer });
  return { y, textsBefore: built.textsBefore, markup: built.markup, target };
}

async function rowC(s: Session, name: string): Promise<void> {
  const { page } = s;
  const built = await buildOverTall(s, name);
  // Precondition (hard): the card is over-tall, the content height is above the game height.
  expect(built.y, `${name}: the content height ${built.y} is not above the game height ${s.H}`).toBeGreaterThan(s.H);
  const layout = await layoutOf(page);
  const bottom = layout.box.y + layout.y;
  record(name, { phase: 'over-tall', H: s.H, y: layout.y, boxTop: layout.box.y, bottom, paperBottom: layout.bgRect ? layout.bgRect.y + layout.bgRect.h + layout.box.y : null, actions: layout.targets.filter((t) => t.kind === 'action') });
  // Fix part 2: the card bottom is at the game height (at most H, and within 0.5 of H).
  expect.soft(bottom <= s.H, `${name}: the card bottom ${bottom} (box top ${layout.box.y} plus height ${layout.y}) lies below the game height ${s.H}`).toBe(true);
  expect.soft(bottom >= s.H - 0.5, `${name}: the card bottom ${bottom} lies more than 0.5 px above the game height ${s.H}`).toBe(true);
  // Rule P1: no scroll, no clip, no shrink. The paper height equals the content height and the text stays.
  expect.soft(layout.bgRect !== null && Math.abs(layout.bgRect.h - layout.y) <= 0.01, `${name}: the card paper height ${layout.bgRect?.h} differs from the content height ${layout.y}`).toBe(true);
  const texts = await textsOf(page);
  const words = built.markup.replace(/<\/?b>/gu, '').split(/\s+/u).filter(Boolean).length;
  expect.soft(texts.length, `${name}: ${texts.length} Text objects, expected ${built.textsBefore} before plus ${words} words plus 2 action labels`).toBe(built.textsBefore + words + 2);
  const feedbackSizes = new Set(texts.filter((t) => t.text === 'Continue' || t.text === 'The' || t.text === 'Not').map((t) => t.size));
  expect.soft([...feedbackSizes].sort().join(','), `${name}: the feedback text size changed`).toBe('17px');
  expectReach(await reachOf(page, 'look'), name);
  expectReach(await reachOf(page, 'go'), name);
  await tapFlow(s, name);
}

// ---------------------------------------------------------------- tests

describe('Card2D over-tall card, file 1', () => {
  it('A-P: Row a on DEVICES.P keeps look and go reachable after Clear and a token tap', async () => {
    await rowA(await session('P'), 'A-P');
  }, 240000);

  it('A-Q: Row a on PHONE_780 keeps look and go reachable after Clear and a token tap', async () => {
    await rowA(await session('Q'), 'A-Q');
  }, 240000);

  it('D-L: the desktop row on DEVICES.L keeps look and go reachable after Clear and a token tap', async () => {
    await rowA(await session('L'), 'D-L');
  }, 240000);

  it('C-P: Row c on DEVICES.P keeps the card bottom inside the canvas for a card of height H + 1', async () => {
    await rowC(await session('P'), 'C-P');
  }, 240000);

  it('C-L: Row c on DEVICES.L keeps the card bottom inside the canvas for a card of height H + 1', async () => {
    await rowC(await session('L'), 'C-L');
  }, 240000);

  it('K-P: the control row: a default card that fits and never redraws keeps its geometry on DEVICES.P', async () => {
    const s = await session('P');
    const { page } = s;
    await page.evaluate(([l, g]) => (window as any).__co.control(l, g), [LOOK_LABEL, GO_LABEL] as [string, string]);
    const layout = await layoutOf(page);
    const actions = layout.targets.filter((t) => t.kind === 'action');
    record('K-P', { H: s.H, boxTop: layout.box.y, y: layout.y, targets: layout.targets.map((t) => ({ ...t, x: round2(t.x), y: round2(t.y) })) });
    expect(layout.answerLayers, 'K-P: a .apk2d-answers layer exists on a default card').toBe(0);
    expect(actions.length, 'K-P: the action targets are missing').toBe(2);
    expect.soft(round2(layout.box.y), 'K-P: the box top moved').toBe(CONTROL.boxTop);
    expect.soft(layout.targets.map((t) => ({ ...t, x: round2(t.x), y: round2(t.y) })), 'K-P: the target list moved').toEqual(CONTROL.targets);
    expectReach(await reachOf(page, 'look'), 'K-P');
    expectReach(await reachOf(page, 'go'), 'K-P');
    await tapFlow(s, 'K-P');
  }, 240000);

  it('V4-P: a redraw of the second generation row (Look, buttons again, Clear, token, Clear) keeps both actions reachable', async () => {
    const s = await session('P');
    const name = 'V4-P';
    const { page } = s;
    await buildCard(s);
    await observe(page, `${name} plain feedback`);
    // Generation 1: a real tap on look, then the harness lays the action row again.
    const lookTap = await tryTap(page, 'action', 'look');
    const first = await settledValue(page);
    expect.soft(first.value, `${name}: a real tap on look did not resolve the first feedback promise to look (tap: ${lookTap}, settled: ${first.settled})`).toBe('look');
    await page.evaluate(([l, g]) => (window as any).__co.buttons(l, g), [LOOK_LABEL, GO_LABEL] as [string, string]);
    await observe(page, `${name} second row before any redraw`);
    // Generation 2: Clear, one token, and Clear again, while the second row is open.
    await clearThenToken(s, name, 'second-generation');
    await tapCard(page, 'clear', 'clear');
    const again = await layoutOf(page);
    expect(kindCount(again, 'tray'), `${name} after the second Clear: ${kindCount(again, 'tray')} tray targets, the redraw proof needs 0`).toBe(0);
    await observe(page, `${name} after the second Clear`);
    // The ghost check: the display list holds one Text with the Look label and one with the Continue label.
    const texts = await textsOf(page);
    const looks = texts.filter((t) => t.text === LOOK_LABEL).length;
    const goes = texts.filter((t) => t.text === GO_LABEL).length;
    expect.soft(looks, `${name}: ${looks} Text objects with the Look label, a ghost chip stays`).toBe(1);
    expect.soft(goes, `${name}: ${goes} Text objects with the Continue label, a ghost chip stays`).toBe(1);
    await tapFlow(s, `${name} after the second Clear`);
  }, 240000);
});

// ---------------------------------------------------------------- Row b: the live look-back flow with a fixed seed

/** Both action targets must be reachable; returns the number of reachability facts read. */
async function bothReach(page: Page, label: string): Promise<number> {
  expectReach(await reachOf(page, 'look'), label);
  expectReach(await reachOf(page, 'go'), label);
  return 2;
}

const leavesFeedback = (page: Page): Promise<boolean> =>
  page.waitForFunction(() => (window as any).__apk3d.game().card().awaiting !== 'feedback', undefined, { timeout: 8000, polling: 150 }).then(
    () => true,
    () => false,
  );

/**
 * Row b for one seed. One look-back turn is one `wrongUntilLookBack` plus `closeLookBack` at the
 * feedback card that returns. At most 4 turns. The first feedback card with a `clear` target is the
 * sentence card: Clear, reachability, Look (the reader opens), close, Continue (the card ends).
 */
async function rowB(seed: number): Promise<void> {
  const dev = await rig.open('P', { saved: savedState(B_STORY, B_LEVEL), query: QUERY, seed });
  const page = dev.page;
  let reachabilityChecks = 0;
  let sentenceTurn = 0;
  try {
    await startGame(dev, B_STORY, '2D');
    for (let turn = 1; turn <= 4 && sentenceTurn === 0; turn++) {
      const where = `Row b seed ${seed} turn ${turn}`;
      const look = await wrongUntilLookBack(dev, '2D');
      expect(look.offered, `${where}: wrongUntilLookBack did not offer the Look action`).toBe(true);
      await closeLookBack(page);
      await page.waitForFunction(() => (window as any).__apk3d.game().card().awaiting === 'feedback', undefined, { timeout: 8000, polling: 150 });
      const kinds = await page.evaluate(() => ((window as any).__apk3d.game().card().targets as { kind: string }[]).map((t) => t.kind));
      reachabilityChecks += await bothReach(page, `${where} feedback card`);
      if (kinds.includes('clear')) {
        sentenceTurn = turn;
        await tapCard(page, 'clear', 'clear');
        reachabilityChecks += await bothReach(page, `${where} after Clear`);
        // A look point that no pointer can reach (nothing stands at it) is a failed row at once: three taps at it would only wait.
        const lookPoint = await reachOf(page, 'look');
        expect(lookPoint.hit !== null, `${where} after Clear: the look action cannot be tapped, nothing stands at its point ${JSON.stringify(lookPoint.css)} (canvas ${JSON.stringify(lookPoint.rect)}, game ${JSON.stringify(lookPoint.game)})`).toBe(true);
        const tapped = await tapLookUntilReader(page);
        if (!tapped.opened) throw lookTapFailure(`${where} after Clear`, tapped.trace);
        await closeLookBack(page);
        await page.waitForFunction(() => (window as any).__apk3d.game().card().awaiting === 'feedback', undefined, { timeout: 8000, polling: 150 });
        reachabilityChecks += await bothReach(page, `${where} after the look-back`);
      }
      await tapCard(page, 'action', 'go');
      const ended = await leavesFeedback(page);
      expect(ended, `${where}: Continue did not end the feedback card`).toBe(true);
    }
    expect(sentenceTurn, `Row b seed ${seed}: 4 look-back turns reached no sentence-challenge feedback card`).toBeGreaterThan(0);
    expect(reachabilityChecks, `Row b seed ${seed}: no reachability check ran`).toBeGreaterThan(0);
  } finally {
    record('B', { seed, sentence_card_turn: sentenceTurn, reachability_checks: reachabilityChecks });
    await dev.close();
  }
}

describe('Card2D over-tall card, Row b seeds', () => {
  for (const seed of SEEDS) {
    it(`B-${seed}: Row b with seed ${seed}: the look-back flow keeps look and go reachable after Clear`, async () => {
      await rowB(seed);
    }, 120000);
  }
});
