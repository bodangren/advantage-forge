#!/usr/bin/env node
// Stages one character's review entry: the committed docs/character-reviews.json with only
// <name>'s entry taken from the working copy, so parallel agents' other entries stay unstaged.
//   node scripts/commit-review-entry.mjs <name> [<name> ...] [--pack <id>]
//
// --pack <id> stages the ratings file of a source pack (docs/pack-layout.md). The file path comes
// from `./forge pack-paths`; FORGE_PACK reaches the resolver through the environment.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const USAGE = 'usage: node scripts/commit-review-entry.mjs <name> [<name> ...] [--pack <id>]';
let args;
try {
  args = parseArgs({ allowPositionals: true, options: { pack: { type: 'string' } } });
} catch {
  console.error(USAGE);
  process.exit(2);
}
const names = args.positionals;
if (names.length === 0) {
  console.error(USAGE);
  process.exit(2);
}

/** The paths of the source pack, from `./forge pack-paths`. The option goes through only when it is given. */
function packPaths(packId) {
  const run = spawnSync(path.join(ROOT, 'forge'), ['pack-paths', ...(packId === undefined ? [] : [`--pack=${packId}`])], {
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

const FILE = packPaths(args.values.pack).reviewsFile;
const head = JSON.parse(execFileSync('git', ['show', `HEAD:${FILE}`]).toString());
const work = JSON.parse(fs.readFileSync(FILE, 'utf8'));
for (const n of names) {
  if (!work[n]) throw new Error(`no review entry for ${n}`);
  head[n] = work[n];
}
const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { input: JSON.stringify(head, null, 2) + '\n' }).toString().trim();
execFileSync('git', ['update-index', '--cacheinfo', `100644,${blob},${FILE}`]);
console.log(`staged review entries: ${names.join(', ')}`);
