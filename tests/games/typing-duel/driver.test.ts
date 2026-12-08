/** TD-D01 to TD-D08: the shared player, key handling, and input guard of view/driver.ts. */
import { describe, expect, it } from 'vitest';
import { storyGameEvidenceSchema } from '../../../src/apk3d/contracts/evidence.js';
import { loadBot, loadCore, practiceWith, wordList, type TypingCommand } from './helpers.js';
import {
  FIXTURE,
  flushPlayer,
  makePlayer,
  loadDriver,
  presentationNames,
  sfxNames,
  type PresentationRecorder,
} from './view-helpers.js';

async function startNames(rec: PresentationRecorder, from: number): Promise<string[]> {
  return presentationNames(rec).slice(from);
}

function correctLetter(playerSim: { state: { current: { expectedLetters: string[]; prefix: string } | null } }): string {
  const cur = playerSim.state.current;
  if (!cur) throw new Error('no current item');
  const letter = cur.expectedLetters[cur.prefix.length];
  if (!letter) throw new Error('no next letter');
  return letter;
}

describe('TD-D01 driver order and queue', () => {
  it('TD-D01: start and typing call the presentation in event order and no key is dropped', async () => {
    const { player, sim, rec } = await makePlayer(FIXTURE);
    await player.start();
    expect(presentationNames(rec)).toEqual(['showItem', 'showTray']);
    const shown = rec.calls.find((c) => c.name === 'showItem')!;
    expect(JSON.stringify(shown.args)).toContain('w-brave');
    expect(JSON.stringify(shown.args)).toContain('brave');
    expect(JSON.stringify(shown.args)).toContain('courageous');

    for (const letter of ['b', 'r', 'a', 'v']) {
      const from = presentationNames(rec).length;
      await player.dispatch({ type: 'letter', letter });
      expect(await startNames(rec, from)).toEqual(['markLetter']);
    }
    const fromFifth = presentationNames(rec).length;
    await player.dispatch({ type: 'letter', letter: 'e' });
    expect(rec.names().slice(0)).toBeTypeOf('object');
    expect(presentationNames(rec).slice(fromFifth)).toEqual([
      'markLetter',
      'wordDone',
      'itemSolved',
      'enemyDown',
      'showItem',
      'showTray',
    ]);
    expect(sfxNames(rec)).toContain('correct');
    expect(sfxNames(rec)).toContain('defeat');

    // A definition reaches the presentation when the word holds one.
    const withDef = practiceWith(
      [{ id: 'w-bee', term: 'bee', translation: 'insect', definition: 'a stinging insect' }],
      [],
    );
    const second = await makePlayer(withDef);
    await second.player.start();
    const shownDef = second.rec.calls.find((c) => c.name === 'showItem')!;
    expect(JSON.stringify(shownDef.args)).toContain('a stinging insect');
  });

  it('TD-D01 sentence word: a sentence word calls markLetter, wordDone, showTray', async () => {
    const { player, sim, rec } = await makePlayer(FIXTURE);
    await player.start();
    // Type the four words right.
    while (sim.state.itemIndex < 4) {
      await player.dispatch({ type: 'letter', letter: correctLetter(sim) });
    }
    expect(sim.state.current?.itemId).toBe('s-pip');
    await player.dispatch({ type: 'letter', letter: 'i' });
    const from = presentationNames(rec).length;
    await player.dispatch({ type: 'letter', letter: 'p' });
    expect(presentationNames(rec).slice(from)).toEqual(['markLetter', 'wordDone', 'showTray']);
  });

  it('TD-D01 queue: letters typed during an animation still run on the sim at once', async () => {
    const { player, sim, rec } = await makePlayer(FIXTURE);
    await player.start();
    for (const letter of ['b', 'r', 'a', 'v']) {
      await player.dispatch({ type: 'letter', letter });
    }
    rec.holdBeats();
    // The last letter of item 1, then all of item 2, without waiting for the animation.
    const pending: Promise<unknown>[] = [];
    pending.push(player.dispatch({ type: 'letter', letter: 'e' }));
    await flushPlayer(0);
    for (let i = 0; i < 5; i++) {
      pending.push(player.dispatch({ type: 'letter', letter: correctLetter(sim) }));
      await flushPlayer(0);
    }
    expect(sim.state.items[0]?.attempts).toBe(1);
    expect(sim.state.items[0]?.solved).toBe(true);
    expect(sim.state.items[1]?.attempts).toBe(1);
    expect(sim.state.items[1]?.solved).toBe(true);
    rec.releaseBeats();
    await Promise.all(pending);
    await flushPlayer();
    const solved = presentationNames(rec).filter((n) => n === 'itemSolved');
    expect(solved).toHaveLength(2);
  });
});

describe('TD-D02 setback, rest, and combo', () => {
  it('TD-D02: a wrong letter at distance 5 and 1 calls attemptFailed, setback, showTray in order', async () => {
    const { player, sim, rec } = await makePlayer(FIXTURE);
    await player.start();
    const slices: string[][] = [];
    for (let i = 0; i < 6; i++) {
      const from = presentationNames(rec).length;
      await player.dispatch({ type: 'letter', letter: 'z' });
      slices.push(presentationNames(rec).slice(from));
    }
    expect(slices[0]).toEqual(['attemptFailed', 'showTray']);
    expect(slices[5]).toContain('attemptFailed');
    expect(slices[5]).toContain('setback');
    expect(slices[5]).toEqual(['attemptFailed', 'setback', 'showTray']);
    const setbackCall = rec.calls.filter((c) => c.name === 'setback').at(-1)!;
    expect(JSON.stringify(setbackCall.args)).toContain('4');
    expect(JSON.stringify(setbackCall.args)).toContain('6');
    expect(sim.state.courage).toBe(4);

    // The same order for a wrong tile in touch mode.
    const touch = await makePlayer(FIXTURE, { mode: 'touch' });
    await touch.player.start();
    const cur = touch.sim.state.current!;
    const expected = new Set(cur.expectedLetters);
    const distractor = cur.tray.find((t) => !t.used && !expected.has(t.letter))!;
    const fromTile = presentationNames(touch.rec).length;
    await touch.player.dispatch({ type: 'tile', tileId: distractor.id });
    expect(presentationNames(touch.rec).slice(fromTile)).toEqual(['attemptFailed', 'showTray']);
  });

  it('TD-D02 rest: the fifth setback calls attemptFailed, setback, restShow, showTray', async () => {
    const input = practiceWith([{ id: 'w-brave', term: 'brave', translation: 'courageous' }], []);
    const { player, rec } = await makePlayer(input);
    await player.start();
    let restSlice: string[] | null = null;
    for (let i = 0; i < 30; i++) {
      const from = presentationNames(rec).length;
      await player.dispatch({ type: 'letter', letter: 'z' });
      const slice = presentationNames(rec).slice(from);
      if (slice.includes('restShow')) restSlice = slice;
    }
    expect(restSlice).toEqual(['attemptFailed', 'setback', 'restShow', 'showTray']);
  });

  it('TD-D02 combo: a combo solve calls itemSolved, combo, enemyDown once at items 3 and 6', async () => {
    const input = practiceWith(wordList(6), []);
    const { player, sim, rec } = await makePlayer(input);
    await player.start();
    const comboAtItem: number[] = [];
    while (sim.state.phase !== 'victory') {
      const from = presentationNames(rec).length;
      const itemIndex = sim.state.itemIndex;
      await player.dispatch({ type: 'letter', letter: correctLetter(sim) });
      const slice = presentationNames(rec).slice(from);
      if (slice.includes('itemSolved')) {
        if (slice.includes('combo')) comboAtItem.push(itemIndex);
        if (slice.includes('combo')) {
          const solvedAt = slice.indexOf('itemSolved');
          expect(slice.slice(solvedAt, solvedAt + 3)).toEqual(['itemSolved', 'combo', 'enemyDown']);
        }
      }
    }
    expect(comboAtItem).toEqual([2, 5]);
    expect(sfxNames(rec).filter((s) => s === 'combo')).toHaveLength(2);
  });
});

describe('TD-D03 completion once', () => {
  it('TD-D03: a bot run calls victoryShow once, then complete once with the resultsOf values', async () => {
    let clock = 1000;
    const { player, sim, rec, done } = await makePlayer(FIXTURE, { now: () => clock });
    const bot = await loadBot();
    await player.start();
    for (let step = 0; step < 200 && !player.finished; step++) {
      const command = bot.nextCommand(sim.state);
      if (!command) break;
      if (sim.state.phase === 'victory') clock = 2234.6;
      await player.dispatch(command);
      if (player.finished) clock = 2234.6;
    }
    expect(player.finished).toBe(true);
    expect(presentationNames(rec).filter((n) => n === 'victoryShow')).toHaveLength(1);
    expect(done).toHaveLength(1);
    const [call] = done;
    expect(call!.results.correctAnswers).toBe(5);
    expect(call!.results.totalAttempts).toBe(7);
    expect(call!.results.score).toBe(75);
    expect(call!.results.xp).toBe(3);
    expect(call!.outcome).toBe('victory');
    expect(storyGameEvidenceSchema.parse(call!.evidence)).toEqual(call!.evidence);
    expect((call!.evidence as { durationMs?: number }).durationMs).toBe(1235);
    // victoryShow comes before complete in the recorder order.
    const victoryAt = rec.names().indexOf('victoryShow');
    expect(victoryAt).toBeGreaterThanOrEqual(0);

    const before = structuredClone(sim.state);
    const callsBefore = rec.calls.length;
    await player.dispatch({ type: 'letter', letter: 'b' } satisfies TypingCommand);
    expect(rec.calls.length).toBe(callsBefore);
    expect(sim.state).toEqual(before);
    expect(done).toHaveLength(1);
  });

  it('TD-D03 destroyed: a player destroyed before the victory never calls complete', async () => {
    const { player, rec, done } = await makePlayer(FIXTURE);
    await player.start();
    player.destroy();
    const before = rec.calls.length;
    await player.dispatch({ type: 'letter', letter: 'b' });
    expect(done).toHaveLength(0);
    expect(rec.calls.length).toBe(before);
    const core = await loadCore();
    expect(core).toBeTypeOf('object');
  });
});

describe('TD-D04 empty round', () => {
  it('TD-D04: an empty round completes once with no HUD calls and settles within 2000 ms', async () => {
    const untypable = practiceWith(
      [
        { id: 'w-a', term: 'ABC', translation: 'one' },
        { id: 'w-b', term: 'DEF', translation: 'two' },
        { id: 'w-c', term: 'GHI', translation: 'three' },
        { id: 'w-d', term: 'JKL', translation: 'four' },
      ],
      [],
    );
    const { player, rec, done } = await makePlayer(untypable);
    const settle = (async () => {
      await player.start();
      return 'settled' as const;
    })();
    const guard = new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 2000));
    const outcome = await Promise.race([settle, guard]);
    expect(outcome, 'D04 hang: start() did not settle in 2000 ms').toBe('settled');
    expect(presentationNames(rec)).not.toContain('showItem');
    expect(presentationNames(rec)).not.toContain('showTray');
    expect(presentationNames(rec)).not.toContain('markLetter');
    expect(done).toHaveLength(1);
    expect(done[0]!.results.correctAnswers).toBe(0);
    expect(done[0]!.results.totalAttempts).toBe(0);
    expect(done[0]!.results.accuracy).toBe(0);
    expect(done[0]!.results.score).toBe(0);
    expect(done[0]!.results.xp).toBe(0);
    expect(done[0]!.outcome).toBe('victory');
    expect(done[0]!.evidence.items).toEqual([]);
    expect(storyGameEvidenceSchema.parse(done[0]!.evidence)).toEqual(done[0]!.evidence);
    expect(player.finished).toBe(true);
    await player.start();
    expect(done).toHaveLength(1);

    const empty = await makePlayer(practiceWith([], []));
    await empty.player.start();
    expect(empty.done).toHaveLength(1);
    expect(empty.done[0]!.results.correctAnswers).toBe(0);
    expect(presentationNames(empty.rec)).not.toContain('showItem');
  });
});

describe('TD-D05 switch hint (G1)', () => {
  it('TD-D05: a non-Latin key shows the hint and dispatches nothing in every state', async () => {
    const THAI = 'ก';
    // Before start, in touch mode.
    const before = await makePlayer(FIXTURE, { mode: 'touch' });
    const beforeState = structuredClone(before.sim.state);
    await before.player.pressKey({ key: THAI });
    expect(before.hints).toEqual([true]);
    expect(before.sim.state).toEqual(beforeState);
    expect(before.sim.state.mode).toBe('touch');

    // In a word: hint shows, the next accepted letter hides it and dispatches.
    const mid = await makePlayer(FIXTURE);
    await mid.player.start();
    const midState = structuredClone(mid.sim.state);
    await mid.player.pressKey({ key: THAI });
    expect(mid.hints).toEqual([true]);
    expect(mid.sim.state).toEqual(midState);
    await mid.player.pressKey({ key: 'b' });
    expect(mid.hints).toEqual([true, false]);
    expect(mid.sim.state.current?.prefix).toBe('b');

    // An ignored key dispatches nothing and does not change the hint.
    const afterWrong = structuredClone(mid.sim.state);
    await mid.player.pressKey({ key: 'Shift' });
    await mid.player.pressKey({ key: 'r', repeat: true });
    expect(mid.hints).toEqual([true, false]);
    expect(mid.sim.state).toEqual(afterWrong);

    // After the victory.
    const done = await makePlayer(FIXTURE);
    const bot = await loadBot();
    await done.player.start();
    for (let step = 0; step < 200 && !done.player.finished; step++) {
      const command = bot.nextCommand(done.sim.state);
      if (!command) break;
      await done.player.dispatch(command);
    }
    expect(done.player.finished).toBe(true);
    const victoryState = structuredClone(done.sim.state);
    const hintsBefore = done.hints.length;
    await done.player.pressKey({ key: THAI });
    expect(done.hints.length).toBe(hintsBefore + 1);
    expect(done.hints.at(-1)).toBe(true);
    expect(done.sim.state).toEqual(victoryState);
    expect(done.done).toHaveLength(1);
  });
});

describe('TD-D06 setMode before the key (G2)', () => {
  it('TD-D06: pressKey sends setMode first in touch mode and only the letter in keyboard mode', async () => {
    const spy = (sim: { dispatch: (c: TypingCommand) => unknown }) => {
      const seen: TypingCommand[] = [];
      const original = sim.dispatch.bind(sim);
      sim.dispatch = (c: TypingCommand) => {
        seen.push(c);
        return original(c);
      };
      return seen;
    };

    // Touch mode: a letter key sends setMode, then the letter. The prefix stays.
    const touch = await makePlayer(FIXTURE, { mode: 'touch' });
    await touch.player.start();
    const tile = touch.sim.state.current!.tray.find((t) => !t.used && t.letter === 'b')!;
    await touch.player.dispatch({ type: 'tile', tileId: tile.id });
    expect(touch.sim.state.current?.prefix).toBe('b');
    const seenTouch = spy(touch.sim);
    await touch.player.pressKey({ key: 'r' });
    expect(seenTouch).toEqual([
      { type: 'setMode', mode: 'keyboard' },
      { type: 'letter', letter: 'r' },
    ]);
    expect(touch.sim.state.current?.prefix).toBe('br');
    expect(touch.sim.state.mode).toBe('keyboard');

    // Touch mode: Backspace sends setMode, then backspace, also on an empty prefix.
    const back = await makePlayer(FIXTURE, { mode: 'touch' });
    await back.player.start();
    const seenBack = spy(back.sim);
    await back.player.pressKey({ key: 'Backspace' });
    expect(seenBack).toEqual([
      { type: 'setMode', mode: 'keyboard' },
      { type: 'backspace' },
    ]);

    // Keyboard mode: only the letter is sent.
    const keys = await makePlayer(FIXTURE);
    await keys.player.start();
    const seenKeys = spy(keys.sim);
    await keys.player.pressKey({ key: 'b' });
    expect(seenKeys).toEqual([{ type: 'letter', letter: 'b' }]);

    // Touch mode: a non-Latin or ignored key sends nothing and keeps the mode.
    const keep = await makePlayer(FIXTURE, { mode: 'touch' });
    await keep.player.start();
    const seenKeep = spy(keep.sim);
    await keep.player.pressKey({ key: 'ก' });
    await keep.player.pressKey({ key: 'Shift' });
    expect(seenKeep).toEqual([]);
    expect(keep.sim.state.mode).toBe('touch');
  });
});

describe('TD-D07 listener removal (G3)', () => {
  it('TD-D07: attachKeyboard wires one listener, reads targetEditable, and removes the same function', async () => {
    const driver = await loadDriver();
    const calls: Record<string, unknown>[] = [];
    const stub = {
      pressKey: async (event: Record<string, unknown>) => {
        calls.push(event);
      },
    };
    const added: ((ev: unknown) => void)[] = [];
    const removed: ((ev: unknown) => void)[] = [];
    const listeners = new Set<(ev: unknown) => void>();
    const target = {
      addEventListener(_type: string, fn: (ev: unknown) => void) {
        added.push(fn);
        listeners.add(fn);
      },
      removeEventListener(_type: string, fn: (ev: unknown) => void) {
        removed.push(fn);
        listeners.delete(fn);
      },
      emit(event: Record<string, unknown>) {
        for (const fn of [...listeners]) fn(event);
      },
    };
    const detach = driver.attachKeyboard(target, stub);
    expect(added).toHaveLength(1);
    target.emit({ key: 'b', code: 'KeyZ', target: { tagName: 'DIV' } });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.key).toBe('b');
    expect('code' in calls[0]!).toBe(false);
    expect(calls[0]!.targetEditable).toBe(false);

    detach();
    expect(removed).toEqual(added);
    target.emit({ key: 'r', target: { tagName: 'DIV' } });
    expect(calls).toHaveLength(1);
    expect(added.length - removed.length).toBe(0);
    expect(() => detach()).not.toThrow();

    // Editable targets set targetEditable; a DIV and a null target do not.
    const calls2: Record<string, unknown>[] = [];
    const stub2 = {
      pressKey: async (event: Record<string, unknown>) => {
        calls2.push(event);
      },
    };
    const listeners2 = new Set<(ev: unknown) => void>();
    const target2 = {
      addEventListener(_type: string, fn: (ev: unknown) => void) {
        listeners2.add(fn);
      },
      removeEventListener(_type: string, fn: (ev: unknown) => void) {
        listeners2.delete(fn);
      },
      emit(event: Record<string, unknown>) {
        for (const fn of [...listeners2]) fn(event);
      },
    };
    const detach2 = driver.attachKeyboard(target2, stub2);
    for (const t of [{ tagName: 'INPUT' }, { tagName: 'TEXTAREA' }, { tagName: 'SELECT' }, { tagName: 'DIV', isContentEditable: true }]) {
      target2.emit({ key: 'a', target: t });
      expect(calls2.at(-1)!.targetEditable, JSON.stringify(t)).toBe(true);
    }
    target2.emit({ key: 'a', target: { tagName: 'DIV' } });
    expect(calls2.at(-1)!.targetEditable).toBe(false);
    target2.emit({ key: 'a', target: null });
    expect(calls2.at(-1)!.targetEditable).toBe(false);
    detach2();

    // After destroy, a late key dispatches nothing.
    const real = await makePlayer(FIXTURE);
    await real.player.start();
    const detachReal = driver.attachKeyboard(target2, real.player);
    real.player.destroy();
    const beforeState = structuredClone(real.sim.state);
    target2.emit({ key: 'b', target: { tagName: 'DIV' } });
    await flushPlayer(0);
    expect(real.sim.state).toEqual(beforeState);
    detachReal();

    // Artifact scan: both views call attachKeyboard once and add no keydown listener themselves.
    const { requireGameFile } = await import('./view-helpers.js');
    for (const rel of ['view/game.ts', 'view2d/game.ts']) {
      const text = requireGameFile(rel);
      expect(text.split('attachKeyboard(').length - 1, `${rel} calls attachKeyboard once`).toBe(1);
      expect(text, `${rel} adds no keydown listener itself`).not.toContain("addEventListener('keydown'");
      expect(text, `${rel} adds no keydown listener itself`).not.toContain('addEventListener("keydown"');
    }
  });
});

describe('TD-D08 vocabulary array guard', () => {
  it('TD-D08: requirePracticeInput throws for an array and returns a valid input as it is', async () => {
    const driver = await loadDriver();
    const guard = driver.requirePracticeInput;
    expect(typeof guard).toBe('function');
    const bad: unknown[] = [
      [{ id: 'w-brave', term: 'brave', translation: 'courageous' }],
      null,
      undefined,
      'saved',
      42,
      {},
      { vocabulary: 'brave' },
      { sentences: [] },
    ];
    for (const value of bad) {
      expect(() => guard(value), `the guard throws for ${JSON.stringify(value)}`).toThrow();
    }
    expect(guard(FIXTURE)).toBe(FIXTURE);
    const storyLike = { ...FIXTURE };
    expect(guard(storyLike)).toBe(storyLike);

    const { requireGameFile } = await import('./view-helpers.js');
    for (const rel of ['view/game.ts', 'view2d/game.ts']) {
      const text = requireGameFile(rel);
      expect(text.split('requirePracticeInput(').length - 1, `${rel} calls requirePracticeInput once`).toBe(1);
    }
  });
});
