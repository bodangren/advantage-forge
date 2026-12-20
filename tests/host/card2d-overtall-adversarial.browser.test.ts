/**
 * Card2D over-tall card: the adversarial rows of file 3 (track game_card2d_overtall_card_20261219, Phase 1).
 *
 * The fix: a redraw of `arrange()` while the feedback is open lays the whole card out again (the
 * feedback box, its text, and the action row), and `fit()` moves a card up until its bottom sits at
 * the canvas edge when `top + h` exceeds the canvas height. A card that fits keeps its geometry.
 *
 * Rows of this file (strategy sections 9.5 and 10; V6 is a probe of the role, not a row):
 *   V1  the tallest card on DEVICES.P, PHONE_780, and DEVICES.L at three states (plain feedback,
 *       after Clear, after Clear plus one token), with other tallest sentences than file 1.
 *   V2  a tray of one row (4 words) and of two rows (the full sentence).
 *   V3  fitting cards do not move: the geometry of `fit()` against the old formula over a dense
 *       sweep of heights, for both anchors and three card areas, at the old clamp edge too.
 *   V4  the second generation: a redraw after Look and a second `buttons()`, and a redraw while
 *       no action row stands (after the Look tap, before the next `buttons()`); ghost checks.
 *   V5  a content height of 0 and calls on a card after `hide()`.
 *   V8  (added by the adversarial role) a real tap on the re-laid Go chip in two row generations, and a
 *       right answer (feedback without actions) that a Clear tap redraws: the box stands under the tray.
 *   V7  the native-answers card of magic-defense: its DOM buttons follow a card that `fit()` moves
 *       (V7-A at 320x568 and 360x640, with a resize) and a card taller than the canvas (V7-B,
 *       Review B RB-3).
 *
 * The injected rows put content on a live `Card2D` with its public methods, so the game's own ask()
 * stays pending. They assert reachability and the gap only. Every tap is a real pointer tap. No
 * Thai text in this file: the V7 label is read from the fixture pack at run time.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Page } from 'playwright';
import {
  DEMO_DIR,
  baseLevel,
  loadCheckedIndex,
  savedState,
  startGame,
  startRig,
  type Dev,
  type Rig,
} from './thai-shots.js';

const STORY = 'aunt-anna-and-the-band';
const LEVEL = baseLevel(loadCheckedIndex(DEMO_DIR).find((row) => row.id === STORY)!.level);
const QUERY = '?qc=1&renderer=phaser';
const CARD2D_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/view2d/card2d.ts')}`;
/** GAP of `card2d.ts`: the space between the feedback box and the action row, in game px. */
const GAP = 8;
/** PAD of `card2d.ts`: the space under a row of the card, in game px. */
const PAD = 14;
const LOOK_LABEL = '📖 Look in the story';
const GO_LABEL = 'Continue';

/** The phone with a 390x780 viewport (not a DEVICES entry; copied from file 1). */
const PHONE_780 = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
/** The two floor sizes of the magic-defense meaning rail. */
const PHONE_320 = { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const PHONE_360 = { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

type Key = 'P' | 'Q' | 'L' | 'S' | 'T';
const OWN_SPECS: Record<'Q' | 'S' | 'T', typeof PHONE_780> = { Q: PHONE_780, S: PHONE_320, T: PHONE_360 };
const DEVICE_NAME: Record<Key, string> = {
  P: 'DEVICES.P',
  Q: 'PHONE_780',
  L: 'DEVICES.L',
  S: 'PHONE_320x568',
  T: 'PHONE_360x640',
};

const round2 = (n: number): number => Math.round(n * 100) / 100;

// ---------------------------------------------------------------- the page side

/**
 * Runs in the page. It holds the tools of the rows: the recorder of the drawn papers, the content
 * injection through the public methods of a live card, and the readers of the layout. The code is a
 * string, so vitest never rewrites it.
 */
const ADV_API = `(() => {
  const w = window;
  const adv = (w.__adv = {});
  adv.cur = null;
  adv.arrangeDone = false;
  adv.installed = false;
  adv.chosen = null;
  adv.install = (card) => {
    if (adv.installed) return;
    const g = card.scene.add.graphics();
    const proto = Object.getPrototypeOf(g);
    g.destroy();
    adv.installed = true;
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
  adv.card = (own) => (own ? w.__advOwn : w.__card2dLive);
  // Drops the own card of an earlier row: its objects, its native layer, and its resize listeners.
  adv.dropOwn = () => {
    const card = w.__advOwn;
    if (!card) return false;
    w.removeEventListener('resize', card.onResize);
    if (card.scene && card.scene.scale && card.scene.scale.off) card.scene.scale.off('resize', card.onResize);
    card.hide();
    w.__advOwn = null;
    return true;
  };
  adv.track = (promise) => {
    const rec = { value: undefined, settled: false };
    adv.cur = rec;
    Promise.resolve(promise).then((v) => { rec.value = v; rec.settled = true; });
    return rec;
  };
  adv.begin = (words, pillText, askText) => {
    const card = w.__card2dLive;
    card.begin();
    card.pill(pillText, 0x7a5af8, '');
    card.line(askText, 15, '#6a5a8a', { bold: false });
    const tokens = words.map((text, i) => ({ id: 't' + (i + 1), text: text }));
    adv.arrangeDone = false;
    card.arrange(tokens, { empty: 'Tap the words in order', clear: 'Clear', check: 'Check' }).then(() => { adv.arrangeDone = true; });
    return tokens;
  };
  adv.actions = (look, go) => [{ id: 'look', label: look, soft: true }, { id: 'go', label: go }];
  adv.feedback = (markup, look, go) => adv.track(w.__card2dLive.feedback(false, markup, adv.actions(look, go)));
  adv.buttons = (look, go) => adv.track(w.__card2dLive.buttons(adv.actions(look, go)));
  adv.texts = (own) => {
    const out = [];
    const walk = (list) => {
      for (const o of list) {
        if (o.type === 'Text') out.push({ text: o.text, size: o.style.fontSize });
        else if (o.list) walk(o.list);
      }
    };
    walk(adv.card(own).box.list);
    return out;
  };
  adv.layout = (own) => {
    const card = adv.card(own);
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
    const local = card.local.map((t) => ({ kind: t.kind, id: t.id, x: t.x, y: t.y, chipHeight: t.kind === 'action' || t.kind === 'clear' ? chipHeight(t) : null }));
    const targets = card.targets.map((t) => ({ kind: t.kind, id: t.id, x: t.x, y: t.y }));
    return { box: { x: box.x, y: box.y }, y: card.y, cardW: cardW, bgRect: rr(bg), papers: papers, local: local, targets: targets, answerLayers: document.querySelectorAll('.apk2d-answers').length };
  };
  // The areas of the callers: the phone card, the landscape card, and the magic-defense landscape card.
  adv.area = (kind, W, H) => {
    if (kind === 'phone') return { x: 10, y: H * 0.5, width: W - 20, height: H * 0.5 - 10 };
    if (kind === 'land') return { x: W * 0.56 + 6, y: 66, width: W * 0.44 - 16, height: H - 66 - 8 };
    return { x: 6, y: H * 0.5, width: Math.min(W * 0.52, 250), height: H * 0.5 - 10 };
  };
  adv.own = (anchor, kind, native) => {
    const live = w.__card2dLive;
    const scene = live.scene;
    const area = adv.area(kind, scene.scale.width, scene.scale.height);
    const card = new w.__Card2D(scene, () => area, () => undefined, anchor, 18000, native ? { nativeAnswers: true } : {});
    card.__own = true;
    return { card: card, area: area, H: scene.scale.height, W: scene.scale.width };
  };
  // V3: the geometry of fit() for a content height, read from a card that holds no chip.
  adv.fitSweep = (anchor, kind, heights) => {
    const o = adv.own(anchor, kind, false);
    const rows = [];
    for (const h of heights) {
      o.card.begin();
      o.card.y = h;
      o.card.fit();
      const rr = o.card.bg.__rr;
      rows.push({ h: h, top: o.card.box.y, x: o.card.box.x, paperH: rr ? rr.h : null });
    }
    o.card.hide();
    return { H: o.H, W: o.W, area: o.area, rows: rows };
  };
  // V3: a real mid-height card: pill, lines, three options, and a feedback with two actions.
  adv.mid = (anchor, kind, look, go) => {
    adv.dropOwn();
    w.__card2dLive.hide();
    const o = adv.own(anchor, kind, false);
    const card = o.card;
    w.__advOwn = card;
    card.begin();
    card.pill('Your turn', 0x7a5af8, '');
    card.line('Which word goes in the gap?', 15, '#6a5a8a', { bold: false });
    card.line('The cat ___ on the mat.', 20);
    card.choose([{ id: 'o1', text: 'sat' }, { id: 'o2', text: 'ran' }, { id: 'o3', text: 'ate' }]);
    adv.track(card.feedback(false, 'Not quite. The answer is <b>sat</b>', adv.actions(look, go)));
    return { H: o.H, W: o.W, area: o.area, top: card.box.y, x: card.box.x, y: card.y, paperH: card.bg.__rr ? card.bg.__rr.h : null };
  };
  // V5: every call that runs after hide(); the errors of each call (thrown or rejected).
  adv.postHide = (look, go) => new Promise((done) => {
    const live = w.__card2dLive;
    live.hide();
    const scene = live.scene;
    const before = new Set(scene.children.list);
    const o = adv.own('bottom', 'phone', false);
    const card = o.card;
    const errors = [];
    const guard = (name, fn) => {
      try {
        const r = fn();
        if (r && typeof r.then === 'function') r.then(() => undefined, (e) => errors.push(name + ': ' + String(e)));
      } catch (e) {
        errors.push(name + ': ' + String(e));
      }
    };
    card.begin();
    card.pill('Your turn', 0x7a5af8, '');
    card.line('ask', 15);
    card.hide();
    const acts = adv.actions(look, go);
    guard('buttons after hide', () => card.buttons(acts));
    guard('feedback with actions after hide', () => card.feedback(false, 'Not quite', acts));
    guard('feedback without actions after hide', () => card.feedback(true, 'Right'));
    guard('arrange after hide', () => card.arrange([{ id: 't1', text: 'aa' }, { id: 't2', text: 'bb' }], { empty: 'e', clear: 'c', check: 'k' }));
    guard('choose after hide', () => card.choose([{ id: 'o1', text: 'aa' }, { id: 'o2', text: 'bb' }]));
    guard('hide again', () => card.hide());
    setTimeout(() => {
      const result = { errors: errors, targets: card.targets.length, y: card.y, boxNull: card.box === null };
      for (const obj of scene.children.list.filter((x) => !before.has(x))) obj.destroy();
      done(result);
    }, 150);
  });
  // V5: an area of zero size: fit() runs on it for three content heights and every number stays finite.
  // A line of text on such a card throws inside Phaser (the wrap width is below one character); that
  // call is outside the diff of the track, no caller has such an area, and the row records the message.
  adv.zeroArea = () => {
    adv.dropOwn();
    const live = w.__card2dLive;
    live.hide();
    const scene = live.scene;
    const before = new Set(scene.children.list);
    const errors = [];
    const out = [];
    let lineError = null;
    for (const anchor of ['bottom', 'top']) {
      const area = { x: 0, y: 0, width: 0, height: 0 };
      const card = new w.__Card2D(scene, () => area, () => undefined, anchor, 18000, {});
      card.__own = true;
      for (const h of [0, 100, scene.scale.height + 50]) {
        try {
          card.begin();
          card.y = h;
          card.fit();
          const rr = card.bg.__rr;
          out.push({ anchor: anchor, h: h, boxX: card.box.x, boxY: card.box.y, paper: rr });
        } catch (e) {
          errors.push(anchor + ' ' + h + ': ' + String(e));
        }
      }
      try {
        card.begin();
        card.line('ask', 15);
      } catch (e) {
        lineError = String(e);
      }
      card.hide();
    }
    for (const obj of scene.children.list.filter((x) => !before.has(x))) obj.destroy();
    return { errors: errors, cards: out, H: scene.scale.height, lineError: lineError };
  };
  // V7: a native-answers card on the live scene, the way magic-defense builds it.
  adv.nativeBuild = (labels, prompt) => {
    adv.dropOwn();
    w.__card2dLive.hide();
    const o = adv.own('bottom', 'phone', true);
    const card = o.card;
    w.__advOwn = card;
    card.begin();
    card.line('Cast the spell', 16, '#6a5a8a', { bold: false });
    card.line(prompt, 30);
    adv.chosen = null;
    const options = labels.map((text, i) => ({ id: 'o' + i, text: text }));
    card.choose(options).then((id) => { adv.chosen = id; });
    card.markChoice('o1', false, labels[0]);
    card.feedback(false, 'Blocked');
    return { H: o.H, W: o.W, y: card.y };
  };
  // Lines of a space add height to the card until its content height reaches a target.
  adv.padTo = (target) => {
    const card = w.__advOwn;
    for (let i = 0; i < 60 && card.y < target - 0.01; i++) {
      const room = target - card.y - 8;
      const size = Math.max(1, Math.min(70, Math.floor(room / 1.3)));
      card.line(' ', size);
    }
    card.fit();
    return card.y;
  };
  adv.nativeRead = () => {
    const card = w.__advOwn;
    const scene = card.scene;
    const canvas = scene.game.canvas;
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width / scene.scale.width;
    const sy = rect.height / scene.scale.height;
    const chips = card.answerChips.map((chip, i) => {
      const gx = card.box.x + chip.x;
      const gy = card.box.y + chip.y;
      const left = rect.left + (gx - chip.width / 2) * sx;
      const top = rect.top + (gy - chip.height / 2) * sy;
      const right = rect.left + (gx + chip.width / 2) * sx;
      const bottom = rect.top + (gy + chip.height / 2) * sy;
      const cx = (left + right) / 2;
      const cy = (top + bottom) / 2;
      const hit = document.elementFromPoint(cx, cy);
      return { id: card.answerIds[i], left: left, top: top, right: right, bottom: bottom, cx: cx, cy: cy, hit: hit && hit.dataset ? (hit.dataset.id || null) : null };
    });
    const buttons = [...document.querySelectorAll('.apk2d-answer')].map((el) => {
      const r = el.getBoundingClientRect();
      return { id: el.dataset.id || '', left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    });
    return {
      canvas: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      H: scene.scale.height,
      W: scene.scale.width,
      boxY: card.box.y,
      y: card.y,
      bottom: card.box.y + card.y,
      paperH: card.bg.__rr ? card.bg.__rr.h : null,
      chips: chips,
      buttons: buttons,
      active: scene.sys.isActive(),
      chosen: adv.chosen,
    };
  };
  adv.nativeDone = () => adv.dropOwn();
  return true;
})()`;

/** Patches Card2D.begin once so the live card is reachable, and keeps the class for the own cards. */
const CAPTURE = `(async () => {
  const mod = await import(${JSON.stringify(CARD2D_URL)});
  const proto = mod.Card2D.prototype;
  window.__Card2D = mod.Card2D;
  if (!proto.__advPatched) {
    proto.__advPatched = true;
    const original = proto.begin;
    proto.begin = function (...args) {
      if (!this.__own) window.__card2dLive = this;
      const result = original.apply(this, args);
      window.__adv.install(this);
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
  id: string;
  text: string;
  words: string[];
}
interface Session {
  dev: Dev;
  page: Page;
  device: string;
  H: number;
  W: number;
  sentences: Record<string, Sentence>;
  awaiting0: string;
}
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const record = (row: string, data: Record<string, unknown>): void => {
  console.log(`[card2d-adversarial] ${row} ${JSON.stringify(data)}`);
};

// The four tap helpers are copied from tests/host/card2d-overtall.browser.test.ts and read the card of
// the game hook (`own` false) or the own card of a row (`own` true).

interface TapReading {
  awaiting: string | null;
  target: { x: number; y: number } | null;
  css: { x: number; y: number } | null;
}

async function readTap(page: Page, kind: string, id: string, own: boolean): Promise<TapReading> {
  return page.evaluate(
    ([k, i, o]) => {
      const w = window as any;
      const game = w.__apk3d?.game?.();
      const card = game?.card?.();
      const targets = (o ? w.__advOwn?.targets : card?.targets) as { kind: string; id: string; x: number; y: number }[] | undefined;
      const t = targets?.find((x) => x.kind === k && x.id === i) ?? null;
      const canvas = document.querySelector('.game-layer canvas') as HTMLCanvasElement | null;
      const rect = canvas?.getBoundingClientRect() ?? null;
      const size = game?.size?.() ?? null;
      let css: { x: number; y: number } | null = null;
      if (t && rect && size) css = { x: rect.x + (t.x * rect.width) / size.width, y: rect.y + (t.y * rect.height) / size.height };
      return { awaiting: card?.awaiting ?? null, target: t ? { x: t.x, y: t.y } : null, css };
    },
    [kind, id, own] as [string, string, boolean],
  );
}

async function stableTap(page: Page, kind: string, id: string, own: boolean, timeoutMs = 8000): Promise<TapReading> {
  const start = Date.now();
  let prev: { x: number; y: number } | null = null;
  for (;;) {
    const now = await readTap(page, kind, id, own);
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

async function tapCard(page: Page, kind: string, id: string, own = false): Promise<void> {
  const t = await stableTap(page, kind, id, own);
  if (!t.target || !t.css) throw new Error(`No ${kind} ${id} on the card`);
  await tapPoint(page, t.css);
  await page.waitForTimeout(160);
}

/** A tap that reports a missing target as a string, so a row can assert on the result. */
async function tryTap(page: Page, kind: string, id: string, own = false): Promise<string> {
  try {
    await tapCard(page, kind, id, own);
    return 'tapped';
  } catch (error) {
    return String(error);
  }
}

// ---------------------------------------------------------------- sessions

let rig: Rig;
const sessions = new Map<Key, Promise<Session>>();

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
  await page.evaluate(ADV_API);
  await page.evaluate(CAPTURE);
  await startGame(dev, STORY, '2D');
  const awaiting0 = await waitForAsk(page);
  const live = await page.evaluate(() => (window as any).__card2dLive != null);
  expect(live, `${device}: the prototype patch of Card2D.begin captured no live card`).toBe(true);
  const size = await page.evaluate(() => (window as any).__apk3d.game().size() as { width: number; height: number });
  const list = await page.evaluate(() =>
    (window as any).__apk3d.story().sentences.map((x: any) => ({ id: x.id as string, text: x.text as string, words: x.words as string[] })),
  );
  const sentences: Record<string, Sentence> = {};
  for (const s of list as Sentence[]) sentences[s.id] = s;
  return { dev, page, device, H: size.height, W: size.width, sentences, awaiting0 };
}

/** Opens an own context (a PHONE case): the recipe of `rig.open`, without a seed. */
async function openOwn(spec: typeof PHONE_780, saved: Record<string, unknown>, query: string): Promise<Dev> {
  const ctx = await rig.browser.newContext(spec);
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

function session(key: Key): Promise<Session> {
  let open = sessions.get(key);
  if (!open) {
    open = (async () => {
      const saved = savedState(STORY, LEVEL);
      const dev = key === 'P' || key === 'L' ? await rig.open(key, { saved, query: QUERY }) : await openOwn(OWN_SPECS[key], saved, QUERY);
      return prepare(dev, DEVICE_NAME[key]);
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

const wrongMarkup = (text: string): string => `Not quite. The answer is <b>${text}</b>`;
const explanation = (text: string): string => `The sentence is "${text}". Tap the words in this order.`;
const feedbackMarkup = (text: string): string => `${wrongMarkup(text)}\n${explanation(text)}`;

const layoutOf = (page: Page, own = false): Promise<Layout> => page.evaluate((o) => (window as any).__adv.layout(o) as Layout, own);
const reachOf = (page: Page, id: string, own = false): Promise<Reach> =>
  page.evaluate(
    ([i, o]) => {
      const w = window as any;
      const size = w.__apk3d.game().size() as { width: number; height: number };
      const targets = (o ? w.__advOwn.targets : w.__apk3d.game().card().targets) as { kind: string; id: string; x: number; y: number }[];
      const t = targets.find((x) => x.kind === 'action' && x.id === i) ?? null;
      const canvas = document.querySelector('.game-layer canvas') as HTMLCanvasElement | null;
      const rect = canvas ? canvas.getBoundingClientRect() : null;
      const out: Reach = {
        id: i as string,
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
    },
    [id, own] as [string, boolean],
  );
const kindCount = (layout: Layout, kind: string): number => layout.targets.filter((t) => t.kind === kind).length;
const textsOf = (page: Page, own = false): Promise<{ text: string; size: string }[]> => page.evaluate((o) => (window as any).__adv.texts(o), own);

/** Starts the card: the pill, the ask line, the tray, and the real taps that place every word. Returns the tray row count. */
async function buildTray(s: Session, words: string[], label: string): Promise<number> {
  const { page } = s;
  const tokens = await page.evaluate(
    ([list]) => (window as any).__adv.begin(list, 'Your turn', 'Tap the words to make the sentence.') as { id: string; text: string }[],
    [words] as [string[]],
  );
  const used = new Set<string>();
  for (const word of words) {
    const token = tokens.find((t) => t.text === word && !used.has(t.id));
    if (!token) throw new Error(`No token for the word ${word}`);
    used.add(token.id);
    await tapCard(page, 'token', token.id);
  }
  const pre = await layoutOf(page);
  const rows = new Set(pre.targets.filter((t) => t.kind === 'tray').map((t) => Math.round(t.y))).size;
  expect(kindCount(pre, 'tray'), `${label}: the tray holds ${kindCount(pre, 'tray')} words, expected ${words.length}`).toBe(words.length);
  return rows;
}

/** Check, then the feedback card with the look and go actions. */
async function checkAndFeedback(s: Session, markup: string): Promise<void> {
  const { page } = s;
  await tapCard(page, 'check', 'check');
  await page.waitForFunction(() => (window as any).__adv.arrangeDone === true, undefined, { timeout: 5000, polling: 100 });
  await page.evaluate(([m, l, g]) => (window as any).__adv.feedback(m, l, g), [markup, LOOK_LABEL, GO_LABEL] as [string, string, string]);
}

/** Builds the card up to the open feedback; returns the tray row count. */
async function buildCard(s: Session, words: string[], text: string, label: string): Promise<number> {
  const rows = await buildTray(s, words, label);
  await checkAndFeedback(s, feedbackMarkup(text));
  return rows;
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

/** The redraw checks: the gap between the feedback box and the action row, and the exact target counts. */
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
  expect.soft(looks, `${label}: ${looks} look targets`).toBe(1);
  expect.soft(goes, `${label}: ${goes} go targets`).toBe(1);
  expect.soft(kindCount(layout, 'action'), `${label}: ${kindCount(layout, 'action')} action targets`).toBe(2);
}

/**
 * The feedback box stands PAD (14 game px) under the Clear and Check row: the box was laid from the
 * content height that the tray redraw left. A stale box stays at its old top and fails this check.
 */
function expectPaperUnderTray(layout: Layout, label: string): void {
  const clear = layout.local.find((t) => t.kind === 'clear');
  const paper = layout.papers[layout.papers.length - 1];
  const half = clear?.chipHeight != null ? clear.chipHeight / 2 : Number.NaN;
  const found = Number.isFinite(half) && paper !== undefined && clear !== undefined;
  expect.soft(found, `${label}: the recorder found no feedback paper or no clear chip`).toBe(true);
  if (!found) return;
  const want = clear!.y + half + PAD;
  expect.soft(Math.abs(paper!.y - want) <= 0.01, `${label}: the feedback box top ${paper!.y} is not ${PAD} px under the Clear row bottom ${clear!.y + half} (expected ${want})`).toBe(true);
}

/** Reads the state: the layout, both action targets, the gap, the counts. Returns the layout. */
async function observe(page: Page, label: string, own = false): Promise<Layout> {
  const layout = await layoutOf(page, own);
  expectReach(await reachOf(page, 'look', own), label);
  expectReach(await reachOf(page, 'go', own), label);
  expectGapAndCounts(layout, label);
  return layout;
}

async function settledValue(page: Page, ms = 5000): Promise<{ settled: boolean; value: string | null | undefined }> {
  await page.waitForFunction(() => (window as any).__adv.cur?.settled === true, undefined, { timeout: ms, polling: 100 }).catch(() => undefined);
  return page.evaluate(() => {
    const c = (window as any).__adv.cur;
    return { settled: c.settled as boolean, value: c.value as string | null | undefined };
  });
}

/**
 * The real-tap flow of an injected row: a look tap resolves the stored promise to `look`; the harness
 * calls buttons([look, go]) again; a go tap resolves the new promise to `go`. No reader, no card end.
 */
async function tapFlow(s: Session, label: string, own = false): Promise<void> {
  const { page } = s;
  const lookTap = await tryTap(page, 'action', 'look', own);
  const first = await settledValue(page);
  expect.soft(first.value, `${label}: a real tap on look did not resolve the stored feedback promise to look (tap: ${lookTap}, settled: ${first.settled}, value: ${String(first.value)})`).toBe('look');
  if (first.value === 'look') {
    await page.evaluate(([l, g]) => (window as any).__adv.buttons(l, g), [LOOK_LABEL, GO_LABEL] as [string, string]);
    expectReach(await reachOf(page, 'look', own), `${label} (second row)`);
    expectReach(await reachOf(page, 'go', own), `${label} (second row)`);
    // The tap on a re-laid chip returns the content height to the top of THAT row (not the top of the
    // first layout): the second row stands GAP under the feedback box, and one row of each kind stands.
    expectGapAndCounts(await layoutOf(page, own), `${label} (second row)`);
  }
  const goTap = await tryTap(page, 'action', 'go', own);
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
async function clearThenToken(s: Session, name: string, from: string, n: number): Promise<{ afterClear: Layout; afterToken: Layout }> {
  const { page } = s;
  await tapCard(page, 'clear', 'clear');
  const cleared = await layoutOf(page);
  expect(kindCount(cleared, 'tray'), `${name} ${from} after Clear: ${kindCount(cleared, 'tray')} tray targets, the redraw proof needs 0`).toBe(0);
  expect(kindCount(cleared, 'token'), `${name} ${from} after Clear: ${kindCount(cleared, 'token')} token targets, the redraw proof needs ${n}`).toBe(n);
  const afterClear = await observe(page, `${name} ${from} after Clear`);
  expectPaperUnderTray(afterClear, `${name} ${from} after Clear`);
  record(name, { phase: `${from}-after-clear`, y: afterClear.y, boxTop: afterClear.box.y, actions: afterClear.targets.filter((t) => t.kind === 'action'), paper: afterClear.papers });
  const token = afterClear.targets.find((t) => t.kind === 'token');
  expect(token, `${name} ${from}: no token target after Clear`).toBeDefined();
  await tapCard(page, 'token', token!.id);
  const placed = await layoutOf(page);
  expect(kindCount(placed, 'token'), `${name} ${from} after the token tap: ${kindCount(placed, 'token')} token targets, the redraw proof needs ${n - 1}`).toBe(n - 1);
  expect(kindCount(placed, 'tray'), `${name} ${from} after the token tap: ${kindCount(placed, 'tray')} tray targets, the redraw proof needs 1`).toBe(1);
  const afterToken = await observe(page, `${name} ${from} after the token tap`);
  expectPaperUnderTray(afterToken, `${name} ${from} after the token tap`);
  record(name, { phase: `${from}-after-token`, y: afterToken.y, boxTop: afterToken.box.y, actions: afterToken.targets.filter((t) => t.kind === 'action'), paper: afterToken.papers });
  return { afterClear, afterToken };
}

/** The ghost check: the display list holds one Text with the Look label and one with the Continue label. */
async function expectNoGhost(page: Page, label: string): Promise<void> {
  const texts = await textsOf(page);
  const looks = texts.filter((t) => t.text === LOOK_LABEL).length;
  const goes = texts.filter((t) => t.text === GO_LABEL).length;
  expect.soft(looks, `${label}: ${looks} Text objects with the Look label, a ghost chip stays`).toBe(1);
  expect.soft(goes, `${label}: ${goes} Text objects with the Continue label, a ghost chip stays`).toBe(1);
}

// ---------------------------------------------------------------- V1: the tallest card on every device

/** A tallest sentence of the pack for this row (a six-way tie at the phone width; file 1 uses s-1). */
async function rowV1(s: Session, name: string, sentenceId: string): Promise<void> {
  const { page } = s;
  const sentence = s.sentences[sentenceId];
  expect(sentence, `${name}: the pack holds no sentence ${sentenceId}`).toBeDefined();
  const trayRows = await buildCard(s, sentence!.words, sentence!.text, `${name} ${sentenceId}`);
  expect(trayRows, `${name}: the tray stands on ${trayRows} row(s), the tallest card needs 2 or more`).toBeGreaterThanOrEqual(2);
  const plain = await observe(page, `${name} ${sentenceId} plain feedback`);
  expectPaperUnderTray(plain, `${name} ${sentenceId} plain feedback`);
  record(name, { phase: 'plain', sentence: sentenceId, H: s.H, W: s.W, y: plain.y, boxTop: plain.box.y, bottom: plain.box.y + plain.y, actions: plain.targets.filter((t) => t.kind === 'action') });
  const { afterClear, afterToken } = await clearThenToken(s, name, sentenceId, sentence!.words.length);
  // The card never ends below the canvas, at any of the three states.
  for (const [state, layout] of [['plain', plain], ['after Clear', afterClear], ['after the token tap', afterToken]] as const) {
    const bottom = layout.box.y + layout.y;
    expect.soft(Number.isFinite(bottom) && bottom <= s.H + 0.01, `${name} ${sentenceId} ${state}: the card bottom ${bottom} lies below the game height ${s.H}`).toBe(true);
  }
  await tapFlow(s, `${name} ${sentenceId} after the token tap`);
}

// ---------------------------------------------------------------- V2: a tray of one row and of two rows

async function rowV2(s: Session, name: string, words: string[], text: string, expectedRows: number): Promise<void> {
  const { page } = s;
  const rows = await buildCard(s, words, text, name);
  expect(rows, `${name}: the tray of ${words.length} words stands on ${rows} row(s), expected ${expectedRows}`).toBe(expectedRows);
  await observe(page, `${name} (${expectedRows} row tray) plain feedback`);
  await clearThenToken(s, name, `${expectedRows}-row`, words.length);
  // Clear again after the token: the tray is empty and the card is as after the first Clear.
  await tapCard(page, 'clear', 'clear');
  await observe(page, `${name} (${expectedRows} row tray) after the second Clear`);
  await tapFlow(s, `${name} (${expectedRows} row tray)`);
}

// ---------------------------------------------------------------- V3: fitting cards do not move

const oldTop = (anchor: 'top' | 'bottom', a: Rect, h: number, H: number): number =>
  anchor === 'bottom' ? Math.max(8, a.y + a.height - h) : Math.max(8, Math.min(a.y, H - 8 - h));
/** The spec: a card that fits keeps the old top; a card whose bottom exceeds H moves until its bottom is H. */
const specTop = (anchor: 'top' | 'bottom', a: Rect, h: number, H: number): number => {
  const top = oldTop(anchor, a, h, H);
  return top + h > H ? H - h : top;
};

interface SweepRow {
  h: number;
  top: number;
  x: number;
  paperH: number | null;
}
interface Sweep {
  H: number;
  W: number;
  area: Rect;
  rows: SweepRow[];
}

const COMBOS: { anchor: 'top' | 'bottom'; kind: 'phone' | 'land' | 'mdland' }[] = [
  { anchor: 'bottom', kind: 'phone' },
  { anchor: 'top', kind: 'land' },
  { anchor: 'bottom', kind: 'mdland' },
  { anchor: 'top', kind: 'phone' },
  { anchor: 'bottom', kind: 'land' },
];

async function rowV3(s: Session, name: string): Promise<void> {
  const { page } = s;
  const H = s.H;
  // A content height of 0 and the heights under the card padding come first (fit() runs on them without a throw).
  const heights: number[] = [0, 0.5, 1, 7];
  for (let h = 14; h <= H + 300; h += 1) heights.push(h);
  // The old clamp edge in fine steps: old top + h equals H at h = H - 8 (top 8), and H + 1 at h = H - 7.
  for (let h = H - 24; h <= H + 4; h += 0.25) heights.push(h);
  for (const combo of COMBOS) {
    const tag = `${name} ${combo.anchor}/${combo.kind}`;
    const sweep = await page.evaluate(([a, k, list]) => (window as any).__adv.fitSweep(a, k, list) as Sweep, [combo.anchor, combo.kind, heights] as [string, string, number[]]);
    expect(sweep.H, `${tag}: the sweep read the game height ${sweep.H}, the session has ${H}`).toBe(H);
    let fitting = 0;
    let moved = 0;
    const bad: string[] = [];
    for (const row of sweep.rows) {
      const want = specTop(combo.anchor, sweep.area, row.h, sweep.H);
      const old = oldTop(combo.anchor, sweep.area, row.h, sweep.H);
      if (old + row.h > sweep.H) moved += 1;
      else fitting += 1;
      const finite = Number.isFinite(row.top) && Number.isFinite(row.x);
      const ok = finite && Math.abs(row.top - want) <= 1e-6 && Math.abs(row.x - sweep.area.x) <= 1e-6 && row.paperH !== null && Math.abs(row.paperH - row.h) <= 1e-6;
      if (!ok && bad.length < 6) bad.push(`h ${row.h}: top ${row.top} (want ${want}, old ${old}), x ${row.x}, paper height ${row.paperH}`);
    }
    // A4: both groups are non-empty, so the sweep proves "keeps" and "moves".
    expect(fitting, `${tag}: the sweep holds no fitting card`).toBeGreaterThan(0);
    expect(moved, `${tag}: the sweep holds no card that needs the move`).toBeGreaterThan(0);
    expect.soft(bad, `${tag}: ${bad.length} heights differ from the spec (game ${sweep.W}x${H}, area ${JSON.stringify(sweep.area)}): ${bad.join(' | ')}`).toEqual([]);
    record(name, { combo: tag, H, area: sweep.area, heights: sweep.rows.length, fitting, moved });
  }
  // A real mid-height card (a choice card with a feedback and two actions) on both anchors.
  for (const combo of [COMBOS[0]!, COMBOS[1]!]) {
    const tag = `${name} mid ${combo.anchor}/${combo.kind}`;
    const mid = await page.evaluate(([a, k, l, g]) => (window as any).__adv.mid(a, k, l, g) as { H: number; area: Rect; top: number; x: number; y: number; paperH: number | null }, [combo.anchor, combo.kind, LOOK_LABEL, GO_LABEL] as [string, string, string, string]);
    const want = specTop(combo.anchor, mid.area, mid.y, mid.H);
    const old = oldTop(combo.anchor, mid.area, mid.y, mid.H);
    expect(old + mid.y, `${tag}: the mid card is not a fitting card (old top ${old} plus height ${mid.y} against ${mid.H})`).toBeLessThanOrEqual(mid.H);
    expect.soft(Math.abs(mid.top - old) <= 1e-6 && Math.abs(want - old) <= 1e-6, `${tag}: the box top ${mid.top} differs from the old formula ${old}`).toBe(true);
    expect.soft(mid.paperH !== null && Math.abs(mid.paperH - mid.y) <= 1e-6, `${tag}: the paper height ${mid.paperH} differs from the content height ${mid.y}`).toBe(true);
    record(name, { combo: tag, top: mid.top, y: mid.y, H: mid.H });
    await page.evaluate(() => (window as any).__adv.dropOwn());
  }
}

// ---------------------------------------------------------------- V4: the second generation and a redraw without a row

async function rowV4Second(s: Session, name: string, sentenceId: string): Promise<void> {
  const { page } = s;
  const sentence = s.sentences[sentenceId]!;
  await buildCard(s, sentence.words, sentence.text, name);
  await observe(page, `${name} plain feedback`);
  // Generation 1: a real tap on look, then the harness lays the action row again.
  const lookTap = await tryTap(page, 'action', 'look');
  const first = await settledValue(page);
  expect.soft(first.value, `${name}: a real tap on look did not resolve the first feedback promise to look (tap: ${lookTap}, settled: ${first.settled})`).toBe('look');
  await page.evaluate(([l, g]) => (window as any).__adv.buttons(l, g), [LOOK_LABEL, GO_LABEL] as [string, string]);
  await observe(page, `${name} second row before any redraw`);
  // Generation 2: Clear, one token, Clear again, one more token, while the second row is open.
  await clearThenToken(s, name, 'second-generation', sentence.words.length);
  await tapCard(page, 'clear', 'clear');
  await observe(page, `${name} after the second Clear`);
  await expectNoGhost(page, `${name} after the second Clear`);
  const again = await layoutOf(page);
  const token = again.targets.find((t) => t.kind === 'token');
  expect(token, `${name}: no token target after the second Clear`).toBeDefined();
  await tapCard(page, 'token', token!.id);
  await observe(page, `${name} after the token tap that follows the second Clear`);
  await expectNoGhost(page, `${name} after the token tap that follows the second Clear`);
  await tapFlow(s, `${name} after the second generation`);
}

/** A redraw while no action row stands: the Look tap took the row, then Clear, then the next buttons(). */
async function rowV4NoRow(s: Session, name: string, sentenceId: string): Promise<void> {
  const { page } = s;
  const sentence = s.sentences[sentenceId]!;
  await buildCard(s, sentence.words, sentence.text, name);
  const lookTap = await tryTap(page, 'action', 'look');
  const first = await settledValue(page);
  expect.soft(first.value, `${name}: a real tap on look did not resolve the first feedback promise to look (tap: ${lookTap}, settled: ${first.settled})`).toBe('look');
  const bare = await layoutOf(page);
  expect(kindCount(bare, 'action'), `${name}: ${kindCount(bare, 'action')} action targets after the look tap, the row must be gone`).toBe(0);
  await tapCard(page, 'clear', 'clear');
  const cleared = await layoutOf(page);
  expect(kindCount(cleared, 'tray'), `${name} after Clear: ${kindCount(cleared, 'tray')} tray targets, the redraw proof needs 0`).toBe(0);
  expect.soft(kindCount(cleared, 'action'), `${name} after Clear: ${kindCount(cleared, 'action')} action targets stand while no row was laid`).toBe(0);
  expect.soft(cleared.papers.length, `${name} after Clear: ${cleared.papers.length} feedback paper(s), expected 1`).toBe(1);
  // The re-laid box stands under the Clear and Check row, though no action row stands.
  expectPaperUnderTray(cleared, `${name} after Clear`);
  // The harness lays the second row; it stands under the re-laid box at the gap.
  await page.evaluate(([l, g]) => (window as any).__adv.buttons(l, g), [LOOK_LABEL, GO_LABEL] as [string, string]);
  await observe(page, `${name} second row after a redraw without a row`);
  await expectNoGhost(page, `${name} second row after a redraw without a row`);
  await tapFlow(s, `${name} after a redraw without a row`);
}

// ---------------------------------------------------------------- V8: the re-laid Go chip and a right answer

/**
 * A real tap on the Go chip that the redraw laid again, with the Look chip untouched. File 1 taps the
 * re-laid Look chip and then taps the Go chip of a later row, so the re-laid Go chip has no tap there.
 * Generation 1 is the row of the first `feedback()`; generation 2 is the row of a second `buttons()`.
 */
async function rowV8Go(s: Session, name: string, sentenceId: string): Promise<void> {
  const { page } = s;
  const sentence = s.sentences[sentenceId]!;
  const n = sentence.words.length;
  const goFirst = async (label: string): Promise<void> => {
    const goTap = await tryTap(page, 'action', 'go');
    const done = await settledValue(page);
    expect.soft(done.value, `${label}: a real tap on the re-laid go chip did not resolve the pending promise to go (tap: ${goTap}, settled: ${done.settled}, value: ${String(done.value)})`).toBe('go');
    const after = await layoutOf(page);
    expect.soft(kindCount(after, 'action'), `${label}: ${kindCount(after, 'action')} action targets after the go tap, the row must be gone`).toBe(0);
    const state = await page.evaluate(() => ({ reader: document.querySelectorAll('.reader.on').length, awaiting: (window as any).__apk3d.game().card().awaiting as string | null }));
    expect.soft(state.reader, `${label}: a reader opened during an injected row`).toBe(0);
    expect.soft(state.awaiting, `${label}: the game card state changed during an injected row`).toBe(s.awaiting0);
  };
  // Generation 1: Clear, one token, a second token (three redraws: an odd count, so a mutation that
  // swaps the two ids once per re-layout does not cancel itself), then the Go chip first.
  await buildCard(s, sentence.words, sentence.text, name);
  await clearThenToken(s, name, 'gen1', n);
  const second = (await layoutOf(page)).targets.find((t) => t.kind === 'token');
  expect(second, `${name} gen1: no second token target`).toBeDefined();
  await tapCard(page, 'token', second!.id);
  const placed = await layoutOf(page);
  expect(kindCount(placed, 'token'), `${name} gen1: ${kindCount(placed, 'token')} token targets after the second token, the redraw proof needs ${n - 2}`).toBe(n - 2);
  expect(kindCount(placed, 'tray'), `${name} gen1: ${kindCount(placed, 'tray')} tray targets after the second token, the redraw proof needs 2`).toBe(2);
  await goFirst(`${name} generation 1`);
  // Generation 2: Look takes the first row, buttons() lays a second row, Clear and one token redraw it, then Go first.
  await buildCard(s, sentence.words, sentence.text, name);
  const lookTap = await tryTap(page, 'action', 'look');
  const first = await settledValue(page);
  expect.soft(first.value, `${name}: a real tap on look did not resolve the first feedback promise to look (tap: ${lookTap}, settled: ${first.settled})`).toBe('look');
  await page.evaluate(([l, g]) => (window as any).__adv.buttons(l, g), [LOOK_LABEL, GO_LABEL] as [string, string]);
  await clearThenToken(s, name, 'gen2', n);
  await goFirst(`${name} generation 2`);
}

/**
 * A right answer: `feedback(true, text)` has no action row and resolves at once, and the tray controls
 * stay tappable while the game waits. A Clear tap redraws the tray, and the box stands under it again.
 */
async function rowV8Right(s: Session, name: string, sentenceId: string): Promise<void> {
  const { page } = s;
  const sentence = s.sentences[sentenceId]!;
  await buildTray(s, sentence.words, name);
  await tapCard(page, 'check', 'check');
  await page.waitForFunction(() => (window as any).__adv.arrangeDone === true, undefined, { timeout: 5000, polling: 100 });
  const value = await page.evaluate(async () => (await (window as any).__card2dLive.feedback(true, '<b>Right!</b>')) as string | null);
  expect.soft(value, `${name}: feedback without actions resolved to ${String(value)}, expected null`).toBeNull();
  const first = await layoutOf(page);
  expect.soft(first.papers.length, `${name}: ${first.papers.length} feedback paper(s) before Clear, expected 1`).toBe(1);
  expectPaperUnderTray(first, `${name} before Clear`);
  expect.soft(kindCount(first, 'action'), `${name}: ${kindCount(first, 'action')} action targets on a right answer`).toBe(0);
  await tapCard(page, 'clear', 'clear');
  const cleared = await layoutOf(page);
  expect(kindCount(cleared, 'tray'), `${name} after Clear: ${kindCount(cleared, 'tray')} tray targets, the redraw proof needs 0`).toBe(0);
  expect(kindCount(cleared, 'token'), `${name} after Clear: ${kindCount(cleared, 'token')} token targets, the redraw proof needs ${sentence.words.length}`).toBe(sentence.words.length);
  expect.soft(cleared.papers.length, `${name}: ${cleared.papers.length} feedback paper(s) after Clear, expected 1`).toBe(1);
  expectPaperUnderTray(cleared, `${name} after Clear`);
  expect.soft(kindCount(cleared, 'action'), `${name}: ${kindCount(cleared, 'action')} action targets appeared after Clear`).toBe(0);
  const bottom = cleared.box.y + cleared.y;
  expect.soft(Number.isFinite(bottom) && bottom <= s.H + 0.01, `${name} after Clear: the card bottom ${bottom} lies below the game height ${s.H}`).toBe(true);
  // The card holds one box of text: the redraw removed the old one.
  const texts = await textsOf(page);
  const rights = texts.filter((t) => t.text === 'Right!').length;
  expect.soft(rights, `${name}: ${rights} Text objects with the right-answer text, an old box stays`).toBe(1);
}

// ---------------------------------------------------------------- V5: a content height of 0 and calls after hide()

async function rowV5Empty(s: Session, name: string): Promise<void> {
  const { page } = s;
  await page.evaluate(([l, g]) => {
    const w = window as any;
    w.__card2dLive.begin();
    w.__adv.feedback('', l, g);
  }, [LOOK_LABEL, GO_LABEL] as [string, string]);
  const layout = await observe(page, `${name} empty markup`);
  const finite = [layout.y, layout.box.x, layout.box.y, ...layout.targets.flatMap((t) => [t.x, t.y]), ...layout.papers.flatMap((p) => [p.x, p.y, p.w, p.h])].every((n) => Number.isFinite(n));
  expect.soft(finite, `${name}: a coordinate of the empty-markup card is not finite`).toBe(true);
  expect.soft(layout.y > 0, `${name}: the content height ${layout.y} is not positive`).toBe(true);
  await tapFlow(s, `${name} empty markup`);
  // No actions: the call resolves at once with null and the card holds a finite paper.
  const noActions = await page.evaluate(async () => {
    const w = window as any;
    w.__card2dLive.begin();
    const value = await w.__card2dLive.feedback(true, '');
    return { value, y: w.__card2dLive.y as number, top: w.__card2dLive.box.y as number };
  });
  expect.soft(noActions.value, `${name}: feedback without actions resolved to ${String(noActions.value)}, expected null`).toBeNull();
  expect.soft(Number.isFinite(noActions.y) && Number.isFinite(noActions.top), `${name}: feedback without actions left a non-finite height ${noActions.y} or top ${noActions.top}`).toBe(true);
  expect(s.dev.errors, `${name}: page errors during the empty-markup rows`).toEqual([]);
}

async function rowV5PostHide(s: Session, name: string): Promise<void> {
  const result = await s.page.evaluate(([l, g]) => (window as any).__adv.postHide(l, g) as Promise<{ errors: string[]; targets: number; y: number; boxNull: boolean }>, [LOOK_LABEL, GO_LABEL] as [string, string]);
  record(name, result);
  expect.soft(result.errors, `${name}: a call after hide() threw or rejected`).toEqual([]);
  expect.soft(result.targets, `${name}: ${result.targets} targets after hide(), expected 0`).toBe(0);
  expect.soft(result.boxNull, `${name}: the box is not null after the calls that follow hide()`).toBe(true);
  expect.soft(Number.isFinite(result.y), `${name}: the content height ${result.y} is not finite after the calls that follow hide()`).toBe(true);
  expect(s.dev.errors, `${name}: page errors after the calls that follow hide()`).toEqual([]);
}

async function rowV5Zero(s: Session, name: string): Promise<void> {
  const result = await s.page.evaluate(
    () =>
      (window as any).__adv.zeroArea() as {
        errors: string[];
        H: number;
        lineError: string | null;
        cards: { anchor: string; h: number; boxX: number; boxY: number; paper: { x: number; y: number; w: number; h: number } | null }[];
      },
  );
  record(name, { lineError: result.lineError, cards: result.cards.length });
  expect.soft(result.errors, `${name}: fit() on a card with an area of zero size threw`).toEqual([]);
  expect(result.cards.length, `${name}: ${result.cards.length} readings, expected 6 (two anchors, three heights)`).toBe(6);
  for (const card of result.cards) {
    const numbers = [card.boxX, card.boxY, ...(card.paper ? [card.paper.x, card.paper.y, card.paper.w, card.paper.h] : [Number.NaN])];
    expect.soft(numbers.every((n) => Number.isFinite(n)), `${name} ${card.anchor} h ${card.h}: a number of the card is not finite: ${JSON.stringify(card)}`).toBe(true);
    // The rule still holds on a zero-size area: the card bottom is at most the game height.
    expect.soft(card.boxY + card.h <= result.H + 1e-6, `${name} ${card.anchor} h ${card.h}: the card bottom ${card.boxY + card.h} lies below the game height ${result.H}`).toBe(true);
  }
  expect(s.dev.errors, `${name}: page errors after the zero-size cards`).toEqual([]);
}

// ---------------------------------------------------------------- V7: the native-answers card

const LABEL_FIXTURE = 'tests/fixtures/stories/pip-and-the-red-car/story.json';

/** The longest vocabulary label of the fixture pack, as the crowded round of magic-defense shows it. */
function longestLabel(): string {
  const story = JSON.parse(readFileSync(resolve(process.cwd(), LABEL_FIXTURE), 'utf8')) as { vocabulary: { translation: string }[] };
  const longest = story.vocabulary.map((w) => w.translation).reduce((a, b) => (b.length > a.length ? b : a));
  return `${longest}/${longest}/${longest}`;
}

interface NativeRead {
  canvas: Box;
  H: number;
  W: number;
  boxY: number;
  y: number;
  bottom: number;
  paperH: number | null;
  chips: (Box & { id: string; cx: number; cy: number; hit: string | null })[];
  buttons: (Box & { id: string })[];
  active: boolean;
  chosen: string | null;
}

const area = (b: Box): number => Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);
const overlap = (a: Box, b: Box): number => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const insideCanvas = (b: Box, c: Box): boolean => b.left >= c.left - 0.5 && b.right <= c.right + 0.5 && b.top >= c.top - 0.5 && b.bottom <= c.bottom + 0.5;
const nativeRead = (page: Page): Promise<NativeRead> => page.evaluate(() => (window as any).__adv.nativeRead() as NativeRead);

/**
 * The contract of the native layer (tolerances of views-live-2d-answer-geometry): each DOM button covers
 * at least 70 percent of its drawn chip, no two buttons overlap, every button lies inside the canvas, and
 * the element at a chip centre is that chip's button.
 */
function expectNativeAligned(read: NativeRead, label: string, options: { chipsInside: boolean }): void {
  expect.soft(read.chips.length > 0 && read.chips.length === read.buttons.length, `${label}: ${read.chips.length} chips and ${read.buttons.length} buttons`).toBe(true);
  for (const chip of read.chips) {
    const button = read.buttons.find((b) => b.id === chip.id);
    expect.soft(button !== undefined, `${label}: no native button for answer ${chip.id}`).toBe(true);
    if (!button) continue;
    const shared = overlap(button, chip);
    const smaller = Math.min(area(button), area(chip));
    const percent = smaller > 0 ? (shared / smaller) * 100 : 0;
    const chipInside = insideCanvas(chip, read.canvas);
    if (options.chipsInside || chipInside) {
      expect.soft(percent >= 70, `${label}: native button ${chip.id} covers only ${percent.toFixed(1)}% of its drawn chip (limit 70%); chip ${JSON.stringify([chip.left, chip.top, chip.right, chip.bottom].map(round2))} button ${JSON.stringify([button.left, button.top, button.right, button.bottom].map(round2))}`).toBe(true);
      expect.soft(chip.hit, `${label}: the element at the centre of chip ${chip.id} is the button of ${String(chip.hit)}`).toBe(chip.id);
    }
    expect.soft(insideCanvas(button, read.canvas), `${label}: native button ${chip.id} lies outside the canvas ${JSON.stringify(read.canvas)}`).toBe(true);
  }
  for (let i = 0; i < read.buttons.length; i++) {
    for (let j = i + 1; j < read.buttons.length; j++) {
      const a = read.buttons[i]!;
      const b = read.buttons[j]!;
      const shared = overlap(a, b);
      expect.soft(shared <= 0.5, `${label}: native buttons ${a.id} and ${b.id} overlap by ${shared.toFixed(1)} CSS px^2 (limit 0)`).toBe(true);
    }
  }
}

const ANSWER_CSS = 'src/games/magic-defense/view2d/magic-defense-2d.css';

/** The style of the native answer buttons lives with magic-defense; the own native card needs it on this page. */
async function ensureAnswerStyle(page: Page): Promise<void> {
  const css = readFileSync(resolve(process.cwd(), ANSWER_CSS), 'utf8');
  await page.evaluate((content) => {
    if (document.getElementById('adv-answer-css')) return;
    const style = document.createElement('style');
    style.id = 'adv-answer-css';
    style.textContent = content;
    document.head.append(style);
  }, css);
}

async function nativeCard(s: Session, pad: number | null): Promise<NativeRead> {
  const { page } = s;
  await ensureAnswerStyle(page);
  const label = longestLabel();
  await page.evaluate(([labels, prompt]) => (window as any).__adv.nativeBuild(labels, prompt), [[label, 'short', 'a middle label here', 'another'], 'Which meaning fits the word?'] as [string[], string]);
  if (pad !== null) await page.evaluate((target) => (window as any).__adv.padTo(target), pad);
  await page.waitForFunction(() => (window as any).__adv.nativeRead().buttons.length > 0, undefined, { timeout: 5000, polling: 100 });
  return nativeRead(page);
}

async function rowV7A(s: Session, name: string): Promise<void> {
  const { page } = s;
  try {
    // 1. The card as magic-defense builds it: the answers, the mark, and a feedback line; it fits.
    const fits = await nativeCard(s, null);
    record(name, { phase: 'fits', H: fits.H, W: fits.W, boxY: fits.boxY, y: fits.y, bottom: fits.bottom });
    expect(fits.bottom <= fits.H + 0.01, `${name}: the first card is not a fitting card (bottom ${fits.bottom} against game height ${fits.H})`).toBe(true);
    expectNativeAligned(fits, `${name} fitting card`, { chipsInside: true });
    // 2. The same card with trailing height so that its bottom is 3 px below the canvas before the move.
    const moved = await nativeCard(s, fits.H - 8 + 3);
    record(name, { phase: 'moved', H: moved.H, boxY: moved.boxY, y: moved.y, bottom: moved.bottom, paperH: moved.paperH });
    expect(moved.y > moved.H - 8, `${name}: the padded card height ${moved.y} does not need the move (limit ${moved.H - 8})`).toBe(true);
    expect.soft(Math.abs(moved.bottom - moved.H) <= 0.5, `${name}: the moved card bottom ${moved.bottom} is not at the game height ${moved.H}`).toBe(true);
    expect.soft(moved.paperH !== null && Math.abs(moved.paperH - moved.y) <= 0.01, `${name}: the paper height ${moved.paperH} differs from the content height ${moved.y}`).toBe(true);
    expectNativeAligned(moved, `${name} moved card`, { chipsInside: true });
    // 3. A resize: the card reflows and the buttons follow the chips (the phone size grows by 40 CSS px).
    const view = page.viewportSize()!;
    const before = await nativeRead(page);
    const width0 = before.canvas.right - before.canvas.left;
    await page.setViewportSize({ width: view.width + 40, height: view.height + 72 });
    await page
      .waitForFunction((w0) => Math.abs(document.querySelector('.game-layer canvas')!.getBoundingClientRect().width - w0) > 1, width0, { timeout: 8000, polling: 100 })
      .catch(() => undefined);
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done())))));
    const resized = await nativeRead(page);
    record(name, { phase: 'resized', active: resized.active, H: resized.H, boxY: resized.boxY, y: resized.y, bottom: resized.bottom, viewport: page.viewportSize() });
    expect(resized.active, `${name}: the scene is not active after the resize`).toBe(true);
    expectNativeAligned(resized, `${name} after the resize`, { chipsInside: resized.bottom <= resized.H + 0.5 && resized.boxY >= 0 });
    // 4. A real tap at a chip centre reaches that answer.
    const target = resized.chips.find((c) => c.cx >= resized.canvas.left && c.cx <= resized.canvas.right && c.cy >= resized.canvas.top && c.cy <= resized.canvas.bottom);
    expect(target, `${name}: no answer chip inside the canvas to tap`).toBeDefined();
    await tapPoint(page, { x: target!.cx, y: target!.cy });
    await page.waitForFunction((id) => (window as any).__adv.chosen === id, target!.id, { timeout: 5000, polling: 100 }).catch(() => undefined);
    const chosen = (await nativeRead(page)).chosen;
    expect.soft(chosen, `${name}: a real tap at the centre of chip ${target!.id} chose ${String(chosen)}`).toBe(target!.id);
  } finally {
    await page.evaluate(() => (window as any).__adv.nativeDone()).catch(() => undefined);
  }
}

/** Review B RB-3: a native card taller than the canvas (120 game px of trailing height above the game height). */
function nativeOverTall(s: Session): Promise<NativeRead> {
  return nativeCard(s, s.H + 120);
}

// ---------------------------------------------------------------- tests

describe('Card2D over-tall card, adversarial rows', () => {
  it('V1-P: the tallest sentence cards s-2, s-7, and s-11 keep look and go reachable at three states on DEVICES.P', async () => {
    const s = await session('P');
    for (const id of ['s-2', 's-7', 's-11']) await rowV1(s, 'V1-P', id);
  }, 240000);

  it('V1-Q: the tallest sentence cards s-4 and s-10 keep look and go reachable at three states on PHONE_780', async () => {
    const s = await session('Q');
    for (const id of ['s-4', 's-10']) await rowV1(s, 'V1-Q', id);
  }, 240000);

  it('V1-L: the tallest sentence cards s-7 and s-10 keep look and go reachable at three states on DEVICES.L', async () => {
    const s = await session('L');
    for (const id of ['s-7', 's-10']) await rowV1(s, 'V1-L', id);
  }, 240000);

  it('V2-P: a one-row tray (4 words) and a two-row tray (the full sentence) keep the gap and the targets', async () => {
    const s = await session('P');
    const sentence = s.sentences['s-2']!;
    const short = sentence.words.slice(0, 4);
    await rowV2(s, 'V2-P', short, short.join(' '), 1);
    await rowV2(s, 'V2-P', sentence.words, sentence.text, 2);
  }, 240000);

  it('V3-P: a card that fits keeps the geometry of the old fit() and a taller card ends at the canvas edge (game 480x960)', async () => {
    await rowV3(await session('P'), 'V3-P');
  }, 240000);

  it('V3-L: a card that fits keeps the geometry of the old fit() and a taller card ends at the canvas edge (game 853x480)', async () => {
    await rowV3(await session('L'), 'V3-L');
  }, 240000);

  it('V4-L: a redraw of the second generation row keeps one Look and one Continue chip on DEVICES.L', async () => {
    await rowV4Second(await session('L'), 'V4-L', 's-10');
  }, 240000);

  it('V4-N: a redraw while no action row stands lays the next row under the re-laid box on DEVICES.P', async () => {
    await rowV4NoRow(await session('P'), 'V4-N', 's-7');
  }, 240000);

  it('V8-G: a real tap on the re-laid go chip resolves go, in the first and in the second generation row, on DEVICES.P', async () => {
    await rowV8Go(await session('P'), 'V8-G', 's-2');
  }, 240000);

  it('V8-R: a right answer (feedback without actions) is laid again under the tray after a Clear tap on DEVICES.P', async () => {
    await rowV8Right(await session('P'), 'V8-R', 's-4');
  }, 240000);

  it('V5-E: feedback with an empty markup keeps finite geometry and reachable actions on DEVICES.P', async () => {
    await rowV5Empty(await session('P'), 'V5-E');
  }, 240000);

  it('V5-H: calls on a card after hide() do not throw, reject, or leave a target', async () => {
    await rowV5PostHide(await session('P'), 'V5-H');
  }, 240000);

  it('V5-Z: a card with an area of zero size keeps finite geometry for both anchors', async () => {
    await rowV5Zero(await session('P'), 'V5-Z');
  }, 240000);

  it('V7-A320: the native answer buttons follow a card that fit() moves, at 320x568, and after a resize', async () => {
    await rowV7A(await session('S'), 'V7-A320');
  }, 240000);

  it('V7-A360: the native answer buttons follow a card that fit() moves, at 360x640, and after a resize', async () => {
    await rowV7A(await session('T'), 'V7-A360');
  }, 240000);

  it('V7-B: a native card taller than the canvas ends at the canvas edge and its buttons stay inside the canvas', async () => {
    const s = await session('S');
    const { page } = s;
    try {
      const read = await nativeOverTall(s);
      const above = read.chips.filter((c) => c.top < read.canvas.top - 0.5).length;
      const clamped = read.buttons.filter((b) => Math.abs(b.top - read.canvas.top) <= 0.5).length;
      record('V7-B', { H: read.H, boxY: read.boxY, y: read.y, bottom: read.bottom, chipsAbove: above, buttonsClampedToTop: clamped });
      expect(read.y > read.H, `V7-B: the card height ${read.y} is not above the game height ${read.H}`).toBe(true);
      expect(above, `V7-B: no chip stands above the canvas, the row does not reach the case of RB-3`).toBeGreaterThan(0);
      expect.soft(Math.abs(read.bottom - read.H) <= 0.5, `V7-B: the card bottom ${read.bottom} is not at the game height ${read.H}`).toBe(true);
      expect.soft(read.paperH !== null && Math.abs(read.paperH - read.y) <= 0.01, `V7-B: the paper height ${read.paperH} differs from the content height ${read.y}`).toBe(true);
      for (const b of read.buttons) expect.soft(insideCanvas(b, read.canvas), `V7-B: native button ${b.id} lies outside the canvas`).toBe(true);
    } finally {
      await page.evaluate(() => (window as any).__adv.nativeDone()).catch(() => undefined);
    }
  }, 240000);

  // RB-3 (Review B Nit, no shipped card reaches it): the contract that an answer button stays on its chip, or
  // that no two buttons stack, does not hold for a native card taller than the canvas. The row states the
  // contract and is marked as an expected failure. When the Nit is resolved, the row fails as an unexpected pass.
  it.fails('V7-B-contract (RB-3 Nit): no two native buttons overlap on a native card taller than the canvas', async () => {
    const s = await session('S');
    const { page } = s;
    try {
      const read = await nativeOverTall(s);
      expect(read.y > read.H, `V7-B-contract: the card height ${read.y} is not above the game height ${read.H}`).toBe(true);
      expectNativeAligned(read, 'V7-B-contract over-tall native card', { chipsInside: false });
    } finally {
      await page.evaluate(() => (window as any).__adv.nativeDone()).catch(() => undefined);
    }
  }, 240000);
});
