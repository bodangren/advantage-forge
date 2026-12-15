#!/usr/bin/env node
// Converts the accepted wave 2 backdrop pictures to WebP (subject_theme_art_20261215, Task 5).
//
//   node scripts/subject-theme-r2-webp.mjs [--src <folder>] [--dest <folder>] [--limit <bytes>]
//
// The source folder holds one accepted PNG for each request id of `docs/subject-themes/requests-5.json`
// (`<id>.png`). Each picture is resized to the exact target size (fit cover, centred), then encoded
// as WebP. A quality search keeps the largest quality whose file is under the byte limit. The
// script writes `<dest>/<theme>/backdrops/<id>.webp` and one `manifest-result-5.tsv` in each theme
// folder with the columns: file, bytes, pixels, sha256, result, prompt_id.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);

/** The default byte limit: a file must be smaller than this. */
const DEFAULT_LIMIT = 250000;

/**
 * The options of one run.
 *
 * @param {string[]} argv the arguments
 * @returns {{src: string, dest: string, limit: number}} the options
 */
const parseArgs = (argv) => {
  const options = {
    src: join(ROOT, 'out/subject-themes/5/final'),
    dest: join(homedir(), 'Desktop/handoff/subject-themes/art'),
    limit: DEFAULT_LIMIT,
  };
  for (let i = 0; i < argv.length; i += 2) {
    if (argv[i] === '--src') options.src = resolve(argv[i + 1]);
    else if (argv[i] === '--dest') options.dest = resolve(argv[i + 1]);
    else if (argv[i] === '--limit') options.limit = Number(argv[i + 1]);
  }
  return options;
};

/**
 * The WebP of one picture with the largest quality that stays under the limit.
 *
 * @param {Buffer} base the resized picture as raw PNG bytes
 * @param {number} limit the byte limit
 * @returns {Promise<{buf: Buffer, quality: number}>} the encoded file and its quality
 */
const encodeUnder = async (base, limit) => {
  let lo = 1;
  let hi = 100;
  let best = null;
  while (lo <= hi) {
    const q = Math.floor((lo + hi) / 2);
    const buf = await sharp(base).webp({ quality: q, effort: 6 }).toBuffer();
    if (buf.length < limit) {
      best = { buf, quality: q };
      lo = q + 1;
    } else {
      hi = q - 1;
    }
  }
  if (!best) throw new Error('no quality fits the limit');
  return best;
};

const main = async () => {
  const options = parseArgs(process.argv.slice(2));
  const spec = JSON.parse(readFileSync(join(ROOT, 'docs/subject-themes/requests-5.json'), 'utf8'));
  const rows = { math: [], zhongwen: [] };
  for (const request of spec.requests) {
    const [w, h] = request.target_size.split('x').map(Number);
    const source = join(options.src, `${request.id}.png`);
    const meta = await sharp(source).metadata();
    const upscaled = (meta.width ?? 0) < w || (meta.height ?? 0) < h;
    const base = await sharp(source)
      .resize(w, h, { fit: 'cover', position: 'centre' })
      .png()
      .toBuffer();
    const { buf, quality } = await encodeUnder(base, options.limit);
    const folder = join(options.dest, request.theme, 'backdrops');
    mkdirSync(folder, { recursive: true });
    const name = `${request.id}.webp`;
    writeFileSync(join(folder, name), buf);
    const check = await sharp(buf).metadata();
    const sha = createHash('sha256').update(buf).digest('hex');
    rows[request.theme].push(
      [`backdrops/${name}`, buf.length, `${check.width}x${check.height}`, sha, 'result 5', request.id].join('\t'),
    );
    console.log(
      `${name} ${check.width}x${check.height} ${buf.length} bytes q${quality} source ${meta.width}x${meta.height}${upscaled ? ' UPSCALED' : ''}`,
    );
  }
  for (const theme of Object.keys(rows)) {
    const head = 'file\tbytes\tpixels\tsha256\tresult\tprompt_id\n';
    writeFileSync(join(options.dest, theme, 'manifest-result-5.tsv'), `${head}${rows[theme].join('\n')}\n`);
  }
};

main().catch((error) => {
  console.error(`error: ${error.message}`);
  process.exit(1);
});
