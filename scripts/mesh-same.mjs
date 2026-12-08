#!/usr/bin/env node
// Checks that an edit of an asset source left its mesh and vertex colors the same (for type-only
// corrections). Builds the committed source (git HEAD, or --rev) and the working source under
// temporary names with --fast, then compares the bounds, the raw and reduced triangle counts of
// every body, and the GLB binary chunk (positions, normals, vertex colors).
//
//   node scripts/mesh-same.mjs <name> [--rev <git rev>] [--part assets/parts/<part>.ts]... [--pack <id>]
//
// Prints SAME or DIFF with the differences. Exit 0 means SAME. Exit 1 means DIFF, or a failure of
// `./forge pack-paths` (the pack error text is printed). Exit 2 means a usage error, a source that
// cannot be read, a path that is a link, or a build error.
// out/<name>/ is never touched; the temporary sources and outputs are removed. Without --part only
// assets/<name>.ts is compared: both builds import the working copies of any parts. Each --part
// makes the committed build import the committed copy of that part, so an edit of a kind factory
// is compared too (the part must be imported directly by assets/<name>.ts).
//
// --pack <id> compares a source of a source pack (docs/pack-layout.md): the source is
// packs/<id>/assets/<name>.ts and a --part path must sit under packs/<id>/assets/parts/. The
// paths come from `./forge pack-paths`; FORGE_PACK reaches the resolver through the environment.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const root = resolve(import.meta.dirname, '..');

const USAGE = 'usage: node scripts/mesh-same.mjs <name> [--rev <git rev>] [--part <path>]... [--pack <id>]';
/** A failure with an exit code of 2: a usage error, a read error, or a build error. */
const fail = (message) => Object.assign(new Error(message), { exitCode: 2 });

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: { rev: { type: 'string' }, part: { type: 'string', multiple: true }, pack: { type: 'string' } },
  });
} catch {
  console.error(USAGE);
  process.exit(2);
}
const name = args.positionals[0];
const rev = args.values.rev ?? 'HEAD';
const parts = args.values.part ?? [];
// A revision that starts with a hyphen would reach git as an option.
if (!name || args.positionals.length > 1 || rev.startsWith('-')) {
  console.error(USAGE);
  process.exit(2);
}

/**
 * An asset name is one file name: the rule of checkAssetName in src/pipeline.ts. The name reaches a
 * path, a copy, and a delete, so a name that walks out of the assets folder is refused first.
 */
function checkAssetName(value) {
  if (value.trim() === '') return 'An asset name is required.';
  if (isAbsolute(value)) return `Invalid asset name '${value}': an asset name is not an absolute path.`;
  if (value.includes('/') || value.includes('\\')) return `Invalid asset name '${value}': an asset name has no path separator.`;
  if (value === '.' || value === '..') return `Invalid asset name '${value}': an asset name has no dot-dot segment.`;
  return null;
}

/** The paths of the source pack, from `./forge pack-paths`. The option goes through only when it is given. */
function packPaths(id) {
  const run = spawnSync(join(root, 'forge'), ['pack-paths', ...(id === undefined ? [] : [`--pack=${id}`])], {
    cwd: root,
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

/** A path of the pack stays inside the repository and holds no link: every part is checked with lstat. */
function checkFolder(path) {
  const from = relative(root, join(root, path));
  if (from === '' || from.startsWith('..') || isAbsolute(from)) throw fail(`mesh-same: the path ${path} is outside the repository`);
  let at = root;
  for (const segment of from.split('/')) {
    at = join(at, segment);
    if (lstatSync(at, { throwIfNoEntry: false })?.isSymbolicLink())
      throw fail(`mesh-same: ${relative(root, at)} is a link, and the tool writes below it`);
  }
}

const packId = args.values.pack;
const pack = packPaths(packId);
const nameProblem = checkAssetName(name);
if (nameProblem) {
  console.error(`mesh-same: ${nameProblem}`);
  process.exit(2);
}
const packArgs = packId === undefined ? [] : [`--pack=${packId}`];
for (const part of parts) {
  const base = basename(part, '.ts');
  if (!part.startsWith(`${pack.partsDir}/`) || part.split('/').includes('..') || !part.endsWith('.ts') || checkAssetName(base)) {
    console.error(`mesh-same: a --part path must be a .ts file under ${pack.partsDir}/ (the parts folder of the pack), not ${part}`);
    process.exit(2);
  }
}
const sourcePath = `${pack.assetsDir}/${name}.ts`;

/** The BIN chunk of a GLB: geometry and vertex colors, without the JSON names. */
function binChunk(glb) {
  let at = 12;
  while (at < glb.length) {
    const length = glb.readUInt32LE(at);
    const type = glb.readUInt32LE(at + 4);
    if (type === 0x004e4942) return glb.subarray(at + 8, at + 8 + length);
    at += 8 + length;
  }
  return Buffer.alloc(0);
}

/**
 * The guard of Forge for a path that the tool deletes (the rule of assertContainedPath in src/pack.ts):
 * called immediately before the delete. The path sits inside the repository, no component from the
 * repository root down to it is a link, and it still exists. The function returns the reason when the
 * path is refused.
 */
function refusal(target) {
  const from = relative(root, target);
  if (from === '' || from === '..' || from.startsWith(`..${sep}`) || isAbsolute(from)) return 'it is outside the repository';
  let at = root;
  for (const segment of from.split(sep)) {
    at = join(at, segment);
    const st = lstatSync(at, { throwIfNoEntry: false });
    if (!st) return null;
    if (st.isSymbolicLink()) return `${relative(root, at)} is a link`;
  }
  return null;
}

/** Remove one path that this run created, after the complete path check. A refused path stays, with one line. */
function removeOwned(target, recursive) {
  const reason = refusal(target);
  if (reason) {
    console.error(`mesh-same: left ${relative(root, target)} in place: ${reason}`);
    return;
  }
  rmSync(target, { recursive, force: true });
}

function build(code, tag) {
  const tmp = `tmp-mesh-${tag}-${name}`;
  const file = join(root, pack.assetsDir, `${tmp}.ts`);
  const outFolder = join(root, pack.outDir, tmp);
  const renamed = code.replace(`name: '${name}'`, `name: '${tmp}'`);
  if (renamed === code) throw fail(`mesh-same: no "name: '${name}'" in the ${tag === 'a' ? rev : 'working'} source`);
  // The tool removes only what this run created. A temporary source or output folder that is there
  // already belongs to someone else (or to a crashed run): the run stops, and removes nothing.
  if (lstatSync(outFolder, { throwIfNoEntry: false }))
    throw fail(`mesh-same: ${relative(root, outFolder)} exists already; remove it by hand, the tool removes only what it creates`);
  const ownedFiles = [];
  let ownsOutFolder = false;
  let source = renamed;
  try {
    if (tag === 'a')
      for (const part of parts) {
        const base = basename(part, '.ts');
        const partTmp = `tmp-mesh-a-${base}`;
        const swapped = source.replaceAll(`./parts/${base}.js`, `./parts/${partTmp}.js`);
        if (swapped === source) throw fail(`mesh-same: ${sourcePath} does not import ./parts/${base}.js`);
        source = swapped;
        const partFile = join(root, pack.partsDir, `${partTmp}.ts`);
        let committedPart;
        try {
          committedPart = execFileSync('git', ['show', `${rev}:${part}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
        } catch {
          throw fail(`mesh-same: cannot read ${part} at ${rev}`);
        }
        // The flag wx fails when the file exists, so a file is recorded only when this run created it.
        writeFileSync(partFile, committedPart, { flag: 'wx' });
        ownedFiles.push(partFile);
      }
    writeFileSync(file, source, { flag: 'wx' });
    ownedFiles.push(file);
    ownsOutFolder = true;
    const run = spawnSync(join(root, 'forge'), ['build', tmp, '--fast', ...packArgs], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, FORGE_WORKERS: process.env.FORGE_WORKERS ?? '1' },
    });
    if (run.status !== 0) throw fail(`mesh-same: the ${tag === 'a' ? rev : 'working'} build failed\n${run.stdout}${run.stderr}`);
    const stats = JSON.parse(readFileSync(join(outFolder, 'stats.json'), 'utf8'));
    const bin = createHash('sha256').update(binChunk(readFileSync(join(outFolder, `${tmp}.glb`)))).digest('hex');
    return { stats, bin };
  } catch (error) {
    if (error.exitCode) throw error;
    if (error.code === 'EEXIST')
      throw fail(`mesh-same: ${relative(root, error.path)} exists already; remove it by hand, the tool removes only what it creates`);
    throw fail(`mesh-same: the ${tag === 'a' ? rev : 'working'} build left no readable output (${error.code ?? error.message})`);
  } finally {
    for (const f of ownedFiles) removeOwned(f, false);
    if (ownsOutFolder) removeOwned(outFolder, true);
  }
}

let a;
let b;
try {
  checkFolder(pack.assetsDir);
  checkFolder(pack.partsDir);
  checkFolder(pack.outDir);
  let committed;
  let working;
  try {
    committed = execFileSync('git', ['show', `${rev}:${sourcePath}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    working = readFileSync(join(root, sourcePath), 'utf8');
  } catch {
    throw fail(`mesh-same: cannot read ${sourcePath} at ${rev} or in the working copy`);
  }
  a = build(committed, 'a');
  b = build(working, 'b');
} catch (error) {
  console.error(error.message);
  process.exit(error.exitCode ?? 2);
}
const diffs = [];
for (const k of ['min', 'max'])
  a.stats.bounds[k].forEach((v, i) => {
    if (v !== b.stats.bounds[k][i]) diffs.push(`bounds.${k}[${i}]: ${v} -> ${b.stats.bounds[k][i]}`);
  });
const bodies = (s) => new Map(s.bodies.map((x) => [x.name, x]));
const ba = bodies(a.stats);
const bb = bodies(b.stats);
for (const [n, x] of ba) {
  const y = bb.get(n);
  if (!y) diffs.push(`body ${n}: missing`);
  else if (x.rawTriangles !== y.rawTriangles || x.triangles !== y.triangles)
    diffs.push(`body ${n}: raw ${x.rawTriangles} -> ${y.rawTriangles}, triangles ${x.triangles} -> ${y.triangles}`);
}
for (const n of bb.keys()) if (!ba.has(n)) diffs.push(`body ${n}: added`);
if (diffs.length === 0 && a.bin !== b.bin) diffs.push('GLB data differs (vertex positions or colors) with equal triangle counts');
console.log(
  diffs.length ? `DIFF ${name}\n  ${diffs.join('\n  ')}` : `SAME ${name}: ${b.stats.triangles} triangles, ${b.stats.bodies.length} bodies, identical GLB data`,
);
process.exit(diffs.length ? 1 : 0);
