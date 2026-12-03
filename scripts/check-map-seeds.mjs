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

const FLOAT_EPSILON_M = 1e-9;
const SEED_LIMIT_TEXT = '1 to 4294967295';
const REPORT_PATH_TEXT = 'measure/runs/map_variants_randomized_20261003/check-';

const cellOf = (cell) => ({ x: cell.x * TILE_M, z: cell.z * TILE_M });
const distance = (a, b) => Math.hypot(a.at[0] - b.x, a.at[2] - b.z);
const sameCell = (a, b) => a.x === b.x && a.z === b.z;
const own = (table, name) => (Object.hasOwn(table, name) ? table[name] : undefined);

// A piece scale is a number or [x, y, z]: x and z (the larger one) scale the footprint, y the height.
function scaleOf(piece) {
  const s = piece.scale ?? 1;
  return Array.isArray(s) ? { h: Math.max(s[0], s[2]), v: s[1] } : { h: s, v: s };
}

/**
 * Check one seeded map against the rules. Returns { ok, failures: [{ rule, detail }] }, one
 * entry for each failed rule with the details of every violation joined in the detail text.
 * The rule ids are floating, outside, in-wall, dead-end, count, path-blocked, footprint, and
 * disconnected. The CLI adds the id `load` for a seed whose data cannot load.
 */
export function checkRules(map, sidecar, footprints) {
  const byRule = new Map();
  const fail = (rule, detail) => {
    if (!byRule.has(rule)) byRule.set(rule, []);
    byRule.get(rule).push(detail);
  };
  const known = map.map((piece) => own(footprints, piece.asset));
  const reach = (i) => known[i].radius * scaleOf(map[i]).h;
  const floors = map.map((_, i) => i).filter((i) => known[i]?.kind === 'floor');

  if (map.length > PIECE_LIMIT) fail('count', `${map.length} pieces, limit ${PIECE_LIMIT}`);

  for (const asset of [...new Set(map.map((p) => p.asset))].sort()) {
    if (!own(footprints, asset)) fail('footprint', `no footprint entry for ${asset}`);
  }

  const { minX, maxX, minZ, maxZ } = sidecar.bounds;
  map.forEach((piece, i) => {
    const [x, y, z] = piece.at;
    if (x < minX || x > maxX || z < minZ || z > maxZ) {
      fail('outside', `${piece.asset} at (${x}, ${z}) is outside the bounds`);
    }
    if (!known[i]) return;
    let support = 0;
    for (const f of floors) {
      if (f === i) continue;
      const r = reach(f);
      if (Math.abs(x - map[f].at[0]) <= r && Math.abs(z - map[f].at[2]) <= r) {
        support = Math.max(support, map[f].at[1] + known[f].restHeight * scaleOf(map[f]).v);
      }
    }
    if (y > support + FLOAT_TOLERANCE_M + FLOAT_EPSILON_M) {
      fail('floating', `${piece.asset} at (${x}, ${z}) y ${y} floats above its support at ${support}`);
    }
    if (known[i].kind === 'prop') {
      const w = map.findIndex(
        (m, j) => known[j]?.kind === 'wall' && Math.hypot(x - m.at[0], z - m.at[2]) < reach(j),
      );
      if (w >= 0) fail('in-wall', `${piece.asset} at (${x}, ${z}) is inside ${map[w].asset}`);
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
    const b = map.findIndex(
      (p, i) => known[i] && known[i].kind !== 'floor' && distance(p, centre) < reach(i),
    );
    if (b >= 0) fail('path-blocked', `${map[b].asset} covers path cell (${cell.x}, ${cell.z})`);
  }

  const unreachable = [sidecar.exit, ...sidecar.focal].filter(
    (t) => !isConnected(sidecar.path, sidecar.entry, [t]),
  );
  if (unreachable.length > 0) {
    const names = unreachable.map((t) => `(${t.x}, ${t.z})`).join(', ');
    fail(
      'disconnected',
      `the path from the entry (${sidecar.entry.x}, ${sidecar.entry.z}) does not reach ${names}`,
    );
  }

  const failures = [...byRule].map(([rule, details]) => ({ rule, detail: details.join('; ') }));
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

// A table file is an object, never null or an array; rejected.json maps a slug to a seed.
function readTable(url, fallback, isRejected) {
  const table = readJson(url, fallback);
  if (typeof table !== 'object' || table === null || Array.isArray(table)) {
    throw new Error(`${fileURLToPath(url)} must hold a JSON object`);
  }
  if (isRejected) for (const seed of Object.values(table)) parseSeed(seed);
  return table;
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
      [
        `usage: node scripts/check-map-seeds.mjs <${Object.keys(TYPE_SLUG).join('|')}> [--seeds N]`,
        `  --seeds N: check seeds 1 to N (N in ${SEED_LIMIT_TEXT}, default ${DEFAULT_SEEDS})`,
        `  report: ${REPORT_PATH_TEXT}<type>.json`,
        '  failure ids: floating, outside, in-wall, dead-end, count, path-blocked, footprint, disconnected,',
        '    and load (a seed whose data cannot load)',
        error.message,
      ].join('\n'),
    );
    return 2;
  }
  const slug = TYPE_SLUG[args.type];
  let footprints;
  let rejected;
  try {
    footprints = readTable(new URL('footprints.json', SEEDED_DIR), undefined, false);
    rejected = readTable(new URL('rejected.json', SEEDED_DIR), {}, true);
  } catch (error) {
    console.error(`cannot read the seeded data: ${error.message}`);
    return 2;
  }
  const checked = [];
  const skipped = [];
  const failures = [];
  for (let seed = 1; seed <= args.seeds; seed += 1) {
    if (Object.hasOwn(rejected, slug) && rejected[slug] === seed) {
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
  console.log(`report: ${REPORT_PATH_TEXT}${args.type}.json`);
  for (const f of failures) console.log(`  seed ${f.seed} ${f.rule}: ${f.detail}`);
  return failures.length === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  // Run after this module has finished loading: a seeded generator that loadMapData requires
  // imports this module (for checkRules), and a module still loading cannot be imported.
  setImmediate(() => {
    process.exitCode = main(process.argv.slice(2));
  });
}
