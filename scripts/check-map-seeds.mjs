#!/usr/bin/env node
// Rule check for the seeded maps.
// Usage: node scripts/check-map-seeds.mjs <type> [--seeds N]   (default 50, seeds 1 to N)
// Exit codes: 0 pass, 1 rule failure, 2 usage error. Reads committed data only: the seeded
// files and sidecars for seeds 1 to 3, generate(seed) in memory for the rest, the footprint
// table, and rejected.json (a listed seed is skipped).
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isConnected, parseSeed } from './lib/map-seed.mjs';

const ROOT = new URL('../', import.meta.url);
const SEEDED_DIR = new URL('scenes/maps-seeded/', ROOT);
const REPORT_DIR = new URL('measure/runs/map_variants_randomized_20261003/', ROOT);

const TYPE_SLUG = {
  dungeon: 'labyrinth',
  village: 'village',
  forest: 'grove',
  cave: 'cave',
  tavern: 'tavern',
};
const DEFAULT_SEEDS = 50;
const COMMITTED_SEEDS = 3;
const PIECE_LIMIT = 320;
const TILE_M = 2;
const FLOAT_TOLERANCE_M = 0.05;

const cellOf = (cell) => ({ x: cell.x * TILE_M, z: cell.z * TILE_M });
const distance = (a, b) => Math.hypot(a.at[0] - b.x, a.at[2] - b.z);
const sameCell = (a, b) => a.x === b.x && a.z === b.z;

/** Check one seeded map against the rules. Returns { ok, failures: [{ rule, detail }] }. */
export function checkRules(map, sidecar, footprints) {
  const failures = [];
  const fail = (rule, detail) => failures.push({ rule, detail });
  const known = map.map((piece) => footprints[piece.asset]);
  const floors = map.filter((_, i) => known[i]?.kind === 'floor');

  if (map.length > PIECE_LIMIT) fail('count', `${map.length} pieces, limit ${PIECE_LIMIT}`);

  for (const asset of [...new Set(map.map((p) => p.asset))].sort()) {
    if (!footprints[asset]) fail('footprint', `no footprint entry for ${asset}`);
  }

  const { minX, maxX, minZ, maxZ } = sidecar.bounds;
  map.forEach((piece, i) => {
    const fp = known[i];
    const [x, y, z] = piece.at;
    if (x < minX || x > maxX || z < minZ || z > maxZ) {
      fail('outside', `${piece.asset} at (${x}, ${z}) is outside the bounds`);
    }
    if (!fp) return;
    let support = 0;
    for (const floor of floors) {
      if (floor === piece) continue;
      const r = footprints[floor.asset].radius;
      if (Math.abs(x - floor.at[0]) <= r && Math.abs(z - floor.at[2]) <= r) {
        support = Math.max(support, floor.at[1] + footprints[floor.asset].restHeight);
      }
    }
    if (y - support > FLOAT_TOLERANCE_M) {
      fail('floating', `${piece.asset} at y ${y} floats above its support at ${support}`);
    }
    if (fp.kind === 'prop') {
      const wall = map.find(
        (w, j) => known[j]?.kind === 'wall' && Math.hypot(x - w.at[0], z - w.at[2]) < known[j].radius,
      );
      if (wall) fail('in-wall', `${piece.asset} at (${x}, ${z}) is inside ${wall.asset}`);
    }
  });

  const key = (c) => `${c.x},${c.z}`;
  const pathKeys = new Set(sidecar.path.map(key));
  const ends = [sidecar.entry, sidecar.exit, ...sidecar.focal];
  for (const cell of sidecar.path) {
    const neighbors = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].filter(([dx, dz]) => pathKeys.has(key({ x: cell.x + dx, z: cell.z + dz })));
    if (neighbors.length <= 1 && !ends.some((end) => sameCell(end, cell))) {
      fail('dead-end', `path cell (${cell.x}, ${cell.z}) is a dead end`);
    }
    const centre = cellOf(cell);
    const blocker = map.find(
      (p, i) => known[i] && known[i].kind !== 'floor' && distance(p, centre) < known[i].radius,
    );
    if (blocker) fail('path-blocked', `${blocker.asset} covers path cell (${cell.x}, ${cell.z})`);
  }

  if (!isConnected(sidecar.path, sidecar.entry, [sidecar.exit, ...sidecar.focal])) {
    fail('disconnected', 'the path does not join the entry to the exit and every focal cell');
  }

  return { ok: failures.length === 0, failures };
}

const slugOf = (type) => {
  if (!Object.hasOwn(TYPE_SLUG, type)) throw new Error(`unknown map type: ${JSON.stringify(type)}`);
  return TYPE_SLUG[type];
};

// A seeded file is JSON-style lines in an array literal: quote the keys, then parse.
function parseSeededMap(text, file) {
  const body = /return (\[[\s\S]*?\n\s*\]);/.exec(text);
  if (!body) throw new Error(`${file}: no place list found`);
  return JSON.parse(
    body[1]
      .replace(/([{,]\s*)([A-Za-z_]\w*):/g, '$1"$2":')
      .replace(/'/g, '"')
      .replace(/,(\s*\])/g, '$1'),
  );
}

/** Seeds 1 to 3 come from the committed files, later seeds from generate(seed) in memory. */
export function loadMapData(type, seed) {
  const slug = slugOf(type);
  const id = parseSeed(seed);
  if (id >= 1 && id <= COMMITTED_SEEDS) {
    const base = new URL(`${slug}-${id}`, SEEDED_DIR);
    const mapFile = `${fileURLToPath(base)}.ts`;
    const sidecarFile = `${fileURLToPath(base)}.json`;
    if (!existsSync(mapFile) || !existsSync(sidecarFile))
      throw new Error(`missing committed seeded map ${slug}-${id}`);
    return {
      map: parseSeededMap(readFileSync(mapFile, 'utf8'), mapFile),
      sidecar: JSON.parse(readFileSync(sidecarFile, 'utf8')),
    };
  }
  const script = fileURLToPath(new URL(`scripts/design-${slug}-seeded.mjs`, ROOT));
  if (!existsSync(script)) throw new Error(`missing generator design-${slug}-seeded.mjs`);
  return createRequire(import.meta.url)(script).generate(id);
}

function readJson(url, fallback) {
  if (!existsSync(url)) return fallback;
  return JSON.parse(readFileSync(url, 'utf8'));
}

class UsageError extends Error {}

function parseArgs(argv) {
  const [type, ...rest] = argv;
  if (type === undefined) throw new UsageError('missing map type');
  slugOf(type);
  let seeds = DEFAULT_SEEDS;
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] !== '--seeds') throw new UsageError(`unexpected argument: ${rest[i]}`);
    if (i + 1 >= rest.length) throw new UsageError('--seeds needs a value');
    seeds = parseSeed(rest[i + 1]);
    if (seeds < 1) throw new UsageError('--seeds must be at least 1');
    i += 1;
  }
  return { type, seeds };
}

function main(argv) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(
      `usage: node scripts/check-map-seeds.mjs <${Object.keys(TYPE_SLUG).join('|')}> [--seeds N]\n${error.message}`,
    );
    return 2;
  }
  const slug = TYPE_SLUG[args.type];
  let footprints;
  let rejected;
  try {
    footprints = JSON.parse(readFileSync(new URL('footprints.json', SEEDED_DIR), 'utf8'));
    rejected = readJson(new URL('rejected.json', SEEDED_DIR), {});
  } catch (error) {
    console.error(`cannot read the seeded data: ${error.message}`);
    return 2;
  }
  const checked = [];
  const skipped = [];
  const failures = [];
  for (let seed = 1; seed <= args.seeds; seed += 1) {
    if (rejected[slug] === seed) {
      skipped.push(seed);
      continue;
    }
    checked.push(seed);
    try {
      const { map, sidecar } = loadMapData(args.type, seed);
      for (const f of checkRules(map, sidecar, footprints).failures) failures.push({ seed, ...f });
    } catch (error) {
      failures.push({ seed, rule: 'load', detail: error.message });
    }
  }
  const report = { type: args.type, slug, seeds: args.seeds, checked, skipped, failures };
  mkdirSync(REPORT_DIR, { recursive: true });
  writeFileSync(new URL(`check-${args.type}.json`, REPORT_DIR), `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    `check ${args.type}: ${checked.length} checked, ${skipped.length} skipped, ${failures.length} failures`,
  );
  for (const f of failures) console.log(`  seed ${f.seed} ${f.rule}: ${f.detail}`);
  return failures.length === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
