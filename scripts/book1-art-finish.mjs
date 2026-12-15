#!/usr/bin/env node
// Book 1 art finishing step: centre crop to print ratio, resize to print px, write PNG at 300 dpi,
// and merge the manifest.
//
//   node scripts/book1-art-finish.mjs --book science-p3 --choice <choice.json>
//        --sizes docs/book1-art/print-sizes-science-p3-L01.json
//        --src out/book1-art/science-p3/candidates [--dest <folder>]
//
// choice.json: {"<prompt_id>": "<candidate file name>"}
// print-sizes JSON: {"<prompt_id>": {"mm": [w, h], "px": [w, h], "source": "..."}}
// Default dest: ~/Desktop/handoff/book1-redesign/art/<book>. Output PNG: <dest>/<prompt_id>.png.
// Manifest: <dest>/manifest.tsv with columns file, bytes, pixels, sha256, prompt_id.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const MANIFEST_HEAD = 'file\tbytes\tpixels\tsha256\tprompt_id\n';

export const parseArgs = (argv) => {
  const options = { book: '', choice: '', sizes: '', src: '', dest: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!['--book', '--choice', '--sizes', '--src', '--dest'].includes(key)) {
      throw new Error(`unknown option ${key}`);
    }
    options[key.slice(2)] = argv[i + 1] ?? '';
    i += 1;
  }
  if (!options.book) throw new Error('the call needs --book');
  if (!options.choice) throw new Error('the call needs --choice');
  if (!options.sizes) options.sizes = `docs/book1-art/print-sizes-${options.book}-L01.json`;
  if (!options.src) options.src = `out/book1-art/${options.book}/candidates`;
  if (!options.dest) options.dest = join(homedir(), 'Desktop/handoff/book1-redesign/art', options.book);
  return options;
};

export const readManifest = (file) => {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() && !line.startsWith('file\t'))
    .map((line) => {
      const c = line.split('\t');
      return { file: c[0] ?? '', bytes: c[1] ?? '', pixels: c[2] ?? '', sha256: c[3] ?? '', prompt_id: c[4] ?? '' };
    })
    .filter((r) => r.prompt_id);
};

/**
 * Finishes one picture.
 * Crops to the centre at the print aspect ratio, then resizes (lanczos3) to the print pixels.
 */
export const finishOne = async (srcFile, outFile, printPx) => {
  const [tw, th] = printPx;
  const input = sharp(srcFile).removeAlpha();
  const meta = await input.metadata();
  const sw = meta.width;
  const sh = meta.height;
  const targetRatio = tw / th;
  const srcRatio = sw / sh;
  let cw;
  let ch;
  if (srcRatio > targetRatio) {
    ch = sh;
    cw = Math.round(sh * targetRatio);
  } else {
    cw = sw;
    ch = Math.round(sw / targetRatio);
  }
  const left = Math.round((sw - cw) / 2);
  const top = Math.round((sh - ch) / 2);
  const buf = await sharp(srcFile)
    .removeAlpha()
    .extract({ left, top, width: cw, height: ch })
    .resize(tw, th, { kernel: 'lanczos3', fit: 'fill' })
    .png()
    .withMetadata({ density: 300 })
    .toBuffer();
  writeFileSync(outFile, buf);
  return { native: `${sw}x${sh}`, crop: `${cw}x${ch}+${left}+${top}`, out: `${tw}x${th}`, bytes: buf.length };
};

export const main = async (argv = process.argv.slice(2)) => {
  const options = parseArgs(argv);
  const choice = JSON.parse(readFileSync(resolve(ROOT, options.choice), 'utf8'));
  const sizes = JSON.parse(readFileSync(resolve(ROOT, options.sizes), 'utf8'));
  const srcDir = resolve(ROOT, options.src);
  const destDir = resolve(options.dest);
  mkdirSync(destDir, { recursive: true });
  const manifestFile = join(destDir, 'manifest.tsv');
  const rows = new Map(readManifest(manifestFile).map((r) => [r.prompt_id, r]));
  for (const [promptId, candidate] of Object.entries(choice)) {
    const size = sizes[promptId];
    if (!size || !Array.isArray(size.px)) throw new Error(`no print size for ${promptId}`);
    const srcFile = join(srcDir, candidate);
    if (!existsSync(srcFile)) throw new Error(`missing candidate ${srcFile}`);
    const outFile = join(destDir, `${promptId}.png`);
    const r = await finishOne(srcFile, outFile, size.px);
    const buf = readFileSync(outFile);
    const sha256 = createHash('sha256').update(buf).digest('hex');
    rows.set(promptId, {
      file: `${promptId}.png`,
      bytes: String(r.bytes),
      pixels: r.out,
      sha256,
      prompt_id: promptId,
    });
    console.log(
      `${promptId}: native ${r.native} crop ${r.crop} -> ${r.out} ${r.bytes} bytes ${sha256.slice(0, 12)}`,
    );
  }
  const ordered = [...rows.values()].sort((a, b) => a.prompt_id.localeCompare(b.prompt_id));
  const text =
    MANIFEST_HEAD + ordered.map((r) => [r.file, r.bytes, r.pixels, r.sha256, r.prompt_id].join('\t')).join('\n') + '\n';
  writeFileSync(manifestFile, text);
  console.log(`manifest ${manifestFile}: ${ordered.length} rows`);
  return 0;
};

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main().then(
    (code) => process.exit(code),
    (error) => {
      console.error(`error: ${error.message}`);
      process.exit(1);
    },
  );
}
