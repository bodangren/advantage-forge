#!/usr/bin/env node
// Equipment-part refactor check (docs/equipment-parts.md). Before a character's equipment moves
// into assets/parts/, save its outputs; after the refactor, rebuild and compare.
//
//   ./forge render <name> && ./forge sprites <name>      # textured outputs of the old source
//   node scripts/part-check.mjs save <name>               # copy them to out/_part-baseline/<name>/
//   (refactor the character to import the part modules)
//   ./forge render <name> && ./forge sprites <name>
//   node scripts/part-check.mjs compare <name>            # meshes per body, then images
//
// Meshes: every body of the baseline GLB must still exist. A body is "identical" when no vertex
// moved more than 0.001 mm. Images: render.png, views/*.png, and sprites/*.png (not the preset
// and clip sheets). A pixel "changed" when a channel differs by more than 16 of 255.
// Verdict: PASS when no body is missing and every image has 0.5% changed pixels or less.
//
// --pack <id> checks a source pack (docs/pack-layout.md): the outputs are read from the pack output
// folder and the baseline sits in out/_part-baseline/<pack>/<name>/. The paths come from
// `./forge pack-paths`; FORGE_PACK reaches the resolver through the environment.
import { NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MOVE_MM = 0.001;
const CHANNEL = 16;
const MAX_CHANGED = 0.5; // percent

const USAGE = 'usage: node scripts/part-check.mjs save|compare <name> [--pack <id>]';
let args;
try {
  args = parseArgs({ allowPositionals: true, options: { pack: { type: 'string' } } });
} catch {
  console.error(USAGE);
  process.exit(2);
}
const [cmd, name] = args.positionals;
if (!['save', 'compare'].includes(cmd ?? '') || !name || args.positionals.length > 2) {
  console.error(USAGE);
  process.exit(2);
}

/** The paths of the source pack, from `./forge pack-paths`. The option goes through only when it is given. */
function packPaths(packId) {
  const run = spawnSync(join(ROOT, 'forge'), ['pack-paths', ...(packId === undefined ? [] : [`--pack=${packId}`])], {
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

/**
 * An asset name is one file name: the rule of checkAssetName in src/pipeline.ts. The name reaches a
 * copy and a recursive delete, so a name that walks out of the output folder is refused first.
 */
function checkAssetName(value) {
  if (value.trim() === '') return 'An asset name is required.';
  if (isAbsolute(value)) return `Invalid asset name '${value}': an asset name is not an absolute path.`;
  if (value.includes('/') || value.includes('\\')) return `Invalid asset name '${value}': an asset name has no path separator.`;
  if (value === '.' || value === '..') return `Invalid asset name '${value}': an asset name has no dot-dot segment.`;
  return null;
}

/** A folder below the repository root that the tool writes or deletes: no part of its path is a link. */
function checkFolder(path) {
  const from = relative(ROOT, path);
  if (from === '' || from.startsWith('..') || isAbsolute(from)) {
    console.error(`part-check: the path ${path} is outside the repository`);
    process.exit(2);
  }
  let at = ROOT;
  for (const segment of from.split('/')) {
    at = join(at, segment);
    if (lstatSync(at, { throwIfNoEntry: false })?.isSymbolicLink()) {
      console.error(`part-check: ${relative(ROOT, at)} is a link, and the tool writes below it`);
      process.exit(2);
    }
  }
}

const pack = packPaths(args.values.pack);
const nameProblem = checkAssetName(name);
if (nameProblem) {
  console.error(`part-check: ${nameProblem}`);
  process.exit(2);
}
const OUT = join(ROOT, pack.outDir, name);
const BASE = pack.isDefault ? join(ROOT, 'out', '_part-baseline', name) : join(ROOT, 'out', '_part-baseline', pack.id, name);
checkFolder(OUT);
checkFolder(BASE);
// The hint names the pack that this run uses: the option, or the pack of FORGE_PACK, or nothing for the default.
const PACK_FLAG = args.values.pack !== undefined ? ` --pack ${args.values.pack}` : pack.isDefault ? '' : ` --pack ${pack.id}`;

/** The files the check reads, relative to out/<name>/. */
function files(dir) {
  const list = [`${name}.glb`, 'render.png'];
  for (const sub of ['views', 'sprites']) {
    const d = join(dir, sub);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).sort()) if (f.endsWith('.png')) list.push(join(sub, f));
  }
  return list.filter((f) => existsSync(join(dir, f)));
}

if (cmd === 'save') {
  if (!existsSync(join(OUT, `${name}.glb`))) {
    console.error(
      `${relative(ROOT, OUT)}/${name}.glb is missing: run ./forge render ${name}${PACK_FLAG} and ./forge sprites ${name}${PACK_FLAG} first.`,
    );
    process.exit(1);
  }
  rmSync(BASE, { recursive: true, force: true });
  for (const f of files(OUT)) {
    mkdirSync(dirname(join(BASE, f)), { recursive: true });
    copyFileSync(join(OUT, f), join(BASE, f));
  }
  console.log(`saved ${files(BASE).length} files to ${relative(ROOT, BASE)}`);
  process.exit(0);
}

if (!existsSync(BASE)) {
  console.error(`no baseline: run node scripts/part-check.mjs save ${name}${PACK_FLAG} before the refactor.`);
  process.exit(1);
}

const io = new NodeIO();
async function meshes(file) {
  const doc = await io.read(file);
  const out = new Map();
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    out.set(node.getName(), mesh.listPrimitives().map((p) => p.getAttribute('POSITION')?.getArray() ?? new Float32Array()));
  }
  return out;
}

let pass = true;
const a = await meshes(join(BASE, `${name}.glb`));
const b = await meshes(join(OUT, `${name}.glb`));
let identical = 0;
const notes = [];
for (const [body, prims] of a) {
  const next = b.get(body);
  if (!next) {
    notes.push(`  ${body}: MISSING in the new build`);
    pass = false;
    continue;
  }
  const x = prims.flatMap((p) => Array.from(p));
  const y = next.flatMap((p) => Array.from(p));
  if (x.length !== y.length) {
    notes.push(`  ${body}: vertex count ${x.length / 3} -> ${y.length / 3}`);
    continue;
  }
  let move = 0;
  for (let i = 0; i < x.length; i++) move = Math.max(move, Math.abs(x[i] - y[i]));
  if (move * 1000 <= MOVE_MM) identical++;
  else notes.push(`  ${body}: max vertex move ${(move * 1000).toFixed(3)} mm`);
}
for (const body of b.keys()) if (!a.has(body)) notes.push(`  ${body}: new body`);
console.log(`meshes: ${identical} of ${a.size} bodies identical`);
for (const n of notes) console.log(n);

async function pixels(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
console.log(`images (changed = a channel differs by more than ${CHANNEL}; limit ${MAX_CHANGED}%):`);
for (const f of files(BASE).filter((f) => f.endsWith('.png'))) {
  if (!existsSync(join(OUT, f))) {
    console.log(`  ${f}: MISSING in the new build`);
    pass = false;
    continue;
  }
  const [x, y] = await Promise.all([pixels(join(BASE, f)), pixels(join(OUT, f))]);
  if (x.width !== y.width || x.height !== y.height) {
    console.log(`  ${f}: size ${x.width}x${x.height} -> ${y.width}x${y.height}`);
    pass = false;
    continue;
  }
  let changed = 0;
  let sum = 0;
  for (let i = 0; i < x.data.length; i += 4) {
    let d = 0;
    for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(x.data[i + c] - y.data[i + c]));
    sum += d;
    if (d > CHANNEL) changed++;
  }
  const n = x.data.length / 4;
  const pct = (changed / n) * 100;
  if (pct > MAX_CHANGED) pass = false;
  console.log(`  ${f.padEnd(28)} changed ${pct.toFixed(3)}%  mean ${(sum / n).toFixed(3)}${pct > MAX_CHANGED ? '  OVER' : ''}`);
}
console.log(`result ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
