#!/usr/bin/env node
// The headroom fix of the cover re-render request (2026-11-28).
//
// The operation of the request: take the approved picture of a book, extend the sky at the top
// and the scenery at the sides, and scale the whole extended picture down to 1920 x 1280 again.
// The old pixels stay as they are, only moved or scaled, so the picture is never redrawn.
//
//   node scripts/cover-headroom.mjs edit --id <row id> [--model <model>] [--suffix <text>]
//   node scripts/cover-headroom.mjs compose --id <row id> --raw <file> [--no-composite]
//   node scripts/cover-headroom.mjs measure --id <row id> --file <file>
//
// The edit call sends the approved picture as the only reference and the prompt of the row. The
// compose step puts the old picture, scaled the same way, back over the result, so the old area
// keeps the old pixels. The measure step reads the size and the mean absolute difference over the
// area of the old picture.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const URL_API = 'https://openrouter.ai/api/v1/images';
const DEFAULT_MODEL = 'bytedance-seed/seedream-5-5';
const DEFAULT_REQUESTS = join(
  homedir(),
  'Desktop/handoff/levels-5-9-cover-art-headroom-2026-11-28/requests.json',
);
const DEFAULT_WORK = 'out/primary-covers/headroom';
const TSV_HEAD = 'time\tpicture\tattempt\tmodel\tcost_usd\tfile\tresult\n';

const readKey = () => {
  const text = readFileSync(join(homedir(), 'Desktop/Workbooks/dashboard/.env.local'), 'utf8');
  let key = '';
  for (const line of text.split('\n')) {
    const i = line.indexOf('=');
    if (i < 0) continue;
    const name = line.slice(0, i).trim();
    if (name === 'OPENROUTER_API_KEY' || name === 'OPERNROUTER_API_KEY')
      key = line
        .slice(i + 1)
        .trim()
        .replace(/^["']|["']$/g, '');
  }
  if (!key) throw new Error('no key in the Workbooks env file');
  return key;
};

const parseArgs = (argv) => {
  const opts = {
    cmd: argv[0] ?? '',
    requests: DEFAULT_REQUESTS,
    work: DEFAULT_WORK,
    id: '',
    model: DEFAULT_MODEL,
    suffix: '',
    raw: '',
    file: '',
    composite: true,
    out: '',
    cap: 0.4,
    margin: 0.01,
    maxTries: 3,
  };
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--requests') opts.requests = argv[++i];
    else if (arg === '--work') opts.work = argv[++i];
    else if (arg === '--id') opts.id = argv[++i];
    else if (arg === '--model') opts.model = argv[++i];
    else if (arg === '--suffix') opts.suffix = argv[++i];
    else if (arg === '--raw') opts.raw = argv[++i];
    else if (arg === '--file') opts.file = argv[++i];
    else if (arg === '--out') opts.out = argv[++i];
    else if (arg === '--cap') opts.cap = Number(argv[++i]);
    else if (arg === '--margin') opts.margin = Number(argv[++i]);
    else if (arg === '--max-tries') opts.maxTries = Number(argv[++i]);
    else if (arg === '--no-composite') opts.composite = false;
    else throw new Error('unknown option ' + arg);
  }
  return opts;
};

export const readRows = (path) => JSON.parse(readFileSync(path, 'utf8')).rows ?? [];
export const rowOf = (rows, id) => {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error('no row ' + id + ' in the request file');
  return row;
};

export const readSpendRows = (path) => {
  if (!existsSync(path)) return [];
  const lines = readFileSync(path, 'utf8').split('\n');
  if (lines.length < 2) return [];
  const head = lines[0].split('\t');
  const costIdx = head.indexOf('cost_usd');
  return lines
    .slice(1)
    .filter((l) => l.trim())
    .map((l) => {
      const c = l.split('\t');
      return {
        time: c[0],
        picture: c[1],
        kind: c[2] ?? '',
        attempt: Number(c[3]) || 0,
        model: c[4] ?? '',
        cost: costIdx >= 0 ? Number(c[costIdx]) || 0 : 0,
        file: c[6] ?? '',
        result: c[7] ?? '',
      };
    });
};

export const spendOf = (rows) => rows.reduce((s, r) => s + (Number(r.cost) || 0), 0);
export const attemptsOf = (rows, id, kind) =>
  rows.filter((r) => r.picture === id && r.kind === kind && r.result !== 'reuse').length;

const dataUrl = async (path) => {
  const buf = await sharp(resolve(ROOT, path))
    .flatten({ background: '#ffffff' })
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 92 })
    .toBuffer();
  return { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${buf.toString('base64')}` } };
};

const callImage = async (key, model, prompt, reference, aspect) => {
  const body = {
    model,
    prompt,
    aspect_ratio: aspect,
    input_references: [await dataUrl(reference)],
  };
  let res;
  let text;
  try {
    res = await fetch(URL_API, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(300000),
    });
    text = await res.text();
  } catch (e) {
    return { error: `network error: ${e.cause?.code ?? e.name}`, cost: 0 };
  }
  if (!res.ok) return { error: `HTTP ${res.status}: ${text.slice(0, 200)}`, cost: 0 };
  const json = JSON.parse(text);
  const cost = json.usage?.cost ?? 0;
  const b64 = (json.data ?? []).find((d) => d.b64_json)?.b64_json;
  if (json.error || !b64) return { error: `no image: ${text.slice(0, 200)}`, cost };
  return { buf: Buffer.from(b64, 'base64'), cost };
};

const logCall = (logPath, row, attempt, model, cost, file, result) => {
  if (!existsSync(logPath)) writeFileSync(logPath, TSV_HEAD);
  appendFileSync(
    logPath,
    [new Date().toISOString(), row.id, 'edit', String(attempt), model, String(cost ?? 0), file, result].join(
      '\t',
    ) + '\n',
  );
};

/** The place and the size of the old picture in the result. */
export const placementOf = (row) => {
  const place = row.machineChecks.unchanged_area.old_picture_placed_at;
  if (row.operation === 'crop') {
    // The old picture moves down by D rows; the bottom D rows of the source are cut.
    return { x: place.x, y: place.y + row.sky_extension_D_wide_px, scale: place.scale, cropped: true };
  }
  return { x: place.x, y: place.y, scale: place.scale, cropped: false };
};

/**
 * The mean absolute difference over the area of the old picture, 0 to 255. The area is the old
 * picture, scaled and placed as the request asks.
 */
export const unchangedDifference = async (sourcePath, resultPath, row) => {
  const place = placementOf(row);
  const [w, h] = row.machineChecks.size_px;
  const sourceW = 1920;
  const sourceH = 1280;
  const scaledW = Math.round(sourceW * place.scale);
  const scaledH = Math.round(sourceH * place.scale);
  const source = await sharp(sourcePath)
    .removeAlpha()
    .resize(scaledW, scaledH, { kernel: 'lanczos3' })
    .raw()
    .toBuffer();
  const result = await sharp(resultPath)
    .removeAlpha()
    .extract({ left: place.x, top: place.y, width: scaledW, height: scaledH })
    .raw()
    .toBuffer();
  let sum = 0;
  let count = 0;
  const pixels = Math.min(source.length, result.length);
  for (let i = 0; i < pixels; i++) {
    sum += Math.abs(source[i] - result[i]);
    count++;
  }
  return count ? sum / count : 255;
};

const edit = async (opts) => {
  const rows = readRows(opts.requests);
  const row = rowOf(rows, opts.id);
  const requestDir = resolve(opts.requests).replace(/\/[^/]*$/, '');
  const logPath = join(requestDir, 'spend-log.tsv');
  const work = resolve(ROOT, opts.work);
  mkdirSync(work, { recursive: true });
  const log = readSpendRows(logPath);
  const attempt = attemptsOf(log, opts.id, 'edit') + 1;
  if (attempt > opts.maxTries) {
    console.log(`${opts.id}: ${attempt - 1} attempts already, skipped`);
    return;
  }
  const spend = spendOf(log);
  if (spend + opts.margin > opts.cap) {
    console.log(`refused: spend ${spend.toFixed(4)} USD plus ${opts.margin} over cap ${opts.cap}`);
    process.exit(3);
  }
  const key = readKey();
  const prompt = row.prompt + (opts.suffix ? ' ' + opts.suffix : '');
  const reference = resolve(requestDir, row.source);
  const r = await callImage(key, opts.model, prompt, reference, '3:2');
  if (r.error) {
    logCall(logPath, row, attempt, opts.model, r.cost, 'none', `failed: ${r.error}`);
    console.log(`${opts.id} edit attempt ${attempt} FAILED ${r.error}`);
    return;
  }
  const name = `${row.id}-edit-a${attempt}.png`;
  const out = join(work, name);
  writeFileSync(out, r.buf);
  logCall(logPath, row, attempt, opts.model, r.cost, name, 'ok');
  console.log(`${opts.id} edit attempt ${attempt} ok cost ${r.cost} -> ${name}`);
};

/**
 * The result: the model output, with the old picture, scaled the same way, back over the area of
 * the old picture. The new sky and the new sides come from the model output.
 */
const compose = async (opts) => {
  const rows = readRows(opts.requests);
  const row = rowOf(rows, opts.id);
  const requestDir = resolve(opts.requests).replace(/\/[^/]*$/, '');
  const work = resolve(ROOT, opts.work);
  const place = placementOf(row);
  const source = resolve(requestDir, row.source);
  const scaledW = Math.round(1920 * place.scale);
  const scaledH = Math.round(1280 * place.scale);
  const old = await sharp(source)
    .removeAlpha()
    .resize(scaledW, scaledH, { kernel: 'lanczos3' })
    .png()
    .toBuffer();
  const raw = await sharp(resolve(opts.raw))
    .removeAlpha()
    .resize(1920, 1280, { fit: 'fill' })
    .png()
    .toBuffer();
  let canvas = raw;
  if (opts.composite) {
    canvas = await sharp(raw)
      .composite([{ input: old, left: place.x, top: place.y }])
      .png()
      .toBuffer();
  }
  const name = opts.out || `${row.output_file}`;
  const out = join(work, name);
  writeFileSync(out, canvas);
  const diff = await unchangedDifference(source, out, row);
  const meta = await sharp(out).metadata();
  console.log(
    `${opts.id}: ${name} ${meta.width}x${meta.height} composite=${opts.composite} old place=(${place.x},${place.y}) scale=${place.scale} mean abs diff=${diff.toFixed(3)}`,
  );
  const report = {
    rowId: opts.id,
    file: name,
    composite: opts.composite,
    oldPlacedAt: place,
    meanAbsDiff: Number(diff.toFixed(4)),
    size: [meta.width, meta.height],
  };
  writeFileSync(join(work, 'measurements', `${opts.id}.json`), JSON.stringify(report, null, 2) + '\n');
};

const measure = async (opts) => {
  const rows = readRows(opts.requests);
  const row = rowOf(rows, opts.id);
  const requestDir = resolve(opts.requests).replace(/\/[^/]*$/, '');
  const source = resolve(requestDir, row.source);
  const file = resolve(opts.file);
  const meta = await sharp(file).metadata();
  const diff = await unchangedDifference(source, file, row);
  console.log(
    `${opts.id}: ${meta.width}x${meta.height} ${meta.format} alpha=${meta.hasAlpha} mean abs diff over the old area = ${diff.toFixed(3)}`,
  );
};

export const main = async (argv = process.argv.slice(2)) => {
  const opts = parseArgs(argv);
  if (opts.cmd === 'edit') return edit(opts);
  if (opts.cmd === 'compose') return compose(opts);
  if (opts.cmd === 'measure') return measure(opts);
  console.log('usage: cover-headroom.mjs edit|compose|measure [options]');
  return 2;
};

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main().then(
    (code) => process.exit(typeof code === 'number' ? code : 0),
    (error) => {
      console.error(`error: ${error.message}`);
      process.exit(1);
    },
  );
}
