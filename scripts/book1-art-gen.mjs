#!/usr/bin/env node
// Book 1 art generator for OpenRouter image models.
//
//   node scripts/book1-art-gen.mjs --requests <requests.json> --model <id> [--aspect 16:9]
//        [--refs <folder>] [--out <folder>] [--ids <id,id>] [--max-tries <n>] [--cap <usd>]
//        [--margin <usd>] [--size 2048x1152] [--resolution 2K] [--quality high] [--seed <n>]
//        [--suffix <text>] [--dry-run]
//
// Calls https://openrouter.ai/api/v1/images with the request shape of the model family:
//   muse     (meta/muse-image)            aspect_ratio, output_format, input_references
//   seedream (bytedance-seed/seedream-*)  resolution, aspect_ratio, seed, output_format
//   gemini   (google/gemini-*)            resolution, aspect_ratio
//   openai   (openai/gpt-image-*)         aspect_ratio or size, quality, output_format
// A model that rejects a parameter returns HTTP 400 and the script exits with that message.
// Every paid call is logged in <out>/costs.tsv with the model id.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const URL_API = 'https://openrouter.ai/api/v1/images';
const URL_MODELS = 'https://openrouter.ai/api/v1/images/models';
const KEY_FILE = 'Desktop/Workbooks/dashboard/.env.local';
const TSV_HEAD =
  'time\tmodel\tprompt_id\tattempt\tcost_usd\tresult_file\tresult\tsize\treferences\tprompt_note\tseconds\n';
const DEFAULT_MODEL = 'meta/muse-image';
const DEFAULT_CAP = 0.4;
const DEFAULT_MARGIN = 0.01;
const DEFAULT_MAX_TRIES = 2;
const CALL_TIMEOUT_MS = 600000;

export const readKey = () => {
  const text = readFileSync(join(homedir(), KEY_FILE), 'utf8');
  let key = '';
  for (const line of text.split('\n')) {
    const i = line.indexOf('=');
    if (i < 0) continue;
    const name = line.slice(0, i).trim();
    if (name === 'OPENROUTER_API_KEY' || name === 'OPERNROUTER_API_KEY') {
      key = line
        .slice(i + 1)
        .trim()
        .replace(/^["']|["']$/g, '');
    }
  }
  if (!key) throw new Error(`no key in ${KEY_FILE}`);
  return key;
};

export const dataUrl = async (path) => {
  const buf = await sharp(resolve(path))
    .flatten({ background: '#ffffff' })
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 88 })
    .toBuffer();
  return { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${buf.toString('base64')}` } };
};

/** Returns the family name of a model id. */
export const familyOf = (model) => {
  if (model === 'meta/muse-image') return 'muse';
  if (model.startsWith('bytedance-seed/seedream')) return 'seedream';
  if (model.startsWith('google/gemini')) return 'gemini';
  if (model.startsWith('black-forest-labs/flux-3')) return 'flux3';
  if (model.startsWith('openai/gpt-image')) return 'openai';
  throw new Error(`unknown model family for ${model}: add an adapter in scripts/book1-art-gen.mjs`);
};

/**
 * Builds the request body for one model family.
 * Unsupported options are passed through so that the provider error stays visible.
 */
export const buildBody = (family, model, prompt, refs, opts) => {
  const body = { model, prompt };
  if (opts.aspect && opts.aspect !== 'auto') body.aspect_ratio = opts.aspect;
  if (refs.length) body.input_references = refs;
  if (opts.size) body.size = opts.size;
  if (family === 'muse') {
    body.output_format = 'png';
  } else if (family === 'seedream') {
    if (opts.resolution) body.resolution = opts.resolution;
    if (opts.seed !== '') body.seed = Number(opts.seed);
    body.output_format = 'png';
    body.background = 'opaque';
  } else if (family === 'gemini') {
    if (opts.resolution) body.resolution = opts.resolution;
    body.background = 'opaque';
  } else if (family === 'flux3') {
    if (opts.resolution) body.resolution = opts.resolution;
    if (opts.quality) body.quality = opts.quality;
    body.output_format = 'png';
  } else if (family === 'openai') {
    if (opts.quality) body.quality = opts.quality;
    body.output_format = 'png';
    body.background = 'opaque';
  }
  return body;
};

export const callModel = async (key, body) => {
  let res;
  let text;
  const t0 = Date.now();
  try {
    res = await fetch(URL_API, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
    text = await res.text();
  } catch (e) {
    return { error: `network error: ${e.cause?.code ?? e.name}`, cost: 0, seconds: (Date.now() - t0) / 1000 };
  }
  const seconds = (Date.now() - t0) / 1000;
  if (!res.ok) {
    let msg = text.slice(0, 400);
    try {
      const j = JSON.parse(text);
      msg = j.error?.message ? JSON.stringify(j.error) : msg;
    } catch {}
    return { error: `HTTP ${res.status}: ${msg}`, cost: 0, seconds };
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return { error: `bad JSON response: ${text.slice(0, 200)}`, cost: 0, seconds };
  }
  const cost = json.usage?.cost ?? 0;
  const item = (json.data ?? [])[0];
  if (json.error || !item) return { error: `no image: ${text.slice(0, 300)}`, cost, seconds };
  if (item.b64_json) return { buf: Buffer.from(item.b64_json, 'base64'), cost, seconds };
  if (item.url) {
    const r = await fetch(item.url);
    if (!r.ok) return { error: `download HTTP ${r.status}`, cost, seconds };
    return { buf: Buffer.from(await r.arrayBuffer()), cost, seconds };
  }
  return { error: `no image data: ${text.slice(0, 300)}`, cost, seconds };
};

export const readRows = (file) => {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() && !line.startsWith('time\t'))
    .map((line) => {
      const c = line.split('\t');
      return {
        time: c[0] ?? '',
        model: c[1] ?? '',
        prompt_id: c[2] ?? '',
        attempt: Number(c[3]) || 0,
        cost: Number(c[4]) || 0,
        result_file: c[5] ?? '',
        result: c[6] ?? '',
        size: c[7] ?? '',
        seconds: Number(c[10]) || 0,
      };
    });
};

export const spendOf = (rows) => rows.reduce((s, r) => s + (Number(r.cost) || 0), 0);
export const attemptOf = (rows, id) => rows.filter((r) => r.prompt_id === id).length + 1;
export const fileNameFor = (request, attempt) =>
  attempt === 1 ? request.output_file : request.output_file.replace(/\.png$/, `-try${attempt}.png`);

export const parseArgs = (argv) => {
  const options = {
    requests: '',
    model: DEFAULT_MODEL,
    aspect: '',
    refs: '',
    out: '',
    ids: [],
    maxTries: DEFAULT_MAX_TRIES,
    cap: DEFAULT_CAP,
    margin: DEFAULT_MARGIN,
    size: '',
    resolution: '',
    quality: '',
    seed: '',
    suffix: '',
    dryRun: false,
  };
  const takes = new Set([
    '--requests',
    '--model',
    '--aspect',
    '--refs',
    '--out',
    '--ids',
    '--max-tries',
    '--cap',
    '--margin',
    '--size',
    '--resolution',
    '--quality',
    '--seed',
    '--suffix',
  ]);
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    if (!takes.has(key)) throw new Error(`unknown option ${key}`);
    const value = argv[i + 1] ?? '';
    i += 1;
    if (key === '--requests') options.requests = value;
    else if (key === '--model') options.model = value;
    else if (key === '--aspect') options.aspect = value;
    else if (key === '--refs') options.refs = value;
    else if (key === '--out') options.out = value;
    else if (key === '--ids') options.ids = value.split(',').map((s) => s.trim()).filter(Boolean);
    else if (key === '--max-tries') options.maxTries = Number(value) || DEFAULT_MAX_TRIES;
    else if (key === '--cap') options.cap = Number(value) || DEFAULT_CAP;
    else if (key === '--margin') options.margin = Number(value) || DEFAULT_MARGIN;
    else if (key === '--size') options.size = value;
    else if (key === '--resolution') options.resolution = value;
    else if (key === '--quality') options.quality = value;
    else if (key === '--seed') options.seed = value;
    else if (key === '--suffix') options.suffix = value;
  }
  if (!options.out) options.out = `out/book1-art/${options.model.split('/')[1]}`;
  return options;
};

export const main = async (argv = process.argv.slice(2)) => {
  const options = parseArgs(argv);
  if (!options.requests) {
    console.error('error: the call needs --requests');
    return 2;
  }
  const family = familyOf(options.model);
  const requestsPath = resolve(ROOT, options.requests);
  const spec = JSON.parse(readFileSync(requestsPath, 'utf8'));
  const refsDir = resolve(ROOT, options.refs || dirname(requestsPath));
  const outDir = resolve(ROOT, options.out);
  mkdirSync(outDir, { recursive: true });
  const costFile = join(outDir, 'costs.tsv');
  if (!existsSync(costFile)) writeFileSync(costFile, TSV_HEAD);
  const list = (spec.requests ?? []).filter((r) => !options.ids.length || options.ids.includes(r.id));
  const key = options.dryRun ? '' : readKey();
  let written = 0;
  for (const request of list) {
    const rows = readRows(costFile);
    const attempt = attemptOf(rows, request.id);
    if (attempt > options.maxTries) {
      console.log(`${request.id}: ${attempt - 1} attempts already, skipped`);
      continue;
    }
    const spend = spendOf(rows);
    if (spend + options.margin > options.cap) {
      console.log(`stop: spend ${spend.toFixed(4)} USD plus margin over cap ${options.cap}`);
      break;
    }
    const aspect = request.aspect_ratio ?? options.aspect;
    const seed = options.seed !== '' && options.seed != null ? String(Number(options.seed) + attempt - 1) : '';
    const bodyOpts = { ...options, aspect, seed };
    if (options.dryRun) {
      const refs = request.references ?? [];
      const body = buildBody(family, options.model, request.prompt, refs, bodyOpts);
      console.log(`${request.id}: attempt ${attempt} of ${request.output_file} model ${options.model}`);
      console.log(JSON.stringify({ ...body, prompt: '<prompt>' }));
      continue;
    }
    const refs = [];
    for (const ref of request.references ?? []) {
      refs.push(await dataUrl(resolve(refsDir, ref.path)));
    }
    const prompt = options.suffix ? `${request.prompt} ${options.suffix}` : request.prompt;
    const body = buildBody(family, options.model, prompt, refs, bodyOpts);
    const result = await callModel(key, body);
    const refNames = (request.references ?? []).map((r) => r.path).join(';');
    if (result.error) {
      appendFileSync(
        costFile,
        [
          new Date().toISOString(),
          options.model,
          request.id,
          attempt,
          result.cost,
          'none',
          result.error,
          'none',
          refNames,
          'requests.json',
          result.seconds.toFixed(2),
        ].join('\t') + '\n',
      );
      console.log(`${request.id} attempt ${attempt} FAILED ${result.error}`);
      continue;
    }
    const png = await sharp(result.buf).removeAlpha().png().toBuffer();
    const meta = await sharp(png).metadata();
    const name = fileNameFor(request, attempt);
    writeFileSync(join(outDir, name), png);
    appendFileSync(
      costFile,
      [
        new Date().toISOString(),
        options.model,
        request.id,
        attempt,
        result.cost,
        name,
        'ok',
        `${meta.width}x${meta.height}`,
        refNames,
        'requests.json',
        result.seconds.toFixed(2),
      ].join('\t') + '\n',
    );
    written += 1;
    console.log(
      `${request.id} attempt ${attempt} ok ${meta.width}x${meta.height} cost ${result.cost} ${result.seconds.toFixed(1)}s -> ${name}`,
    );
  }
  const rows = readRows(costFile);
  console.log(`pictures written ${written}, spend ${spendOf(rows).toFixed(4)} USD of cap ${options.cap}`);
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
