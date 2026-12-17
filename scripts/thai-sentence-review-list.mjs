// Read-only list of the unreviewed sentence translations.
// The list supports Daniel's separate sentence review gate. The script reads the pack files,
// writes one Markdown file, and changes nothing else. It types no Thai text: it copies the
// Thai text that the packs already hold.
// Usage: node scripts/thai-sentence-review-list.mjs [--packs <dir>] [--out <file>] [--force]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const defaultPacks = path.join(repoRoot, 'demo', 'public', 'stories');
const defaultOut = path.join(repoRoot, 'docs', 'thai-sentence-review-list.md');

/** Reads the options of the command line. A relative path starts at the working directory. */
function parseArgs(argv) {
  const options = { packs: defaultPacks, out: defaultOut, force: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--force') {
      options.force = true;
    } else if (arg === '--packs' || arg === '--out') {
      const value = argv[i + 1];
      if (value === undefined) throw new Error(`missing value for ${arg}`);
      options[arg === '--packs' ? 'packs' : 'out'] = path.resolve(process.cwd(), value);
      i += 1;
    } else if (arg.startsWith('--packs=')) {
      options.packs = path.resolve(process.cwd(), arg.slice('--packs='.length));
    } else if (arg.startsWith('--out=')) {
      options.out = path.resolve(process.cwd(), arg.slice('--out='.length));
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return options;
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

const hasText = (value) => typeof value === 'string' && value.trim().length > 0;

/**
 * The pack ids of a packs folder. The index file gives the order. A folder that the index file
 * does not name follows in folder name order. The list never drops a pack.
 */
function packIds(packsDir) {
  const names = fs
    .readdirSync(packsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => fs.existsSync(path.join(packsDir, name, 'story.json')))
    .sort();
  const ids = [];
  const indexFile = path.join(packsDir, 'index.json');
  if (fs.existsSync(indexFile)) {
    let index = [];
    try {
      index = readJson(indexFile);
    } catch {
      index = [];
    }
    if (Array.isArray(index)) {
      for (const row of index) {
        const id = row && typeof row.id === 'string' ? row.id : '';
        if (id && names.includes(id) && !ids.includes(id)) ids.push(id);
      }
    }
  }
  for (const name of names) if (!ids.includes(name)) ids.push(name);
  return ids;
}

/**
 * The state of one sentence entry. The rules of spec.md decide it, and the first rule that
 * matches wins. The list holds the entries that read unreviewed.
 */
function readsUnreviewed(sentence, generated) {
  const review = sentence.review;
  if (review === 'unreviewed') return true;
  if (review === 'approved') return false;
  if (review !== undefined && review !== null) return false;
  const origin = sentence.origin;
  if (origin === 'workbook') return false;
  if (origin === 'model') return true;
  if (origin === undefined || origin === null) return generated;
  return false;
}

/** The unreviewed sentence entries of one pack. The text is copied without any change. */
function listSentences(story) {
  const sentences = Array.isArray(story.sentences) ? story.sentences : [];
  const generated = story.source?.translationsGenerated === true;
  const out = [];
  for (const sentence of sentences) {
    if (!hasText(sentence.translation)) continue;
    if (sentence.origin === 'missing') continue;
    if (!readsUnreviewed(sentence, generated)) continue;
    out.push({
      id: String(sentence.id ?? ''),
      english: String(sentence.text ?? ''),
      thai: sentence.translation,
    });
  }
  return out;
}

/** A pipe in a cell is written as a backslash and a pipe. */
const escapeCell = (value) => value.replace(/\|/g, '\\|');

const cell = (value) => ` ${escapeCell(value)} `;

const header = [
  '# Sentence review list',
  '',
  'Daniel reviews the Thai sentences below in a separate gate.',
  'The table names the pack and the sentence id.',
  'It also shows the English text and the Thai text.',
  'He marks a sentence in the pack files only after he approves it.',
  '',
];

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(options.packs)) {
    throw new Error(`packs folder not found: ${options.packs}`);
  }
  const rows = [];
  for (const id of packIds(options.packs)) {
    const story = readJson(path.join(options.packs, id, 'story.json'));
    for (const sentence of listSentences(story)) rows.push({ pack: id, ...sentence });
  }

  const table = [
    '| Pack | Sentence | English | Thai |',
    '| --- | --- | --- | --- |',
    ...rows.map((row) => `|${cell(row.pack)}|${cell(row.id)}|${cell(row.english)}|${cell(row.thai)}|`),
  ];

  const markdown = `${header.join('\n')}\n${table.join('\n')}\n`;
  if (rows.length === 0 && !options.force && fs.existsSync(options.out)) {
    throw new Error(`refusing to replace ${options.out} with an empty list; pass --force to overwrite`);
  }
  fs.mkdirSync(path.dirname(options.out), { recursive: true });
  fs.writeFileSync(options.out, markdown, 'utf8');

  console.log(`entries: ${rows.length}`);
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message.split('\n')[0]);
  process.exitCode = 1;
}
