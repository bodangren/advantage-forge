/**
 * QC for the standalone host and its 3D games: plays the whole flow in headless Chromium and
 * saves screenshots of each step, in portrait (a 390 x 844 phone) and landscape (1280 x 720).
 *
 *   node --import tsx scripts/apk3d-shot.ts [portrait|landscape|touch-landscape|both] [--game <id>] [--story <id>] [--dist] [--2d] [--avatar <class>]
 *
 * The page opens with `?qc=1` (the device gate then accepts headless Chromium's software
 * renderer). The game bot answers from the story data, with one wrong answer on purpose.
 * `--2d` plays the game's 2D (Phaser) view (`?renderer=phaser`), with real drags on its canvas.
 * `--avatar <class>` passes that class's starter set as the student's avatar (`?avatar=<class>`).
 * `--first` stops after the first game screen (one shot, then the diagnostics): any game, no QC player.
 * `--audio` plays the game's answer audio mode (`?audio=1`; with `?qc=1` a clip is a silent half
 * second) and requires the answer audio evidence in the diagnostics at the end.
 * `--no-pack` blocks every avatar pack request, to check the neutral figure that stands in for an
 * avatar that does not load.
 * Output: out/apk3d-shots/<game>/<layout>[-2d][-audio][-avatar-<class>][-no-pack]/NN-<step>.png
 */
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { createServer, preview } from 'vite';

const ROOT = process.cwd();
const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const GAME = arg('game') ?? 'monster-encounters';
const STORY = arg('story');
const TWO_D = process.argv.includes('--2d');
const AVATAR = arg('avatar');
const FIRST = process.argv.includes('--first');
const NO_PACK = process.argv.includes('--no-pack');
const AUDIO = process.argv.includes('--audio');

async function server() {
  const port = 5190 + Math.floor(Math.random() * 200);
  if (process.argv.includes('--dist')) {
    const p = await preview({ configFile: join(ROOT, 'vite.demo.config.ts'), logLevel: 'error', preview: { port, strictPort: false } });
    return { s: { close: () => p.close() }, url: p.resolvedUrls!.local[0]! };
  }
  // No file watcher: QC only serves the pages, and the machine's inotify watchers are shared with
  // every dev server and session (ENOSPC). A config merge skips null, so a plugin sets it.
  const noWatch = { name: 'qc-no-watch', config: (c: { server?: { watch?: unknown } }) => void ((c.server ??= {}).watch = null) };
  const s = await createServer({ configFile: join(ROOT, 'vite.demo.config.ts'), logLevel: 'error', server: { port, strictPort: false, hmr: false }, plugins: [noWatch] });
  await s.listen();
  return { s, url: s.resolvedUrls!.local[0]! };
}

/** Monster Encounters bot: answers the current challenge from the story (or a wrong option). */
async function answerMonsterEncounters(page: Page, wrong: boolean): Promise<string> {
  return page.evaluate((wrongArg) => {
    const g = (window as unknown as { __apk3dGame: { quest: { state: { challenge: any } }; story: any } }).__apk3dGame;
    const c = g.quest.state.challenge;
    const story = g.story;
    const card = document.querySelector('.card')!;
    if (c.kind === 'sentence') {
      const s = story.sentences.find((x: any) => x.id === c.itemId);
      const used = new Set<string>();
      const order = s.words.map((w: string) => {
        const t = c.tokens.find((k: any) => k.text === w && !used.has(k.id));
        used.add(t.id);
        return t.id;
      });
      if (wrongArg) order.reverse();
      for (const id of order) (card.querySelector(`[data-tok="${CSS.escape(id)}"]`) as HTMLElement).click();
      (card.querySelector('[data-check]') as HTMLElement).click();
      return `sentence ${wrongArg ? 'wrong' : 'right'}`;
    }
    let right = '';
    if (c.kind === 'word') right = story.vocabulary.find((w: any) => w.id === c.itemId).translation;
    else if (c.kind === 'fill') right = story.fills.find((f: any) => f.id === c.itemId).answer.toLowerCase();
    else {
      const q = story.questions.find((x: any) => x.id === c.itemId);
      right = q.options[q.answer];
    }
    const opt = c.options.find((o: any) => (wrongArg ? o.text.toLowerCase() !== right.toLowerCase() : o.text.toLowerCase() === right.toLowerCase()));
    (card.querySelector(`[data-opt="${CSS.escape(opt.id)}"]`) as HTMLElement).click();
    return `${c.kind} ${wrongArg ? 'wrong' : 'right'}`;
  }, wrong);
}

async function playMonsterEncounters(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  let turn = 0;
  let wrongDone = false;
  let lastPlace = '';
  for (;;) {
    const state = await page.waitForFunction(
      () => {
        const card = document.querySelector('.card.on');
        const res = document.querySelector('.results.on');
        return res ? 'results' : card && !card.querySelector('.feedback') ? 'card' : false;
      },
      undefined,
      { timeout: 120_000, polling: 200 },
    );
    if ((await state.jsonValue()) === 'results') return;
    await page.waitForTimeout(400);
    const place = await page.evaluate(() => document.querySelector('[data-place]')?.textContent ?? '');
    if (place !== lastPlace) {
      lastPlace = place;
      await shot(`encounter-${place.split('·')[0]!.trim().replace('/', 'of')}`);
    }
    turn++;
    const wrong = !wrongDone && turn === 3;
    console.log(`turn   ${turn}: ${await answerMonsterEncounters(page, wrong)}`);
    if (wrong) {
      wrongDone = true;
      await page.waitForSelector('.feedback.bad');
      await page.waitForTimeout(300);
      await shot('feedback-wrong');
      await page.click('[data-action="go"]');
      await page.waitForTimeout(1600);
      await shot('after-wrong');
    } else if (turn === 1) {
      await page.waitForTimeout(900);
      await shot('attack');
    }
    if (turn > 80) throw new Error('Too many turns');
  }
}

/** Taps a game-pixel point of the 2D canvas: a real finger on a phone, the mouse on a wide screen. */
async function tap2d(page: Page, x: number, y: number): Promise<void> {
  const p = await page.evaluate(([gx, gy]) => {
    const g = (window as any).__apk3d.game();
    const c = document.querySelector('.game-layer canvas')!.getBoundingClientRect();
    const size = g.size();
    return { x: c.x + (gx! * c.width) / size.width, y: c.y + (gy! * c.height) / size.height };
  }, [x, y]);
  if (page.viewportSize()!.width < 700) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

/** Taps the card target of a kind and id (the card lays out again after each tap). */
async function tapCard(page: Page, kind: string, id: string): Promise<void> {
  const t = await page.evaluate(([k, i]) => (window as any).__apk3d.game().card().targets.find((x: any) => x.kind === k && x.id === i) ?? null, [kind, id]);
  if (!t) throw new Error(`No ${kind} ${id} on the card`);
  await tap2d(page, t.x, t.y);
  await page.waitForTimeout(160);
}

/** Monster Encounters in 2D: every answer by real taps on the canvas card (one wrong on purpose). */
async function playMonsterEncounters2D(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  await page.waitForFunction(() => (window as any).__apk3d.renderer() === 'phaser' && (window as any).__apk3d.game()?.state(), undefined, { timeout: 120_000, polling: 250 });
  let turn = 0;
  let wrongDone = false;
  let lastEncounter = -1;
  for (;;) {
    const state = await page.waitForFunction(
      () => {
        if (document.querySelector('.results.on')) return 'results';
        const w = (window as any).__apk3d.game()?.card().awaiting;
        return w === 'choice' || w === 'order' ? w : false;
      },
      undefined,
      { timeout: 120_000, polling: 200 },
    );
    if ((await state.jsonValue()) === 'results') return;
    await page.waitForTimeout(400);
    const encounter = await page.evaluate(() => (window as any).__apk3d.game().state().encounter);
    if (encounter.index !== lastEncounter) {
      lastEncounter = encounter.index;
      await shot(`encounter-${encounter.index + 1}of${encounter.count}`);
    }
    turn++;
    const wrong = !wrongDone && turn === 3;
    const plan = await page.evaluate((wrongArg) => {
      const c = (window as any).__apk3d.game().state().challenge;
      const story = (window as any).__apk3d.story();
      if (c.kind === 'sentence') {
        const sentence = story.sentences.find((x: any) => x.id === c.itemId);
        const used = new Set<string>();
        const ids: string[] = sentence.words.map((w: string) => {
          const t = c.tokens.find((k: any) => k.text === w && !used.has(k.id));
          used.add(t.id);
          return t.id;
        });
        if (wrongArg) ids.reverse();
        return { kind: 'order', ids };
      }
      let right = '';
      if (c.kind === 'word') right = story.vocabulary.find((w: any) => w.id === c.itemId).translation;
      else if (c.kind === 'fill') right = story.fills.find((f: any) => f.id === c.itemId).answer.toLowerCase();
      else {
        const q = story.questions.find((x: any) => x.id === c.itemId);
        right = q.options[q.answer];
      }
      const opt = c.options.find((o: any) => (wrongArg ? o.text.toLowerCase() !== right.toLowerCase() : o.text.toLowerCase() === right.toLowerCase()));
      return { kind: c.kind, ids: [opt.id as string] };
    }, wrong);
    if (plan.kind === 'order') {
      for (const id of plan.ids) await tapCard(page, 'token', id);
      if (turn <= 12) await shot(`turn-${turn}-sentence`);
      await tapCard(page, 'check', 'check');
    } else await tapCard(page, 'option', plan.ids[0]!);
    console.log(`turn   ${turn}: ${plan.kind} ${wrong ? 'wrong' : 'right'} (tapped)`);
    if (wrong) {
      wrongDone = true;
      await page.waitForFunction(() => (window as any).__apk3d.game().card().awaiting === 'feedback', undefined, { timeout: 30_000, polling: 150 });
      await page.waitForTimeout(300);
      await shot('feedback-wrong');
      await tapCard(page, 'action', 'go');
      await page.waitForTimeout(1600);
      await shot('after-wrong');
    } else if (turn === 1) {
      await page.waitForTimeout(900);
      await shot('attack');
    }
    if (turn > 80) throw new Error('Too many turns');
  }
}

const game = '(window.__apk3d.game())';

/** The next word each cauldron needs (the customer's order at that counter spot). */
const NEEDS = `(() => {
  const s = ${game}.state();
  return s.cauldrons.map((c, i) => {
    const slot = s.slots[i];
    if (!slot || c.ready) return null;
    const order = s.orders.find((o) => o.id === (c.orderId ?? slot.orderId));
    return order ? order.words[c.words.length] ?? null : null;
  });
})()`;

/** Potion Rush: one real drag, one wrong drop, then the bot at a person's pace. */
async function playPotionRush(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  await page.waitForSelector('.order-bubble.on', { timeout: 120_000 });
  await page.waitForTimeout(2500);
  await shot('first-order');
  // One real drag from a word tag to its cauldron.
  for (let tries = 0; tries < 60; tries++) {
    const move = await page.evaluate((needsSrc) => {
      const needs = eval(needsSrc) as (string | null)[];
      const s = (window as any).__apk3d.game().state();
      for (const b of s.belt) {
        const i = needs.findIndex((w) => w && w.toLowerCase() === b.word.toLowerCase());
        const tag = document.querySelector(`[data-item="${b.id}"]`);
        const zone = document.querySelector(`[data-cauldron="${i}"]`);
        if (i < 0 || !tag || !zone || b.position < 0.2 || b.position > 0.85) continue;
        const a = tag.getBoundingClientRect();
        const z = zone.getBoundingClientRect();
        return { from: [a.x + a.width / 2, a.y + a.height / 2], to: [z.x + z.width / 2, z.y + z.height / 2] };
      }
      return null;
    }, NEEDS);
    if (move) {
      await page.mouse.move(move.from[0]!, move.from[1]!);
      await page.mouse.down();
      for (let k = 1; k <= 8; k++) await page.mouse.move(move.from[0]! + ((move.to[0]! - move.from[0]!) * k) / 8, move.from[1]! + ((move.to[1]! - move.from[1]!) * k) / 8);
      await shot('dragging');
      await page.mouse.up();
      await page.waitForTimeout(700);
      await shot('after-drag');
      break;
    }
    await page.waitForTimeout(500);
  }
  // One wrong word on purpose.
  for (let tries = 0; tries < 60; tries++) {
    const done = await page.evaluate((needsSrc) => {
      const needs = eval(needsSrc) as (string | null)[];
      const s = (window as any).__apk3d.game().state();
      const i = needs.findIndex((w) => w);
      const item = s.belt.find((b: any) => i >= 0 && b.word.toLowerCase() !== needs[i]!.toLowerCase() && b.position > 0.2);
      if (!item) return false;
      (window as any).__apk3d.game().dispatch({ type: 'drop', itemId: item.id, cauldron: i });
      return true;
    }, NEEDS);
    if (done) {
      await page.waitForTimeout(250);
      await shot('wrong-word');
      break;
    }
    await page.waitForTimeout(500);
  }
  let readyShot = false;
  let rushShot = false;
  let brewShot = false;
  const started = Date.now();
  for (;;) {
    const state = await page.evaluate(() => {
      if (document.querySelector('.results.on')) return 'results';
      (window as any).__apk3d.game()?.auto();
      return document.querySelector('.rush-sign.on') ? 'rush' : document.querySelector('.drop-zone.ready') ? 'ready' : 'play';
    });
    if (state === 'results') return;
    if (state === 'ready' && !readyShot) {
      readyShot = true;
      await shot('potion-ready');
    }
    if (state === 'rush' && !rushShot) {
      rushShot = true;
      await shot('rush');
    }
    if (!brewShot && Date.now() - started > 12_000) {
      brewShot = true;
      await shot('brewing');
    }
    if (Date.now() - started > 20 * 60_000) throw new Error('The shift did not end in 20 minutes');
    await page.waitForTimeout(700);
  }
}

/**
 * A pointer drag in page pixels: a real finger (CDP touch events) on a phone, the mouse on a wide
 * screen. `during` runs before the release (for a screenshot mid-drag).
 */
async function drag(page: Page, from: number[], to: number[], during: () => Promise<void>): Promise<void> {
  const steps = 8;
  const at = (k: number) => ({ x: from[0]! + ((to[0]! - from[0]!) * k) / steps, y: from[1]! + ((to[1]! - from[1]!) * k) / steps });
  if (page.viewportSize()!.width < 700) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)] });
    for (let k = 1; k <= steps; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(k)] });
    await during();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return;
  }
  await page.mouse.move(from[0]!, from[1]!);
  await page.mouse.down();
  for (let k = 1; k <= steps; k++) await page.mouse.move(at(k).x, at(k).y);
  await during();
  await page.mouse.up();
}

/** Potion Rush in 2D: one real drag on the canvas (checked), one tap, one wrong drop, then the bot. */
async function playPotionRush2D(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  await page.waitForFunction(() => (window as any).__apk3d.renderer() === 'phaser' && (window as any).__apk3d.game()?.state().slots.some(Boolean), undefined, { timeout: 120_000, polling: 250 });
  await page.waitForTimeout(2500);
  await shot('first-order');
  /** Page pixels of a game pixel of the 2D canvas. */
  const PAGE = `((x, y) => { const c = document.querySelector('.game-layer canvas'); const r = c.getBoundingClientRect(); const s = window.__apk3d.game().size(); return [r.x + (x * r.width) / s.width, r.y + (y * r.height) / s.height]; })`;
  let dragged = false;
  for (let tries = 0; tries < 60 && !dragged; tries++) {
    const move = await page.evaluate(([needsSrc, pageSrc]) => {
      const needs = eval(needsSrc!) as (string | null)[];
      const toPage = eval(pageSrc!) as (x: number, y: number) => number[];
      const g = (window as any).__apk3d.game();
      const s = g.state();
      const p = g.points();
      for (const it of p.items) {
        const b = s.belt.find((x: any) => x.id === it.id);
        const i = needs.findIndex((w) => w && w.toLowerCase() === it.word.toLowerCase());
        if (i < 0 || !b || b.position < 0.25 || b.position > 0.8) continue;
        return { id: it.id as string, cauldron: i, words: s.cauldrons[i].words.length as number, from: toPage(it.x, it.y), to: toPage(p.cauldrons[i].x, p.cauldrons[i].y) };
      }
      return null;
    }, [NEEDS, PAGE]);
    if (!move) {
      await page.waitForTimeout(500);
      continue;
    }
    await drag(page, move.from, move.to, () => shot('dragging'));
    await page.waitForTimeout(700);
    await shot('after-drag');
    const took = await page.evaluate(({ id, cauldron, words }) => {
      const s = (window as any).__apk3d.game().state();
      return !s.belt.some((b: any) => b.id === id) && (s.cauldrons[cauldron].words.length > words || s.cauldrons[cauldron].ready || s.served > 0);
    }, move);
    console.log(`drag   ${took ? 'the cauldron took the dragged word' : 'FAILED'}`);
    if (!took) throw new Error('A real drag on the 2D canvas did not put the word into its cauldron');
    dragged = true;
  }
  if (!dragged) throw new Error('No word to drag appeared in 30 s');
  // One wrong word on purpose.
  for (let tries = 0; tries < 60; tries++) {
    const done = await page.evaluate((needsSrc) => {
      const needs = eval(needsSrc) as (string | null)[];
      const s = (window as any).__apk3d.game().state();
      const i = needs.findIndex((w) => w);
      const item = s.belt.find((b: any) => i >= 0 && b.word.toLowerCase() !== needs[i]!.toLowerCase() && b.position > 0.2);
      if (!item) return false;
      (window as any).__apk3d.game().dispatch({ type: 'drop', itemId: item.id, cauldron: i });
      return true;
    }, NEEDS);
    if (done) {
      await page.waitForTimeout(250);
      await shot('wrong-word');
      break;
    }
    await page.waitForTimeout(500);
  }
  let readyShot = false;
  let rushShot = false;
  let brewShot = false;
  const started = Date.now();
  for (;;) {
    const state = await page.evaluate(() => {
      if (document.querySelector('.results.on')) return 'results';
      const g = (window as any).__apk3d.game();
      if (!g) return 'play';
      g.auto();
      const s = g.state();
      return s.rush ? 'rush' : s.cauldrons.some((c: any) => c.ready) ? 'ready' : 'play';
    });
    if (state === 'results') return;
    if (state === 'ready' && !readyShot) {
      readyShot = true;
      await shot('potion-ready');
    }
    if (state === 'rush' && !rushShot) {
      rushShot = true;
      await shot('rush');
    }
    if (!brewShot && Date.now() - started > 12_000) {
      brewShot = true;
      await shot('brewing');
    }
    if (Date.now() - started > 20 * 60_000) throw new Error('The shift did not end in 20 minutes');
    await page.waitForTimeout(700);
  }
}

/** Dragon Flight: wait for the first gates (the dragon hovers), then the bot at a person's pace. */
/**
 * Gate games (Dragon Flight, Dragon Rider): the bot chooses at each pair of gates; screenshots at
 * the first gates, while the dragon waits, after a real tap (2D), at three dragons, and at the boss.
 */
async function playGates(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  if (TWO_D) await page.waitForFunction(() => (window as any).__apk3d.renderer() === 'phaser' && (window as any).__apk3d.game()?.state().round, undefined, { timeout: 120_000, polling: 250 });
  else await page.waitForSelector('.gate-tag', { timeout: 120_000 });
  await page.waitForTimeout(1500);
  await shot('first-gates');
  await page.waitForFunction(() => (window as any).__apk3d.game().state().waiting === true, undefined, { timeout: 120_000, polling: 300 });
  await shot('waiting');
  if (TWO_D) {
    // A real tap on the right gate's tag on the canvas.
    const tap = await page.evaluate(() => {
      const g = (window as any).__apk3d.game();
      const st = g.state();
      const i = st.round.options.findIndex((o: any) => o.id === st.round.itemId);
      const p = g.points().gates[i];
      const c = document.querySelector('.game-layer canvas')!.getBoundingClientRect();
      const size = g.size();
      return p ? { x: c.x + (p.x * c.width) / size.width, y: c.y + (p.y * c.height) / size.height } : null;
    });
    if (!tap) throw new Error('No gate tag to tap');
    if (page.viewportSize()!.width < 700) await page.touchscreen.tap(tap.x, tap.y);
    else await page.mouse.click(tap.x, tap.y);
    await page.waitForTimeout(AUDIO ? 200 : 400);
    if (AUDIO) {
      // Answer audio: the tap steers to the gate; the gate resolves after its clip played.
      await shot('listen');
      await page.waitForFunction(() => (window as any).__apk3d.game().state().round?.chosen != null, undefined, { timeout: 5_000, polling: 100 }).catch(() => undefined);
    }
    const chosen = await page.evaluate(() => (window as any).__apk3d.game().state().round?.chosen ?? null);
    console.log(`tap    ${chosen === null ? 'FAILED' : `gate ${chosen} chosen`}`);
    if (chosen === null) throw new Error('A real tap on a gate tag did not choose the gate');
    await shot('tapped');
  } else if (AUDIO) {
    // Answer audio: the bot steers to the right gate; its clip plays while the dragon waits.
    await page.evaluate(() => (window as any).__apk3d.game().auto());
    await page.waitForTimeout(200);
    await shot('listen');
  }
  const shots = new Set<string>();
  const started = Date.now();
  let completeAt = 0;
  for (;;) {
    const s = await page.evaluate(() => {
      if (document.querySelector('.results.on')) return { phase: 'results', flock: 0, fight: false };
      const g = (window as any).__apk3d.game();
      // The 2D game removes its hook when the host closes it, before the results open.
      if (!g) return { phase: 'complete', flock: 0, fight: false };
      const st = g.state();
      // Dragon Flight counts the distance to the gates from `gatesAt`; Dragon Rider keeps it in `gap`.
      const ahead = st.round ? (st.round.gatesAt !== undefined ? st.round.gatesAt - st.distance : st.round.gap) : Infinity;
      if (st.round && st.round.chosen === null && (st.waiting || ahead < 30)) g.auto();
      const boss = st.phase === 'boss' || st.phase === 'duel';
      return { phase: boss ? 'boss' : st.phase, flock: st.flock, fight: boss && (st.phase === 'boss' ? st.speed === 0 : st.bossHp < st.bossPower) };
    });
    if (s.phase === 'results') return;
    // The core completed but the host shows no results: the completion was dropped (see the diagnostics).
    if (s.phase === 'complete' && !completeAt) completeAt = Date.now();
    if (completeAt && Date.now() - completeAt > 60_000) throw new Error('The run completed, but the results did not open in 60 s');
    for (const [key, when] of [['flock-3', s.flock >= 3], ['boss', s.phase === 'boss'], ['boss-fight', s.fight]] as const) {
      if (when && !shots.has(key)) {
        shots.add(key);
        await page.waitForTimeout(key === 'boss' ? 2500 : 600);
        await shot(key);
      }
    }
    if (Date.now() - started > 20 * 60_000) throw new Error('The flight did not end in 20 minutes');
    await page.waitForTimeout(500);
  }
}

/**
 * Arena games (a joystick): the bot steers inside the page every 150 ms, like a steady thumb;
 * screenshots at the start, after the first right word, and whenever a new room or sentence starts.
 */
async function playArena(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  if (TWO_D) await page.waitForFunction(() => (window as any).__apk3d.renderer() === 'phaser' && (window as any).__apk3d.game()?.state(), undefined, { timeout: 120_000, polling: 250 });
  else await page.waitForSelector('.arena-tag', { timeout: 120_000 });
  await page.waitForTimeout(1500);
  await shot('start');
  // A real finger: a touch drag to the right must move the character (the joystick works).
  if (page.viewportSize()!.width < 700) {
    const pos = () => page.evaluate(() => { const s = (window as any).__apk3d.game().state(); const m = s.hero ?? s.knight ?? s.slime; return m.x as number; });
    const x0 = await pos();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 520 }] });
    for (let k = 1; k <= 8; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200 + k * 9, y: 520 }] });
    await page.waitForTimeout(900);
    await shot('touch-steer');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const x1 = await pos();
    console.log(`touch  steer moved ${(x1 - x0).toFixed(2)} m`);
    if (x1 - x0 < 0.5) throw new Error('A touch drag did not move the character: the joystick does not work');
  }
  await page.evaluate(() => {
    const w = window as any;
    w.__qcBot = setInterval(() => w.__apk3d.game()?.auto(), 150);
  });
  if (AUDIO) {
    // The bot plays the right orb from afar first: its clip and the hero's shield show now.
    await page.waitForTimeout(300);
    await shot('listen');
  }
  const started = Date.now();
  let lastStage = -1;
  let firstWord = false;
  for (;;) {
    const s = await page.evaluate(() => {
      if (document.querySelector('.results.on')) return null;
      const st = (window as any).__apk3d.game()?.state();
      return st ? { stage: st.room ?? st.sentence ?? st.roundIndex, found: st.next ?? st.roundIndex } : null;
    });
    if (!s) break;
    if (!firstWord && s.found >= 1) {
      firstWord = true;
      await shot('first-word');
    }
    if (s.stage !== lastStage && s.stage > 0 && s.stage <= 3) await shot(`stage-${s.stage + 1}`);
    lastStage = s.stage;
    if (Date.now() - started > 25 * 60_000) throw new Error('The arena game did not end in 25 minutes');
    await page.waitForTimeout(700);
  }
  await page.evaluate(() => clearInterval((window as any).__qcBot));
}

/** Enchanted Library: the bot walks to the right books; shots of each round's books and of the end banner. */
async function playLibrary(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  await page.waitForFunction(() => Boolean((window as any).__apk3d.game()), undefined, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(2500);
  await shot('round-1');
  await page.evaluate(() => {
    const w = window as any;
    w.__qcBot = setInterval(() => w.__apk3d.game()?.auto(), 150);
  });
  const started = Date.now();
  let lastRound = 0;
  let banner = false;
  for (;;) {
    const s = await page.evaluate(() => {
      if (document.querySelector('.results.on')) return null;
      const st = (window as any).__apk3d.game()?.state();
      return st ? { round: st.round as number, phase: st.phase as string } : null;
    });
    if (!s) break;
    if (s.phase === 'complete' && !banner) {
      banner = true;
      await page.waitForTimeout(500);
      await shot('end-banner');
    } else if (s.round !== lastRound && s.round <= 2) {
      lastRound = s.round;
      await page.waitForTimeout(1200);
      await shot(`round-${s.round + 1}`);
    }
    if (Date.now() - started > 15 * 60_000) throw new Error('Enchanted Library did not end in 15 minutes');
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => clearInterval((window as any).__qcBot));
}

/**
 * Griffin Sky-Joust: the game's own bot plays (`auto` on the test hook, 15 times a second). Shots at
 * the first riders, close to two strikes (the griffin over a rider, inside its reach), after each
 * sentence (to sentence 3), and at the end. Every 250 ms the word tags are checked for overlaps:
 * the `.rider-tag` boxes in 3D, the 2D hook's `tags()` boxes in 2D.
 */
async function playJoust(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  await page.waitForFunction(() => ((window as any).__apk3d.game()?.state().riders.length ?? 0) > 0, undefined, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(1500);
  await shot('riders');
  await page.evaluate(() => {
    const w = window as any;
    w.__qcBot = setInterval(() => w.__apk3d.game()?.auto(), 66);
  });
  for (const name of ['strike-a', 'strike-b']) {
    const near = await page
      .waitForFunction(
        () => {
          const st = (window as any).__apk3d.game()?.state();
          return !!st && st.riders.some((r: any) => Math.hypot(r.x - st.griffin.x, r.y - st.griffin.y) < r.radius + st.griffin.radius + 20 && st.griffin.y < r.y - 10);
        },
        undefined,
        { timeout: 90_000, polling: 'raf' },
      )
      .then(() => true)
      .catch(() => false);
    if (near) await shot(name);
    await page.waitForTimeout(1500);
  }
  const started = Date.now();
  let lastSentence = 0;
  let samples = 0;
  let overlapped = 0;
  for (;;) {
    const s = await page.evaluate(() => {
      if (document.querySelector('.results.on')) return null;
      const g = (window as any).__apk3d.game();
      const st = g?.state();
      if (!st) return null;
      type Box = { l: number; r: number; t: number; b: number };
      const boxes: Box[] =
        typeof g.tags === 'function'
          ? g.tags().map((b: any) => ({ l: b.x - b.w / 2, r: b.x + b.w / 2, t: b.y - b.h / 2, b: b.y + b.h / 2 }))
          : [...document.querySelectorAll('.rider-tag')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ l: r.left, r: r.right, t: r.top, b: r.bottom }));
      // Two tags touch when their boxes (with the 4 px drop shadow of a 2D tag) come closer than 2 px.
      const shadow = typeof g.tags === 'function' ? 4 : 0;
      let pairs = 0;
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!;
          const c = boxes[j]!;
          if (Math.min(a.r, c.r) - Math.max(a.l, c.l) > -2 && Math.min(a.b + shadow, c.b + shadow) - Math.max(a.t, c.t) > -2) pairs++;
        }
      return { sentence: st.sentence as number, phase: st.phase as string, pairs };
    });
    if (!s) break;
    samples++;
    if (s.pairs > 0) overlapped++;
    if (s.phase === 'complete') {
      await page.waitForTimeout(500);
      await shot('end');
      break;
    }
    if (s.sentence !== lastSentence && s.sentence <= 2) {
      lastSentence = s.sentence;
      await page.waitForTimeout(1200);
      await shot(`sentence-${s.sentence + 1}`);
    }
    if (Date.now() - started > 8 * 60_000) throw new Error('Griffin Sky-Joust did not end in 8 minutes');
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => clearInterval((window as any).__qcBot));
  console.log(`tags   ${samples} samples, ${overlapped} with two word tags touching or overlapping`);
}

/**
 * Magic Defense, in 3D and in 2D: the game's own bot plays through the test hook (`auto` casts the
 * right word of the active missile). The run takes one wrong spell on purpose (a castle takes a
 * hit), calls the storm when the mana is full, and shoots the held missiles, the hit, and each wave.
 * No timer runs: the bot waits for the game, and the run ends at the results screen.
 */
async function playMagicDefense(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  await page.waitForFunction(
    () => {
      const s = (window as any).__apk3d.game()?.state();
      return Boolean(s?.round) && s.missiles.length >= 2;
    },
    undefined,
    { timeout: 180_000, polling: 250 },
  );
  await page.waitForTimeout(2500);
  await shot('missiles');
  let wrongDone = false;
  let stormDone = false;
  let wave = 1;
  const started = Date.now();
  for (;;) {
    const s = await page.evaluate(() => {
      if (document.querySelector('.results.on')) return null;
      const st = (window as any).__apk3d.game()?.state();
      return st ? { casts: st.casts as number, mana: st.mana as number, max: st.maxMana as number, wave: st.wave as number, phase: st.phase as string } : null;
    });
    if (!s) break;
    if (s.wave !== wave && s.wave <= 3) {
      wave = s.wave;
      await page.waitForTimeout(2500);
      await shot(`wave-${wave}`);
    }
    wave = s.wave;
    if (!wrongDone && s.casts >= 2) {
      // One wrong spell on purpose: the first open choice that is not the missile's word.
      const heartsBefore = await page.evaluate(() => [...(window as any).__apk3d.game().state().castles] as number[]);
      const done = await page.evaluate(() => {
        const g = (window as any).__apk3d.game();
        const st = g.state();
        const missile = st.missiles.find((m: any) => m.id === st.activeMissileId);
        const wrong = st.round?.choices.find((c: any) => c.wordId !== missile?.wordId && !c.blocked);
        if (!wrong) return false;
        const before = st.casts;
        g.dispatch({ type: 'cast', choice: wrong.index });
        return g.state().casts > before;
      });
      if (done) {
        wrongDone = true;
        await page.waitForTimeout(900);
        const heartsAfter = await page.evaluate(() => [...(window as any).__apk3d.game().state().castles] as number[]);
        if (heartsAfter.reduce((a, b) => a + b, 0) >= heartsBefore.reduce((a, b) => a + b, 0))
          throw new Error('Magic Defense QC: the wrong spell did not cost a heart');
        await shot('castle-hit');
        console.log('wrong  one wrong spell cast on purpose');
        await page.waitForTimeout(1500);
      }
    } else if (!stormDone && s.mana >= s.max) {
      const heartsBefore = await page.evaluate(() => [...(window as any).__apk3d.game().state().castles] as number[]);
      const done = await page.evaluate(() => {
        const g = (window as any).__apk3d.game();
        g.dispatch({ type: 'storm' });
        return g.state().mana === 0;
      });
      if (done) {
        stormDone = true;
        await page.waitForTimeout(900);
        const heartsAfter = await page.evaluate(() => [...(window as any).__apk3d.game().state().castles] as number[]);
        if (!heartsAfter.every((h) => h > 0) || heartsAfter.reduce((a, b) => a + b, 0) < heartsBefore.reduce((a, b) => a + b, 0))
          throw new Error('Magic Defense QC: the storm did not mend the castles');
        await shot('storm');
      }
    } else {
      await page.evaluate(() => (window as any).__apk3d.game()?.auto());
    }
    if (Date.now() - started > 8 * 60_000) throw new Error('Magic Defense did not end in 8 minutes');
    await page.waitForTimeout(300);
  }
  // The QC gate fails when a deliberate wrong cast or the storm never happened.
  if (!wrongDone || !stormDone)
    throw new Error(`Magic Defense QC: missing actions (wrong ${wrongDone}, storm ${stormDone})`);
  console.log(`bot    wrong spell ${wrongDone ? 'cast' : 'not cast'}, storm ${stormDone ? 'called' : 'not called'}`);
}

/**
 * Paladin's Twin Soul bot (3D and 2D): reads the core state through the hook and plays by `dispatch`,
 * which plays the events through the view. It strikes one wrong shade on purpose (the shade fades and
 * a courage heart falls), then the captor of each wave, and waits while `busy()` is true.
 */
async function playPaladinsTwinSoul(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  await page.waitForFunction(
    () => {
      const g = (window as any).__apk3d.game();
      return Boolean(g?.state()?.target) && (g.scene()?.shades.length ?? 0) > 0;
    },
    undefined,
    { timeout: 180_000, polling: 250 },
  );
  await page.waitForTimeout(1500);
  // A landscape viewport under 480 px high shows the turn cover: record it, then turn the phone upright.
  const covered = await page.evaluate(() => {
    const cover = document.querySelector('.apk3d-turn') as HTMLElement | null;
    return Boolean(cover && getComputedStyle(cover).display !== 'none');
  });
  if (covered) {
    await shot('turn-cover');
    console.log('cover  the turn cover shows below 480 px high; the phone turns upright');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => {
      const cover = document.querySelector('.apk3d-turn') as HTMLElement | null;
      return !cover || getComputedStyle(cover).display === 'none';
    }, undefined, { timeout: 30_000, polling: 250 });
    await page.waitForTimeout(1500);
  }
  await shot('chapel');
  let wrongDone = false;
  let captorDone = false;
  let lastPhase = '';
  let busySince = 0;
  let endSince = 0;
  const started = Date.now();
  for (;;) {
    const s = await page.evaluate(() => {
      const results = Boolean(document.querySelector('.results.on'));
      const g = (window as any).__apk3d.game();
      const st = g?.state();
      return { results, state: st ? { phase: st.phase as string, busy: Boolean(g.busy()), twins: st.twins as number, courage: st.courage as number } : null };
    });
    // The run ends only on the results screen after the victory. Anything else is a failed run.
    if (s.state) lastPhase = s.state.phase;
    if (s.results) {
      if (lastPhase !== 'victory') throw new Error(`Paladin QC: the results screen came before the victory (last phase ${lastPhase || 'none'})`);
      break;
    }
    if (!s.state) {
      // After the victory the host unmounts the game and shows the results; give it a moment.
      if (lastPhase === 'victory') {
        endSince ||= Date.now();
        if (Date.now() - endSince > 20_000) throw new Error('Paladin QC: no results screen 20 seconds after the victory');
        await page.waitForTimeout(250);
        continue;
      }
      throw new Error('Paladin QC: the game hook went away before the results screen');
    }
    const st = s.state;
    if (st.busy) {
      busySince ||= Date.now();
      if (Date.now() - busySince > 90_000) throw new Error('Paladin QC: the game stayed busy for 90 seconds (a stuck event play)');
      await page.waitForTimeout(250);
      continue;
    }
    busySince = 0;
    if (!wrongDone && st.twins >= 1) {
      // One wrong strike on purpose: a standing shade that does not hold the target word.
      const courageBefore = st.courage;
      const struck = await page.evaluate(() => {
        const g = (window as any).__apk3d.game();
        const st = g.state();
        const wrong = st.shades.find((x: any) => x.wordId !== st.target?.itemId && !x.fallen);
        if (!wrong) return false;
        g.dispatch({ type: 'strike', shade: wrong.id });
        return true;
      });
      if (struck) {
        await page.waitForFunction(() => !(window as any).__apk3d.game()?.busy(), undefined, { timeout: 30_000, polling: 250 });
        const courageAfter = await page.evaluate(() => (window as any).__apk3d.game().state().courage as number);
        if (courageAfter >= courageBefore && courageBefore > 1) throw new Error('Paladin QC: the wrong strike did not cost courage');
        wrongDone = true;
        await shot('wrong-strike');
        console.log('wrong  one wrong shade struck on purpose');
        continue;
      }
    }
    // `dispatch` hands the strike to the player; the core state moves on the next turn, so the loop
    // reads the twins at its next pass.
    if (st.twins > 0 && !captorDone) {
      captorDone = true;
      await page.waitForTimeout(1200);
      await shot('soul-free');
    }
    await page.evaluate(() => {
      const g = (window as any).__apk3d.game();
      const st = g.state();
      const captor = st.shades.find((x: any) => x.wordId === st.target?.itemId && !x.fallen);
      if (captor) g.dispatch({ type: 'strike', shade: captor.id });
    });
    if (Date.now() - started > 8 * 60_000) throw new Error('Paladin QC: the run did not end in 8 minutes');
    await page.waitForTimeout(300);
  }
  // The QC gate fails when the deliberate wrong strike or the captor strike never happened.
  if (lastPhase !== 'victory') throw new Error(`Paladin QC: the run ended before the victory (last phase ${lastPhase || 'none'})`);
  if (!wrongDone || !captorDone) throw new Error(`Paladin QC: missing actions (wrong ${wrongDone}, captor ${captorDone})`);
  console.log(`bot    wrong strike ${wrongDone ? 'done' : 'missing'}, captor strike ${captorDone ? 'done' : 'missing'}`);
}

/**
 * Typing Duel bot (3D and 2D): plays with the real inputs. In keyboard mode it presses keys on the
 * page keyboard; in touch mode it clicks the letter tiles. It presses one wrong key (one wrong tile
 * in touch mode) on purpose, a Thai key for the switch hint, more wrong letters until the enemy
 * reaches the avatar and a courage point falls (the setback), and in touch mode one physical key
 * (the mode switches to keyboard) and the touch button (it switches back). Then it types or taps to
 * the victory. No timer runs: the bot reads the state through the test hook and waits for the game.
 */
async function playTypingDuel(page: Page, shot: (name: string) => Promise<void>): Promise<void> {
  interface DuelSnap {
    mode: string;
    courage: number;
    distance: number;
    item: number;
    prefix: string;
    expected: string | null;
    phase: string;
    wrong: number;
  }
  const snap = (): Promise<DuelSnap | null> =>
    page.evaluate(() => {
      const g = (window as any).__apk3d.game();
      const s = g?.state();
      if (!s) return null;
      return {
        mode: s.mode as string,
        courage: s.courage as number,
        distance: s.enemyDistance as number,
        item: s.itemIndex as number,
        prefix: (s.current?.prefix ?? '') as string,
        expected: g.expectedLetter() as string | null,
        phase: s.phase as string,
        wrong: (s.items[s.itemIndex]?.wrongAttempts ?? 0) as number,
      };
    });
  const must = async (): Promise<DuelSnap> => {
    const s = await snap();
    if (!s) throw new Error('Typing Duel QC: the game state is gone');
    return s;
  };
  await page.waitForFunction(
    () => {
      const g = (window as any).__apk3d.game();
      const st = g?.state();
      return Boolean(st?.started && st.current);
    },
    undefined,
    { timeout: 180_000, polling: 250 },
  );
  await page.waitForTimeout(1800);
  await shot('first-item');
  const first = await must();
  if (first.mode === 'touch') await shot('tile-tray');

  /** One wrong try: a wrong tile in touch mode, a wrong key in keyboard mode. */
  const wrongOnce = async (): Promise<'tile' | 'key'> => {
    const s = await must();
    const before = s.wrong;
    const counted = () =>
      page.evaluate((n) => {
        const st = (window as any).__apk3d.game()?.state();
        return Boolean(st && st.items[st.itemIndex].wrongAttempts > n);
      }, before);
    if (s.mode === 'touch') {
      // A tap is dropped while the view still shows a stale tray (the last try is playing), so the
      // bot taps again until the try counts. A key is never dropped, so the key path needs one press.
      for (let tries = 0; tries < 40; tries++) {
        const clicked = await page.evaluate((expected) => {
          const tile = [...document.querySelectorAll<HTMLButtonElement>('.td-tile:not(.used)')].find((t) => t.textContent !== expected);
          tile?.click();
          return Boolean(tile);
        }, s.expected);
        if (!clicked) break;
        await page.waitForTimeout(400);
        if (await counted()) return 'tile';
      }
    }
    await page.keyboard.press(s.expected === 'z' ? 'q' : 'z');
    await page.waitForFunction(
      (n) => {
        const st = (window as any).__apk3d.game()?.state();
        return st && st.items[st.itemIndex].wrongAttempts > n;
      },
      before,
      { timeout: 15_000, polling: 100 },
    );
    return 'key';
  };

  const how = await wrongOnce();
  await page.waitForTimeout(900);
  await shot(`wrong-${how}`);
  const afterWrong = await must();
  if (afterWrong.distance >= first.distance) throw new Error('Typing Duel QC: the wrong try did not move the enemy nearer');
  console.log(`wrong  one wrong ${how} on purpose`);

  // A Thai key shows the switch hint and changes nothing else; the next letter hides it.
  const hint = await page.evaluate(() => {
    const before = JSON.stringify((window as any).__apk3d.game().state().current);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ก', bubbles: true }));
    const el = document.querySelector<HTMLElement>('.td-hint');
    return { visible: Boolean(el && !el.hidden && (el.textContent ?? '').length > 0), same: before === JSON.stringify((window as any).__apk3d.game().state().current) };
  });
  if (!hint.visible || !hint.same) throw new Error(`Typing Duel QC: the Thai key gave hint ${hint.visible}, state kept ${hint.same}`);
  await page.waitForTimeout(300);
  await shot('switch-hint');
  console.log('hint   a Thai key showed the switch hint and changed nothing');

  // More wrong tries until the enemy reaches the avatar: a courage point falls and the enemy resets.
  const courage = (await must()).courage;
  for (let i = 0; i < 8 && (await must()).courage >= courage; i++) {
    await wrongOnce();
    await page.waitForTimeout(250);
  }
  if ((await must()).courage >= courage) throw new Error('Typing Duel QC: the enemy never cost a courage point');
  // The sim answers at once; the HUD shows the lost point when the view has played the queue up to it.
  await page.waitForFunction((left) => (document.querySelector('.td-courage')?.textContent ?? '').includes(`${left}/`), courage - 1, { timeout: 60_000, polling: 200 });
  await page.waitForTimeout(3200);
  await shot('setback');
  console.log('bot    a setback cost one courage point');

  let switched = first.mode !== 'touch';
  let lastPhase = '';
  const started = Date.now();
  for (;;) {
    if (await page.evaluate(() => Boolean(document.querySelector('.results.on')))) break;
    const s = await snap();
    if (!s) {
      if (lastPhase === 'victory') break;
      await page.waitForTimeout(300);
    } else {
      lastPhase = s.phase;
      if (s.phase === 'playing' && s.expected) {
        if (!switched) {
          // A physical key in touch mode switches to keyboard mode; the touch button switches back.
          await page.keyboard.press(s.expected);
          const keyMode = (await must()).mode;
          if (keyMode !== 'keyboard') throw new Error(`Typing Duel QC: a physical key left the mode ${keyMode}`);
          await page.click('.td-mode[data-mode="touch"]');
          const backMode = (await must()).mode;
          if (backMode !== 'touch') throw new Error(`Typing Duel QC: the touch button left the mode ${backMode}`);
          switched = true;
          console.log('mode   a physical key switched to keyboard and the touch button switched back');
        } else if (s.mode === 'touch') {
          await page.evaluate((letter) => {
            [...document.querySelectorAll<HTMLButtonElement>('.td-tile:not(.used)')].find((t) => t.textContent === letter)?.click();
          }, s.expected);
        } else {
          await page.keyboard.press(s.expected);
        }
        await page.waitForTimeout(40);
      } else {
        await page.waitForTimeout(250);
      }
    }
    if (Date.now() - started > 8 * 60_000) throw new Error('Typing Duel did not end in 8 minutes');
  }
  if (lastPhase !== 'victory') throw new Error(`Typing Duel QC: the results screen came before the victory (last phase ${lastPhase || 'none'})`);
  console.log(`bot    wrong ${how}, setback, ${first.mode === 'touch' ? 'mode switch, ' : ''}victory`);
}

const BOTS: Record<string, (page: Page, shot: (name: string) => Promise<void>) => Promise<void>> = {
  'dungeon-liberator': playArena,
  'devourer-slime': playArena,
  'hero-vs-zombie': playArena,
  'dragon-flight': playGates,
  'dragon-rider': playGates,
  'monster-encounters': playMonsterEncounters,
  'potion-rush': playPotionRush,
  'enchanted-library': playLibrary,
  'griffin-sky-joust': playJoust,
  'magic-defense': playMagicDefense,
  'paladins-twin-soul': playPaladinsTwinSoul,
  'typing-duel': playTypingDuel,
};

/** The 2D (Phaser) players, for `--2d`. */
const BOTS_2D: Record<string, (page: Page, shot: (name: string) => Promise<void>) => Promise<void>> = {
  'potion-rush': playPotionRush2D,
  'hero-vs-zombie': playArena,
  'devourer-slime': playArena,
  'dungeon-liberator': playArena,
  'dragon-flight': playGates,
  'dragon-rider': playGates,
  'monster-encounters': playMonsterEncounters2D,
  'enchanted-library': playLibrary,
  'griffin-sky-joust': playJoust,
  'magic-defense': playMagicDefense,
  'paladins-twin-soul': playPaladinsTwinSoul,
  'typing-duel': playTypingDuel,
};

async function play(layout: 'portrait' | 'landscape' | 'touch-landscape'): Promise<void> {
  const dir = join(ROOT, 'out', 'apk3d-shots', GAME, `${layout}${TWO_D ? '-2d' : ''}${AUDIO ? '-audio' : ''}${AVATAR ? `-avatar-${AVATAR}` : ''}${NO_PACK ? '-no-pack' : ''}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const { s, url } = await server();
  const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const size = layout === 'portrait' ? { width: 390, height: 844 } : layout === 'touch-landscape' ? { width: 844, height: 390 } : { width: 1280, height: 720 };
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: layout === 'portrait' ? 2 : 1, isMobile: layout !== 'landscape', hasTouch: layout !== 'landscape' });
  if (NO_PACK) await page.route('**/avatar-pack/**', (route) => route.abort());
  page.setDefaultTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  let n = 0;
  const shot = async (name: string): Promise<void> => {
    const file = join(dir, `${String(++n).padStart(2, '0')}-${name}.png`);
    await page.screenshot({ path: file });
    console.log(`shot   ${file}`);
  };
  await page.goto(`${url}?qc=1${TWO_D ? '&renderer=phaser' : ''}${AUDIO ? '&audio=1' : ''}${AVATAR ? `&avatar=${encodeURIComponent(AVATAR)}` : ''}`, { timeout: 180_000 });
  await page.waitForFunction(() => (window as unknown as { __apk3dReady?: boolean }).__apk3dReady === true, undefined, { timeout: 300_000, polling: 500 });
  await page.waitForTimeout(1500);
  if (STORY) await page.click(`[data-story="${STORY}"]`);
  await page.waitForSelector(`[data-game="${GAME}"]`);
  await page.click(`[data-game="${GAME}"]`);
  await page.waitForTimeout(400);
  await shot('selector');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.waitForTimeout(800);
  await shot('reader');
  const vocab = await page.$('.reader .vocab');
  if (vocab) {
    await vocab.click();
    await page.waitForTimeout(300);
    await shot('reader-gloss');
    await page.click('.gloss .close');
  }
  await page.click('[data-next]');
  await page.waitForSelector('.briefing-screen.on [data-start]');
  await page.waitForTimeout(600);
  await shot('briefing');
  await page.click('[data-start]');
  if (FIRST) {
    // The scene is up when the game's test hook answers; then the first frames settle.
    await page.waitForFunction(() => Boolean((window as unknown as { __apk3d: { game(): unknown } }).__apk3d.game()), undefined, { timeout: 180_000, polling: 250 });
    await page.waitForTimeout(3000);
    await shot('first');
    const first = await page.evaluate(() => (window as unknown as { __apk3d: { diagnostics: unknown[] } }).__apk3d.diagnostics);
    console.log(`diagnostics ${first.length ? JSON.stringify(first) : 'none'}`);
    console.log(`errors ${errors.length ? errors.join(' | ') : 'none'}`);
    await browser.close();
    await s.close();
    return;
  }
  const bot = TWO_D ? BOTS_2D[GAME] : BOTS[GAME];
  if (!bot) throw new Error(`No ${TWO_D ? '2D ' : ''}QC player for ${GAME}`);
  try {
    await bot(page, shot);
  } catch (err) {
    await shot('failed');
    console.log(`errors ${errors.length ? errors.join(' | ') : 'none'}`);
    const diag = await page.evaluate(() => JSON.stringify({ renderer: (window as any).__apk3d.renderer?.(), diagnostics: (window as any).__apk3d.diagnostics }));
    console.log(`state  ${diag}`);
    throw err;
  }
  await page.waitForTimeout(800);
  await shot('results');
  await page.click('[data-class]');
  await page.waitForTimeout(2600);
  await shot('class-boss');
  const diag = await page.evaluate(() => (window as unknown as { __apk3d: { diagnostics: unknown[] } }).__apk3d.diagnostics);
  console.log(`diagnostics ${diag.length ? JSON.stringify(diag) : 'none'}`);
  console.log(`errors ${errors.length ? errors.join(' | ') : 'none'}`);
  await browser.close();
  await s.close();
  if (AUDIO) {
    const evidence = (diag as { code?: string; details?: { itemCount: number; questions: { selectionAttempts: { submitted: boolean; completedQuestion: boolean }[] }[] } }[]).find((d) => d.code === 'answer-audio/evidence')?.details;
    if (!evidence) throw new Error('The run gave no answer audio evidence');
    const plays = evidence.questions.flatMap((q) => q.selectionAttempts);
    const attempts = plays.filter((a) => a.submitted);
    console.log(`answer audio: ${evidence.questions.length} of ${evidence.itemCount} questions, ${attempts.filter((a) => a.completedQuestion).length} right of ${attempts.length} submitted, ${plays.length} plays`);
    // The QC clips are silent timers: a clip that could not play is a defect of the view.
    const failed = (diag as { code?: string }[]).filter((d) => d.code === 'answer-audio/play-failed').length;
    if (failed) throw new Error(`${failed} answer clips could not play`);
  }
}

const which = process.argv.slice(2).find((a) => a === 'portrait' || a === 'landscape' || a === 'touch-landscape' || a === 'both') ?? 'both';
for (const layout of ['portrait', 'landscape', 'touch-landscape'] as const) if (which === 'both' || which === layout) await play(layout);
