// Shared engine of the seeded map generators (scripts/design-<slug>-seeded.mjs).
// A generator builds a Layout from a seeded rng, plans a walkable path first, places every
// other piece where the check-map-seeds rules hold, and returns { map, sidecar }.
import { mkdirSync, realpathSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkRules, createRng, parseSeed } from './map-seed.mjs';

const SEEDED_DIR = new URL('../../scenes/maps-seeded/', import.meta.url);
export const FOOTPRINTS = JSON.parse(readFileSync(new URL('footprints.json', SEEDED_DIR), 'utf8'));

export const TILE_M = 2;
const MARGIN_M = 0.05;
const OVERLAP_FACTOR = 0.85;
const SOLID_MIN_RADIUS_M = 0.4;
const EXIT_CLEARANCE_M = 0.5;
const MAX_ATTEMPTS = 60;
const DEFAULT_SEEDS = [1, 2, 3];

export const snap = (v) => Math.round(v * 100) / 100 + 0;
export const pick = (rng, list) => list[Math.floor(rng() * list.length)];
export const between = (rng, lo, hi) => lo + rng() * (hi - lo);
export const yawOf = (rng) => Math.floor(rng() * 24) * 15;

export function shuffle(rng, list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const cellKey = (c) => `${c.x},${c.z}`;
const world = (c) => [c.x * TILE_M, c.z * TILE_M];

export class Layout {
  constructor(bounds) {
    this.bounds = bounds;
    this.pieces = [];
    this.reserved = [];
    /** Optional (x, z, asset) => boolean: true keeps a piece out of that spot (water, for instance). */
    this.veto = null;
  }

  fp(asset) {
    if (!Object.hasOwn(FOOTPRINTS, asset)) throw new Error(`no footprint entry for ${asset}`);
    return FOOTPRINTS[asset];
  }

  add(asset, x, z, { yaw = 0, scale = 1, y = 0 } = {}) {
    const piece = { asset, at: [snap(x), snap(y), snap(z)] };
    const turn = Math.round(((yaw % 360) + 360) % 360);
    if (turn !== 0) piece.yaw = turn;
    if (scale !== 1) piece.scale = scale;
    this.pieces.push(piece);
    return piece;
  }

  /** True when a piece of this asset at (x, z) keeps every rule and clears the planned path. */
  fits(asset, x, z, scale = 1) {
    const px = snap(x);
    const pz = snap(z);
    const { minX, maxX, minZ, maxZ } = this.bounds;
    if (px < minX || px > maxX || pz < minZ || pz > maxZ) return false;
    const fp = this.fp(asset);
    if (fp.kind === 'floor') return true;
    if (this.veto && this.veto(px, pz, asset)) return false;
    const reach = fp.radius * scale;
    for (const [rx, rz] of this.reserved) {
      if (Math.hypot(px - rx, pz - rz) < reach + MARGIN_M) return false;
    }
    for (const piece of this.pieces) {
      const other = this.fp(piece.asset);
      if (other.kind === 'floor') continue;
      const otherReach = other.radius * (piece.scale ?? 1);
      const d = Math.hypot(px - piece.at[0], pz - piece.at[2]);
      if (fp.kind === 'wall' && other.kind === 'prop' && d < reach) return false;
      if (fp.kind === 'prop' && other.kind === 'wall' && d < otherReach) return false;
      if (fp.kind === 'prop' && other.kind === 'prop' && d < 0.5 * (reach + otherReach)) return false;
      const solidHere = fp.radius >= SOLID_MIN_RADIUS_M || reach >= SOLID_MIN_RADIUS_M;
      const solidThere = other.radius >= SOLID_MIN_RADIUS_M || otherReach >= SOLID_MIN_RADIUS_M;
      if (
        solidHere &&
        solidThere &&
        !(fp.kind === 'wall' && other.kind === 'wall') &&
        d < OVERLAP_FACTOR * (reach + otherReach)
      ) {
        return false;
      }
    }
    return true;
  }

  tryAdd(asset, x, z, options = {}) {
    if (!this.fits(asset, x, z, options.scale ?? 1)) return false;
    this.add(asset, x, z, options);
    return true;
  }

  /** Place up to `count` pieces at points from `sample(rng)`; returns how many fit. */
  scatter(rng, asset, count, sample, { scale = 1, tries = 80, y = 0 } = {}) {
    let placed = 0;
    for (let i = 0; i < count; i += 1) {
      for (let t = 0; t < tries; t += 1) {
        const [x, z] = sample(rng);
        if (this.tryAdd(asset, x, z, { yaw: yawOf(rng), scale, y })) {
          placed += 1;
          break;
        }
      }
    }
    return placed;
  }

  countOf(assets) {
    return this.pieces.filter((p) => assets.includes(p.asset)).length;
  }

  /** Keep a disc free of later pieces: reserved points on a 0.8 m grid inside the radius. */
  reserveDisc(x, z, radius) {
    for (let dx = -radius; dx <= radius; dx += 0.8) {
      for (let dz = -radius; dz <= radius; dz += 0.8) {
        if (Math.hypot(dx, dz) <= radius) this.reserved.push([x + dx, z + dz]);
      }
    }
  }

  /** Reserve the cells of a path and the midpoint of each step so later pieces keep clear. */
  reservePath(routes) {
    for (const route of routes) {
      route.forEach((cell, i) => {
        const [x, z] = world(cell);
        this.reserved.push([x, z]);
        if (i > 0) {
          const [px, pz] = world(route[i - 1]);
          this.reserved.push([(x + px) / 2, (z + pz) / 2]);
        }
      });
    }
  }
}

/** Cells of a route that follow `open(cell)` neighbours, from `from` to `to`, by breadth first search. */
export function routeBy(open, from, to) {
  const prev = new Map([[cellKey(from), null]]);
  const queue = [from];
  while (queue.length > 0) {
    const cell = queue.shift();
    if (cell.x === to.x && cell.z === to.z) break;
    for (const next of open(cell)) {
      if (!prev.has(cellKey(next))) {
        prev.set(cellKey(next), cell);
        queue.push(next);
      }
    }
  }
  if (!prev.has(cellKey(to))) return null;
  const route = [];
  for (let c = to; c; c = prev.get(cellKey(c))) route.unshift(c);
  return route;
}

/** The ordered unique cells of several routes. */
export function unionCells(routes) {
  const seen = new Set();
  const cells = [];
  for (const route of routes) {
    for (const cell of route) {
      if (!seen.has(cellKey(cell))) {
        seen.add(cellKey(cell));
        cells.push({ x: cell.x, z: cell.z });
      }
    }
  }
  return cells;
}

/**
 * Plan a randomised walkable path on the 2 m cell lattice inside `range`. A cell is free when no
 * piece covers its centre; a step is free when no piece covers its midpoint. The three ends are
 * always free. Returns the routes from the entry to the exit and to each focal cell, or null.
 */
export function planPath(rng, layout, { range, entry, exit, focal }) {
  const ends = [entry, exit, ...focal];
  const isEnd = (c) => ends.some((e) => e.x === c.x && e.z === c.z);
  const covered = (x, z) =>
    layout.pieces.some((p) => {
      const f = layout.fp(p.asset);
      return (
        f.kind !== 'floor' && Math.hypot(x - p.at[0], z - p.at[2]) < f.radius * (p.scale ?? 1) + MARGIN_M
      );
    });
  const free = new Set();
  for (let z = range.minZ; z <= range.maxZ; z += 1) {
    for (let x = range.minX; x <= range.maxX; x += 1) {
      const cell = { x, z };
      const [wx, wz] = world(cell);
      if (isEnd(cell) || !covered(wx, wz)) free.add(cellKey(cell));
    }
  }
  const cost = new Map();
  const links = new Map();
  const link = (a, b) => {
    const [ax, az] = world(a);
    const [bx, bz] = world(b);
    if (!free.has(cellKey(a)) || !free.has(cellKey(b)) || covered((ax + bx) / 2, (az + bz) / 2)) return;
    const weight = 1 + rng() * 1.5;
    cost.set(`${cellKey(a)}>${cellKey(b)}`, weight);
    cost.set(`${cellKey(b)}>${cellKey(a)}`, weight);
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      if (!links.has(cellKey(from))) links.set(cellKey(from), []);
      links.get(cellKey(from)).push(to);
    }
  };
  for (let z = range.minZ; z <= range.maxZ; z += 1) {
    for (let x = range.minX; x <= range.maxX; x += 1) {
      if (x < range.maxX) link({ x, z }, { x: x + 1, z });
      if (z < range.maxZ) link({ x, z }, { x, z: z + 1 });
    }
  }
  const dijkstra = (from, to) => {
    const dist = new Map([[cellKey(from), 0]]);
    const prev = new Map([[cellKey(from), null]]);
    const todo = [from];
    while (todo.length > 0) {
      let best = 0;
      for (let i = 1; i < todo.length; i += 1) {
        if (dist.get(cellKey(todo[i])) < dist.get(cellKey(todo[best]))) best = i;
      }
      const cell = todo.splice(best, 1)[0];
      if (cell.x === to.x && cell.z === to.z) break;
      for (const next of links.get(cellKey(cell)) ?? []) {
        const d = dist.get(cellKey(cell)) + cost.get(`${cellKey(cell)}>${cellKey(next)}`);
        if (!dist.has(cellKey(next)) || d < dist.get(cellKey(next))) {
          if (!dist.has(cellKey(next))) todo.push(next);
          dist.set(cellKey(next), d);
          prev.set(cellKey(next), cell);
        }
      }
    }
    if (!prev.has(cellKey(to))) return null;
    const route = [];
    for (let c = to; c; c = prev.get(cellKey(c))) route.unshift(c);
    return route;
  };
  const routes = [];
  for (const target of [exit, ...focal]) {
    const route = dijkstra(entry, target);
    if (!route) return null;
    routes.push(route);
  }
  return routes;
}

/** The exit keeps 0.5 m from the edge of every wall footprint. */
const exitIsClear = ({ map, sidecar }) => {
  const [x, z] = world(sidecar.exit);
  return map.every((p) => {
    const f = FOOTPRINTS[p.asset];
    return (
      f.kind !== 'wall' ||
      Math.hypot(x - p.at[0], z - p.at[2]) - f.radius * (p.scale ?? 1) >= EXIT_CLEARANCE_M
    );
  });
};

const freshCell = (c) => ({ x: c.x, z: c.z });
/** A copy of a sidecar that shares no object with the generator's constants. */
const freshSidecar = (sc) => ({
  seed: sc.seed,
  bounds: { ...sc.bounds },
  entry: freshCell(sc.entry),
  exit: freshCell(sc.exit),
  focal: sc.focal.map(freshCell),
  path: sc.path.map(freshCell),
});

/** Run `build(rng, seed)` for attempts until its result passes every check rule. */
export function generateSeeded(seed, build) {
  const id = parseSeed(seed);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const rng = createRng(attempt === 0 ? id : (id ^ Math.imul(attempt, 0x9e3779b1)) >>> 0);
    const result = build(rng, id);
    if (result && exitIsClear(result) && checkRules(result.map, result.sidecar, FOOTPRINTS).ok) {
      return { map: result.map, sidecar: freshSidecar(result.sidecar) };
    }
  }
  throw new Error(`no valid layout for seed ${id} after ${MAX_ATTEMPTS} attempts`);
}

/** Write scenes/maps-seeded/<slug>-<seed>.ts and its sidecar JSON. */
export function writeSeeded(slug, seed, { map, sidecar }) {
  mkdirSync(fileURLToPath(SEEDED_DIR), { recursive: true });
  const text = `// GENERATED by scripts/design-${slug}-seeded.mjs, seed ${seed} — edit the generator, not this file.
import type { Place } from '../chibi-quest.js';
export const seed = ${seed};
export function places(): Place[] {
  return [
${map.map((p) => `    ${JSON.stringify(p)},`).join('\n')}
  ];
}
`;
  writeFileSync(new URL(`${slug}-${seed}.ts`, SEEDED_DIR), text);
  writeFileSync(new URL(`${slug}-${seed}.json`, SEEDED_DIR), `${JSON.stringify(sidecar, null, 2)}\n`);
}

const SEED_RANGE_TEXT = '0 to 4294967295';

/** The main guard of a generator: write the seeds named in argv (default 1 2 3) when run as a script. */
export function runGeneratorCli(moduleUrl, slug, generate, argv = process.argv.slice(2)) {
  if (!process.argv[1] || moduleUrl !== pathToFileURL(realpathSync(process.argv[1])).href) return;
  let seeds;
  try {
    seeds = argv.length > 0 ? argv.map(parseSeed) : DEFAULT_SEEDS;
  } catch (error) {
    console.error(
      [
        `usage: node scripts/design-${slug}-seeded.mjs [seed ...]`,
        `  seed: a whole number in ${SEED_RANGE_TEXT}, written without a sign, a fraction, or leading zeros`,
        `  default seeds: ${DEFAULT_SEEDS.join(' ')}`,
        error.message,
      ].join('\n'),
    );
    process.exitCode = 2;
    return;
  }
  for (const seed of seeds) {
    writeSeeded(slug, seed, generate(seed));
    console.log(`wrote ${slug}-${seed}`);
  }
}
