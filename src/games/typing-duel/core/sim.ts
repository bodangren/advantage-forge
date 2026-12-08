/**
 * The turn simulation holds one enemy against the avatar for the current item. The student types
 * the item word by word. A wrong word attempt moves the enemy one step nearer, a right word of a
 * sentence moves it one step back, and an enemy at the avatar costs one courage point and then
 * resets. The item stays open after a setback. There is no timer and no game over.
 *
 * The input state has three forms (`TypingInputState`): before the start, in a word, and after the
 * victory. The `dispatch` function picks the form first, then handles the command in that form.
 *
 * Event order per command:
 *   start: itemShown, tileTrayShown
 *   right letter or tile, word open: letterEntered
 *   right letter or tile, sentence word done: letterEntered, wordCompleted, tileTrayShown
 *   right letter or tile, item done: letterEntered, wordCompleted, itemSolved, [comboFired],
 *     enemyDefeated, then itemShown + tileTrayShown or victory
 *   wrong letter or tile: attemptFailed, [setback, enemyReset, [rest]], tileTrayShown
 *   backspace: letterRemoved
 *   setMode: modeChanged
 *   a command that the form does not accept: rejected
 *   tick(): no events, always
 */
import { createRng, deepCopy, type Rng, type Simulation } from '../../../apk3d/sim/index.js';
import { enemyKindOf, itemsOf, type TypingDuelInput } from './content.js';
import { expectedLettersOf, makeLetterTray } from './input.js';
import type {
  CurrentItem,
  Tile,
  TargetItem,
  TypingDuelCommand,
  TypingDuelEvent,
  TypingDuelState,
  TypingInputState,
  TypingMode,
} from './types.js';

/** Every tuning number of the game. */
export const TUNING = {
  /** The most words and sentences of a round. */
  wordLimit: 10,
  sentenceLimit: 8,
  /** Steps between a new enemy and the avatar. */
  enemyStartDistance: 6,
  hitsPerEnemy: 1,
  /** A cosmetic combo fires at each multiple of this streak. */
  comboStreak: 3,
  courageStart: 5,
  courageMax: 5,
  /** The courage after a rest at courage 0. */
  courageRest: 3,
  scorePerItem: 10,
  scoreFirstTryBonus: 5,
} as const;

export interface TypingDuelOptions {
  seed: number;
  /** The mode before the start; the default is `keyboard`. */
  mode?: TypingMode;
}

export type TypingDuelSimulation = Simulation<TypingDuelState, TypingDuelCommand, TypingDuelEvent>;

/** The input state of the sim: the victory phase first, then the round not started, then the open word. */
function inputStateOf(state: TypingDuelState): TypingInputState {
  const current = state.current;
  if (state.phase === 'victory' || !current) return { kind: 'afterVictory' };
  if (!state.started) return { kind: 'beforeStart' };
  return {
    kind: 'inWord',
    tokenIndex: current.tokenIndex,
    prefix: current.prefix,
    usedTileIds: current.tray.filter((t) => t.used).map((t) => t.id),
    attempts: state.items[state.itemIndex]!.attempts,
  };
}

/** The index of the first token from `from` on that holds a typable letter, or -1. */
const typableTokenFrom = (item: TargetItem, from: number): number =>
  item.tokens.findIndex((token, i) => i >= from && expectedLettersOf(token).length > 0);

const copyTray = (tray: readonly Tile[]): Tile[] => tray.map((t) => ({ ...t }));

/** The name of a command for a `rejected` event; a payload outside the contract gets a plain name. */
const commandName = (command: unknown): string => {
  const type = (command as { type?: unknown } | null | undefined)?.type;
  return typeof type === 'string' ? type : 'unknown';
};

export function createTypingDuel(input: TypingDuelInput, options: TypingDuelOptions): TypingDuelSimulation {
  const rng: Rng = createRng(options.seed);
  const items = itemsOf(input);

  const state: TypingDuelState = {
    phase: items.length > 0 ? 'playing' : 'victory',
    started: false,
    items,
    itemIndex: 0,
    current: null,
    mode: options.mode === 'touch' ? 'touch' : 'keyboard',
    records: [],
    enemyKind: enemyKindOf(0),
    enemyDistance: TUNING.enemyStartDistance,
    courage: TUNING.courageStart,
    maxCourage: TUNING.courageMax,
    streak: 0,
    bestStreak: 0,
    score: 0,
    comboFiredCount: 0,
  };

  /** The current item of a playing state; the forms of the machine guarantee it. */
  const itemOf = (): TargetItem => state.items[state.itemIndex]!;

  const openToken = (item: TargetItem, tokenIndex: number): CurrentItem => {
    const expectedLetters = expectedLettersOf(item.tokens[tokenIndex]!);
    return {
      itemId: item.id,
      kind: item.kind,
      tokenIndex,
      tokenCount: item.tokens.length,
      tokenText: item.tokens[tokenIndex]!,
      expectedLetters,
      prefix: '',
      tray: makeLetterTray(expectedLetters, rng),
    };
  };

  // Prepare the first item before the start, so that a caller can read it.
  if (items.length > 0) state.current = openToken(items[0]!, typableTokenFrom(items[0]!, 0));

  const trayShown = (current: CurrentItem): TypingDuelEvent => ({
    type: 'tileTrayShown',
    tokenIndex: current.tokenIndex,
    tray: copyTray(current.tray),
  });

  const itemShown = (): TypingDuelEvent => {
    const item = itemOf();
    return {
      type: 'itemShown',
      itemIndex: state.itemIndex,
      itemId: item.id,
      kind: item.kind,
      label: item.label,
      translation: item.translation,
      tokenCount: item.tokens.length,
    };
  };

  const reject = (command: unknown): TypingDuelEvent[] => [{ type: 'rejected', command: commandName(command) }];

  const recordItemStart = (): void => {
    state.records.push({ itemId: itemOf().id, cueKind: 'fallback', mode: state.mode });
  };

  // ------------------------------------------------------------ the form `beforeStart`

  const start = (): TypingDuelEvent[] => {
    state.started = true;
    recordItemStart();
    return [itemShown(), trayShown(state.current!)];
  };

  // ------------------------------------------------------------ the form `inWord`

  /** The enemy is defeated: the next item starts, or the run ends in victory. */
  const solveItem = (events: TypingDuelEvent[]): void => {
    const item = itemOf();
    item.solved = true;
    item.correctFirstTry = item.wrongAttempts === 0 && item.attempts > 0;
    state.score += TUNING.scorePerItem + (item.correctFirstTry ? TUNING.scoreFirstTryBonus : 0);
    state.streak = item.correctFirstTry ? state.streak + 1 : 0;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    events.push({
      type: 'itemSolved',
      itemId: item.id,
      attempts: item.attempts,
      correctFirstTry: item.correctFirstTry,
      score: state.score,
      streak: state.streak,
    });
    if (item.correctFirstTry && state.streak % TUNING.comboStreak === 0) {
      state.comboFiredCount += 1;
      events.push({ type: 'comboFired', streak: state.streak });
    }
    events.push({ type: 'enemyDefeated', enemyId: `e-${state.itemIndex}-${state.enemyKind}`, kind: state.enemyKind, itemId: item.id });

    if (state.itemIndex + 1 >= state.items.length) {
      state.phase = 'victory';
      state.current = null;
      events.push({ type: 'victory' });
      return;
    }
    state.itemIndex += 1;
    const next = itemOf();
    state.enemyKind = enemyKindOf(state.itemIndex);
    state.enemyDistance = TUNING.enemyStartDistance;
    state.current = openToken(next, typableTokenFrom(next, 0));
    recordItemStart();
    events.push(itemShown(), trayShown(state.current));
  };

  /** A right letter, from the keyboard (`tile` is the first unused tile) or from a tap. */
  const enter = (current: CurrentItem, tile: Tile | undefined): TypingDuelEvent[] => {
    const letter = current.expectedLetters[current.prefix.length]!;
    if (tile) tile.used = true;
    current.prefix += letter;
    const events: TypingDuelEvent[] = [{ type: 'letterEntered', letter, prefix: current.prefix, tileId: tile?.id ?? null }];
    if (current.prefix.length < current.expectedLetters.length) return events;

    const item = itemOf();
    item.attempts += 1;
    const nextToken = typableTokenFrom(item, current.tokenIndex + 1);
    if (nextToken < 0) {
      events.push({ type: 'wordCompleted', tokenIndex: current.tokenIndex, attempts: item.attempts, enemyDistance: state.enemyDistance });
      solveItem(events);
      return events;
    }
    state.enemyDistance = Math.min(TUNING.enemyStartDistance, state.enemyDistance + 1);
    events.push({ type: 'wordCompleted', tokenIndex: current.tokenIndex, attempts: item.attempts, enemyDistance: state.enemyDistance });
    state.current = openToken(item, nextToken);
    events.push(trayShown(state.current));
    return events;
  };

  /** A wrong letter or tile: the attempt ends, the prefix clears, and the tray resets in order. */
  const fail = (current: CurrentItem, entered: string): TypingDuelEvent[] => {
    const item = itemOf();
    item.attempts += 1;
    item.wrongAttempts += 1;
    const courageBefore = state.courage;
    state.enemyDistance -= 1;
    const events: TypingDuelEvent[] = [
      {
        type: 'attemptFailed',
        entered,
        expected: current.expectedLetters[current.prefix.length]!,
        attempts: item.attempts,
        enemyDistance: state.enemyDistance,
        courage: courageBefore,
      },
    ];
    if (state.enemyDistance <= 0) {
      state.courage -= 1;
      state.enemyDistance = TUNING.enemyStartDistance;
      events.push({ type: 'setback', courage: state.courage }, { type: 'enemyReset', distance: state.enemyDistance });
      if (state.courage <= 0) {
        state.courage = TUNING.courageRest;
        events.push({ type: 'rest', courage: state.courage });
      }
    }
    current.prefix = '';
    for (const tile of current.tray) tile.used = false;
    events.push(trayShown(current));
    return events;
  };

  const inWord = (command: TypingDuelCommand): TypingDuelEvent[] => {
    const current = state.current!;
    const expected = current.expectedLetters[current.prefix.length]!;
    switch (command.type) {
      case 'letter': {
        const letter = command.letter;
        if (typeof letter !== 'string' || !/^[a-z]$/.test(letter)) return reject(command);
        if (letter !== expected) return fail(current, letter);
        return enter(current, current.tray.find((t) => !t.used && t.letter === letter));
      }
      case 'tile': {
        const tile = current.tray.find((t) => t.id === command.tileId);
        if (!tile || tile.used) return reject(command);
        return tile.letter === expected ? enter(current, tile) : fail(current, tile.letter);
      }
      case 'backspace': {
        if (current.prefix.length === 0) return reject(command);
        const letter = current.prefix[current.prefix.length - 1]!;
        current.prefix = current.prefix.slice(0, -1);
        const freed = current.tray.find((t) => t.used && t.letter === letter);
        if (freed) freed.used = false;
        return [{ type: 'letterRemoved', prefix: current.prefix }];
      }
      case 'setMode': {
        const mode = command.mode;
        if ((mode !== 'keyboard' && mode !== 'touch') || mode === state.mode) return reject(command);
        state.mode = mode;
        return [{ type: 'modeChanged', mode }];
      }
      default:
        return reject(command);
    }
  };

  return {
    get state() {
      return state;
    },
    dispatch(command) {
      if (typeof command !== 'object' || command === null) return reject(command);
      const form = inputStateOf(state);
      switch (form.kind) {
        case 'beforeStart':
          return commandName(command) === 'start' ? start() : reject(command);
        case 'inWord':
          return inWord(command);
        case 'afterVictory':
          return reject(command);
      }
    },
    tick: () => [],
    snapshot: () => deepCopy(state),
  };
}
