// Read-only audit of the Thai glosses in the story packs.
// Counts only: this script never prints story text or Thai text.
// Usage: node scripts/thai-gloss-audit.mjs [--json]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const monorepoRoot = path.resolve(repoRoot, '..', 'reading-advantage-monorepo');

const ROOTS = [
  { label: 'forge demo', dir: path.join(repoRoot, 'demo/public/stories') },
  { label: 'forge test fixtures', dir: path.join(repoRoot, 'tests/fixtures/stories') },
  { label: 'forge dist demo (ignored)', dir: path.join(repoRoot, 'dist-demo/stories') },
  { label: 'monorepo www experience', dir: path.join(monorepoRoot, 'apps/www-reading-advantage/public/experience/stories') },
  { label: 'monorepo cartridges assets', dir: path.join(monorepoRoot, 'packages/game-cartridges-3d/assets/stories') },
  { label: 'monorepo cartridges fixtures', dir: path.join(monorepoRoot, 'packages/game-cartridges-3d/tests/fixtures/stories') },
  { label: 'monorepo play-kit fixtures', dir: path.join(monorepoRoot, 'packages/advantage-play-kit-3d/tests/fixtures/stories') },
];

function lineOf(file, pattern) {
  if (!fs.existsSync(file)) return null;
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    if (pattern.test(lines[i])) return i + 1;
  }
  return null;
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function auditPack(root, id, indexReviewed) {
  const file = path.join(root.dir, id, 'story.json');
  const rel = path.relative(repoRoot, file);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const paragraphs = Array.isArray(json.paragraphs) ? json.paragraphs : [];
  const vocabulary = Array.isArray(json.vocabulary) ? json.vocabulary : [];
  const paragraphWith = paragraphs.filter((p) => hasText(p.translation)).length;
  const vocabWith = vocabulary.filter((v) => hasText(v.translation)).length;
  const paragraphMissing = paragraphs.length - paragraphWith;
  const vocabMissing = vocabulary.length - vocabWith;
  const generatedFlag = json.source?.translationsGenerated === true;
  const glossEntries = paragraphs.length + vocabulary.length;
  const glossPresent = paragraphWith + vocabWith;
  const glossMissing = paragraphMissing + vocabMissing;
  const generatedLine = lineOf(file, /"translationsGenerated"\s*:\s*true/);
  const indexFile = path.join(root.dir, 'index.json');
  const reviewedLine = lineOf(indexFile, new RegExp(`"id"\\s*:\\s*"${id}"`));
  return {
    root: root.label,
    id,
    path: rel,
    paragraphs: paragraphs.length,
    paragraphGlosses: paragraphWith,
    paragraphMissing,
    vocabulary: vocabulary.length,
    vocabGlosses: vocabWith,
    vocabMissing,
    glossEntries,
    glossPresent,
    glossMissing,
    translationsGenerated: generatedFlag,
    generatedGlosses: generatedFlag ? glossPresent : 0,
    reviewed: indexReviewed,
    evidence: generatedLine ? `${rel}:${generatedLine}` : (reviewedLine ? `${path.relative(repoRoot, indexFile)}:${reviewedLine}` : rel),
  };
}

function indexMap(dir) {
  const file = path.join(dir, 'index.json');
  if (!fs.existsSync(file)) return new Map();
  const list = JSON.parse(fs.readFileSync(file, 'utf8'));
  return new Map(list.map((entry) => [entry.id, entry.reviewed]));
}

const rows = [];
for (const root of ROOTS) {
  if (!fs.existsSync(root.dir)) continue;
  const reviewed = indexMap(root.dir);
  const ids = fs
    .readdirSync(root.dir)
    .filter((name) => fs.existsSync(path.join(root.dir, name, 'story.json')))
    .sort();
  for (const id of ids) rows.push(auditPack(root, id, reviewed.get(id) ?? null));
}

if (process.argv.includes('--json')) {
  process.stdout.write(`${JSON.stringify(rows, null, 2)}\n`);
} else {
  const header = 'root\tpack\tparagraph_glosses\tparagraph_missing\tvocab_glosses\tvocab_missing\tgloss_present\tgloss_missing\tgenerated_flag\tgenerated_glosses\treviewed\tevidence';
  console.log(header);
  for (const r of rows) {
    console.log([
      r.root, r.id, r.paragraphGlosses, r.paragraphMissing, r.vocabGlosses, r.vocabMissing,
      r.glossPresent, r.glossMissing, r.translationsGenerated, r.generatedGlosses, r.reviewed, r.evidence,
    ].join('\t'));
  }
}
