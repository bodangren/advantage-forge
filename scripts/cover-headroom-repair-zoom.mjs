#!/usr/bin/env node
// The zoom-out edit calls of the repair request (2026-11-28).
//
//   node scripts/cover-headroom-repair-zoom.mjs all
//
// One call per book: the first approved picture of the book and the zoom-out prompt of the headroom
// request. The model paints the extended scene with the fox moved, so its bands hold real detail
// and its scar holds the ground of the scene. Every call goes into the spend log of the repair
// request.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const MODEL = 'qwen/qwen-image-2.1-turbo';
const URL_API = 'https://openrouter.ai/api/v1/images';
const HEADROOM = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-2026-11-28';
const REPAIR = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28';
const WORK = resolve(ROOT, 'out/primary-covers/headroom-r2');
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

const dataUrl = async (path) => {
  const buf = await sharp(resolve(path))
    .flatten({ background: '#ffffff' })
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 92 })
    .toBuffer();
  return { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${buf.toString('base64')}` } };
};

const callImage = async (key, prompt, references) => {
  const body = {
    model: MODEL,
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

const logCall = (logPath, picture, attempt, model, cost, file, result, note) => {
  if (!existsSync(logPath)) writeFileSync(logPath, TSV_HEAD);
  appendFileSync(
    logPath,
    [
      new Date().toISOString(),
      picture,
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

const main = async () => {
  const headroom = JSON.parse(readFileSync(`${HEADROOM}/requests.json`, 'utf8'));
  const repair = JSON.parse(readFileSync(`${REPAIR}/requests.json`, 'utf8'));
  const byBook = new Map(headroom.rows.map((r) => [r.book, r]));
  const logPath = `${REPAIR}/spend-log.tsv`;
  mkdirSync(WORK, { recursive: true });
  const key = readKey();
  for (const row of repair.rows) {
    const head = byBook.get(row.book);
    const approved = `${REPAIR}/references/PA-${row.book.replace(/ /g, '-')}-first-approved.png`;
    const name = `${row.id}-zoom-a1.png`;
    const out = join(WORK, name);
    if (existsSync(out)) {
      console.log(`${row.id}: the model output is there, skipped`);
      continue;
    }
    const r = await callImage(key, head.prompt, [approved]);
    if (r.error) {
      logCall(logPath, row.id, 1, MODEL, r.cost, 'none', `failed: ${r.error}`, 'repair zoom');
      console.log(`${row.id} zoom FAILED ${r.error}`);
      continue;
    }
    writeFileSync(out, r.buf);
    logCall(logPath, row.id, 1, MODEL, r.cost, name, 'ok', 'repair zoom');
    console.log(`${row.id} zoom ok cost ${r.cost} -> ${name}`);
  }
};

main().catch((error) => {
  console.error(`error: ${error.message}`);
  process.exit(1);
});
