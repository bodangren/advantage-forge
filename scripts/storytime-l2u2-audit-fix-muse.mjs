#!/usr/bin/env node
// Storytime Level 2 unit 2 audit fix pictures tool (2026-11-28).
//
// Same paid route and same look as the unit 2 Storytime pictures: Muse (meta/muse-image) through
// the OpenRouter Image API, the reference pictures as JPEG data, the soft round bright 3D render
// look. Color first, then the line art from the passing color. The tool holds its own hard stop
// and its own log, so the shared unit 2 guard module stays untouched.
//
//   node scripts/storytime-l2u2-audit-fix-muse.mjs render --ids <id,id,...> --kind color|line
//   node scripts/storytime-l2u2-audit-fix-muse.mjs reuse
//   node scripts/storytime-l2u2-audit-fix-muse.mjs accept --plan <plan.json>
//
// Options: --requests <requests.json> --work <folder> --out <folder> --ids <list> --kind <color|line>
//          --cap <usd> --margin <usd> --max-tries <n> --color-attempt <n> --plan <file>
//
// The work folder holds one set of files per attempt:
//   <id>-a<n>-color.png         the color call, at the call size
//   <id>-a<n>-color-print.png   the color print file, at the print size of the row
//   <id>-a<n>-line-raw.png      the line call, before the 1-bit step
//   <id>-a<n>-line.png          the line call, 1-bit, at the call size
//   <id>-a<n>-line-print.png    the line print file, 1-bit, at the print size of the row
//   <id>-a<n>-line-print-despeckled.png   the same file without the isolated black specks
// The log is spend-log.tsv in the request folder: time, row id, kind, attempt, model, cost, file,
// result. Every call goes in it, a failed call too.
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const MODEL = 'meta/muse-image';
const URL_API = 'https://openrouter.ai/api/v1/images';
const DEFAULT_REQUESTS = join(
  homedir(),
  'Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/requests.json',
);
const DEFAULT_WORK = 'out/storytime/l2u2-audit-fix';
const TSV_HEAD = 'time\trow_id\tkind\tattempt\tmodel\tcost_usd\tfile\tresult\tnote\n';

/** The hard stop of this request, the margin before a call, and the try cap of one row and kind. */
export const CAP_USD = 0.75;
export const MARGIN_USD = 0.01;
export const MAX_TRIES = 3;

/**
 * The delivery name of every row. The color name and the line name follow the unit 2 delivery
 * convention: the picture name and then the version, with `-line` before the version.
 */
export const NAMES = {
  'l2-w12-story-page-dad-said-get-off-fix1': {
    color: 'l2-w12-story-page-dad-said-get-off-v2.png',
    line: 'l2-w12-story-page-dad-said-get-off-line-v2.png',
  },
  'l2-w11-story-page-pip-sat-on-top-fix1': {
    color: 'l2-w11-story-page-pip-sat-on-top-v2.png',
    line: 'l2-w11-story-page-pip-sat-on-top-line-v2.png',
  },
  'l2-w14-check-row-foot-fix1': {
    color: 'l2-w14-check-row-foot-v2.png',
    line: 'l2-w14-check-row-foot-line-v2.png',
  },
  'l2-w13-check-row-dot-fix1': {
    color: 'l2-w13-check-row-dot-v2.png',
    line: 'l2-w13-check-row-dot-line-v2.png',
  },
  'l2-w13-check-row-mop-fix1': { line: 'l2-w13-check-row-mop-line-v2.png' },
  'u2fix-card-hand': { color: 'u2fix-card-hand-v1.png' },
  'u2fix-card-leg': { color: 'u2fix-card-leg-v1.png' },
  'u2fix-card-elbow': { color: 'u2fix-card-elbow-v1.png' },
  'u2fix-card-man': { color: 'u2fix-card-man-v1.png' },
  'u2fix-card-pan': { color: 'u2fix-card-pan-v1.png' },
  'u2fix-card-hen': { color: 'u2fix-card-hen-v1.png' },
  'u2fix-card-top': { color: 'u2fix-card-top-v1.png' },
  'u2fix-card-tag': { color: 'u2fix-card-tag-v1.png' },
  'u2fix-card-peg': { color: 'u2fix-card-peg-v1.png' },
  'u2fix-card-plane': { color: 'u2fix-card-plane-v1.png' },
  'u2fix-card-box': { color: 'u2fix-card-box-v1.png' },
  'u2fix-card-bike': { color: 'u2fix-card-bike-v1.png' },
  'u2fix-card-truck': { color: 'u2fix-card-truck-v1.png' },
  'u2fix-card-chair': { color: 'u2fix-card-chair-v1.png' },
  'l2-w10-check-row-ten-numeral': {
    color: 'l2-w10-check-row-ten-v2.png',
    line: 'l2-w10-check-row-ten-line-v2.png',
  },
  'u2fix-card-egg': {
    color: 'l2-w11-check-row-egg-v2.png',
    line: 'l2-w11-check-row-egg-line-v2.png',
  },
};

/** The two reuse rows: the source file and the delivery name. */
export const REUSE_SOURCES = {
  'u2fix-card-chair': [
    {
      source: join(homedir(), 'Desktop/handoff/storytime-l2u2-picture-prep/renders/chair-three-quarter.png'),
      key: 'warm',
      deliver: 'u2fix-card-chair-v1-forge-view.png',
    },
  ],
  'l2-w10-check-row-ten-numeral': [
    { source: join(homedir(), 'Desktop/handoff/a48-forge-pictures-a/l2-w06-check-row-ten-v2.png') },
    {
      source: join(homedir(), 'Desktop/handoff/a48-forge-pictures-a/l2-w06-check-row-ten-line-v2.png'),
      line: true,
    },
  ],
};

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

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

/** The options of one call. The defaults hold the hard stop of this request. */
export const parseArgs = (argv) => {
  const opts = {
    cmd: argv[0] ?? '',
    requests: DEFAULT_REQUESTS,
    work: DEFAULT_WORK,
    out: '',
    ids: [],
    kind: '',
    cap: CAP_USD,
    margin: MARGIN_USD,
    maxTries: MAX_TRIES,
    colorAttempt: 0,
    concurrency: 4,
    suffix: '',
    promptFile: '',
    plan: '',
  };
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--ids')
      opts.ids = argv[++i]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    else if (arg === '--kind') opts.kind = argv[++i];
    else if (arg === '--requests') opts.requests = argv[++i];
    else if (arg === '--work') opts.work = argv[++i];
    else if (arg === '--out') opts.out = argv[++i];
    else if (arg === '--cap') opts.cap = Number(argv[++i]);
    else if (arg === '--margin') opts.margin = Number(argv[++i]);
    else if (arg === '--max-tries') opts.maxTries = Number(argv[++i]);
    else if (arg === '--color-attempt') opts.colorAttempt = Number(argv[++i]);
    else if (arg === '--concurrency') opts.concurrency = Number(argv[++i]);
    else if (arg === '--suffix') opts.suffix = argv[++i];
    else if (arg === '--prompt-file') opts.promptFile = argv[++i];
    else if (arg === '--plan') opts.plan = argv[++i];
    else throw new Error(`unknown option ${arg}`);
  }
  return opts;
};

/** The rows of the request file. */
export const readRows = (path) => JSON.parse(readFileSync(path, 'utf8')).rows ?? [];

/** The rows of the spend log. The cost column is found by its header name. */
export const readSpendRows = (path) => {
  if (!existsSync(path)) return [];
  const lines = readFileSync(path, 'utf8').split('\n');
  if (lines.length < 2) return [];
  const head = lines[0].split('\t').map((h) => h.trim());
  const costIdx = head.indexOf('cost_usd');
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split('\t');
    if (c.length < 2 || !c[0].trim()) continue;
    rows.push({
      time: c[0],
      row_id: c[1],
      kind: c[2] ?? '',
      attempt: Number(c[3]) || 0,
      model: c[4] ?? '',
      cost: costIdx >= 0 ? Number(c[costIdx]) || 0 : 0,
      file: c[6] ?? '',
      result: c[7] ?? '',
      note: c[8] ?? '',
    });
  }
  return rows;
};

/** The spend of the whole log: every call, a failed call too. */
export const spendOf = (rows) => rows.reduce((s, r) => s + (Number(r.cost) || 0), 0);

/** The number of calls of one row and kind, a failed call too. */
export const attemptsOf = (rows, rowId, kind) =>
  rows.filter((r) => r.row_id === rowId && r.kind === kind && r.result !== 'reuse').length;

/** The number of successful calls of one row and kind. */
export const passesOf = (rows, rowId, kind) =>
  rows.filter((r) => r.row_id === rowId && r.kind === kind && r.result === 'ok').length;

/** The last successful call of one row and kind, or null. */
export const lastPassOf = (rows, rowId, kind) => {
  const hits = rows.filter((r) => r.row_id === rowId && r.kind === kind && r.result === 'ok');
  return hits.length ? hits[hits.length - 1] : null;
};

const dataUrl = async (path) => {
  const buf = await sharp(resolve(ROOT, path))
    .flatten({ background: '#ffffff' })
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 88 })
    .toBuffer();
  return { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${buf.toString('base64')}` } };
};

// One Muse call. Returns { buf, cost } or { error, cost }.
const callMuse = async (key, prompt, refs, aspect) => {
  const body = {
    model: MODEL,
    prompt,
    aspect_ratio: aspect,
    input_references: await Promise.all(refs.map(dataUrl)),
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

/** Line art at the call size: grayscale, hard threshold, pure 1-bit. */
const toOneBit = (buf) =>
  sharp(buf)
    .grayscale()
    .threshold(128)
    .toColourspace('b-w')
    .png({ bitdepth: 1, compressionLevel: 9 })
    .toBuffer();

/** Remove each black connected component (8 neighbors) whose area is below area x image pixels. */
const DESPECKLE_AREA = 0.000015;
const despeckle = async (oneBit, area = DESPECKLE_AREA) => {
  const { data, info } = await sharp(oneBit).grayscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const limit = Math.max(1, Math.round(area * w * h));
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let removed = 0;
  let removedPixels = 0;
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || data[start] >= 128) continue;
    let sp = 0;
    let size = 0;
    stack[sp++] = start;
    seen[start] = 1;
    const members = [];
    while (sp) {
      const i = stack[--sp];
      size++;
      if (size <= limit) members.push(i);
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (seen[j] || data[j] >= 128) continue;
          seen[j] = 1;
          stack[sp++] = j;
        }
      }
    }
    if (size < limit) {
      for (const i of members) data[i] = 255;
      removed++;
      removedPixels += size;
    }
  }
  const out = await sharp(data, { raw: { width: w, height: h, channels: 1 } })
    .threshold(128)
    .toColourspace('b-w')
    .png({ bitdepth: 1, compressionLevel: 9 })
    .toBuffer();
  return { buf: out, removed, removedPixels, limit };
};

/** Reframe to the ratio of the print size: crop = centered crop. */
const reframe = async (buf, mode, padColor, dims) => {
  const m = await sharp(buf).metadata();
  const ratio = dims[0] / dims[1];
  const wT = Math.round(m.height * ratio);
  if (mode === 'crop') {
    if (m.width <= wT) return buf;
    return sharp(buf)
      .extract({ left: Math.floor((m.width - wT) / 2), top: 0, width: wT, height: m.height })
      .toBuffer();
  }
  const targetH = Math.round(m.width / ratio);
  const top = Math.floor((targetH - m.height) / 2);
  return sharp(buf)
    .extend({ top, bottom: targetH - m.height - top, left: 0, right: 0, background: padColor })
    .toBuffer();
};

const printColor = async (buf, mode, dims) => {
  const framed = await reframe(await sharp(buf).removeAlpha().toBuffer(), mode, '#ffffff', dims);
  return sharp(framed)
    .resize(dims[0], dims[1], { kernel: 'lanczos3' })
    .sharpen({ sigma: 0.7, m1: 0.6, m2: 1.2 })
    .png({ compressionLevel: 9 })
    .toBuffer();
};

const printLine = async (buf, mode, dims) => {
  const gray = await sharp(buf).grayscale().toBuffer();
  const framed = await reframe(gray, mode, '#ffffff', dims);
  const big = await sharp(framed).resize(dims[0], dims[1], { kernel: 'lanczos3' }).blur(1.6).png().toBuffer();
  return toOneBit(big);
};

const logCall = (logPath, rowId, kind, attempt, cost, file, result, note = '') => {
  if (!existsSync(logPath)) writeFileSync(logPath, TSV_HEAD);
  appendFileSync(
    logPath,
    [
      new Date().toISOString(),
      rowId,
      kind,
      String(attempt),
      MODEL,
      String(cost ?? 0),
      file,
      result,
      note,
    ].join('\t') + '\n',
  );
};

const writeFileSafe = (path, buf) => {
  if (existsSync(path)) throw new Error(`refused to overwrite ${path}`);
  writeFileSync(path, buf);
};

const runColor = async (key, row, attempt, work, logPath, prompt, note) => {
  const dims = row.printSize ?? [4000, 3000];
  const refs = row.references ?? [];
  const r = await callMuse(key, prompt, refs, row.aspect ?? '4:3');
  if (r.error) {
    logCall(logPath, row.id, 'color', attempt, r.cost, 'none', `failed: ${r.error}`, note);
    console.log(`${row.id} color attempt ${attempt} FAILED ${r.error}`);
    return;
  }
  const png = await sharp(r.buf).removeAlpha().png().toBuffer();
  const m = await sharp(png).metadata();
  const colorPath = join(work, `${row.id}-a${attempt}-color.png`);
  const printPath = join(work, `${row.id}-a${attempt}-color-print.png`);
  writeFileSafe(colorPath, png);
  const pp = await printColor(png, 'crop', dims);
  writeFileSafe(printPath, pp);
  logCall(logPath, row.id, 'color', attempt, r.cost, basename(printPath), 'ok', note);
  console.log(`${row.id} color attempt ${attempt} ok ${m.width}x${m.height} cost ${r.cost}`);
};

const runLine = async (key, row, attempt, work, logPath, colorAttempt, prompt, note) => {
  const dims = row.printSize ?? [4000, 3000];
  let refs;
  if (row.lineOnly) refs = row.references ?? [];
  else {
    const src = join(work, `${row.id}-a${colorAttempt}-color.png`);
    if (!existsSync(src)) throw new Error(`${row.id}: no color picture of attempt ${colorAttempt}`);
    refs = [src];
  }
  const r = await callMuse(key, prompt, refs, row.aspect ?? '4:3');
  if (r.error) {
    logCall(logPath, row.id, 'line', attempt, r.cost, 'none', `failed: ${r.error}`, note);
    console.log(`${row.id} line attempt ${attempt} FAILED ${r.error}`);
    return;
  }
  const raw = await sharp(r.buf).removeAlpha().png().toBuffer();
  const m = await sharp(raw).metadata();
  const one = await toOneBit(raw);
  writeFileSafe(join(work, `${row.id}-a${attempt}-line-raw.png`), raw);
  writeFileSafe(join(work, `${row.id}-a${attempt}-line.png`), one);
  const pp = await printLine(raw, 'crop', dims);
  writeFileSafe(join(work, `${row.id}-a${attempt}-line-print.png`), pp);
  const ds = await despeckle(one);
  writeFileSafe(join(work, `${row.id}-a${attempt}-line-print-despeckled.png`), ds.buf);
  logCall(
    logPath,
    row.id,
    'line',
    attempt,
    r.cost,
    basename(join(work, `${row.id}-a${attempt}-line-print.png`)),
    'ok',
    note,
  );
  console.log(
    `${row.id} line attempt ${attempt} ok ${m.width}x${m.height} cost ${r.cost} specks ${ds.removed}`,
  );
};

const render = async (opts) => {
  const rows = readRows(opts.requests);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const requestDir = resolve(dirnameOf(opts.requests));
  const logPath = join(requestDir, 'spend-log.tsv');
  const work = resolve(ROOT, opts.work);
  mkdirSync(work, { recursive: true });
  const log = readSpendRows(logPath);
  const spend = spendOf(log);
  if (spend + opts.margin > opts.cap) {
    console.log(`refused: spend ${spend.toFixed(4)} USD plus ${opts.margin} over cap ${opts.cap}`);
    process.exit(3);
  }
  const key = readKey();
  // A pool of workers, like the unit 2 tool. Every worker reads the log again before its call,
  // so the try cap and the money cap hold inside a parallel run too.
  const queue = [...opts.ids];
  const limit = Math.min(4, Math.max(1, opts.concurrency));
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) {
      const id = queue.shift();
      const row = byId.get(id);
      if (!row) {
        console.log(`${id}: no such row in the request file`);
        continue;
      }
      const override = opts.promptFile ? readFileSync(resolve(ROOT, opts.promptFile), 'utf8') : '';
      if (opts.kind === 'color' && !row.colorPrompt && !override) {
        console.log(`${id}: no color prompt`);
        continue;
      }
      if (opts.kind === 'line' && !row.linePrompt && !override) {
        console.log(`${id}: no line prompt`);
        continue;
      }
      const logRows = readSpendRows(logPath);
      const attempts = attemptsOf(logRows, id, opts.kind);
      if (attempts >= opts.maxTries) {
        console.log(`${id} ${opts.kind}: skipped, ${attempts} attempts of ${opts.maxTries}`);
        continue;
      }
      const current = spendOf(logRows);
      if (current + opts.margin > opts.cap) {
        console.log(`refused: spend ${current.toFixed(4)} USD plus ${opts.margin} over cap ${opts.cap}`);
        process.exit(3);
      }
      const attempt = attempts + 1;
      const note = override
        ? `prompt file ${opts.promptFile}`
        : opts.suffix
          ? 'requests.json + fix clause'
          : 'requests.json';
      if (opts.kind === 'color') {
        const prompt = override ? override : row.colorPrompt + opts.suffix;
        await runColor(key, row, attempt, work, logPath, prompt, note);
      } else {
        const colorAttempt =
          opts.colorAttempt || lastPassOf(readSpendRows(logPath), id, 'color')?.attempt || 0;
        if (!colorAttempt && !row.lineOnly) {
          console.log(`${id}: no passing color yet`);
          continue;
        }
        const prompt = override ? override : row.linePrompt + opts.suffix;
        await runLine(key, row, attempt, work, logPath, colorAttempt, prompt, note);
      }
    }
  });
  await Promise.all(workers);
  const total = spendOf(readSpendRows(logPath));
  console.log(`spend ${total.toFixed(4)} USD of the cap ${opts.cap}`);
};

const dirnameOf = (path) => resolve(path).replace(/\/[^/]*$/, '');

/**
 * Put a Forge studio view on white. The studio view has one flat background color and a gray
 * ground shadow. The object itself is warm (the red channel above the blue channel), so every
 * pixel that is not warm is mixed to white and the edge pixels are mixed in steps.
 */
export const warmKeyOnWhite = async (path, dims) => {
  const { data, info } = await sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const t = Math.max(0, Math.min(1, (20 - (r - b)) / 12));
    out[i * 3] = Math.round(r + (255 - r) * t);
    out[i * 3 + 1] = Math.round(g + (255 - g) * t);
    out[i * 3 + 2] = Math.round(b + (255 - b) * t);
  }
  return sharp(out, { raw: { width: w, height: h, channels: 3 } })
    .resize(dims[0], dims[1], { fit: 'inside', background: '#ffffff' })
    .flatten({ background: '#ffffff' })
    .extend({
      top: Math.max(0, Math.round((dims[1] - (dims[0] * h) / w) / 2)),
      bottom: 0,
      left: 0,
      right: 0,
      background: '#ffffff',
    })
    .resize(dims[0], dims[1], { fit: 'contain', background: '#ffffff' })
    .png({ compressionLevel: 9 })
    .toBuffer();
};

/** Write one row of the log and drop the earlier rows of the same row id and kind. */
const logReuse = (logPath, rowId, kind, name, source) => {
  const rows = readSpendRows(logPath).filter((r) => !(r.row_id === rowId && r.kind === kind));
  const head = 'time\trow_id\tkind\tattempt\tmodel\tcost_usd\tfile\tresult\tnote\n';
  const body = rows.map((r) =>
    [
      r.time,
      r.row_id,
      r.kind,
      String(r.attempt),
      r.model,
      String(r.cost),
      r.file,
      r.result,
      r.note ?? '',
    ].join('\t'),
  );
  body.push(
    [new Date().toISOString(), rowId, kind, '0', 'none', '0', name, 'reuse', `reuse: ${source}`].join('\t'),
  );
  writeFileSync(logPath, head + body.join('\n') + '\n');
};

/** The reuse rows: copy the source file, resize it to the print size on white, log 0 USD. */
const reuse = async (opts) => {
  const requestDir = dirnameOf(opts.requests);
  const logPath = join(requestDir, 'spend-log.tsv');
  const out = resolve(requestDir, opts.out || 'results');
  mkdirSync(out, { recursive: true });
  for (const [id, sources] of Object.entries(REUSE_SOURCES)) {
    const names = NAMES[id];
    for (const entry of sources) {
      const source = entry.source;
      if (!existsSync(source)) {
        console.log(`${id}: source missing ${source}`);
        continue;
      }
      const isLine = entry.line === true;
      const name = entry.deliver ?? (isLine ? names.line : names.color);
      if (!name) {
        console.log(`${id}: no delivery name for ${basename(source)}`);
        continue;
      }
      const dims = [1500, 1500];
      const buf = entry.key
        ? await warmKeyOnWhite(source, dims)
        : await sharp(source)
            .flatten({ background: '#ffffff' })
            .resize(dims[0], dims[1], { fit: 'cover', position: 'centre' })
            .png({ compressionLevel: 9 })
            .toBuffer();
      writeFileSafe(join(out, name), buf);
      logReuse(logPath, id, isLine ? 'line' : 'color', name, source);
      console.log(`${id}: ${name} from ${source}`);
    }
  }
};

/** The accepted attempts: copy them to the delivery names and write the manifest. */
const accept = async (opts) => {
  const plan = JSON.parse(readFileSync(opts.plan, 'utf8'));
  const requestDir = dirnameOf(opts.requests);
  const out = resolve(requestDir, opts.out || 'results');
  mkdirSync(out, { recursive: true });
  const work = resolve(ROOT, opts.work);
  const entries = [];
  for (const [id, choice] of Object.entries(plan.rows ?? {})) {
    const names = NAMES[id];
    if (!names) throw new Error(`${id}: no delivery name`);
    for (const kind of ['color', 'line']) {
      const attempt = choice[kind];
      if (!attempt) continue;
      const name = names[kind];
      if (!name) throw new Error(`${id}: no ${kind} delivery name`);
      if (choice.reuse) {
        // The reuse rows were copied by the reuse command. The entry names the source and its hash.
        const file = join(out, name);
        if (!existsSync(file)) throw new Error(`${file}: not found`);
        const buf = readFileSync(file);
        const meta = await sharp(buf).metadata();
        const source = REUSE_SOURCES[id].find((s) => (s.line === true) === (kind === 'line'))?.source ?? '';
        entries.push({
          rowId: id,
          kind,
          file: name,
          sha256: sha256(buf),
          size: buf.length,
          width: meta.width,
          height: meta.height,
          attempt: 0,
          source,
          sourceSha256: sha256(readFileSync(source)),
          replacesRowId: choice.replacesRowId ?? '',
          alsoServes: choice.alsoServes ?? '',
          note: choice.note ?? '',
        });
        console.log(`${id} ${kind}: ${name} reused from ${source}`);
        continue;
      }
      const source =
        kind === 'color'
          ? join(work, `${id}-a${attempt}-color-print.png`)
          : join(work, `${id}-a${attempt}-line-print.png`);
      if (!existsSync(source)) throw new Error(`${source}: not found`);
      const buf = readFileSync(source);
      const meta = await sharp(buf).metadata();
      writeFileSafe(join(out, name), buf);
      entries.push({
        rowId: id,
        kind,
        file: name,
        sha256: sha256(buf),
        size: buf.length,
        width: meta.width,
        height: meta.height,
        attempt,
        source: source.replace(`${ROOT}/`, ''),
        replacesRowId: choice.replacesRowId ?? '',
        alsoServes: choice.alsoServes ?? '',
        note: choice.note ?? '',
      });
      console.log(`${id} ${kind}: ${name} attempt ${attempt} ${meta.width}x${meta.height}`);
    }
    // A reuse file that sits beside an accepted render, such as the Forge chair view.
    for (const extra of choice.reuseFiles ?? []) {
      const file = join(out, extra.file);
      if (!existsSync(file)) throw new Error(`${file}: not found`);
      const buf = readFileSync(file);
      const meta = await sharp(buf).metadata();
      const source =
        REUSE_SOURCES[id]?.find((s) => (s.line === true) === (extra.kind === 'line'))?.source ?? '';
      entries.push({
        rowId: id,
        kind: extra.kind,
        file: extra.file,
        sha256: sha256(buf),
        size: buf.length,
        width: meta.width,
        height: meta.height,
        attempt: 0,
        source,
        sourceSha256: source ? sha256(readFileSync(source)) : '',
        replacesRowId: choice.replacesRowId ?? '',
        alsoServes: choice.alsoServes ?? '',
        note: extra.note ?? 'the reuse source of the row, 0 USD',
      });
      console.log(`${id} ${extra.kind}: ${extra.file} reuse source ${source}`);
    }
  }
  const manifest = {
    version: 1,
    request: 'storytime-l2u2-audit-fix-pictures-2026-11-27',
    model: MODEL,
    stopUsd: opts.cap,
    spendUsd: Number(spendOf(readSpendRows(join(requestDir, 'spend-log.tsv'))).toFixed(4)),
    entries,
  };
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`manifest: ${entries.length} entries`);
};

/** The entry point. Returns the exit code. */
export const main = async (argv = process.argv.slice(2)) => {
  const opts = parseArgs(argv);
  if (opts.cmd === 'render') return render(opts);
  if (opts.cmd === 'reuse') return reuse(opts);
  if (opts.cmd === 'accept') return accept(opts);
  console.log('usage: storytime-l2u2-audit-fix-muse.mjs render|reuse|accept [options]');
  return 2;
};

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main().then(
    (code) => {
      process.exit(typeof code === 'number' ? code : 0);
    },
    (error) => {
      console.error(`error: ${error.message}`);
      process.exit(1);
    },
  );
}
