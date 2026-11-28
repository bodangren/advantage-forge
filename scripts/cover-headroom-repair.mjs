#!/usr/bin/env node
// The repair of the headroom pictures (2026-11-28, the r2 repair request).
//
//   node scripts/cover-headroom-repair.mjs edit --id <row id> [--model <model>]
//   node scripts/cover-headroom-repair.mjs compose --id <row id> --raw <file>
//   node scripts/cover-headroom-repair.mjs measure --id <row id> --file <file>
//
// The edit call sends the pictures of the row to Muse: the r3 picture, the first approved picture,
// and the crops of the defects. The compose step puts the repaired areas of the model into the r3
// picture and keeps every other pixel of the r3 picture, so the heroes keep their pixels, their
// place, and their scale. The measure step reads the mean absolute difference over the hero boxes
// against the r3 picture.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const MODEL = 'meta/muse-image';
const URL_API = 'https://openrouter.ai/api/v1/images';
const DEFAULT_REQUESTS = join(
  homedir(),
  'Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/requests.json',
);
const DEFAULT_WORK = 'out/primary-covers/headroom-r2';
const TSV_HEAD = 'time\tpicture\tattempt\tmodel\tcost_usd\tfile\tresult\tnote\n';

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
    model: MODEL,
    raw: '',
    file: '',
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
    else if (arg === '--raw') opts.raw = argv[++i];
    else if (arg === '--file') opts.file = argv[++i];
    else if (arg === '--out') opts.out = argv[++i];
    else if (arg === '--cap') opts.cap = Number(argv[++i]);
    else if (arg === '--margin') opts.margin = Number(argv[++i]);
    else if (arg === '--max-tries') opts.maxTries = Number(argv[++i]);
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
        note: c[8] ?? '',
      };
    });
};

export const spendOf = (rows) => rows.reduce((s, r) => s + (Number(r.cost) || 0), 0);
export const attemptsOf = (rows, id) => rows.filter((r) => r.picture === id && r.kind === 'edit').length;

const dataUrl = async (path) => {
  const buf = await sharp(resolve(path))
    .flatten({ background: '#ffffff' })
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 92 })
    .toBuffer();
  return { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${buf.toString('base64')}` } };
};

const callImage = async (key, model, prompt, references) => {
  const body = {
    model,
    prompt,
    aspect_ratio: '3:2',
    input_references: await Promise.all(references.map(dataUrl)),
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

const logCall = (logPath, row, attempt, model, cost, file, result, note) => {
  if (!existsSync(logPath)) writeFileSync(logPath, TSV_HEAD);
  appendFileSync(
    logPath,
    [
      new Date().toISOString(),
      row.id,
      'edit',
      String(attempt),
      model,
      String(cost ?? 0),
      file,
      result,
      note,
    ].join('\t') + '\n',
  );
};

const edit = async (opts) => {
  const rows = readRows(opts.requests);
  const row = rowOf(rows, opts.id);
  const requestDir = resolve(opts.requests).replace(/\/[^/]*$/, '');
  const logPath = join(requestDir, 'spend-log.tsv');
  const work = resolve(ROOT, opts.work);
  mkdirSync(work, { recursive: true });
  const attempt = attemptsOf(readSpendRows(logPath), opts.id) + 1;
  if (attempt > opts.maxTries) {
    console.log(`${opts.id}: ${attempt - 1} attempts already, skipped`);
    return;
  }
  const spend = spendOf(readSpendRows(logPath));
  if (spend + opts.margin > opts.cap) {
    console.log(`refused: spend ${spend.toFixed(4)} USD plus ${opts.margin} over cap ${opts.cap}`);
    process.exit(3);
  }
  const key = readKey();
  const references = (row.references ?? []).map((r) => join(requestDir, r));
  const r = await callImage(key, opts.model, row.prompt, references);
  if (r.error) {
    logCall(logPath, row, attempt, opts.model, r.cost, 'none', `failed: ${r.error}`, 'repair');
    console.log(`${opts.id} edit attempt ${attempt} FAILED ${r.error}`);
    return;
  }
  const name = `${row.id}-edit-a${attempt}.png`;
  writeFileSync(join(work, name), r.buf);
  logCall(logPath, row, attempt, opts.model, r.cost, name, 'ok', 'repair');
  console.log(`${opts.id} edit attempt ${attempt} ok cost ${r.cost} -> ${name}`);
};

/**
 * The repaired picture: the r3 picture with the repaired areas of the model in it. The areas are
 * the outer bands, the sky on top, and the scar where the fox was moved.
 */
const compose = async (opts) => {
  const rows = readRows(opts.requests);
  const row = rowOf(rows, opts.id);
  const requestDir = resolve(opts.requests).replace(/\/[^/]*$/, '');
  const work = resolve(ROOT, opts.work);
  mkdirSync(work, { recursive: true });
  const source = join(requestDir, row.source);
  const r3 = await sharp(source).removeAlpha().resize(1920, 1280, { fit: 'fill' }).png().toBuffer();
  const raw = await sharp(resolve(opts.raw))
    .removeAlpha()
    .resize(1920, 1280, { fit: 'fill' })
    .png()
    .toBuffer();
  const { data: r3Data } = await sharp(r3).raw().toBuffer({ resolveWithObject: true });
  const { data: rawData } = await sharp(raw).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(r3Data);
  const W = 1920;
  const defects = row.defects ?? {};
  const bands = [];
  const left = defects.D1_outer_bands?.left_band_wide_px?.x;
  const right = defects.D1_outer_bands?.right_band_wide_px?.x;
  const top = defects.D1_outer_bands?.top_sky_wide_px?.y;
  if (left) bands.push([left[0], 0, left[1], 1280]);
  if (right) bands.push([right[0], 0, right[1], 1280]);
  if (top) bands.push([0, 0, 1920, top[1]]);
  const scar = row.scar_region_wide_px ?? null;
  const boxes = row.hero_boxes_wide_px ?? {};
  const inBox = (x, y, box) => box && x >= box.x[0] && x < box.x[1] && y >= box.y[0] && y < box.y[1];
  // The repaired areas: the model paints them, except the pixels of the fox itself.
  for (const [x0, y0, x1, y1] of bands) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * W + x) * 3;
        out[i] = rawData[i];
        out[i + 1] = rawData[i + 1];
        out[i + 2] = rawData[i + 2];
      }
    }
  }
  if (scar) {
    for (let y = scar.y[0]; y < scar.y[1]; y++) {
      for (let x = scar.x[0]; x < scar.x[1]; x++) {
        if (inBox(x, y, boxes.fox)) continue;
        const i = (y * W + x) * 3;
        out[i] = rawData[i];
        out[i + 1] = rawData[i + 1];
        out[i + 2] = rawData[i + 2];
      }
    }
  }
  // The heroes keep the pixels of the r3 picture.
  for (const name of ['boy', 'girl']) {
    const box = boxes[name];
    if (!box) continue;
    for (let y = box.y[0]; y < box.y[1]; y++) {
      for (let x = box.x[0]; x < box.x[1]; x++) {
        const i = (y * W + x) * 3;
        out[i] = r3Data[i];
        out[i + 1] = r3Data[i + 1];
        out[i + 2] = r3Data[i + 2];
      }
    }
  }
  const name = opts.out || row.output_file;
  const file = join(work, name);
  writeFileSync(
    file,
    await sharp(out, { raw: { width: W, height: 1280, channels: 3 } })
      .png()
      .toBuffer(),
  );
  console.log(`${opts.id}: composed ${name}`);
  return file;
};

/** The mean absolute difference over a box, the r3 picture against the result. */
export const boxDifference = async (r3Path, resultPath, box) => {
  const a = await sharp(r3Path)
    .removeAlpha()
    .extract({ left: box.x[0], top: box.y[0], width: box.x[1] - box.x[0], height: box.y[1] - box.y[0] })
    .raw()
    .toBuffer();
  const b = await sharp(resultPath)
    .removeAlpha()
    .extract({ left: box.x[0], top: box.y[0], width: box.x[1] - box.x[0], height: box.y[1] - box.y[0] })
    .raw()
    .toBuffer();
  let sum = 0;
  let count = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    sum += Math.abs(a[i] - b[i]);
    count++;
  }
  return count ? sum / count : 255;
};

const measure = async (opts) => {
  const rows = readRows(opts.requests);
  const row = rowOf(rows, opts.id);
  const requestDir = resolve(opts.requests).replace(/\/[^/]*$/, '');
  const source = join(requestDir, row.source);
  const file = resolve(opts.file);
  const meta = await sharp(file).metadata();
  const out = { rowId: row.id, file: basename(file), size: [meta.width, meta.height] };
  for (const [name, box] of Object.entries(row.hero_boxes_wide_px ?? {})) {
    out[`${name}_box_mean_abs_diff`] = Number((await boxDifference(source, file, box)).toFixed(4));
  }
  console.log(JSON.stringify(out));
};

export const main = async (argv = process.argv.slice(2)) => {
  const opts = parseArgs(argv);
  if (opts.cmd === 'edit') return edit(opts);
  if (opts.cmd === 'compose') return compose(opts);
  if (opts.cmd === 'measure') return measure(opts);
  console.log('usage: cover-headroom-repair.mjs edit|compose|measure [options]');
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
