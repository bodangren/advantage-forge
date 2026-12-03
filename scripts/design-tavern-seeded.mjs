#!/usr/bin/env node
// Seeded tavern: a 12 x 8 m common room (6 x 4 tiles of 2 m) with a north and a west wall, the
// hearth, the bar, and tables, seats, barrels, crates, and sacks at random spots. The path from
// the west entry to the hearth focal cell and the back corner by the bar (exit) is planned first.
// A portal frame in the north wall marks the exit. Pieces stand on the floor, because the check
// rules give a table no support height; no bottle or mug stands in a seed.
// Fixed: the fireplace, the hearth table, the counter, and the entry, the exit, and the focal cell.
// Usage: node scripts/design-tavern-seeded.mjs [seed ...]  (default 1 2 3)
import {
  Layout,
  between,
  generateSeeded,
  pick,
  planPath,
  runGeneratorCli,
  unionCells,
} from './lib/seeded-map.mjs';

const SLUG = 'tavern';
const BOUNDS = { minX: -6, maxX: 6, minZ: -4, maxZ: 4 };
const RANGE = { minX: -2, maxX: 2, minZ: -2, maxZ: 2 };
const ENTRY = { x: -2, z: 1 };
const EXIT = { x: 2, z: -2 };
const FOCAL = [{ x: -1, z: -1 }];
const MOVABLE = ['mug', 'bottle', 'stool'];
const MIN_MOVABLE = 20;
const TABLES = ['round-table', 'table'];

const box = (x0, x1, z0, z1) => (r) => [between(r, x0, x1), between(r, z0, z1)];
const room = box(-5.4, 5.4, -3.2, 3.6);

function build(rng, seed) {
  const layout = new Layout(BOUNDS);
  for (let x = -5; x <= 5; x += 2) {
    for (let z = -3; z <= 3; z += 2) layout.add('wood-floor', x, z);
  }
  layout.add('rug', -3, -2.5);
  layout.add('plaster-wall', -5, -4);
  layout.add('plaster-wall-window', -1, -4);
  layout.add('plaster-wall-window', 1, -4);
  layout.add('portal-frame', 5.4, -3.92);
  for (const z of [-3, -1, 1, 3])
    layout.add(z === 1 ? 'plaster-wall-door' : 'plaster-wall', -6, z, { yaw: 90 });
  layout.add('fireplace', -3, -3.92);
  layout.add('shelf', 3, -3.92);
  layout.add('round-table', -3, -1.7, { scale: 0.6 });
  layout.add('counter', 3, -1.6);
  const routes = planPath(rng, layout, { range: RANGE, entry: ENTRY, exit: EXIT, focal: FOCAL });
  if (!routes) return null;
  layout.reservePath(routes);
  const path = unionCells(routes);

  layout.scatter(rng, 'round-table', 4, box(-5, 5, -0.5, 3.4));
  layout.scatter(rng, 'table', 2, box(-5, 5, -0.5, 3.4));
  const tables = layout.pieces.filter((p) => TABLES.includes(p.asset));
  const seat = (r) => {
    const t = pick(r, tables);
    const a = r() * Math.PI * 2;
    const d = between(r, 0.75, 1.05);
    return [t.at[0] + Math.cos(a) * d, t.at[2] + Math.sin(a) * d];
  };
  layout.scatter(rng, 'chair', 6, seat);
  layout.scatter(rng, 'bench', 2, box(-5, 5, 0.5, 3.4));
  // Stools stand on whole-metre points beside a table (clear of its top) or the bar, so two seeds never put a stool
  // within 1 m of each other unless they pick the same point.
  const spots = [];
  for (let x = -5; x <= 5; x += 1) {
    for (let z = -3; z <= 3; z += 1) {
      const nearTable = tables.some((t) => Math.hypot(t.at[0] - x, t.at[2] - z) <= 2.6);
      const nearBar = z >= -1 && Math.hypot(x - 3, z + 1.6) <= 2.6;
      const clearOfTables = tables.every(
        (t) =>
          Math.hypot(t.at[0] - x, t.at[2] - z) >=
          layout.fp(t.asset).radius * (t.scale ?? 1) + layout.fp('stool').radius,
      );
      if ((nearTable || nearBar) && clearOfTables && layout.fits('stool', x, z)) spots.push([x, z]);
    }
  }
  if (spots.length === 0) return null;
  layout.scatter(rng, 'stool', MIN_MOVABLE, (r) => pick(r, spots), { tries: 40 });
  layout.scatter(rng, 'barrel', 6, box(1.5, 5.6, -3.5, 3.5));
  layout.scatter(rng, 'crate', 2, room);
  layout.scatter(rng, 'sack', 3, room);
  if (layout.countOf(MOVABLE) < MIN_MOVABLE) return null;

  return {
    map: layout.pieces,
    sidecar: { seed, bounds: BOUNDS, entry: ENTRY, exit: EXIT, focal: FOCAL, path },
  };
}

/** The seeded tavern for a uint32 seed: { map, sidecar }. */
export function generate(seed) {
  return generateSeeded(seed, build);
}

runGeneratorCli(import.meta.url, SLUG, generate);
