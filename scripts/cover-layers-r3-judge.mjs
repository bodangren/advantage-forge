#!/usr/bin/env node
// Run the independent look judge for one r3 cover result.
//
//   node scripts/cover-layers-r3-judge.mjs "Quest 5" [--attempt N]
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const R3 = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-r3-2026-11-29';
const R2 = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28';
const WORK = resolve(ROOT, 'out/primary-covers/headroom-r3');
const LOG = join(R3, 'spend-log.tsv');
const CAP = 1.0;
const MODELS = ['nvidia/nemotron-3.5-super-vl', 'google/gemini-3-flash-preview'];

const readKey = () => {
  const text = readFileSync(join(homedir(), 'Desktop/Workbooks/dashboard/.env.local'), 'utf8');
  let key = '';
  for (const line of text.split('\n')) {
    const i = line.indexOf('=');
    if (i < 0) continue;
    const name = line.slice(0, i).trim();
    if (name === 'OPENROUTER_API_KEY' || name === 'OPERNROUTER_API_KEY') {
      key = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    }
  }
  if (!key) throw new Error('no key in the Workbooks env file');
  return key;
};

const ensureLog = () => {
  if (!existsSync(LOG)) writeFileSync(LOG, readFileSync(join(R2, 'spend-log.tsv'), 'utf8'));
};

const spend = () => {
  ensureLog();
  const lines = readFileSync(LOG, 'utf8').split('\n').filter((line) => line.trim());
  const header = lines[0].split('\t');
  const index = header.indexOf('cost_usd');
  return lines.slice(1).reduce((sum, line) => sum + (Number(line.split('\t')[index]) || 0), 0);
};

const logCall = (row, model, attempt, cost, file, result, note) => {
  appendFileSync(
    LOG,
    [
      new Date().toISOString(),
      row.id,
      'judge',
      String(attempt),
      model,
      String(cost ?? 0),
      file,
      result,
      note,
    ].join('\t') + '\n',
  );
};

const dataUrl = async (path, max = 1600) => {
  const buf = await sharp(resolve(path))
    .flatten({ background: '#ffffff' })
    .resize(max, max, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer();
  return { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${buf.toString('base64')}` } };
};

const parseJson = (text) => {
  const clean = text.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('judge returned no JSON object');
  return JSON.parse(clean.slice(start, end + 1));
};

const prompt =
  'You are an independent look judge for a children\'s book cover repair. ' +
  'Image 1 is the final wide cover. Image 2 is a 1:1 fox crop. Image 3 is the matte-edge proof. ' +
  'Image 4 is the r3 source. Image 5 is the clean background plate. ' +
  'Image 6 is the final left band crop. Image 7 is the final right band crop. ' +
  'Check the fox edge for a black matte, halo, fringe, stair steps, or cut ear. ' +
  'Check that the final picture keeps the same scene and painted style as the source. ' +
  'Check that no second animal appears. Check that no new object appears. ' +
  'The boy, girl, and fox must each appear once. Judge the final band crops in images 6 and 7. ' +
  'The outer bands must be new scenery, not a mirror, reflection, blur, or repeated rows. ' +
  'Return only one JSON object with this shape: ' +
  '{"matte_edge":"pass or fail","matte_note":"short note","same_scene":"pass or fail",' +
  '"no_second_animal":"pass or fail","no_new_objects":"pass or fail","verdict":"pass or fail","note":"short note"}. ' +
  'Use pass only when every check passes.';

const main = async () => {
  const args = process.argv.slice(2);
  const book = args[0];
  const attemptIndex = args.indexOf('--attempt');
  const attempt = attemptIndex > 0 ? Number(args[attemptIndex + 1]) : 1;
  if (!book) throw new Error('usage: cover-layers-r3-judge.mjs <book> [--attempt N]');
  const repair = JSON.parse(readFileSync(join(R2, 'requests.json'), 'utf8'));
  const row = repair.rows.find((item) => item.book === book);
  if (!row) throw new Error(`no row for ${book}`);
  const dir = join(WORK, row.id);
  const result = join(dir, `cover-wide-${book.replace(' ', '-')}-r5-1920x1280.png`);
  const fox = join(dir, 'proof', `${row.id}-fox-1x1.png`);
  const matte = join(dir, 'proof', `${row.id}-matte-edge.png`);
  const source = join(R3, 'references', `PA-${book.replace(' ', '-')}-wide-r3.png`);
  const plate = join(dir, `${row.id}-plate-a1.png`);
  const leftBand = join(dir, 'proof', `${row.id}-left-band-1x1.png`);
  const rightBand = join(dir, 'proof', `${row.id}-right-band-1x1.png`);
  const images = await Promise.all([
    dataUrl(result, 1280),
    dataUrl(fox, 900),
    dataUrl(matte, 900),
    dataUrl(source, 1280),
    dataUrl(plate, 1280),
    existsSync(leftBand) ? dataUrl(leftBand, 900) : null,
    existsSync(rightBand) ? dataUrl(rightBand, 900) : null,
  ]);
  const contentImages = images.filter(Boolean);
  let lastError = '';
  for (const model of MODELS) {
    if (spend() + 0.01 > CAP) {
      console.log(`STOP: judge call would pass ${CAP.toFixed(2)} USD`);
      return 3;
    }
    let res;
    let text;
    try {
      res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${readKey()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, ...contentImages] }],
          temperature: 0,
          max_tokens: 1200,
        }),
        signal: AbortSignal.timeout(180000),
      });
      text = await res.text();
    } catch (error) {
      lastError = error.message;
      logCall(row, model, attempt, 0, result, `failed: ${error.cause?.code ?? error.name}`, 'independent look judge');
      continue;
    }
    if (!res.ok) {
      lastError = `HTTP ${res.status}`;
      logCall(row, model, attempt, 0, result, `failed: ${lastError}`, 'independent look judge');
      continue;
    }
    const json = JSON.parse(text);
    const cost = json.usage?.cost ?? 0;
    const content = json.choices?.[0]?.message?.content;
    const raw = Array.isArray(content)
      ? content.map((part) => part.text ?? '').join('\n')
      : typeof content === 'string'
        ? content
        : JSON.stringify(content ?? '');
    let parsed;
    try {
      parsed = parseJson(raw);
    } catch (error) {
      lastError = error.message;
      logCall(row, model, attempt, cost, result, 'failed: invalid judge JSON', 'independent look judge');
      continue;
    }
    const record = { book, attempt, model, cost, raw, parsed };
    writeFileSync(join(dir, `look-judge-a${attempt}.json`), JSON.stringify(record, null, 2) + '\n');
    logCall(row, model, attempt, cost, result, parsed.verdict ?? 'fail', 'independent look judge');
    console.log(`${row.id}: judge ${model} verdict ${parsed.verdict}, cost ${cost} USD`);
    return 0;
  }
  console.log(`${row.id}: all judge models failed: ${lastError}`);
  return 1;
};

main().then(
  (code) => process.exit(typeof code === 'number' ? code : 0),
  (error) => {
    console.error(`error: ${error.message}`);
    process.exit(1);
  },
);
