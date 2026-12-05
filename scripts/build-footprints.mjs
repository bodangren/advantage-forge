#!/usr/bin/env node
// Writes the curated footprint table scenes/maps-seeded/footprints.json.
// One schema: { [asset]: { radius, restHeight, kind } }, kind = floor | wall | prop | decor.
// radius = half the larger horizontal extent (metres), restHeight = the top of the piece,
// both rounded from the `bounds` of each asset's build (out/<asset>/stats.json) and then
// fixed here by hand, so the checks read committed data only. An entry with a hand-set
// dimension carries "estimated": true.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const OUT = new URL('../scenes/maps-seeded/footprints.json', import.meta.url);

// Grid size: the design scripts state the 2 m tile in their header comment.
const DESIGN_SCRIPTS = ['design-labyrinth.mjs', 'design-grove.mjs', 'design-cave.mjs'];
const CELL_M = 2;
for (const name of DESIGN_SCRIPTS) {
  const head = readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')
    .split('\n')
    .slice(0, 8)
    .join('\n');
  if (!/\b2 m\b/.test(head)) throw new Error(`${name} does not state a 2 m grid cell`);
}

const FLOOR = [
  'cobble-floor',
  'desert-ground',
  'dirt-ground',
  'farm-field',
  'forest-ground',
  'grass-ground',
  'marble-floor',
  'rug',
  'sea-water',
  'stepping-stone',
  'stone-floor',
  'stone-ground',
  'well-apron',
  'wood-floor',
];
const WALL = [
  'fence-lite',
  'hedge',
  'plaster-wall',
  'plaster-wall-door',
  'plaster-wall-window',
  'rock-wall',
  'sandstone-wall',
  'stone-wall',
  'wall',
];

// asset: [radius, restHeight]
const MEASURED = {
  adventurer: [0.31, 0.99],
  altar: [0.6, 1.03],
  apple: [0.06, 0.13],
  bard: [0.36, 1.16],
  barn: [2.61, 4.03],
  barrel: [0.34, 0.92],
  bench: [0.75, 0.36],
  blacksmith: [0.36, 0.9],
  'bone-pile': [0.27, 0.36],
  bookshelf: [0.5, 1.67],
  bottle: [0.04, 0.22],
  boulder: [0.61, 0.79],
  bowl: [0.09, 0.1],
  bread: [0.2, 0.17],
  'bush-lite': [0.47, 0.7],
  campfire: [0.31, 0.44],
  candelabra: [0.16, 0.44],
  candle: [0.03, 0.2],
  'candle-cluster': [0.13, 0.27],
  chair: [0.22, 0.72],
  chandelier: [0.31, 0.54],
  cheese: [0.21, 0.18],
  chest: [0.38, 0.45],
  cleric: [0.51, 0.96],
  clothesline: [1.08, 1.8],
  'cobble-floor': [1, 0],
  cottage: [1.3, 2.34],
  counter: [1, 0.75],
  crate: [0.27, 0.41],
  'crystal-cluster': [0.17, 0.46],
  'crystal-focus': [0.08, 0.3],
  cupboard: [0.5, 1.4],
  'desert-ground': [1, 0.06],
  desk: [0.55, 1.13],
  'dirt-ground': [1, 0.03],
  druid: [0.51, 1.11],
  'fallen-log': [1.01, 0.56],
  'farm-field': [2.14, 0.23],
  farmer: [0.41, 1.01],
  'fence-lite': [0.97, 1.1],
  fern: [0.33, 0.33],
  fireplace: [0.83, 1.5],
  'forest-ground': [1, 0.03],
  gate: [0.61, 1.57],
  'giant-crystal': [1.08, 1.98],
  'glowing-mushroom': [0.21, 0.31],
  goblet: [0.05, 0.16],
  'grass-ground': [1, 0],
  gravestone: [0.4, 0.8],
  guard: [0.31, 1.16],
  haunch: [0.22, 0.2],
  'hay-bale': [0.46, 0.87],
  hedge: [1, 0.9],
  innkeeper: [0.32, 1.01],
  lantern: [0.22, 1.5],
  loaf: [0.11, 0.17],
  log: [0.6, 0.37],
  lute: [0.21, 0.84],
  'marble-floor': [1, 0],
  meat: [0.15, 0.16],
  'monster-bone': [0.21, 0.33],
  moss: [0.39, 0.22],
  'moss-tuft': [0.2, 0.19],
  mug: [0.07, 0.12],
  mushroom: [0.19, 0.22],
  'mushroom-cluster': [0.17, 0.21],
  obelisk: [0.49, 2],
  'plaster-wall': [1, 1.5],
  'plaster-wall-door': [1.11, 1.5],
  'plaster-wall-window': [1, 1.5],
  plate: [0.12, 0.03],
  portal: [1.05, 2.28],
  'portal-frame': [1, 2.45],
  pumpkin: [0.22, 0.36],
  'quest-giver': [0.31, 0.97],
  ranger: [0.32, 1],
  'river-rock': [0.31, 0.36],
  'rock-cluster': [0.55, 0.31],
  'rock-wall': [1, 2.6],
  rogue: [0.36, 1.02],
  'round-table': [0.53, 0.6],
  rug: [0.93, 0.05],
  sack: [0.18, 0.44],
  'sandstone-wall': [1, 1.5],
  'sea-water': [1, 0],
  shaman: [0.37, 1.16],
  shelf: [0.69, 1.5],
  'shop-stall': [1.23, 2.59],
  shopkeeper: [0.29, 0.99],
  signpost: [0.63, 2.15],
  'stairs-stone': [0.81, 1.2],
  stalagmite: [0.54, 1.2],
  statue: [0.52, 2.18],
  'stepping-stone': [1, 0.08],
  'stone-floor': [1, 0],
  'stone-ground': [1, 0],
  'stone-wall': [1, 1.5],
  stool: [0.19, 0.45],
  table: [0.48, 0.6],
  tankard: [0.07, 0.18],
  tapestry: [0.61, 1.42],
  torch: [0.23, 1.59],
  'torch-sconce': [0.22, 1.2],
  'tree-stump': [0.46, 0.5],
  villager: [0.32, 0.92],
  wall: [1, 1.2],
  'wall-sconce': [0.1, 0.37],
  'well-apron': [1.19, 0.05],
  'well-lite': [1, 2.64],
  'wildflowers-lite': [0.33, 0.49],
  'wood-floor': [1, 0],
};

// Hand-set entries (estimated): a canopy or a root spread is not a blocker, so the radius is
// the trunk base radius read from the asset source: pine-tree.ts 0.5, oak-tree.ts 0.46,
// willow-tree.ts 0.32, ancient-tree.ts 0.9, and roots half the 2 m cell.
const ESTIMATED = {
  'ancient-tree': [0.9, 5.59],
  'oak-tree': [0.46, 4.49],
  'pine-tree': [0.5, 5.03],
  'willow-tree': [0.32, 3.25],
  roots: [CELL_M / 2, 0.98],
};

// Decor: small scatter and wall-mounted dressing that never blocks. Rule overlap and rule
// path-blocked ignore it; rules floating and in-wall still apply.
const DECOR = [
  'torch',
  'torch-sconce',
  'candle-cluster',
  'wildflowers-lite',
  'mushroom',
  'mushroom-cluster',
  'glowing-mushroom',
  'river-rock',
  'bone-pile',
  'monster-bone',
  'moss-tuft',
  'moss',
  'pumpkin',
  'crystal-focus',
];

const kindOf = (asset) =>
  FLOOR.includes(asset) ? 'floor' : WALL.includes(asset) ? 'wall' : DECOR.includes(asset) ? 'decor' : 'prop';

const table = {};
for (const asset of Object.keys({ ...MEASURED, ...ESTIMATED }).sort()) {
  const est = asset in ESTIMATED;
  const [radius, restHeight] = est ? ESTIMATED[asset] : MEASURED[asset];
  table[asset] = { radius, restHeight, kind: kindOf(asset), ...(est ? { estimated: true } : {}) };
}

mkdirSync(dirname(OUT.pathname), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(table, null, 2)}\n`);
console.log(`footprints: ${Object.keys(table).length} entries`);
