/**
 * Rows RL1 to RL6 of the Phase 3 test strategy: the sentence review list (G5c).
 *
 * The rows run `scripts/thai-sentence-review-list.mjs` with `spawnSync` into a temporary folder.
 * They never write in `docs/` and never write in `demo/public/stories` (H7). The file holds no Thai
 * character (H6): Thai text comes from the packs, and synthetic rows use ASCII placeholders.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { DEMO_DIR, DEMO_IDS } from './thai-hash.js';

const SCRIPT = join(process.cwd(), 'scripts', 'thai-sentence-review-list.mjs');
const DOCS_LIST = join(process.cwd(), 'docs', 'thai-sentence-review-list.md');

// The Thai range is written with escapes so that this file holds no Thai character (H6).
const THAI = /[\u0E00-\u0E7F]/;

type StorySentence = {
  id?: string | undefined;
  text?: string | undefined;
  translation?: string | undefined;
  origin?: string | undefined;
  review?: string | undefined;
};

type StoryPack = {
  id?: string | undefined;
  sentences: StorySentence[];
  [key: string]: unknown;
};

type ListRow = {
  pack: string;
  sentence: string;
  english: string;
  thai: string;
};

type RunResult = {
  markdown: string;
  rows: ListRow[];
  count: number;
  stdout: string;
};

const tempDir = mkdtempSync(join(tmpdir(), 'thai-sentence-review-list-'));

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

const readPack = (dir: string, id: string): StoryPack =>
  JSON.parse(readFileSync(join(dir, id, 'story.json'), 'utf8')) as StoryPack;

const hasTranslation = (sentence: StorySentence): boolean =>
  typeof sentence.translation === 'string' && sentence.translation.trim() !== '';

/** The rows the strategy expects: translated sentences whose review marker is `unreviewed`. */
const expectedDemoEntries = (dir: string = DEMO_DIR): ListRow[] => {
  const out: ListRow[] = [];
  for (const id of DEMO_IDS) {
    const pack = readPack(dir, id);
    for (const sentence of pack.sentences) {
      if (!hasTranslation(sentence) || sentence.review !== 'unreviewed') continue;
      out.push({
        pack: id,
        sentence: String(sentence.id ?? ''),
        english: String(sentence.text ?? ''),
        thai: String(sentence.translation ?? ''),
      });
    }
  }
  return out;
};

/**
 * A temporary copy of the real demo packs with every translated sentence review reset to
 * `unreviewed`. The committed list `docs/thai-sentence-review-list.md` is the record of Daniel's
 * review, so the rows that compare the script output with that record run on this copy. The copy
 * is edited by JSON only and holds no Thai literal (H6).
 */
const resetCopy = (name: string): string => {
  const dir = join(tempDir, name);
  cpSync(DEMO_DIR, dir, { recursive: true });
  for (const id of DEMO_IDS) {
    const pack = readPack(dir, id);
    let reset = 0;
    for (const sentence of pack.sentences) {
      if (!hasTranslation(sentence)) continue;
      sentence.review = 'unreviewed';
      reset += 1;
    }
    expect(reset, `${id} sentences reset to unreviewed`).toBeGreaterThan(0);
    writeFileSync(join(dir, id, 'story.json'), JSON.stringify(pack, null, 2));
  }
  return dir;
};

const listFiles = (dir: string): string[] => {
  const out: string[] = [];
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) out.push(full);
    }
  };
  walk(dir);
  return out.sort();
};

/** A SHA-256 over every relative path and every file byte of a folder tree. */
const treeHash = (dir: string): string => {
  const hash = createHash('sha256');
  for (const file of listFiles(dir)) {
    hash.update(relative(dir, file).split(sep).join('/'));
    hash.update('\u0000');
    hash.update(readFileSync(file));
    hash.update('\u0000');
  }
  return hash.digest('hex');
};

const realTreeBefore = treeHash(DEMO_DIR);

const requireScript = (): void => {
  expect(existsSync(SCRIPT), 'script missing: scripts/thai-sentence-review-list.mjs').toBe(true);
};

const splitRawCells = (line: string): string[] => {
  const out: string[] = [];
  let current = '';
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '\\' && line[i + 1] === '|') {
      current += '|';
      i += 1;
    } else if (ch === '|') {
      out.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out;
};

/**
 * Parses the Markdown table of the list. The columns must be Pack, Sentence, English, and Thai in
 * this order (seam S4). One optional padding space on each side of a cell is accepted, and a
 * backslash-pipe escape decodes to a pipe. The cell text is otherwise copied exactly.
 */
const parseList = (markdown: string): ListRow[] => {
  const lines = markdown
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|') && line.endsWith('|'));
  expect(lines.length, 'the list holds a table with a header and a separator').toBeGreaterThanOrEqual(2);

  const cellsOf = (line: string): string[] => {
    const cells = splitRawCells(line);
    expect(cells[0], 'a table line starts with a pipe').toBe('');
    expect(cells[cells.length - 1], 'a table line ends with a pipe').toBe('');
    return cells.slice(1, -1);
  };

  const headerRaw = cellsOf(lines[0]!);
  expect(headerRaw.length, 'the header has four columns').toBe(4);
  const padded = headerRaw.every((cell) => cell.startsWith(' ') && cell.endsWith(' '));
  const clean = (cell: string): string => (padded ? cell.slice(1, -1) : cell);
  const header = headerRaw.map((cell) => clean(cell).trim());
  expect(header, 'the table columns are Pack, Sentence, English, Thai in this order').toEqual([
    'Pack',
    'Sentence',
    'English',
    'Thai',
  ]);

  const separator = cellsOf(lines[1]!).map((cell) => clean(cell).trim());
  expect(separator.length, 'the separator line has four cells').toBe(4);
  expect(
    separator.every((cell) => /^:?-{3,}:?$/.test(cell)),
    'the second table line is a Markdown separator',
  ).toBe(true);

  return lines.slice(2).map((line, index) => {
    const cells = cellsOf(line).map(clean);
    expect(cells.length, `table row ${index + 1} has four cells`).toBe(4);
    return { pack: cells[0]!, sentence: cells[1]!, english: cells[2]!, thai: cells[3]! };
  });
};

/** Parses the labeled integer line `entries: <n>` from stdout (A3). */
const parseEntriesCount = (stdout: string): number => {
  const lines = stdout
    .split('\n')
    .map((line) => line.replace(/\r$/, '').trim());
  const matches = lines.filter((line) => /^entries:[ \t]*[0-9]+$/.test(line));
  expect(matches.length, `stdout holds one labeled entries count (stdout: ${JSON.stringify(stdout)})`).toBe(1);
  const match = matches[0]!.match(/^entries:[ \t]*([0-9]+)$/);
  return Number(match![1]);
};

/** Runs the list script with an explicit output file in the temporary folder (seam S4). */
const runList = (outPath: string, packsDir?: string): RunResult => {
  requireScript();
  const args = [SCRIPT];
  if (packsDir !== undefined) args.push('--packs', packsDir);
  args.push('--out', outPath);
  const result = spawnSync(process.execPath, args, { cwd: process.cwd(), encoding: 'utf8' });
  expect(result.error, `script launch error: ${String(result.error)}`).toBeUndefined();
  expect(result.status, `script exit code (stderr: ${result.stderr})`).toBe(0);
  expect(existsSync(outPath), `the list file is written: ${outPath}`).toBe(true);
  const markdown = readFileSync(outPath, 'utf8');
  const rows = parseList(markdown);
  const count = parseEntriesCount(result.stdout);
  expect(count, 'the stdout entries count equals the list rows').toBe(rows.length);
  return { markdown, rows, count, stdout: result.stdout };
};

/** Writes a synthetic packs folder with one pack and an index row. */
const writeSyntheticPack = (dir: string, id: string, sentences: StorySentence[]): void => {
  mkdirSync(join(dir, id), { recursive: true });
  const base = readPack(DEMO_DIR, DEMO_IDS[0]!);
  const story = { ...(JSON.parse(JSON.stringify(base)) as StoryPack), id, sentences };
  writeFileSync(join(dir, id, 'story.json'), JSON.stringify(story, null, 2));
  writeFileSync(
    join(dir, 'index.json'),
    JSON.stringify(
      [{ id, title: 'Synthetic Pack', level: 'Pre-A1', series: 'Level 1', lesson: 1, reviewed: false }],
      null,
      2,
    ),
  );
};

const gitStatus = (): string => {
  const result = spawnSync('git', ['status', '--short'], { cwd: process.cwd(), encoding: 'utf8' });
  expect(result.error, 'git status launch error').toBeUndefined();
  expect(result.status, 'git status exit code').toBe(0);
  return result.stdout;
};

describe('the sentence review list for Daniel (G5c)', () => {
  it('RL1 the list holds every unreviewed sentence of the four demo packs', () => {
    const packsDir = resetCopy('rl1-packs');
    const outPath = join(tempDir, 'rl1.md');
    const { rows } = runList(outPath, packsDir);
    const expected = expectedDemoEntries(packsDir);
    expect(expected.length, 'the reset packs hold unreviewed sentence translations').toBeGreaterThan(0);
    for (const id of DEMO_IDS) {
      expect(
        expected.filter((entry) => entry.pack === id).length,
        `${id} unreviewed sentence translations`,
      ).toBeGreaterThan(0);
    }
    const keys = rows.map((row) => `${row.pack}\u0000${row.sentence}`);
    const unique = new Set(keys);
    expect(unique.size, 'the list has no duplicate entry').toBe(rows.length);
    const expectedKeys = new Set(expected.map((entry) => `${entry.pack}\u0000${entry.sentence}`));
    expect(keys.filter((key) => !expectedKeys.has(key)), 'the list has no extra entry').toEqual([]);
    expect([...expectedKeys].filter((key) => !unique.has(key)), 'the list has no missing entry').toEqual([]);
    expect(rows.length, 'the list has one row per expected entry').toBe(expected.length);
    for (const id of DEMO_IDS) {
      expect(rows.filter((row) => row.pack === id).length, `${id} list rows`).toBeGreaterThan(0);
    }
  });

  it('RL2 each list entry copies the Thai text unchanged', () => {
    const realCopy = resetCopy('rl2-real-packs');
    const { rows } = runList(join(tempDir, 'rl2-real.md'), realCopy);
    expect(rows.length, 'the reset list has rows').toBeGreaterThan(0);
    const expected = new Map(expectedDemoEntries(realCopy).map((entry) => [`${entry.pack}\u0000${entry.sentence}`, entry]));
    for (const row of rows) {
      const key = `${row.pack}\u0000${row.sentence}`;
      const source = expected.get(key);
      expect(source, `the list row names a demo sentence: ${row.pack}/${row.sentence}`).toBeDefined();
      expect(row.pack, `${row.pack}/${row.sentence} pack id`).toBe(source!.pack);
      expect(row.sentence, `${row.pack}/${row.sentence} sentence id`).toBe(source!.sentence);
      expect(row.english, `${row.pack}/${row.sentence} English text`).toBe(source!.english);
      expect(row.thai, `${row.pack}/${row.sentence} Thai text`).toBe(source!.thai);
    }

    // A synthetic pack: a pipe in the text round-trips through the escape, and whitespace is copied
    // exactly (a script that trims, normalizes, or re-encodes the text fails here).
    const packsDir = join(tempDir, 'rl2-synthetic-packs');
    const sentences: StorySentence[] = [
      { id: 's-pipe', text: 'left | right', translation: 'pipe | translation', origin: 'model', review: 'unreviewed' },
      {
        id: 's-space',
        text: '  spaced  words  ',
        translation: '  spaced  chars  ',
        origin: 'model',
        review: 'unreviewed',
      },
    ];
    writeSyntheticPack(packsDir, 'pipe-pack', sentences);
    const synthetic = runList(join(tempDir, 'rl2-synthetic.md'), packsDir);
    expect(synthetic.rows.length, 'the synthetic list has one row per sentence').toBe(sentences.length);
    for (const row of synthetic.rows) {
      const source = sentences.find((sentence) => sentence.id === row.sentence);
      expect(source, `the synthetic row names a sentence: ${row.sentence}`).toBeDefined();
      expect(row.pack, `${row.sentence} synthetic pack id`).toBe('pipe-pack');
      expect(row.english, `${row.sentence} synthetic English text`).toBe(source!.text);
      expect(row.thai, `${row.sentence} synthetic Thai text`).toBe(source!.translation);
    }
  });

  it('RL3 the list holds no approved sentence', () => {
    const packsDir = join(tempDir, 'rl3-packs');
    const sentences: StorySentence[] = [
      {
        id: 's-approved',
        text: 'Approved sentence.',
        translation: 't-approved',
        origin: 'model',
        review: 'approved',
      },
      {
        id: 's-unreviewed',
        text: 'Unreviewed sentence.',
        translation: 't-unreviewed',
        origin: 'model',
        review: 'unreviewed',
      },
      { id: 's-model-default', text: 'Model default sentence.', translation: 't-model-default', origin: 'model' },
      {
        id: 's-workbook-default',
        text: 'Workbook default sentence.',
        translation: 't-workbook-default',
        origin: 'workbook',
      },
    ];
    writeSyntheticPack(packsDir, 'filter-pack', sentences);
    const { rows } = runList(join(tempDir, 'rl3.md'), packsDir);
    const listed = rows.map((row) => row.sentence);
    // Control first: the facts that must be present prove the filter does not drop everything (A4).
    expect(listed, 'an unreviewed sentence is listed').toContain('s-unreviewed');
    expect(listed, 'a model sentence with no review field is listed (rule 4)').toContain('s-model-default');
    // Absence checks: approved and workbook-default sentences are not listed.
    expect(listed, 'an approved sentence is not listed').not.toContain('s-approved');
    expect(listed, 'a workbook sentence with no review field is not listed (rule 3)').not.toContain(
      's-workbook-default',
    );
    const expectedListed = ['s-unreviewed', 's-model-default'];
    expect(new Set(listed), 'the list holds exactly the expected synthetic sentences').toEqual(new Set(expectedListed));
    expect(listed.length, 'the synthetic list holds no duplicate row').toBe(expectedListed.length);

    // Real packs: every translated sentence now reads approved (control), and the script run on
    // the real packs lists none of them.
    const approvedKeys: string[] = [];
    for (const id of DEMO_IDS) {
      const pack = readPack(DEMO_DIR, id);
      let approvedHere = 0;
      for (const sentence of pack.sentences) {
        if (!hasTranslation(sentence) || sentence.review !== 'approved') continue;
        approvedKeys.push(`${id}\u0000${String(sentence.id ?? '')}`);
        approvedHere += 1;
      }
      expect(approvedHere, `${id} approved translated sentences`).toBeGreaterThan(0);
    }
    expect(approvedKeys.length, 'the real packs hold approved sentence translations').toBeGreaterThan(0);
    const real = runList(join(tempDir, 'rl3-real.md'));
    const realKeys = new Set(real.rows.map((row) => `${row.pack}\u0000${row.sentence}`));
    expect(approvedKeys.filter((key) => realKeys.has(key)), 'no approved real sentence is listed').toEqual([]);
  });

  it('RL4 the committed sentence review list equals the script output', () => {
    const packsDir = resetCopy('rl4-packs');
    const { markdown, rows } = runList(join(tempDir, 'rl4.md'), packsDir);
    expect(rows.length, 'the script output has rows').toBeGreaterThan(0);
    expect(existsSync(DOCS_LIST), 'the committed list exists: docs/thai-sentence-review-list.md').toBe(true);
    const committed = readFileSync(DOCS_LIST, 'utf8');
    expect(committed.trim().length, 'the committed list is not empty').toBeGreaterThan(0);
    expect(
      committed,
      'the committed list equals the script output for the packs with the sentence reviews reset',
    ).toBe(markdown);
  });

  it('RL5 the script holds no Thai character and the list copies only demo pack Thai', () => {
    requireScript();
    const scriptSource = readFileSync(SCRIPT, 'utf8');
    expect(THAI.test(scriptSource), 'the script file holds no Thai character').toBe(false);

    const packsDir = resetCopy('rl5-packs');
    const { markdown, rows } = runList(join(tempDir, 'rl5.md'), packsDir);
    expect(rows.length, 'the script output has rows').toBeGreaterThan(0);
    const demoThaiStrings = new Set<string>();
    for (const id of DEMO_IDS) {
      const pack = readPack(DEMO_DIR, id);
      for (const sentence of pack.sentences) {
        if (typeof sentence.translation === 'string' && THAI.test(sentence.translation)) {
          demoThaiStrings.add(sentence.translation);
        }
      }
    }
    expect(demoThaiStrings.size, 'the demo packs hold Thai sentence translations').toBeGreaterThan(0);
    for (const row of rows) {
      expect(
        demoThaiStrings.has(row.thai),
        `the Thai text of ${row.pack}/${row.sentence} is a demo pack string`,
      ).toBe(true);
    }

    // No Thai text outside the copied Thai cells.
    let stripped = markdown;
    for (const row of rows) {
      const escaped = row.thai.replace(/\|/g, '\\|');
      stripped = stripped.split(escaped).join('');
    }
    expect(THAI.test(stripped), 'the list holds no Thai text outside the copied sentence cells').toBe(false);

    expect(existsSync(DOCS_LIST), 'the committed list exists').toBe(true);
    expect(readFileSync(DOCS_LIST, 'utf8'), 'the committed list equals the script output').toBe(markdown);
  });

  it('RL6 the script changes no pack file and no repository file', () => {
    requireScript();
    const copyDir = join(tempDir, 'rl6-packs');
    cpSync(DEMO_DIR, copyDir, { recursive: true });
    const copiedFiles = listFiles(copyDir);
    expect(copiedFiles.length, 'the copied packs folder holds files').toBeGreaterThan(0);
    const copyBefore = treeHash(copyDir);
    const statusBefore = gitStatus();

    runList(join(tempDir, 'rl6-copy.md'), copyDir);
    runList(join(tempDir, 'rl6-real.md'));

    expect(treeHash(copyDir), 'every copied file is byte-equal after the script run').toBe(copyBefore);
    expect(treeHash(DEMO_DIR), 'the real demo stories tree is unchanged').toBe(realTreeBefore);
    expect(gitStatus(), 'git status is unchanged after the script runs').toBe(statusBefore);
  });

  it('RL7 the real packs list no entry and every translated sentence reads approved', () => {
    const { rows, count } = runList(join(tempDir, 'rl7-real.md'));
    expect(count, 'the real packs entries count').toBe(0);
    expect(rows, 'the real packs list rows').toEqual([]);
    let translated = 0;
    for (const id of DEMO_IDS) {
      const pack = readPack(DEMO_DIR, id);
      const sentences = pack.sentences.filter(hasTranslation);
      expect(sentences.length, `${id} translated sentences`).toBeGreaterThan(0);
      for (const sentence of sentences) {
        expect(sentence.review, `${id}/${String(sentence.id ?? '')} sentence review`).toBe('approved');
      }
      translated += sentences.length;
    }
    expect(translated, 'the translated sentences of the four packs').toBeGreaterThan(0);
    expect(existsSync(DOCS_LIST), 'the committed list exists: docs/thai-sentence-review-list.md').toBe(true);
    const committedRows = parseList(readFileSync(DOCS_LIST, 'utf8'));
    expect(committedRows.length, 'the committed list records every approved sentence').toBe(translated);
  });
});
