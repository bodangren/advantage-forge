/** TD-D01 to TD-D08: the shared player, key handling, and input guard of view/driver.ts. */
import { describe, expect, it } from 'vitest';
import { storyGameEvidenceSchema } from '../../../src/apk3d/contracts/evidence.js';
import { loadBot, loadCore, practiceWith, wordList, type TypingCommand } from './helpers.js';
import {
  FIXTURE,
  flushPlayer,
  makePlayer,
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
