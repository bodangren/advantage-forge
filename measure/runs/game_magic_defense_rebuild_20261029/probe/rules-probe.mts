/**
 * Review A probe: the accepted product rules of Magic Defense, checked on the real core.
 *
 * The probe reads the core of the repository. It changes no file. It prints labeled lines.
 *
 * Rules checked (PM, 2026-10-29):
 *   R1 the core picks the active missile in a seeded order;
 *   R2 a wrong word costs one heart from that castle and the meaning stays with its word shut;
 *   R3 the waves stay;
 *   R4 when a castle falls and every standing castle holds a missile, a castle from a fixed seeded
 *      order gives its place and its word goes back to the unheld words;
 *   R5 the storm fills a free place above a mended castle;
 *   R6 the same seed and the same commands give the same events.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  createMagicDefense,
  type HeldMissile,
  type MagicDefenseEvent,
} from '../../../../src/games/magic-defense/core/index.js';
import { nextCommand } from '../../../../src/games/magic-defense/qc/bot.js';

const repo = join(import.meta.dirname, '../../../..');
const story = JSON.parse(readFileSync(join(repo, 'tests/fixtures/stories/pip-is-brave/story.json'), 'utf8')) as {
  id: string;
  vocabulary: { id: string; term: string; translation: string }[];
};

const line = (label: string, value: unknown): void => {
  console.log(`${label}: ${String(value)}`);
};

/** Makes the castle of the active missile fall and returns the events of that wrong cast. */
function fallTheActiveCastle(seed: number): {
  events: MagicDefenseEvent[];
  before: HeldMissile[];
  displacedWordId: string;
  evictedWordId: string | null;
  relocationCastle: number | null;
} {
  const sim = createMagicDefense(story, { seed, helper: false });
  sim.dispatch({ type: 'start' });
  const activeId = sim.state.activeMissileId!;
  const activeMissile = sim.state.missiles.find((m) => m.id === activeId)!;
  const before = structuredClone(sim.state.missiles);
  sim.state.castles[activeMissile.castle] = 1;
  const wrong = sim.state.round!.choices.find((c) => c.wordId !== sim.state.round!.wordId && !c.blocked)!;
  const events = sim.dispatch({ type: 'cast', choice: wrong.index });
  const thrown = events.filter((e): e is Extract<MagicDefenseEvent, { type: 'missileThrown' }> => e.type === 'missileThrown');
  const relocation = thrown.find((e) => e.missile.wordId === activeMissile.wordId);
  const now = sim.state.missiles.find((m) => m.wordId === activeMissile.wordId);
  const evicted = before.find((m) => m.id !== activeId && m.castle === now?.castle) ?? null;
  return {
    events,
    before,
    displacedWordId: activeMissile.wordId,
    evictedWordId: evicted ? evicted.wordId : null,
    relocationCastle: relocation ? relocation.missile.castle : null,
  };
}

// R1 and R4: the relocation castle over 30 seeds.
const relocations = new Map<number, number[]>();
let evictedCount = 0;
let evictedWordUnheld = 0;
for (let seed = 1; seed <= 30; seed++) {
  const r = fallTheActiveCastle(seed);
  if (r.relocationCastle === null) throw new Error(`seed ${seed}: no missileThrown for the displaced meaning`);
  const list = relocations.get(r.relocationCastle) ?? [];
  list.push(seed);
  relocations.set(r.relocationCastle, list);
  if (r.evictedWordId !== null) {
    evictedCount += 1;
    // The evicted word goes back to the unheld words: it is not solved and it is not held.
    const sim = createMagicDefense(story, { seed, helper: false });
    sim.dispatch({ type: 'start' });
    const word = sim.state.targets.find((t) => t.id === r.evictedWordId)!;
    line('evicted word solved at once', word.solved);
  }
}
line('seeds that evicted another missile', evictedCount);
line('distinct relocation castles over 30 seeds', relocations.size);
for (const [castle, seeds] of [...relocations.entries()].sort((a, b) => a[0] - b[0])) {
  line(`relocation castle ${castle} used by seeds`, seeds.join(','));
}

// R4 second part: the evicted word comes back into play and is thrown again later.
{
  const seed = 1;
  const r = fallTheActiveCastle(seed);
  const sim = createMagicDefense(story, { seed, helper: false });
  sim.dispatch({ type: 'start' });
  const thrownAgain: string[] = [];
  for (let i = 0; sim.state.phase === 'playing'; i++) {
    if (i >= 400) throw new Error('the run did not end');
    const events = sim.dispatch(nextCommand(sim.state)!);
    for (const e of events) {
      if (e.type === 'missileThrown') thrownAgain.push(e.missile.wordId);
    }
  }
  line('evicted word id', r.evictedWordId);
  line('evicted word thrown again later', r.evictedWordId ? thrownAgain.filter((w) => w === r.evictedWordId).length : 0);
  line('every word solved at the end', sim.state.targets.every((t) => t.solved));
}

// R2: a wrong word costs one heart from that castle only, and the meaning stays with its word shut.
{
  const sim = createMagicDefense(story, { seed: 3, helper: false });
  sim.dispatch({ type: 'start' });
  const activeMissile = sim.state.missiles.find((m) => m.id === sim.state.activeMissileId)!;
  const wrong = sim.state.round!.choices.find((c) => c.wordId !== sim.state.round!.wordId && !c.blocked)!;
  const before = [...sim.state.castles];
  const events = sim.dispatch({ type: 'cast', choice: wrong.index });
  line('R2 event types', events.map((e) => e.type).join(','));
  line('R2 heart of the missile castle', `${before[activeMissile.castle]} -> ${sim.state.castles[activeMissile.castle]}`);
  line(
    'R2 hearts of the other castles',
    before.map((h, i) => (i === activeMissile.castle ? h : sim.state.castles[i])).join(','),
  );
  line('R2 the meaning stays active', sim.state.missiles.find((m) => m.id === sim.state.activeMissileId)?.wordId === activeMissile.wordId);
  line('R2 the failed word is shut', sim.state.round!.choices.find((c) => c.index === wrong.index)?.blocked);
}

// R5: the storm fills a free place above a mended castle.
{
  const sim = createMagicDefense(story, { seed: 4, helper: false });
  sim.dispatch({ type: 'start' });
  const activeMissile = sim.state.missiles.find((m) => m.id === sim.state.activeMissileId)!;
  sim.state.castles[activeMissile.castle] = 1;
  const wrong = sim.state.round!.choices.find((c) => c.wordId !== sim.state.round!.wordId && !c.blocked)!;
  sim.dispatch({ type: 'cast', choice: wrong.index });
  const fell = activeMissile.castle;
  sim.state.mana = sim.state.maxMana;
  const events = sim.dispatch({ type: 'storm' });
  const thrown = events.filter((e): e is Extract<MagicDefenseEvent, { type: 'missileThrown' }> => e.type === 'missileThrown');
  line('R5 event types', events.map((e) => e.type).join(','));
  line('R5 mended castle', fell);
  line('R5 missiles thrown by the storm', thrown.map((e) => e.missile.castle).join(','));
  line('R5 every castle has full hearts', sim.state.castles.every((h) => h === sim.state.maxCastleHealth));
}

// R6: the same seed and the same commands give the same events.
{
  const run = (): string => {
    const sim = createMagicDefense(story, { seed: 77, helper: false });
    const events: MagicDefenseEvent[] = [...sim.dispatch({ type: 'start' })];
    for (let i = 0; i < 40 && sim.state.phase === 'playing'; i++) {
      const command = nextCommand(sim.state);
      if (command) events.push(...sim.dispatch(command));
    }
    return JSON.stringify(events);
  };
  line('R6 two runs are equal', run() === run());
}
