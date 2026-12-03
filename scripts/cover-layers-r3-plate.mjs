#!/usr/bin/env node
// Generate one clean background plate for one r3 cover book.
//
//   node scripts/cover-layers-r3-plate.mjs "Quest 5" [--attempt 1]
//
// The two guides hold the same scene with the character areas removed.
// The approved picture supplies the scene and style reference.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const R3 = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-r3-2026-11-29';
const R2 = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28';
const WORK = resolve(ROOT, 'out/primary-covers/headroom-r3');
const LOG = join(R3, 'spend-log.tsv');
const MODEL = 'bytedance-seed/seedream-5-5';
const CAP = 1.0;
const RESERVE = 0.04;
const SCENES = {
  'Quest 5': 'a river gorge, waterfalls, forest cliffs, and a wooden rope bridge',
  'Quest 6.1': 'ancient stone ruins, a vine-covered archway, gears, and forest waterfalls',
  'Quest 6.2': 'an enchanted forest, a mossy stone arch, blue crystals, and a distant deer',
  'Adventure 7.1': 'a mountain overlook, a rocky cliff, climbing ropes, and a waterfall valley',
  'Adventure 8.1': 'a luminous crystal cave, stone ledges, mushrooms, and a distant valley',
  'Adventure 8.2': 'a jungle temple pool, carved pillars, waterfalls, and blue crystals',
  'Adventure 8.3': 'jungle ruins, a carved gateway, steps, waterfalls, and a still pool',
  'Adventure 9.1': 'desert ruins, sandstone arches, cacti, stones, and distant mountains',
  'Adventure 9.2': 'a jungle library ruin, carved arches, bookshelves, vines, and a magic portal',
};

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
  if (existsSync(LOG)) return;
  writeFileSync(LOG, readFileSync(join(R2, 'spend-log.tsv'), 'utf8'));
};

const spendRows = () => {
  ensureLog();
  const lines = readFileSync(LOG, 'utf8').split('\n').filter((line) => line.trim());
  const header = lines[0].split('\t');
  const costIndex = header.indexOf('cost_usd');
  return lines.slice(1).map((line) => {
    const cells = line.split('\t');
    return { cells, cost: Number(cells[costIndex]) || 0 };
  });
};

const logCall = (row, attempt, cost, file, result, note) => {
  appendFileSync(
    LOG,
    [
      new Date().toISOString(),
      row.id,
      'edit',
      String(attempt),
      MODEL,
      String(cost ?? 0),
      file,
      result,
      note,
    ].join('\t') + '\n',
  );
};

const dataUrl = async (path) => {
  const buf = await sharp(resolve(path))
    .flatten({ background: '#ffffff' })
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 92 })
    .toBuffer();
  return { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${buf.toString('base64')}` } };
};

const promptFor = (book) =>
  `Create one clean background plate for a children's reading-book cover. The scene is ${SCENES[book]}. ` +
  'Image 1 gives the exact wide framing, sky height, side-band widths, and scene layout. ' +
  'Image 2 is the approved first picture and gives the real scenery and painted style. ' +
  'Both guides have neutral inpaint placeholders where the characters stood. Replace every placeholder with finished scenery. ' +
  'Paint the ground, bridge, water, rocks, plants, shadows, ruins, trees, and sky that continue the scene. ' +
  'The output must contain no people and no animals. Do not draw a boy, a girl, a child, a fox, or any second animal. ' +
  'Keep the same scene, composition, colours, light, and hand-painted storybook style. ' +
  'Keep the existing wide framing. Paint the top sky and both outer side bands as new scenery. ' +
  'No mirror, no reflection, no repeated rows, no blur, no vignette, no seam, and no dark frame. ' +
  'Add no object that is absent from the guides. Add no text, letters, numbers, logo, divider, or border. ' +
  'Return only the finished 3:2 background plate.';

const main = async () => {
  const args = process.argv.slice(2);
  const book = args[0];
  const attemptIndex = args.indexOf('--attempt');
  const attempt = attemptIndex > 0 ? Number(args[attemptIndex + 1]) : 1;
  if (!book) throw new Error('usage: cover-layers-r3-plate.mjs <book> [--attempt N]');
  const repair = JSON.parse(readFileSync(join(R2, 'requests.json'), 'utf8'));
  const row = repair.rows.find((item) => item.book === book);
  if (!row) throw new Error(`no row for ${book}`);
  const dir = join(WORK, row.id);
  const rawPath = join(dir, `${row.id}-plate-raw-a${attempt}.png`);
  const platePath = join(dir, `${row.id}-plate-a${attempt}.png`);
  if (existsSync(rawPath) && existsSync(platePath)) {
    console.log(`${row.id}: plate attempt ${attempt} exists`);
    return 0;
  }
  const rows = spendRows();
  const spent = rows.reduce((sum, item) => sum + item.cost, 0);
  if (spent + RESERVE > CAP) {
    console.log(`STOP: spend ${spent.toFixed(4)} USD plus ${RESERVE.toFixed(4)} USD over ${CAP.toFixed(2)} USD`);
    return 3;
  }
  const r3Guide = join(dir, `${row.id}-guide-r3.png`);
  const approvedGuide = join(dir, `${row.id}-guide-approved.png`);
  const body = {
    model: MODEL,
    prompt: promptFor(book),
    resolution: '2K',
    aspect_ratio: '3:2',
    output_format: 'png',
    response_format: 'b64_json',
    input_references: await Promise.all([dataUrl(r3Guide), dataUrl(approvedGuide)]),
  };
  let res;
  let text;
  try {
    res = await fetch('https://openrouter.ai/api/v1/images', {
      method: 'POST',
      headers: { Authorization: `Bearer ${readKey()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(300000),
    });
    text = await res.text();
  } catch (error) {
    logCall(row, attempt, 0, 'none', `failed: ${error.cause?.code ?? error.name}`, 'r3 clean background plate');
    console.log(`${row.id}: plate failed: ${error.message}`);
    return 1;
  }
  if (!res.ok) {
    logCall(row, attempt, 0, 'none', `failed: HTTP ${res.status}`, 'r3 clean background plate');
    console.log(`${row.id}: plate failed: HTTP ${res.status}`);
    return 1;
  }
  const json = JSON.parse(text);
  const cost = json.usage?.cost ?? 0;
  const b64 = (json.data ?? []).find((item) => item.b64_json)?.b64_json;
  if (json.error || !b64) {
    logCall(row, attempt, cost, 'none', 'failed: no image', 'r3 clean background plate');
    console.log(`${row.id}: plate failed: no image`);
    return 1;
  }
  writeFileSync(rawPath, Buffer.from(b64, 'base64'));
  await sharp(rawPath).resize(1920, 1280, { fit: 'fill' }).png().toFile(platePath);
  logCall(row, attempt, cost, `${row.id}-plate-raw-a${attempt}.png`, 'ok', 'r3 clean background plate');
  console.log(`${row.id}: plate attempt ${attempt} cost ${cost} USD -> ${platePath}`);
  return 0;
};

main().then(
  (code) => process.exit(typeof code === 'number' ? code : 0),
  (error) => {
    console.error(`error: ${error.message}`);
    process.exit(1);
  },
);
