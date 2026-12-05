#!/usr/bin/env node
// Seeded labyrinth: a 9 x 9 maze of 2 m cells, stone outer ring, hedge inner walls, the portal
// at the centre, a gate in the south (+Z) ring at the entry column, an opening at the exit, and
// dressing (torches, bone piles, moss) at random spots.
// Cell (a, b) has its centre at (2a, 2b), so every sidecar cell is a walkable cell centre.
// Fixed: the portal, the statue, and the chest, and the entry, the exit, and the focal cell. The
// portal cell is a second focal cell, so the guaranteed route reaches it.
// Usage: node scripts/design-labyrinth-seeded.mjs [seed ...]  (default 1 2 3)
import {
  Layout,
  between,
  generateSeeded,
  routeBy,
  runGeneratorCli,
  shuffle,
  unionCells,
} from './lib/seeded-map.mjs';

const SLUG = 'labyrinth';
const HALF = 4;
const BOUNDS = { minX: -9, maxX: 9, minZ: -9, maxZ: 9 };
const ENTRY = { x: 1, z: 0 };
const EXIT = { x: 3, z: 4 };
const FOCAL = [
  { x: 3, z: -4 },
  { x: 0, z: 0 },
];
const MOVABLE = ['torch', 'bone-pile', 'moss-tuft'];
const MIN_MOVABLE = 24;
const DRESSING = [
  ['torch', 8, 0.8],
  ['bone-pile', 10, 1],
  ['moss-tuft', 14, 0.9],
  ['chest', 3, 1],
];

const id = (c) => (c.z + HALF) * (2 * HALF + 1) + (c.x + HALF);
const edgeKey = (a, b) => `${Math.min(id(a), id(b))}-${Math.max(id(a), id(b))}`;

function buildMaze(rng) {
  const parent = Array.from({ length: (2 * HALF + 1) ** 2 }, (_, i) => i);
  const find = (a) => (parent[a] === a ? a : (parent[a] = find(parent[a])));
  const open = new Set();
  const join = (a, b) => {
    const [ra, rb] = [find(id(a)), find(id(b))];
    if (ra === rb) return false;
    parent[ra] = rb;
    open.add(edgeKey(a, b));
    return true;
  };
  // The portal cell is open on all four sides (no wall inside the portal footprint). The statue
  // and the chest stand in a doorway each. The exit cell keeps its walls open (the exit clears
  // every wall by 0.5 m) and the south ring has an opening there. The entry column keeps its two
  // side walls open so that no hedge closes the entrance gate.
  const forced = [
    [
      { x: 1, z: 4 },
      { x: 0, z: 4 },
    ],
    [
      { x: 1, z: 4 },
      { x: 2, z: 4 },
    ],
    [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
    ],
    [
      { x: 0, z: 0 },
      { x: -1, z: 0 },
    ],
    [
      { x: 0, z: 0 },
      { x: 0, z: 1 },
    ],
    [
      { x: 0, z: 0 },
      { x: 0, z: -1 },
    ],
    [
      { x: 3, z: -4 },
      { x: 4, z: -4 },
    ],
    [
      { x: 3, z: 4 },
      { x: 4, z: 4 },
    ],
    [
      { x: 3, z: 4 },
      { x: 2, z: 4 },
    ],
    [
      { x: 3, z: 4 },
      { x: 3, z: 3 },
    ],
  ];
  for (const [a, b] of forced) join(a, b);
  const edges = [];
  for (let z = -HALF; z <= HALF; z += 1) {
    for (let x = -HALF; x <= HALF; x += 1) {
      if (x < HALF)
        edges.push([
          { x, z },
          { x: x + 1, z },
        ]);
      if (z < HALF)
        edges.push([
          { x, z },
          { x, z: z + 1 },
        ]);
    }
  }
  for (const [a, b] of shuffle(rng, edges)) join(a, b);
  return { open, edges };
}

function build(rng, seed) {
  const layout = new Layout(BOUNDS);
  const { open, edges } = buildMaze(rng);
  for (let z = -HALF; z <= HALF; z += 1) {
    for (let x = -HALF; x <= HALF; x += 1) layout.add('stone-floor', x * 2, z * 2);
  }
  for (let i = -HALF; i <= HALF; i += 1) {
    layout.add('stone-wall', i * 2, -9);
    if (i * 2 !== ENTRY.x * 2 && i * 2 !== EXIT.x * 2) layout.add('stone-wall', i * 2, 9);
    layout.add('stone-wall', -9, i * 2, { yaw: 90 });
    layout.add('stone-wall', 9, i * 2, { yaw: 90 });
  }
  for (const [a, b] of edges) {
    if (open.has(edgeKey(a, b))) continue;
    if (a.z === b.z) layout.add('hedge', a.x * 2 + 1, a.z * 2, { yaw: 90 });
    else layout.add('hedge', a.x * 2, a.z * 2 + 1);
  }
  layout.add('portal', 0, 0.3);
  layout.add('portal-frame', ENTRY.x * 2, 9);
  layout.add('portal-frame', EXIT.x * 2, 9);
  layout.add('statue', 7, -7.55, { scale: 0.6 });
  layout.add('chest', 7, 7.55);

  const neighbours = (cell) =>
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([dx, dz]) => ({ x: cell.x + dx, z: cell.z + dz }))
      .filter((n) => Math.abs(n.x) <= HALF && Math.abs(n.z) <= HALF)
      .filter((n) => open.has(edgeKey(cell, n)));
  const routes = [EXIT, ...FOCAL].map((target) => routeBy(neighbours, ENTRY, target));
  if (routes.some((r) => !r)) return null;
  layout.reservePath(routes);

  const cell = (r) => [
    Math.floor(between(r, -HALF, HALF + 1)) * 2 + between(r, -0.95, 0.95),
    Math.floor(between(r, -HALF, HALF + 1)) * 2 + between(r, -0.95, 0.95),
  ];
  for (const [asset, count, scale] of DRESSING) layout.scatter(rng, asset, count, cell, { scale });
  if (layout.countOf(MOVABLE) < MIN_MOVABLE) return null;
  const path = unionCells(routes);
  return {
    map: layout.pieces,
    sidecar: { seed, bounds: BOUNDS, entry: ENTRY, exit: EXIT, focal: FOCAL, path },
  };
}

/** The seeded labyrinth for a uint32 seed: { map, sidecar }. */
export function generate(seed) {
  return generateSeeded(seed, build);
}

runGeneratorCli(import.meta.url, SLUG, generate);
