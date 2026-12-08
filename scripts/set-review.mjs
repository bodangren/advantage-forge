#!/usr/bin/env node
// Sets one character's entry in docs/character-reviews.json, safely while other agents do the
// same: a lock directory serializes the read-modify-write.
//
//   node scripts/set-review.mjs <name> <entry.json> [--pack <id>]
//
// <entry.json> holds the entry: { overall, group?, scores, summary, strengths, issues, next }.
// `reviewedAt` is set to now.
//
// --pack <id> writes the ratings file of a source pack (docs/pack-layout.md). The ratings file
// and the output folders come from `./forge pack-paths`; FORGE_PACK reaches the resolver through
// the environment. The lock folder is docs/.character-reviews.lock for the default pack and
// <ratings file>.lock for another pack.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const USAGE = 'usage: node scripts/set-review.mjs <name> <entry.json> [--pack <id>]';
let args;
try {
  args = parseArgs({ allowPositionals: true, options: { pack: { type: 'string' } } });
} catch {
  console.error(USAGE);
  process.exit(2);
}
const [name, file] = args.positionals;
if (!name || !file || args.positionals.length > 2) {
  console.error(USAGE);
  process.exit(2);
}

/** The paths of the source pack, from `./forge pack-paths`. The option goes through only when it is given. */
function packPaths(packId) {
  const run = spawnSync(path.join(ROOT, 'forge'), ['pack-paths', ...(packId === undefined ? [] : ['--pack', packId])], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (run.status === 0) {
    try {
      return JSON.parse(run.stdout);
    } catch {}
  }
  process.stderr.write(run.status === 0 ? run.stdout : (run.stderr ?? String(run.error)));
  process.exit(1);
}

const pack = packPaths(args.values.pack);
const REVIEWS = path.join(ROOT, pack.reviewsFile);
const LOCK = pack.isDefault ? path.join(ROOT, 'docs', '.character-reviews.lock') : `${REVIEWS}.lock`;
const entry = JSON.parse(fs.readFileSync(file, 'utf8'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; ; i++) {
  try {
    fs.mkdirSync(LOCK);
    break;
  } catch {
    // A lock older than 30 s was left by a crashed writer.
    try {
      if (Date.now() - fs.statSync(LOCK).mtimeMs > 30000) fs.rmdirSync(LOCK);
    } catch {}
    if (i > 300) throw new Error('could not take the review lock');
    await sleep(100);
  }
}
try {
  const reviews = JSON.parse(fs.readFileSync(REVIEWS, 'utf8'));
  const before = reviews[name]?.overall;
  reviews[name] = { ...entry, reviewedAt: new Date().toISOString().replace(/\.\d+Z$/, '+00:00') };
  const tmp = `${REVIEWS}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(reviews, null, 2) + '\n');
  fs.renameSync(tmp, REVIEWS);
  console.log(`${name}: ${before ?? 'new'} -> ${entry.overall}`);
} finally {
  fs.rmdirSync(LOCK);
}
