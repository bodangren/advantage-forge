#!/usr/bin/env node
// Seeded sacred grove: a 10 x 9 field of 2 m ground tiles (20 x 18 m) with the great tree, the
// offering altar, a ring of standing stones, mushroom and crystal patches, and an edge of ferns.
// The path from the entry (south) to the exit (north) and to the focal cell is planned first.
// Fixed: the great tree, the altar, the north obelisk, and the entry, the exit, and the focal cell.
// Usage: node scripts/design-grove-seeded.mjs [seed ...]  (default 1 2 3)
import {
  Layout,
  between,
  generateSeeded,
  pick,
  planPath,
  runGeneratorCli,
  unionCells,
} from './lib/seeded-map.mjs';

const SLUG = 'grove';
const BOUNDS = { minX: -9.5, maxX: 9.5, minZ: -8.5, maxZ: 8.5 };
const RANGE = { minX: -4, maxX: 4, minZ: -4, maxZ: 4 };
const ENTRY = { x: 0, z: 4 };
const EXIT = { x: 0, z: -3 };
const FOCAL = [{ x: 1, z: 1 }];
const MOVABLE = ['fern', 'bush-lite', 'lantern'];
const MIN_MOVABLE = 22;
const TREE = [0, -0.8];
const PATCHES = [
  [-3.4, -0.6],
  [3.4, -0.2],
  [-2, 5.6],
  [2.4, 5.8],
  [0.2, -5.6],
];

const box = (x0, x1, z0, z1) => (r) => [between(r, x0, x1), between(r, z0, z1)];
const ring = (r) => {
  for (let t = 0; t < 12; t += 1) {
    const a = r() * Math.PI * 2;
    const x = Math.sin(a) * between(r, 5.4, 6.4);
    const z = -Math.cos(a) * between(r, 5, 6) + 0.3;
    if (!(Math.abs(x) < 2.2 && z > 3)) return [x, z];
  }
  return [6, 0];
};
const edge = (r) => {
  const side = Math.floor(r() * 4);
  if (side < 2) return [between(r, -9, 9), (side === 0 ? -1 : 1) * between(r, 7.3, 8.3)];
  return [(side === 2 ? -1 : 1) * between(r, 8.2, 9.2), between(r, -7.5, 7.5)];
};
const patch = (r) => {
  const [cx, cz] = pick(r, PATCHES);
  const a = r() * Math.PI * 2;
  const d = between(r, 0, 1);
  return [cx + Math.cos(a) * d, cz + Math.sin(a) * d];
};
const aroundTree = (r) => {
  const a = r() * Math.PI * 2;
  return [TREE[0] + Math.sin(a) * between(r, 2.4, 3.2), TREE[1] + Math.cos(a) * between(r, 2.2, 3)];
};

function build(rng, seed) {
  const layout = new Layout(BOUNDS);
  layout.add('ancient-tree', TREE[0], TREE[1], { yaw: 15, scale: 1.05 });
  layout.add('altar', 0, 2.6, { scale: 1.7 });
  layout.add('obelisk', 0, -5.3, { scale: 1.2 });
  const routes = planPath(rng, layout, { range: RANGE, entry: ENTRY, exit: EXIT, focal: FOCAL });
  if (!routes) return null;
  layout.reservePath(routes);
  const path = unionCells(routes);

  for (const [dx, dz, yaw] of [
    [1.6, 1.4, 40],
    [-1.7, 1.2, 300],
    [0.2, -1.9, 180],
  ]) {
    layout.tryAdd('roots', TREE[0] + dx, TREE[1] + dz, { yaw });
  }
  layout.scatter(rng, 'candle-cluster', 2, box(-2.6, 2.6, 2.3, 3.2));
  layout.scatter(rng, 'lantern', 2, box(-2.4, 2.4, 3.3, 4.4));
  layout.tryAdd('crystal-focus', 0, 4.6, { scale: 1.3 });
  layout.scatter(rng, 'gravestone', 12, ring, { scale: 1.7 });
  layout.scatter(rng, 'obelisk', 2, ring, { scale: 1.2 });
  layout.scatter(rng, 'druid', 3, box(-5.4, 5.4, 0.5, 4.2));
  layout.scatter(rng, 'shaman', 1, box(3.5, 5.5, 0, 2));
  layout.scatter(rng, 'crystal-cluster', 6, box(-6.5, 6.5, -5.5, -3.2), { scale: 2.2 });
  layout.scatter(rng, 'giant-crystal', 2, box(-6.5, 6.5, -6, -4.5), { scale: 1.1 });
  layout.scatter(rng, 'mushroom-cluster', 10, patch, { scale: 2.4 });
  layout.scatter(rng, 'glowing-mushroom', 15, patch, { scale: 2.4 });
  layout.scatter(rng, 'moss', 16, aroundTree, { scale: 1.5 });
  layout.scatter(rng, 'fern', 21, edge, { scale: 1.8 });
  layout.scatter(rng, 'bush-lite', 8, edge, { scale: 1.5 });
  layout.scatter(rng, 'willow-tree', 2, edge, { scale: 1.1 });
  layout.scatter(rng, 'oak-tree', 2, edge);
  layout.scatter(rng, 'tree-stump', 1, edge);
  layout.scatter(rng, 'log', 1, edge);
  if (layout.countOf(MOVABLE) < MIN_MOVABLE) return null;

  // Ground: cobble inside an ellipse around the tree, forest ground beyond; stepping stones on the approach.
  const floors = [];
  for (let c = 1; c <= 10; c += 1) {
    for (let r = 1; r <= 9; r += 1) {
      const x = (c - 5.5) * 2;
      const z = (r - 5) * 2;
      const inside = (x / 6.6) ** 2 + ((z - 0.4) / 6.2) ** 2 < 1;
      floors.push({ asset: inside ? 'cobble-floor' : 'forest-ground', at: [x, 0, z] });
    }
  }
  for (const [x, z] of [
    [-0.5, 5.4],
    [0.5, 6],
    [0.1, 6.7],
    [-0.2, 7.4],
    [0.2, 8.1],
  ]) {
    layout.add('stepping-stone', x, z, { yaw: Math.floor(rng() * 24) * 15 });
  }
  const map = [...floors, ...layout.pieces];
  return { map, sidecar: { seed, bounds: BOUNDS, entry: ENTRY, exit: EXIT, focal: FOCAL, path } };
}

/** The seeded grove for a uint32 seed: { map, sidecar }. */
export function generate(seed) {
  return generateSeeded(seed, build);
}

runGeneratorCli(import.meta.url, SLUG, generate);
