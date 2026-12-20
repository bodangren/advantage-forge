/**
 * Card2D over-tall card: the Red rows of file 2, Row b with the seeds 4 to 8 (track
 * game_card2d_overtall_card_20261219, Phase 1). File 1 (card2d-overtall.browser.test.ts) holds the seeds 1 to 3.
 *
 * Row b plays the live look-back flow (the real game flow) on DEVICES.P, story mias-balloon-animals,
 * level A0, query ?qc=1&renderer=phaser, with a fixed game seed (`DevOpts.seed`). One look-back turn is
 * one `wrongUntilLookBack` plus `closeLookBack` at the feedback card that returns. At most 4 turns. At
 * each feedback card `look` and `go` must be reachable. The first card with a `clear` target is the
 * sentence card: Clear, reachability, Look (the reader opens), close, Continue (the card ends).
 * Every tap is a real pointer tap. No Thai text and no seed pin. The four tap helpers and the reach
 * reader are copies of file 1 (the two Red files stand alone).
 */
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
  type Rig,
} from './thai-shots.js';

const B_STORY = 'mias-balloon-animals';
const B_LEVEL = baseLevel(loadCheckedIndex(DEMO_DIR).find((row) => row.id === B_STORY)!.level);
const QUERY = '?qc=1&renderer=phaser';
/** The seeds of Row b in this file. File 1 holds seeds 1 to 3 (the split follows the run time of each file). */
const SEEDS = [4, 5, 6, 7, 8];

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

let rig: Rig;

beforeAll(async () => {
  rig = await startRig();
}, 240000);

afterAll(async () => {
  await rig?.close();
});

describe('Card2D over-tall card, Row b seeds 4 to 8', () => {
  for (const seed of SEEDS) {
    it(`B-${seed}: Row b with seed ${seed}: the look-back flow keeps look and go reachable after Clear`, async () => {
      await rowB(seed);
    }, 120000);
  }
});
