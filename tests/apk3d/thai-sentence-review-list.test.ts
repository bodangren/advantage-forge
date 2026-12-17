/**
 * Rows RL1 to RL6 of the Phase 3 test strategy: the sentence review list (G5c).
 * Rows RL7 to RL13 follow the real packs and the Phase 3 remediation (overwrite guard, plain errors).
 *
 * The rows run `scripts/thai-sentence-review-list.mjs` with `spawnSync` into a temporary folder.
 * They never write in `docs/` and never write in `demo/public/stories` (H7). The file holds no Thai
 * character (H6): Thai text comes from the packs, and synthetic rows use ASCII placeholders.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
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

// ---------------------------------------------------------------- Phase 3 remediation R3
// Rows RL8 to RL13 pin the overwrite guard and the plain error output of the list script.
// The default output file is the committed list, which records Daniel's approved sentences. The rows
// that run without `--out` use a copy of the script in a temporary root, so the default output is a
// copy of the committed list. The committed list itself is never written (its hash is asserted).

const sha256 = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex');

const COMMITTED_LIST_HASH = existsSync(DOCS_LIST) ? sha256(DOCS_LIST) : 'absent';

const expectCommittedListIntact = (why: string): void => {
  expect(existsSync(DOCS_LIST), `${why}: the committed list exists`).toBe(true);
  expect(sha256(DOCS_LIST), `${why}: the committed list hash is unchanged`).toBe(COMMITTED_LIST_HASH);
};

type RawRun = { status: number | null; stdout: string; stderr: string };

/** Runs a copy or the real script with raw arguments. It asserts nothing about the exit code. */
const runRaw = (script: string, args: string[], cwd: string): RawRun => {
  const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
  expect(result.error, `script launch error: ${String(result.error)}`).toBeUndefined();
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

/** A refusal or a usage error: a non-zero exit and one plain English line, with no stack trace. */
const expectPlainError = (run: RawRun, why: string): void => {
  const shown = `stdout: ${JSON.stringify(run.stdout)}, stderr: ${JSON.stringify(run.stderr)}`;
  expect(run.status, `${why}: the exit code is non-zero (${shown})`).toBeGreaterThan(0);
  expect(run.stderr, `${why}: stderr holds no stack trace (${shown})`).not.toMatch(/\n\s+at |node:internal|Node\.js v/);
  const lines = run.stderr.split('\n').filter((line) => line.trim().length > 0);
  expect(lines.length, `${why}: stderr is one line (${shown})`).toBe(1);
  expect(lines[0], `${why}: the line is English text`).toMatch(/[A-Za-z]{3,}/);
  expect(THAI.test(run.stderr), `${why}: the line holds no Thai character`).toBe(false);
};

/** A temporary repository root: the script copy, the real packs, and a copy of the committed list. */
const makeRoot = (name: string): { root: string; script: string; list: string } => {
  const root = join(tempDir, name);
  mkdirSync(join(root, 'scripts'), { recursive: true });
  mkdirSync(join(root, 'docs'), { recursive: true });
  copyFileSync(SCRIPT, join(root, 'scripts', 'thai-sentence-review-list.mjs'));
  cpSync(DEMO_DIR, join(root, 'demo', 'public', 'stories'), { recursive: true });
  const list = join(root, 'docs', 'thai-sentence-review-list.md');
  writeFileSync(list, readFileSync(DOCS_LIST));
  return { root, script: join(root, 'scripts', 'thai-sentence-review-list.mjs'), list };
};

const SENTINEL = 'sentinel: an earlier list that must stay\n';

describe('the sentence review list refuses to lose a record (Phase 3 remediation R3)', () => {
  it('RL8 a run without --out refuses to replace the default list with an empty list', () => {
    const { root, script, list } = makeRoot('rl8-root');
    // Control: the packs of the copy list no entry, and the default list holds rows.
    const control = runList(join(tempDir, 'rl8-control.md'), join(root, 'demo', 'public', 'stories'));
    expect(control.count, 'control: the copied packs list no entry').toBe(0);
    const before = sha256(list);
    expect(parseList(readFileSync(list, 'utf8')).length, 'control: the default list holds the approved rows').toBeGreaterThan(0);

    const run = runRaw(script, [], root);
    expectPlainError(run, 'a run with the default --out and 0 entries');
    expect(sha256(list), 'the default list file is unchanged after the refusal').toBe(before);
    expectCommittedListIntact('RL8');
  });

  it('RL9 an existing --out file is not replaced with an empty list', () => {
    const out = join(tempDir, 'rl9-existing.md');
    writeFileSync(out, SENTINEL);
    // Control: the real packs list no entry, so the refusal is about the empty list.
    expect(runList(join(tempDir, 'rl9-control.md')).count, 'control: the real packs list no entry').toBe(0);

    const run = runRaw(SCRIPT, ['--out', out], process.cwd());
    expectPlainError(run, 'a run with an existing --out file and 0 entries');
    expect(readFileSync(out, 'utf8'), 'the existing file is unchanged after the refusal').toBe(SENTINEL);
    expectCommittedListIntact('RL9');
  });

  it('RL10 --force replaces an existing file with the empty list', () => {
    for (const args of [['--out', 'FILE', '--force'], ['--force', '--out', 'FILE']]) {
      const out = join(tempDir, `rl10-${args[0]!.replace(/-/g, '')}.md`);
      writeFileSync(out, SENTINEL);
      const run = runRaw(SCRIPT, args.map((arg) => (arg === 'FILE' ? out : arg)), process.cwd());
      expect(run.status, `--force run exit code (stderr: ${JSON.stringify(run.stderr)})`).toBe(0);
      expect(parseEntriesCount(run.stdout), 'the --force run reports 0 entries').toBe(0);
      const written = readFileSync(out, 'utf8');
      expect(written, 'the file no longer holds the earlier text').not.toContain('sentinel');
      expect(parseList(written), 'the --force file holds an empty table').toEqual([]);
    }
    expectCommittedListIntact('RL10');
  });

  it('RL11 an empty list is written when no file exists, and a non-empty list replaces a file', () => {
    // 0 entries, no existing file, and a folder that does not exist yet: the script still writes.
    const fresh = join(tempDir, 'rl11-new-folder', 'list.md');
    expect(existsSync(fresh), 'control: the file does not exist before the run').toBe(false);
    const empty = runList(fresh);
    expect(empty.count, 'the fresh run lists no entry').toBe(0);
    expect(existsSync(fresh), 'the empty list is written when no file exists').toBe(true);

    // A non-empty list may replace an existing file without --force.
    const packsDir = resetCopy('rl11-packs');
    const out = join(tempDir, 'rl11-existing.md');
    writeFileSync(out, SENTINEL);
    const full = runList(out, packsDir);
    expect(full.rows.length, 'the reset packs list rows').toBeGreaterThan(0);
    expect(readFileSync(out, 'utf8'), 'the existing file is replaced by the non-empty list').toBe(full.markdown);
    expect(full.markdown, 'the new list no longer holds the earlier text').not.toContain('sentinel');
    expectCommittedListIntact('RL11');
  });

  it('RL12 an unknown flag gives one plain error and writes no file', () => {
    // Control: the same command line without the unknown flag succeeds.
    const out = join(tempDir, 'rl12.md');
    expect(runList(join(tempDir, 'rl12-control.md')).count, 'control: a valid command line runs').toBe(0);
    const run = runRaw(SCRIPT, ['--bogus', '--out', out], process.cwd());
    expectPlainError(run, 'an unknown flag');
    expect(existsSync(out), 'no list file is written after an unknown flag').toBe(false);
    expectCommittedListIntact('RL12');
  });

  it('RL13 a missing --packs folder gives one plain error and writes no file', () => {
    const out = join(tempDir, 'rl13.md');
    const missing = join(tempDir, 'rl13-no-such-packs-folder');
    expect(existsSync(missing), 'control: the packs folder does not exist').toBe(false);
    const run = runRaw(SCRIPT, ['--packs', missing, '--out', out], process.cwd());
    expectPlainError(run, 'a missing --packs folder');
    expect(existsSync(out), 'no list file is written after a missing packs folder').toBe(false);
    expectCommittedListIntact('RL13');
  });
});
