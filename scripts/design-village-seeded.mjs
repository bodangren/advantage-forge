#!/usr/bin/env node
// Seeded village: a 17 x 11 field of 2 m ground tiles (32 x 20 m) with a market square, cottages,
// a barn with two fields, an inn corner, a tree border, and dressing at random spots. The path
// from the entry to the exit and to the market focal cell is planned first and shows as a
// sand lane. Fixed: the well and the two stalls, and the entry, the exit, and the focal cell.
// Usage: node scripts/design-village-seeded.mjs [seed ...]  (default 1 2 3)
import {
  Layout,
  between,
  generateSeeded,
  pick,
  planPath,
  runGeneratorCli,
  unionCells,
} from './lib/seeded-map.mjs';

const SLUG = 'village';
const BOUNDS = { minX: -16, maxX: 16, minZ: -10, maxZ: 10 };
const RANGE = { minX: -8, maxX: 8, minZ: -5, maxZ: 5 };
const ENTRY = { x: -2, z: -1 };
const EXIT = { x: 7, z: 3 };
const FOCAL = [{ x: 0, z: -1 }];
const MOVABLE = ['barrel', 'crate', 'bush-lite'];
const MIN_MOVABLE = 22;
const MIN_COTTAGES = 3;

const box = (x0, x1, z0, z1) => (r) => [between(r, x0, x1), between(r, z0, z1)];
const border = (r) => {
  const side = Math.floor(r() * 4);
  if (side === 0) return [between(r, -15.5, 15.5), between(r, -9.6, -8.4)];
  if (side === 1) return [between(r, -15.5, 15.5), between(r, 8.4, 9.6)];
  return [(side === 2 ? -1 : 1) * between(r, 14.4, 15.6), between(r, -9.6, 9.6)];
};

function build(rng, seed) {
  const layout = new Layout(BOUNDS);
  layout.add('well-lite', -2.6, -1.4);
  layout.add('shop-stall', 0.2, -4.1);
  layout.add('shop-stall', 3.1, -4.1);
  const routes = planPath(rng, layout, { range: RANGE, entry: ENTRY, exit: EXIT, focal: FOCAL });
  if (!routes) return null;
  layout.reservePath(routes);
  const path = unionCells(routes);

  // The barn faces the road with two fields behind it.
  const barn = box(-13.5, -9, 2, 5.5);
  let barnAt = null;
  for (let t = 0; t < 80 && !barnAt; t += 1) {
    const [x, z] = barn(rng);
    if (layout.tryAdd('barn', x, z, { yaw: 180 })) barnAt = [x, z];
  }
  if (!barnAt) return null;
  for (const dx of [-2.2, 2.2]) {
    layout.add('farm-field', barnAt[0] + dx, barnAt[1] + 4.2);
    layout.reserveDisc(barnAt[0] + dx, barnAt[1] + 4.2, 2);
  }

  let cottages = 0;
  for (let i = 0; i < 5; i += 1) {
    cottages += layout.scatter(rng, 'cottage', 1, box(-14, 14, -8.5, 8.5), { tries: 120 });
  }
  if (cottages < MIN_COTTAGES) return null;

  layout.scatter(rng, 'pine-tree', 8, border, { scale: 1.1 });
  layout.scatter(rng, 'oak-tree', 14, border);
  layout.scatter(rng, 'round-table', 2, box(9, 15, 3, 9));
  layout.scatter(rng, 'stool', 5, box(9, 15, 3, 9));
  layout.scatter(rng, 'barrel', 8, box(-8, 8, -6.5, 3));
  layout.scatter(rng, 'crate', 6, box(-8, 8, -6.5, 3));
  layout.scatter(rng, 'bush-lite', 14, box(-15, 15, -9.5, 9.5));
  layout.scatter(rng, 'lantern', 4, box(-6, 6, -6, 2));
  layout.scatter(rng, 'signpost', 3, box(-15, 15, -9.5, 9.5));
  layout.scatter(rng, 'hay-bale', 3, box(barnAt[0] - 3, barnAt[0] + 3, barnAt[1] - 3, barnAt[1] + 3));
  layout.scatter(rng, 'pumpkin', 3, box(-8, 8, -6, 2), { scale: 1 });
  layout.scatter(rng, 'rock-cluster', 2, box(-15, 15, -9.5, 9.5));
  layout.scatter(rng, 'boulder', 2, box(-15, 15, -9.5, 9.5), { scale: 0.9 });
  layout.scatter(rng, 'wildflowers-lite', 10, box(-15, 15, -9.5, 9.5));
  if (layout.countOf(MOVABLE) < MIN_MOVABLE) return null;

  // Ground: grass, with sand on the path and around the market square.
  const onPath = new Set(path.map((c) => `${c.x},${c.z}`));
  const floors = [];
  for (let z = RANGE.minZ; z <= RANGE.maxZ; z += 1) {
    for (let x = RANGE.minX; x <= RANGE.maxX; x += 1) {
      const square = Math.abs(x) <= 2 && z >= -3 && z <= 0;
      const lane = onPath.has(`${x},${z}`);
      floors.push({ asset: square || lane ? 'desert-ground' : 'grass-ground', at: [x * 2, 0, z * 2] });
    }
  }
  const map = [...floors, ...layout.pieces];
  return { map, sidecar: { seed, bounds: BOUNDS, entry: ENTRY, exit: EXIT, focal: FOCAL, path } };
}

/** The seeded village for a uint32 seed: { map, sidecar }. */
export function generate(seed) {
  return generateSeeded(seed, build);
}

runGeneratorCli(import.meta.url, SLUG, generate);
