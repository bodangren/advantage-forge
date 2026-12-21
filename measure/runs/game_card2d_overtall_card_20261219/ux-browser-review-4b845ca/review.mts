/**
 * UX browser review of the Card2D over-tall card fix (track game_card2d_overtall_card_20261219, Phase 1,
 * run 13373 (re-run of the run 13196 script at HEAD 4b845cad)). Audit role: this script only reads the product and writes evidence next to itself.
 *
 * Part 1 (injected cards, the live Card2D with its public methods, real pointer taps):
 *   the tallest sentence card (s-1 of aunt-anna-and-the-band, 8 tokens, 2 tray rows) on DEVICES.P,
 *   PHONE_780, DEVICES.L at five states: first draw, after Clear, after a token tap, a synthetic
 *   over-tall card (height H + 1 and a taller one), plus a control card that fits and must not move.
 *   At each state: screenshot, reach facts for look and go, a real tap on each.
 * Part 2 (the live game flow, real taps, a fixed seed): wrong answers until the Look action,
 *   Clear on the sentence card, Look (the reader opens), close, Continue (the card ends).
 *
 * Run: PROJECT_DEV_URL=http://127.0.0.1:5491/ node_modules/.bin/tsx <this file>
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { DEVICES, closeLookBack, savedState, startGame, tapLookUntilReader, wrongUntilLookBack, type Dev } from '../../../../tests/host/thai-shots.js';

const ROOT = '/home/daniebo/Desktop/advantage-forge';
const OUT = join(ROOT, 'measure/runs/game_card2d_overtall_card_20261219/ux-browser-review-4b845ca');
const SHOTS = join(OUT, process.env.UX_SHOTS ?? 'shots');
// Size limit of the evidence folder (8 MB): UX_SHOT_STATES and UX_LIVE_SHOTS list the states and live steps that keep a screenshot.
// An empty list keeps every screenshot (the run 13196 behaviour). The checks run in every state either way.
const SHOT_STATES = new Set((process.env.UX_SHOT_STATES ?? '').split(',').filter(Boolean));
const LIVE_SHOTS = new Set((process.env.UX_LIVE_SHOTS ?? '').split(',').filter(Boolean));
mkdirSync(SHOTS, { recursive: true });
const BASE = process.env.PROJECT_DEV_URL ?? '';
if (!BASE) throw new Error('PROJECT_DEV_URL is not set');
const STORY = 'aunt-anna-and-the-band';
const B_STORY = 'mias-balloon-animals';
const index = JSON.parse(readFileSync(join(ROOT, 'demo/public/stories/index.json'), 'utf8')) as { id: string; level: string }[];
const levelOf = (id: string): string => index.find((r) => r.id === id)!.level.replace(/\+$/, '');
const QUERY = '?qc=1&renderer=phaser';
const CARD2D_URL = `/@fs${ROOT}/src/apk3d/view2d/card2d.ts`;
const LOOK_LABEL = '📖 Look in the story';
const GO_LABEL = 'Continue';
const GAP = 8;
const PHONE_780 = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const SPECS = { P: DEVICES.P, Q: PHONE_780, L: DEVICES.L } as const;
type Key = keyof typeof SPECS;
const NAMES: Record<Key, string> = { P: 'DEVICES.P', Q: 'PHONE_780', L: 'DEVICES.L' };

const seedInitScript = (seed: number): string => `{
  const real = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = (array) => {
    if (array instanceof Uint32Array && array.length === 1) {
      array[0] = ${seed} >>> 0;
      return array;
    }
    return real(array);
  };
}`;

// ---------------------------------------------------------------- the page side

const PAGE_API = `(() => {
  const w = window;
  const co = (w.__co = {});
  co.cur = null;
  co.arrangeDone = false;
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
  co.begin = (words, pillText, askText) => {
    const card = w.__card2dLive;
    card.begin();
    card.pill(pillText, 0x7a5af8, '');
    card.line(askText, 15, '#6a5a8a', { bold: false });
    const tokens = words.map((text, i) => ({ id: 't' + (i + 1), text: text }));
    co.arrangeDone = false;
    card.arrange(tokens, { empty: 'Tap the words in order', clear: 'Clear', check: 'Check \\u2713' }).then(() => { co.arrangeDone = true; });
    return tokens;
  };
  co.actions = (look, go) => [{ id: 'look', label: look, soft: true }, { id: 'go', label: go }];
  co.feedback = (markup, look, go) => co.track(w.__card2dLive.feedback(false, markup, co.actions(look, go)));
  co.buttons = (look, go) => co.track(w.__card2dLive.buttons(co.actions(look, go)));
  co.control = (look, go) => {
    const card = w.__card2dLive;
    card.begin();
    card.pill('Your turn', 0x7a5af8, '');
    card.line('Which word goes in the gap?', 15, '#6a5a8a', { bold: false });
    card.line('The cat ___ on the mat.', 20);
    card.choose([{ id: 'o1', text: 'sat' }, { id: 'o2', text: 'ran' }, { id: 'o3', text: 'ate' }]);
    co.track(card.feedback(false, 'Not quite. The answer is <b>sat</b>', co.actions(look, go)));
  };
  co.geo = () => {
    const card = w.__card2dLive;
    const box = card.box;
    const scene = card.scene;
    const H = scene.scale.height;
    const a = card.area();
    const h = card.y;
    const oldTop = card.anchor === 'bottom' ? Math.max(8, a.y + a.height - h) : Math.max(8, Math.min(a.y, H - 8 - h));
    const above = [];
    const below = [];
    const visit = (o) => {
      let b = null;
      try { b = o.getBounds(); } catch (e) { b = null; }
      if (!b) return;
      const label = o.type === 'Text' ? o.text : 'chip:' + (o.list || []).filter((c) => c.type === 'Text').map((c) => c.text).join('|');
      if (b.y < 0) above.push({ text: label, top: Math.round(b.y * 100) / 100, bottom: Math.round((b.y + b.height) * 100) / 100 });
      if (b.y + b.height > H) below.push({ text: label, top: Math.round(b.y * 100) / 100, bottom: Math.round((b.y + b.height) * 100) / 100 });
    };
    for (const o of box.list) if (o.type === 'Text' || o.type === 'Container') visit(o);
    return {
      H: H, W: scene.scale.width, anchor: card.anchor, area: { x: a.x, y: a.y, width: a.width, height: a.height },
      boxX: box.x, boxTop: box.y, height: h, bottom: box.y + h, oldTop: oldTop, oldBottom: oldTop + h,
      fitsOld: oldTop + h <= H, above: above, below: below,
    };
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
    const chipOf = (t) => box.list.find((o) => o.type === 'Container' && o.x === t.x && o.y === t.y);
    const local = card.local.map((t) => { const c = t.kind === 'action' ? chipOf(t) : null; return { kind: t.kind, id: t.id, x: t.x, y: t.y, chipHeight: c ? c.height : null, chipWidth: c ? c.width : null }; });
    const targets = card.targets.map((t) => ({ kind: t.kind, id: t.id, x: t.x, y: t.y }));
    return { box: { x: box.x, y: box.y }, y: card.y, cardW: cardW, papers: papers, local: local, targets: targets };
  };
  co.texts = () => {
    const out = [];
    const walk = (list) => { for (const o of list) { if (o.type === 'Text') out.push(o.text); else if (o.list) walk(o.list); } };
    walk(w.__card2dLive.box.list);
    return out;
  };
  return true;
})()`;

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

interface Tap {
  awaiting: string | null;
  target: { x: number; y: number } | null;
  css: { x: number; y: number } | null;
}
const round2 = (n: number): number => Math.round(n * 100) / 100;
const log = (msg: string): void => console.log(`[ux-review] ${msg}`);

async function readTap(page: Page, kind: string, id: string): Promise<Tap> {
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
async function stableTap(page: Page, kind: string, id: string, timeoutMs = 8000): Promise<Tap> {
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
async function tapPoint(page: Page, css: { x: number; y: number }): Promise<void> {
  if (page.viewportSize()!.width < 700) await page.touchscreen.tap(css.x, css.y);
  else await page.mouse.click(css.x, css.y);
}
async function tapCard(page: Page, kind: string, id: string): Promise<void> {
  const t = await stableTap(page, kind, id);
  if (!t.target || !t.css) throw new Error(`No ${kind} ${id} on the card`);
  await tapPoint(page, t.css);
  await page.waitForTimeout(160);
}
async function tryTap(page: Page, kind: string, id: string): Promise<string> {
  try {
    await tapCard(page, kind, id);
    return 'tapped';
  } catch (error) {
    return String(error);
  }
}

interface Reach {
  id: string;
  found: boolean;
  gameY: number | null;
  gameX: number | null;
  cssX: number | null;
  cssY: number | null;
  canvas: { x: number; y: number; width: number; height: number } | null;
  viewport: { width: number; height: number };
  gameSize: { width: number; height: number } | null;
  hit: string | null;
  hitIsCanvas: boolean;
  insideCanvas: boolean;
  insideViewport: boolean;
  chipCss: { w: number; h: number } | null;
  distanceToCanvasBottomCss: number | null;
}
const reachOf = (page: Page, id: string): Promise<Reach> =>
  page.evaluate((i) => {
    const w = window as any;
    const size = w.__apk3d.game().size() as { width: number; height: number };
    const t = (w.__apk3d.game().card().targets as { kind: string; id: string; x: number; y: number }[]).find((x) => x.kind === 'action' && x.id === i) ?? null;
    const canvas = document.querySelector('.game-layer canvas') as HTMLCanvasElement | null;
    const rect = canvas ? canvas.getBoundingClientRect() : null;
    const out: Reach = {
      id: i, found: t !== null, gameY: null, gameX: null, cssX: null, cssY: null,
      canvas: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
      viewport: { width: innerWidth, height: innerHeight }, gameSize: size, hit: null, hitIsCanvas: false,
      insideCanvas: false, insideViewport: false, chipCss: null, distanceToCanvasBottomCss: null,
    };
    if (!t || !rect || !canvas) return out;
    out.gameX = t.x;
    out.gameY = t.y;
    out.cssX = rect.x + (t.x * rect.width) / size.width;
    out.cssY = rect.y + (t.y * rect.height) / size.height;
    out.insideCanvas = out.cssX >= rect.x && out.cssX <= rect.x + rect.width && out.cssY >= rect.y && out.cssY <= rect.y + rect.height;
    out.insideViewport = out.cssX >= 0 && out.cssX <= innerWidth && out.cssY >= 0 && out.cssY <= innerHeight;
    const sc = rect.height / size.height;
    const card = w.__card2dLive;
    // `card.targets` holds game coordinates; the chip stands at the local coordinates of `card.local`.
    const loc = (card?.local ?? []).find((x: any) => x.kind === 'action' && x.id === i);
    const chip = loc ? card.box.list.find((o: any) => o.type === 'Container' && o.x === loc.x && o.y === loc.y) : null;
    if (chip) out.chipCss = { w: chip.width * sc, h: chip.height * sc };
    // The bottom edge of the action chip against the canvas bottom, in CSS px (positive = inside).
    if (chip) out.distanceToCanvasBottomCss = rect.y + rect.height - (out.cssY + (chip.height * sc) / 2);
    const el = document.elementFromPoint(out.cssX, out.cssY);
    if (el) {
      out.hit = `${el.tagName.toLowerCase()}.${String(el.className || '')}`;
      out.hitIsCanvas = el === canvas || canvas.contains(el);
    }
    return out;
  }, id);

async function settledValue(page: Page, ms = 5000): Promise<{ settled: boolean; value: string | null | undefined }> {
  await page.waitForFunction(() => (window as any).__co.cur?.settled === true, undefined, { timeout: ms, polling: 100 }).catch(() => undefined);
  return page.evaluate(() => {
    const c = (window as any).__co.cur;
    return { settled: c.settled as boolean, value: c.value as string | null | undefined };
  });
}

const reachOk = (r: Reach): boolean => r.found && r.insideCanvas && r.insideViewport && r.hit !== null && r.hitIsCanvas;

interface StateRecord {
  device: string;
  state: string;
  screenshot: string;
  sha256: string;
  geo: Record<string, unknown>;
  gap: number | null;
  actionTargets: { look: number; go: number };
  look: Reach;
  go: Reach;
  coverAtCardTop: string | null;
  flow: Record<string, unknown> | null;
  notes: string[];
  pass: boolean;
}
const records: StateRecord[] = [];
const sha = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex');

async function coverAtCardTop(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const w = window as any;
    const card = w.__card2dLive;
    const size = w.__apk3d.game().size() as { width: number; height: number };
    const canvas = document.querySelector('.game-layer canvas') as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const gy = Math.max(card.box.y, 0) + 14;
    const gx = card.box.x + card.width / 2;
    const el = document.elementFromPoint(rect.x + (gx * rect.width) / size.width, rect.y + (gy * rect.height) / size.height);
    return el ? `${el.tagName.toLowerCase()}.${String(el.className || '')}` : null;
  });
}

/** Screenshot + reach + geometry of the present state; then the real-tap flow (look, buttons again, go). */
async function capture(page: Page, key: Key, state: string, opts: { flow: boolean }): Promise<StateRecord> {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  await page.waitForTimeout(250);
  const shotWanted = SHOT_STATES.size === 0 || SHOT_STATES.has(state);
  const file = join(SHOTS, `${key}-${state}.png`);
  if (shotWanted) await page.screenshot({ path: file, scale: 'css' });
  const geo = (await page.evaluate(() => (window as any).__co.geo())) as Record<string, any>;
  const layout = (await page.evaluate(() => (window as any).__co.layout())) as { papers: { y: number; h: number }[]; local: { kind: string; id: string; y: number; chipHeight: number | null }[]; targets: { kind: string; id: string }[] };
  const paper = layout.papers[layout.papers.length - 1];
  const lookLocal = layout.local.find((t) => t.kind === 'action' && t.id === 'look');
  const gap = paper && lookLocal && lookLocal.chipHeight != null ? round2(lookLocal.y - lookLocal.chipHeight / 2 - (paper.y + paper.h)) : null;
  const look = await reachOf(page, 'look');
  const go = await reachOf(page, 'go');
  const counts = {
    look: layout.targets.filter((t) => t.kind === 'action' && t.id === 'look').length,
    go: layout.targets.filter((t) => t.kind === 'action' && t.id === 'go').length,
  };
  const cover = await coverAtCardTop(page);
  // Hit test of every card target: which targets lie outside the canvas, and which have a non-canvas element on top.
  const targetHits = await page.evaluate(() => {
    const w = window as any;
    const size = w.__apk3d.game().size() as { width: number; height: number };
    const canvas = document.querySelector('.game-layer canvas') as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const out: { kind: string; id: string; cssX: number; cssY: number; inCanvas: boolean; hit: string | null; hitIsCanvas: boolean }[] = [];
    for (const t of w.__apk3d.game().card().targets as { kind: string; id: string; x: number; y: number }[]) {
      const cssX = rect.x + (t.x * rect.width) / size.width;
      const cssY = rect.y + (t.y * rect.height) / size.height;
      const inCanvas = cssX >= rect.x && cssX <= rect.x + rect.width && cssY >= rect.y && cssY <= rect.y + rect.height;
      const el = inCanvas ? document.elementFromPoint(cssX, cssY) : null;
      out.push({ kind: t.kind, id: t.id, cssX: Math.round(cssX * 10) / 10, cssY: Math.round(cssY * 10) / 10, inCanvas, hit: el ? `${el.tagName.toLowerCase()}.${String(el.className || '')}` : null, hitIsCanvas: !!el && (el === canvas || canvas.contains(el)) });
    }
    return out;
  });
  const blockedTargets = targetHits.filter((t) => !t.inCanvas || !t.hitIsCanvas);
  const notes: string[] = [];
  if (blockedTargets.length) notes.push(`${blockedTargets.length} card target(s) are outside the canvas or covered by another element: ${blockedTargets.map((t) => `${t.kind}:${t.id}@${t.cssY}${t.inCanvas ? ' covered by ' + t.hit : ' outside'}`).join(', ')}`);
  let flow: Record<string, unknown> | null = null;
  if (opts.flow) {
    const lookTap = await tryTap(page, 'action', 'look');
    const first = await settledValue(page);
    let secondRow: { look: boolean; go: boolean } | null = null;
    if (first.value === 'look') {
      await page.evaluate(([l, g]) => (window as any).__co.buttons(l, g), [LOOK_LABEL, GO_LABEL] as [string, string]);
      secondRow = { look: reachOk(await reachOf(page, 'look')), go: reachOk(await reachOf(page, 'go')) };
    }
    const goTap = await tryTap(page, 'action', 'go');
    const second = await settledValue(page);
    const after = await page.evaluate(() => ({ reader: document.querySelectorAll('.reader.on').length, awaiting: (window as any).__apk3d.game().card().awaiting as string | null }));
    flow = { lookTap, lookResolved: first.value, secondRow, goTap, goResolved: second.value, readerOpen: after.reader, awaitingAfter: after.awaiting };
  }
  const flowOk = !flow || (flow.lookResolved === 'look' && flow.goResolved === 'go' && (flow.secondRow as { look: boolean; go: boolean } | null)?.look === true && (flow.secondRow as { look: boolean; go: boolean } | null)?.go === true);
  const gapOk = gap === null ? true : Math.abs(gap - GAP) <= 0.01;
  const bottomOk = (geo.bottom as number) <= (geo.H as number) + 0.01;
  const movedOk = geo.fitsOld ? Math.abs((geo.boxTop as number) - (geo.oldTop as number)) <= 0.01 : true;
  if (!gapOk) notes.push(`gap ${gap} differs from ${GAP}`);
  if (!bottomOk) notes.push(`card bottom ${geo.bottom} lies below the game height ${geo.H}`);
  if (!movedOk) notes.push(`a card that fits moved: top ${geo.boxTop} against the old formula ${geo.oldTop}`);
  if ((geo.above as unknown[]).length > 0) notes.push(`${(geo.above as unknown[]).length} element(s) lie above the canvas top`);
  const pass = reachOk(look) && reachOk(go) && counts.look === 1 && counts.go === 1 && gapOk && bottomOk && movedOk && flowOk;
  const rec: StateRecord = { device: NAMES[key], state, screenshot: shotWanted ? file : '', sha256: shotWanted ? sha(file) : '', geo, gap, actionTargets: counts, look, go, coverAtCardTop: cover, flow, notes, pass, targetHits } as StateRecord;
  records.push(rec);
  log(`${NAMES[key]} ${state}: pass=${pass} H=${geo.H} boxTop=${round2(geo.boxTop as number)} height=${round2(geo.height as number)} bottom=${round2(geo.bottom as number)} look.y=${look.gameY} go.y=${go.gameY} gap=${gap} flow=${JSON.stringify(flow)} notes=${notes.join('; ')}`);
  return rec;
}

// ---------------------------------------------------------------- devices and the card builder

let browser: Browser;
const seedOf = (n: number | undefined): string | null => (n === undefined ? null : seedInitScript(n));

async function openDev(key: Key, story: string, seed?: number): Promise<Dev & { errors: string[] }> {
  const spec = SPECS[key];
  const ctx = await browser.newContext({ viewport: spec.viewport, deviceScaleFactor: spec.deviceScaleFactor, isMobile: spec.isMobile, hasTouch: spec.hasTouch });
  const s = seedOf(seed);
  if (s) await ctx.addInitScript(s);
  await ctx.addInitScript(`localStorage.setItem('chibi-quest', '${JSON.stringify(savedState(story, levelOf(story)))}');`);
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  const errors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  await page.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') return route.abort();
    return route.continue();
  });
  await page.goto(`${BASE}${QUERY}`);
  await page.waitForFunction(() => (window as unknown as { __apk3dReady?: boolean }).__apk3dReady === true, undefined, { timeout: 120000, polling: 250 });
  return {
    device: key === 'L' ? 'L' : 'P',
    ctx,
    page,
    errors,
    consoleErrors,
    aborted: [],
    requested: [],
    close: async () => {
      await ctx.close().catch(() => {});
    },
  };
}

async function waitForAsk(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const w = (window as any).__apk3d.game()?.card().awaiting;
      return w === 'choice' || w === 'order';
    },
    undefined,
    { timeout: 120000, polling: 200 },
  );
}

interface Sentence {
  text: string;
  words: string[];
}

const wrongMarkup = (s: Sentence): string => `Not quite. The answer is <b>${s.text}</b>`;
const explanation = (s: Sentence): string => `The sentence is "${s.text}". Tap the words in this order.`;
const feedbackMarkup = (s: Sentence, repeat = 1, blanks = 0): string => wrongMarkup(s) + `\n${explanation(s)}`.repeat(repeat) + '\n'.repeat(blanks);

/** The tallest card: the 8 words tapped in order (2 tray rows), Check, the feedback with look and go. */
async function buildCard(page: Page, s: Sentence, repeat = 1, blanks = 0): Promise<{ trayRows: number; height: number }> {
  const tokens = (await page.evaluate((words) => (window as any).__co.begin(words, 'Your turn', 'Tap the words to make the sentence.'), s.words)) as { id: string; text: string }[];
  const used = new Set<string>();
  for (const word of s.words) {
    const token = tokens.find((t) => t.text === word && !used.has(t.id));
    if (!token) throw new Error(`No token for the word ${word}`);
    used.add(token.id);
    await tapCard(page, 'token', token.id);
  }
  const pre = (await page.evaluate(() => (window as any).__co.layout())) as { targets: { kind: string; y: number }[] };
  const trayRows = new Set(pre.targets.filter((t) => t.kind === 'tray').map((t) => Math.round(t.y))).size;
  await tapCard(page, 'check', 'check');
  await page.waitForFunction(() => (window as any).__co.arrangeDone === true, undefined, { timeout: 5000, polling: 100 });
  await page.evaluate(([m, l, g]) => (window as any).__co.feedback(m, l, g), [feedbackMarkup(s, repeat, blanks), LOOK_LABEL, GO_LABEL] as [string, string, string]);
  const height = (await page.evaluate(() => (window as any).__co.layout())).y as number;
  return { trayRows, height };
}

async function injected(key: Key): Promise<void> {
  const dev = await openDev(key, STORY);
  const page = dev.page;
  try {
    await page.evaluate(PAGE_API);
    await page.evaluate(CAPTURE);
    await startGame(dev, STORY, '2D');
    await waitForAsk(page);
    const live = await page.evaluate(() => (window as any).__card2dLive != null);
    if (!live) throw new Error(`${NAMES[key]}: the capture of Card2D.begin found no live card`);
    const sentence = (await page.evaluate(() => {
      const s = (window as any).__apk3d.story().sentences.find((x: any) => x.id === 's-1');
      return { text: s.text as string, words: s.words as string[] };
    })) as Sentence;
    const size = (await page.evaluate(() => (window as any).__apk3d.game().size())) as { width: number; height: number };
    log(`${NAMES[key]}: viewport ${JSON.stringify(SPECS[key].viewport)} game ${size.width}x${size.height} sentence "${sentence.text}"`);

    // State 1: the tallest card, first draw.
    const built = await buildCard(page, sentence);
    log(`${NAMES[key]}: tallest card tray rows ${built.trayRows}, height ${round2(built.height)}`);
    await capture(page, key, '1-first-draw', { flow: true });

    // State 2: after a Clear tap while the feedback is open (the defect state).
    await buildCard(page, sentence);
    await tapCard(page, 'clear', 'clear');
    await capture(page, key, '2-after-clear', { flow: true });

    // State 3: after the next token tap while the feedback is open.
    await buildCard(page, sentence);
    await tapCard(page, 'clear', 'clear');
    const tokenId = (await page.evaluate(() => (window as any).__co.layout())).targets.find((t: { kind: string }) => t.kind === 'token').id as string;
    await tapCard(page, 'token', tokenId);
    await capture(page, key, '3-after-token', { flow: true });

    // State 4: the synthetic over-tall card. One repeat gives y1, two give y2: the slope is one repeat.
    const b1 = await buildCard(page, sentence, 1);
    const b2 = await buildCard(page, sentence, 2);
    const slope = b2.height - b1.height;
    // The nearest height at or above H + 1 from n repeats and 0 or 1 blank rows (25 px each), as Row c does.
    let best = { n: 1, blanks: 0, est: Infinity };
    for (let n = 1; n <= 60; n++) {
      for (let blanks = 0; blanks <= 1; blanks++) {
        const est = b1.height + (n - 1) * slope + blanks * 25;
        if (est >= size.height + 1 && est < best.est) best = { n, blanks, est };
      }
    }
    const buildTall = (extraRepeats = 0): Promise<{ trayRows: number; height: number }> => buildCard(page, sentence, best.n + extraRepeats, best.blanks);
    const over = await buildTall();
    log(`${NAMES[key]}: over-tall build y1=${round2(b1.height)} y2=${round2(b2.height)} slope=${round2(slope)} repeats=${best.n} blanks=${best.blanks} predicted=${round2(best.est)} height=${round2(over.height)} H=${size.height}`);
    await capture(page, key, '4-overtall-first-draw', { flow: true });
    // State 4b: the over-tall card after Clear.
    await buildTall();
    await tapCard(page, 'clear', 'clear');
    await capture(page, key, '4b-overtall-after-clear', { flow: true });
    // State 5: a much taller card (4 repeats beyond the minimum): a clear view of the hidden top.
    await buildTall(4);
    await capture(page, key, '5-overtall-much-taller', { flow: true });
    // The accessibility snapshot of the page at the over-tall state (one per device).
    await buildTall();
    const aria = await page.locator('body').ariaSnapshot();
    writeFileSync(join(OUT, `aria-${key}-overtall.yml`), aria);

    // State 6: the control. A default card that fits must not move (the old fit() formula is the oracle).
    await page.evaluate(([l, g]) => (window as any).__co.control(l, g), [LOOK_LABEL, GO_LABEL] as [string, string]);
    await capture(page, key, '6-control-fits', { flow: true });
  } finally {
    writeFileSync(join(OUT, `errors-${key}.json`), JSON.stringify({ pageErrors: dev.errors, consoleErrors: dev.consoleErrors }, null, 2));
    await dev.close();
  }
}

// ---------------------------------------------------------------- part 2: the live game flow

const leavesFeedback = (page: Page): Promise<boolean> =>
  page.waitForFunction(() => (window as any).__apk3d.game().card().awaiting !== 'feedback', undefined, { timeout: 8000, polling: 150 }).then(
    () => true,
    () => false,
  );

async function liveShot(page: Page, key: Key, name: string): Promise<{ file: string; sha256: string }> {
  await page.waitForTimeout(250);
  if (LIVE_SHOTS.size > 0 && ![...LIVE_SHOTS].some((w) => name.endsWith(w))) return { file: '', sha256: '' };
  const file = join(SHOTS, `${key}-live-${name}.png`);
  await page.screenshot({ path: file, scale: 'css' });
  return { file, sha256: sha(file) };
}

const liveRecords: Record<string, unknown>[] = [];

async function liveReach(page: Page): Promise<{ look: Reach; go: Reach; ok: boolean }> {
  // The live card is not the injected one: read the two action targets from the game hook.
  const read = (id: string): Promise<Reach> =>
    page.evaluate((i) => {
      const w = window as any;
      const size = w.__apk3d.game().size() as { width: number; height: number };
      const t = (w.__apk3d.game().card().targets as { kind: string; id: string; x: number; y: number }[]).find((x) => x.kind === 'action' && x.id === i) ?? null;
      const canvas = document.querySelector('.game-layer canvas') as HTMLCanvasElement | null;
      const rect = canvas ? canvas.getBoundingClientRect() : null;
      const out: any = { id: i, found: t !== null, gameY: null, gameX: null, cssX: null, cssY: null, canvas: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null, viewport: { width: innerWidth, height: innerHeight }, gameSize: size, hit: null, hitIsCanvas: false, insideCanvas: false, insideViewport: false, chipCss: null, distanceToCanvasBottomCss: null };
      if (!t || !rect || !canvas) return out;
      out.gameX = t.x;
      out.gameY = t.y;
      out.cssX = rect.x + (t.x * rect.width) / size.width;
      out.cssY = rect.y + (t.y * rect.height) / size.height;
      out.insideCanvas = out.cssX >= rect.x && out.cssX <= rect.x + rect.width && out.cssY >= rect.y && out.cssY <= rect.y + rect.height;
      out.insideViewport = out.cssX >= 0 && out.cssX <= innerWidth && out.cssY >= 0 && out.cssY <= innerHeight;
      const el = document.elementFromPoint(out.cssX, out.cssY);
      if (el) {
        out.hit = `${el.tagName.toLowerCase()}.${String(el.className || '')}`;
        out.hitIsCanvas = el === canvas || canvas.contains(el);
      }
      return out;
    }, id);
  const look = await read('look');
  const go = await read('go');
  return { look, go, ok: reachOk(look) && reachOk(go) };
}

async function live(key: Key, seeds: number[]): Promise<void> {
  for (const seed of seeds) {
    const dev = await openDev(key, B_STORY, seed);
    const page = dev.page;
    const rec: Record<string, unknown> = { device: NAMES[key], seed, steps: [] as unknown[] };
    const steps = rec.steps as Record<string, unknown>[];
    let sentenceTurn = 0;
    try {
      await startGame(dev, B_STORY, '2D');
      for (let turn = 1; turn <= 4 && sentenceTurn === 0; turn++) {
        const look = await wrongUntilLookBack(dev, '2D');
        if (!look.offered) throw new Error(`seed ${seed} turn ${turn}: the Look action was not offered`);
        await closeLookBack(page);
        await page.waitForFunction(() => (window as any).__apk3d.game().card().awaiting === 'feedback', undefined, { timeout: 8000, polling: 150 });
        const kinds = (await page.evaluate(() => ((window as any).__apk3d.game().card().targets as { kind: string }[]).map((t) => t.kind))) as string[];
        const r0 = await liveReach(page);
        if (kinds.includes('clear')) {
          sentenceTurn = turn;
          steps.push({ step: 'feedback after look-back return', turn, reach: r0.ok, shot: await liveShot(page, key, `seed${seed}-1-feedback`) });
          await tapCard(page, 'clear', 'clear');
          const r1 = await liveReach(page);
          steps.push({ step: 'after Clear', reach: r1.ok, look: r1.look, go: r1.go, shot: await liveShot(page, key, `seed${seed}-2-after-clear`) });
          const token = (await page.evaluate(() => ((window as any).__apk3d.game().card().targets as { kind: string; id: string }[]).find((t) => t.kind === 'token')?.id ?? null)) as string | null;
          if (token) {
            await tapCard(page, 'token', token);
            const r2 = await liveReach(page);
            steps.push({ step: 'after a token tap', reach: r2.ok, look: r2.look, go: r2.go, shot: await liveShot(page, key, `seed${seed}-3-after-token`) });
            await tapCard(page, 'clear', 'clear');
          }
          const lookTap = await tapLookUntilReader(page);
          steps.push({ step: 'Look tap', opened: lookTap.opened, shot: await liveShot(page, key, `seed${seed}-4-reader`) });
          if (!lookTap.opened) throw new Error(`seed ${seed}: the Look tap did not open the reader`);
          await closeLookBack(page);
          await page.waitForFunction(() => (window as any).__apk3d.game().card().awaiting === 'feedback', undefined, { timeout: 8000, polling: 150 });
          const r3 = await liveReach(page);
          steps.push({ step: 'after reader close', reach: r3.ok, shot: await liveShot(page, key, `seed${seed}-5-after-close`) });
        } else steps.push({ step: 'feedback card without Clear', turn, reach: r0.ok });
        await tapCard(page, 'action', 'go');
        const ended = await leavesFeedback(page);
        steps.push({ step: 'Continue tap', ended });
      }
      rec.sentenceTurn = sentenceTurn;
    } catch (error) {
      rec.error = String(error);
    } finally {
      rec.pageErrors = dev.errors;
      rec.consoleErrors = dev.consoleErrors;
      await dev.close();
    }
    liveRecords.push(rec);
    log(`LIVE ${NAMES[key]} seed ${seed}: sentenceTurn=${sentenceTurn} error=${String(rec.error ?? '')}`);
    if (sentenceTurn > 0 && !rec.error) return;
  }
}

// ---------------------------------------------------------------- the accessibility and keyboard probe

/** One device with the tallest card open: the aria tree, the focusable elements, and the Tab order. */
async function a11yProbe(key: Key): Promise<Record<string, unknown>> {
  const dev = await openDev(key, STORY);
  const page = dev.page;
  try {
    await page.evaluate(PAGE_API);
    await page.evaluate(CAPTURE);
    await startGame(dev, STORY, '2D');
    await waitForAsk(page);
    const sentence = (await page.evaluate(() => {
      const s = (window as any).__apk3d.story().sentences.find((x: any) => x.id === 's-1');
      return { text: s.text as string, words: s.words as string[] };
    })) as Sentence;
    await buildCard(page, sentence);
    const aria = await page.locator('body').ariaSnapshot();
    const info = await page.evaluate(() => {
      const canvas = document.querySelector('.game-layer canvas');
      const chain: Record<string, unknown>[] = [];
      let el: Element | null = canvas;
      while (el && el !== document.documentElement) {
        chain.push({ tag: el.tagName.toLowerCase(), cls: String(el.className), ariaHidden: el.getAttribute('aria-hidden'), role: el.getAttribute('role'), label: el.getAttribute('aria-label'), inert: el.hasAttribute('inert') });
        el = el.parentElement;
      }
      const focusables = [...document.querySelectorAll('button,[role=button],a[href],input,select,textarea,[tabindex]')].map((e) => ({
        tag: e.tagName.toLowerCase(),
        cls: String(e.className).slice(0, 40),
        text: (e.textContent || '').trim().slice(0, 40),
        label: e.getAttribute('aria-label'),
        underHidden: e.closest('[aria-hidden=true]') !== null,
        rendered: e.getClientRects().length > 0,
      }));
      return { chain, focusables, nativeAnswers: document.querySelectorAll('.apk2d-answers').length };
    });
    const tab: string[] = [];
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab');
      tab.push(await page.evaluate(() => {
        const a = document.activeElement as HTMLElement | null;
        return a ? `${a.tagName.toLowerCase()}.${String(a.className).slice(0, 30)} "${(a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 30)}"` : 'none';
      }));
    }
    return { device: NAMES[key], ariaSnapshotChars: aria.length, aria, ...info, tabOrder: tab };
  } finally {
    await dev.close();
  }
}

// ---------------------------------------------------------------- main

async function main(): Promise<void> {
  if (process.env.UX_PROBE === '1') {
    browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
    const out: Record<string, unknown>[] = [];
    try {
      for (const key of ['P', 'L'] as Key[]) out.push(await a11yProbe(key));
    } finally {
      await browser.close().catch(() => {});
      writeFileSync(join(OUT, 'a11y-probe.json'), JSON.stringify(out, null, 2));
    }
    for (const o of out) log(`PROBE ${o.device}: aria chars ${o.ariaSnapshotChars}, focusables ${(o.focusables as unknown[]).length}, tab ${JSON.stringify(o.tabOrder)}`);
    return;
  }
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const only = (process.env.UX_ONLY ?? '').split(',').filter(Boolean) as Key[];
  const keys: Key[] = only.length ? only : ['P', 'Q', 'L'];
  try {
    for (const key of keys) await injected(key);
    if (process.env.UX_LIVE !== '0') for (const key of keys) await live(key, [2, 1, 3]);
  } finally {
    await browser.close().catch(() => {});
    writeFileSync(join(OUT, `results${process.env.UX_TAG ?? ''}${only.length ? '-' + only.join('') : ''}.json`), JSON.stringify({ base: BASE, records, liveRecords }, null, 2));
  }
  const failed = records.filter((r) => !r.pass);
  log(`DONE states=${records.length} failed=${failed.length} live=${liveRecords.length}`);
  for (const r of failed) log(`FAILED ${r.device} ${r.state}: ${r.notes.join('; ')}`);
  process.exitCode = failed.length ? 1 : 0;
}

await main();
