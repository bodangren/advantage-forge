import { TUNING } from '../../../src/games/magic-defense/core/index.js';
import {
  active,
  byCastle,
  create,
  heldCopy,
  missilesOf,
  ofType,
  wrongChoice,
  type MagicDefenseSimulation,
} from '../../../tests/games/magic-defense/helpers.js';

const fall = (sim: MagicDefenseSimulation): { fallen: number; taken: number } => {
  const missile = structuredClone(active(sim));
  const standing = sim.state.castles.flatMap((h, i) => (h > 0 ? [i] : []));
  if (JSON.stringify(byCastle(missilesOf(sim)).map((m) => m.castle)) !== JSON.stringify(standing)) {
    throw new Error('not full before fall');
  }
  const before = heldCopy(sim);
  void before;
  sim.state.castles[missile.castle] = 1;
  const events = sim.dispatch({ type: 'cast', choice: wrongChoice(sim) });
  if (ofType(events, 'castleHit').length !== 1) throw new Error('no single castleHit');
  const now = active(sim);
  return { fallen: missile.castle, taken: now.castle };
};

const scenario = (seed: number): { fallen: number; taken: number }[] => {
  const sim = create(seed);
  sim.dispatch({ type: 'start' });
  const obs = [fall(sim)];
  sim.state.mana = sim.state.maxMana;
  const t = sim.dispatch({ type: 'storm' });
  if (t[0]?.type !== 'stormCast') throw new Error(`no storm for seed ${seed}`);
  obs.push(fall(sim));
  return obs;
};

const orders = (items: number[]): number[][] =>
  items.length <= 1
    ? [items]
    : items.flatMap((item, i) => orders([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]));

const castles = Array.from({ length: TUNING.castles }, (_, i) => i);
const out: Record<string, { obs: { fallen: number; taken: number }[]; fits: number[][] }> = {};
for (let seed = 1; seed <= 30; seed++) {
  const obs = scenario(seed);
  const again = scenario(seed);
  if (JSON.stringify(obs) !== JSON.stringify(again)) throw new Error(`seed ${seed} nondeterministic`);
  const fits = orders(castles)
    .filter((order) => obs.every((o) => order.find((c) => c !== o.fallen) === o.taken))
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  out[String(seed)] = { obs, fits };
}
console.log(JSON.stringify(out));
