#!/usr/bin/env node
// Seeded cave: a 10 x 8 field of 2 m ground tiles (20 x 16 m) inside a rock-wall rim, with a pool,
// loose rock walls, boulders, stalagmites, and a campfire near the focal cell. The path from the
// west entry to the east exit and to the focal cell is planned first; the pool stays off it.
// Fixed: the two north corner rock walls, the first boulder, and the entry, the exit, and the focal cell.
// Usage: node scripts/design-cave-seeded.mjs [seed ...]  (default 1 2 3)
import { Layout, between, generateSeeded, planPath, runGeneratorCli, unionCells } from './lib/seeded-map.mjs';

const SLUG = 'cave';
const BOUNDS = { minX: -9.6, maxX: 9.6, minZ: -7.6, maxZ: 7.6 };
const RANGE = { minX: -4, maxX: 4, minZ: -3, maxZ: 3 };
const ENTRY = { x: -4, z: 3 };
const EXIT = { x: 4, z: -3 };
const FOCAL = [{ x: 0, z: 0 }];
const MOVABLE = ['boulder', 'rock-cluster', 'lantern'];
const MIN_MOVABLE = 22;
const WATER_FREE = ['river-rock'];

const box = (x0, x1, z0, z1) => (r) => [between(r, x0, x1), between(r, z0, z1)];
const inside = box(-8.6, 8.6, -6.5, 7.4);

function build(rng, seed) {
  const layout = new Layout(BOUNDS);
  for (let x = -9; x <= 9; x += 2) layout.add('rock-wall', x, -7.55);
  for (const z of [-5.6, -3.6, -1.6, 0.4, 2.4, 4.4, 6.4]) {
    layout.add('rock-wall', -9.55, z, { yaw: 90 });
    layout.add('rock-wall', 9.55, z, { yaw: 90 });
  }
  layout.add('boulder', -6.6, -3.4, { yaw: 40, scale: 0.9 });
  const routes = planPath(rng, layout, { range: RANGE, entry: ENTRY, exit: EXIT, focal: FOCAL });
  if (!routes) return null;
  layout.reservePath(routes);
  const path = unionCells(routes);

  // Ground tiles: a pool of water that keeps 1.9 m from the path, dirt and stone elsewhere.
  const pool = {
    x: between(rng, 1, 4),
    z: between(rng, -1, 2),
    rx: between(rng, 2.5, 4),
    rz: between(rng, 2, 3),
  };
  const tiles = new Map();
  const floors = [];
  for (let c = 0; c < 10; c += 1) {
    for (let r = 0; r < 8; r += 1) {
      const x = (c - 4.5) * 2;
      const z = (r - 3.5) * 2;
      const nearPath = path.some((cell) => Math.hypot(x - cell.x * 2, z - cell.z * 2) < 1.9);
      const water = !nearPath && ((x - pool.x) / pool.rx) ** 2 + ((z - pool.z) / pool.rz) ** 2 < 1;
      tiles.set(`${x},${z}`, water);
      floors.push({
        asset: water ? 'sea-water' : rng() < 0.3 ? 'stone-ground' : 'dirt-ground',
        at: [x, 0, z],
      });
    }
  }
  layout.veto = (x, z, asset) =>
    !WATER_FREE.includes(asset) &&
    tiles.get(`${2 * Math.floor(x / 2) + 1},${2 * Math.floor(z / 2) + 1}`) === true;

  for (let i = 0; i < 8; i += 1) {
    layout.scatter(rng, 'rock-wall', 1, box(-8, 8, -5.5, 5.5), { tries: 40 });
  }
  layout.scatter(rng, 'boulder', 7, inside, { scale: 0.85 });
  layout.scatter(rng, 'rock-cluster', 14, inside);
  layout.scatter(rng, 'lantern', 2, box(-9, -5, 3, 7), { scale: 0.6 });
  layout.scatter(rng, 'torch-sconce', 4, inside);
  layout.scatter(rng, 'campfire', 2, box(0.9, 4, -2.5, 1.5));
  layout.scatter(rng, 'bone-pile', 4, inside);
  layout.scatter(rng, 'monster-bone', 1, inside);
  layout.scatter(rng, 'chest', 1, box(5, 8.5, -5.5, -1));
  layout.scatter(rng, 'crystal-cluster', 2, inside, { scale: 1.5 });
  layout.scatter(rng, 'glowing-mushroom', 7, inside, { scale: 1.5 });
  layout.scatter(rng, 'mushroom', 6, inside, { scale: 1.5 });
  layout.scatter(rng, 'stalagmite', 12, inside);
  layout.scatter(rng, 'river-rock', 10, box(-8.6, 8.6, -6.5, 6.5));
  const water = [...tiles].filter(([, wet]) => wet).map(([k]) => k.split(',').map(Number));
  for (let i = 0; i < 3 && water.length > 0; i += 1) {
    const [x, z] = water.splice(Math.floor(rng() * water.length), 1)[0];
    layout.add('stepping-stone', x, z, { yaw: Math.floor(rng() * 24) * 15 });
  }
  if (layout.countOf(MOVABLE) < MIN_MOVABLE) return null;

  const map = [...floors, ...layout.pieces];
  return { map, sidecar: { seed, bounds: BOUNDS, entry: ENTRY, exit: EXIT, focal: FOCAL, path } };
}

/** The seeded cave for a uint32 seed: { map, sidecar }. */
export function generate(seed) {
  return generateSeeded(seed, build);
}

runGeneratorCli(import.meta.url, SLUG, generate);
