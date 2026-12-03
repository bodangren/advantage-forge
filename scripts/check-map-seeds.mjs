#!/usr/bin/env node
// Rule check for the seeded maps.
// Usage: node scripts/check-map-seeds.mjs <type> [--seeds N]   (default 50, seeds 1 to N)
// Exit codes: 0 pass, 1 rule failure, 2 usage error. Reads committed data only: the seeded
// files and sidecars for seeds 1 to 3, generate(seed) in memory for the rest, the footprint
// table, and rejected.json (a listed seed is skipped).
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkRules, parseSeed, validateRejected } from './lib/map-seed.mjs';

// The rules live in lib/map-seed.mjs so that the seeded generators can import them without importing this CLI.
export { checkRules };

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
const SEED_LIMIT_TEXT = '1 to 4294967295';
const REPORT_PATH_TEXT = 'measure/runs/map_variants_randomized_20261003/check-';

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
  if (isRejected) validateRejected(table, Object.values(TYPE_SLUG));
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
        '    overlap, and load (a seed whose data cannot load)',
        '  overlap compares pieces of kind prop only; decor never blocks a path cell or joins an overlap',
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
  process.exitCode = main(process.argv.slice(2));
}
