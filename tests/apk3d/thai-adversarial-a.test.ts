/**
 * Adversarial probes for Phase 3 of the Thai review track (adversarial role, side a).
 *
 * The rows attack the bank importer (saved-pack key matching, marker conflicts, a safety
 * property over seeded random repeat imports), the review derivation (a full truth table), the
 * reader warning (parity with the derivation), and the sentence review list (parity with the
 * derivation). Rows that name a known gap or a late finding use `it.fails`: they assert the right
 * behavior, they pass while the gap stays, and they fail the moment Green closes the gap, so the
 * marker must then change to `it`. Every `it.fails` row has a normal control row that proves the harness.
 *
 * The file holds no Thai character (H6): Thai text is written as ASCII placeholders. The rows
 * write only in a temporary folder and never in `demo/public/stories` or `tests/fixtures` (H7).
 * The rows that run the importer `main()` or the list script use a temporary working folder.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  parsePracticeInput,
  parseStoryInput,
  toStoryIndexEntry,
  type StoryInput,
} from '../../src/apk3d/contracts/index.js';
import { esc } from '../../src/apk3d/hud/index.js';
import { createI18n } from '../../src/apk3d/i18n/catalog.js';
import { Reader } from '../../src/host/reader.js';
import { Selector } from '../../src/host/selector.js';
import hostStrings from '../../src/host/strings.en.js';
import { buildBankStory } from '../../scripts/apk3d-import-bank.js';
import { buildStory, STORIES, withPractice, type Workbook } from '../../scripts/apk3d-import.js';
import { createDocumentStub, renderedText, StubNode } from '../host/dom-stub.js';

type Loose = Record<string, any>;

const ROOT = process.cwd();
const RECORD_PATH = 'docs/thai-review-record.md';
const DEMO_DIR = join(ROOT, 'demo', 'public', 'stories');
const FIXTURE_DIR = join(ROOT, 'tests', 'fixtures', 'stories');
const TSX = join(ROOT, 'node_modules', '.bin', 'tsx');
const BANK_SCRIPT = join(ROOT, 'scripts', 'apk3d-import-bank.ts');
const LIST_SCRIPT = join(ROOT, 'scripts', 'thai-sentence-review-list.mjs');

const tempDir = mkdtempSync(join(tmpdir(), 'thai-adversarial-a-'));
afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

/** The tree hash of a folder: sorted relative paths and file bytes (H7 proof). */
const treeHash = (dir: string): string => {
  const files: string[] = [];
  const walk = (current: string, prefix: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(join(current, entry.name), rel);
      else files.push(rel);
    }
  };
  walk(dir, '');
  const hash = createHash('sha256');
  for (const rel of files) {
    hash.update(`${rel}\0`);
    hash.update(readFileSync(join(dir, rel)));
    hash.update('\0');
  }
  return hash.digest('hex');
};
const DEMO_BEFORE = treeHash(DEMO_DIR);
const FIXTURE_BEFORE = treeHash(FIXTURE_DIR);

// ---------------------------------------------------------------- bank importer fixtures

const BANK_ID = 'bank-adv-one';
const BANK_FILE = 'bank-1/b001';
const REVIEW_RECORD = { approved: true, reviewer: 'Reviewer A', date: '2026-12-16', recordPath: RECORD_PATH };
const APPROVED_MARK = { origin: 'workbook', review: 'approved' };

const P0 = 'Pip is a small dog. Pip runs fast.';
const P1 = 'The dog runs to Mom.';
const S1 = 'Pip is a small dog.';
const S2 = 'Pip runs fast.';
const S3 = 'The dog runs to Mom.';
// More than eight words, so the extractor keeps no sentence of it and its pair maps no sentence.
const LONG_A = 'This new paragraph has far too many words in one single sentence for the extractor to keep it.';
const LONG_B = 'This other paragraph has far too many words in one single sentence for the extractor to keep it.';

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const pair = (en: string, th: string, marker: Loose = {}): Loose => ({ en, th, ...marker });

/** The base package: two paragraphs, three sentences, one word, and no markers. */
const basePkg = (): Loose => ({
  meta: { book: 'Test', number: 1, title: 'Bank Adv One', cefrLevel: 'A0', genre: 'Story', raLevel: 1 },
  text: { paragraphs: [P0, P1] },
  glossary: [{ word: 'dog', definition: 'A pet.', thai: 't-4', example: 'The dog runs fast.' }],
  bank: { mcq: [{ id: 'q1', question: 'Who runs?', options: ['Pip', 'Mom'], answer: 'Mom', evidence: P1 }] },
  thai: { paragraphs: [[pair(S1, 't-1'), pair(S2, 't-2')], [pair(S3, 't-3')]] },
  images: [],
  approval: { thai: { status: 'approved' } },
});

/** A package whose second paragraph is one long sentence: only the paragraph carries its Thai. */
const longPkg = (en = LONG_A, th = 't-L'): Loose => {
  const pkg = basePkg();
  pkg.text.paragraphs = [P0, en];
  pkg.thai.paragraphs = [[pair(S1, 't-1'), pair(S2, 't-2')], [pair(en, th)]];
  pkg.bank.mcq[0].evidence = P0;
  return pkg;
};

const build = (pkg: Loose, saved?: Loose, id = BANK_ID): StoryInput =>
  (buildBankStory as unknown as (i: string, f: string, p: Loose, n: number, s?: Loose) => StoryInput)(
    id,
    BANK_FILE,
    pkg,
    0,
    saved,
  );

/** A saved pack: every translated entry is approved and the documented approval is in place. */
const approveAll = (story: StoryInput, review: Loose = REVIEW_RECORD): Loose => {
  const saved = copy(story) as Loose;
  for (const entry of [...saved.paragraphs, ...saved.vocabulary, ...saved.sentences] as Loose[]) {
    if (entry.translation === undefined) continue;
    entry.origin = 'workbook';
    entry.review = 'approved';
  }
  saved.source.review = copy(review);
  return saved;
};

const reviewedOf = (story: StoryInput): boolean => toStoryIndexEntry(story).reviewed;
const loose = (story: StoryInput): Loose => story as unknown as Loose;
const sentenceBy = (story: StoryInput, text: string): Loose => {
  const hit = story.sentences.find((entry) => entry.text === text);
  if (!hit) throw new Error(`no sentence "${text}"`);
  return hit as Loose;
};
const wordBy = (story: StoryInput, term: string): Loose => {
  const hit = story.vocabulary.find((entry) => entry.term === term);
  if (!hit) throw new Error(`no word "${term}"`);
  return hit as Loose;
};

// ---------------------------------------------------------------- 1. survivors of the review rows

describe('survivors: a package marker cannot approve text that Daniel left unreviewed', () => {
  it('ADV1 control: an unchanged package keeps every saved decision and the record', () => {
    const saved = approveAll(build(basePkg()));
    expect(reviewedOf(parseStoryInput(saved)), 'the saved pack reads reviewed').toBe(true);
    const again = build(basePkg(), saved);
    expect(loose(again).source.review, 'the kept record').toEqual(REVIEW_RECORD);
    expect(reviewedOf(again), 'the repeat import reads reviewed').toBe(true);
  });

  it('ADV2 a re-asserted approved marker on unchanged saved-approved text keeps the record', () => {
    const pkg = basePkg();
    pkg.thai.paragraphs = [
      [pair(S1, 't-1', APPROVED_MARK), pair(S2, 't-2', APPROVED_MARK)],
      [pair(S3, 't-3', APPROVED_MARK)],
    ];
    pkg.glossary[0] = { ...pkg.glossary[0], ...APPROVED_MARK };
    const saved = approveAll(build(basePkg()));
    const again = build(pkg, saved);
    expect(loose(again).source.review, 'the kept record').toEqual(REVIEW_RECORD);
    expect(reviewedOf(again), 'the pack reads reviewed').toBe(true);
  });

  it('ADV3 a marker that approves a saved-unreviewed paragraph, word, or sentence drops the record', () => {
    const cases: { label: string; pkg: Loose; edit: (saved: Loose) => void }[] = [
      {
        label: 'paragraph',
        pkg: (() => {
          const pkg = basePkg();
          pkg.thai.paragraphs[0] = [pair(S1, 't-1', APPROVED_MARK), pair(S2, 't-2', APPROVED_MARK)];
          return pkg;
        })(),
        edit: (saved) => {
          saved.paragraphs[0].review = 'unreviewed';
        },
      },
      {
        label: 'word',
        pkg: (() => {
          const pkg = basePkg();
          pkg.glossary[0] = { ...pkg.glossary[0], ...APPROVED_MARK };
          return pkg;
        })(),
        edit: (saved) => {
          saved.vocabulary[0].review = 'unreviewed';
        },
      },
      {
        label: 'sentence',
        pkg: (() => {
          const pkg = basePkg();
          pkg.thai.paragraphs[0] = [pair(S1, 't-1', APPROVED_MARK), pair(S2, 't-2', APPROVED_MARK)];
          return pkg;
        })(),
        edit: (saved) => {
          saved.sentences.find((s: Loose) => s.text === S1).review = 'unreviewed';
        },
      },
    ];
    for (const { label, pkg, edit } of cases) {
      const saved = approveAll(build(basePkg()));
      edit(saved);
      expect(
        reviewedOf(parseStoryInput(saved)),
        `${label}: the saved pack with one unreviewed entry reads unreviewed`,
      ).toBe(false);
      const story = build(pkg, saved);
      expect(loose(story).source.review, `${label}: the importer drops the record`).toBeUndefined();
      expect(reviewedOf(story), `${label}: the pack reads unreviewed`).toBe(false);
    }
  });
});

// ---------------------------------------------------------------- 2. saved-pack key matching

describe('saved-pack key matching: each part of the key changes the decision', () => {
  /** One entry changes: it reads unreviewed, every other entry keeps its approval, the pack reads unreviewed. */
  const expectOnlyUnreviewed = (story: StoryInput, label: string, changed: (s: StoryInput) => Loose[]) => {
    const flagged = changed(story);
    expect(flagged.length, `${label}: at least one entry is expected to change`).toBeGreaterThan(0);
    for (const entry of flagged) expect(entry.review, `${label}: the changed entry`).toBe('unreviewed');
    const changedSet = new Set(flagged);
    const rest = [...story.paragraphs, ...story.vocabulary, ...story.sentences].filter(
      (entry) => entry.translation !== undefined && !changedSet.has(entry as Loose),
    );
    expect(rest.length, `${label}: at least one unchanged entry`).toBeGreaterThan(0);
    for (const entry of rest) expect((entry as Loose).review, `${label}: an unchanged entry`).toBe('approved');
    expect(reviewedOf(story), `${label}: the pack`).toBe(false);
  };

  it('ADV4 a changed paragraph Thai text alone makes the paragraph unreviewed', () => {
    const saved = approveAll(build(longPkg()));
    expect(reviewedOf(parseStoryInput(saved)), 'control: the saved pack reads reviewed').toBe(true);
    expect(reviewedOf(build(longPkg(), saved)), 'control: unchanged text reads reviewed').toBe(true);
    const story = build(longPkg(LONG_A, 't-Lx'), saved);
    expectOnlyUnreviewed(story, 'changed Thai paragraph', (s) => [s.paragraphs[1] as Loose]);
  });

  it('ADV5 a changed paragraph English text alone makes the paragraph unreviewed', () => {
    const saved = approveAll(build(longPkg()));
    const story = build(longPkg(LONG_B, 't-L'), saved);
    expectOnlyUnreviewed(story, 'changed English paragraph', (s) => [s.paragraphs[1] as Loose]);
  });

  it('ADV6 a paragraph moved to another index with the same text and Thai text is unreviewed', () => {
    const moved = basePkg();
    moved.text.paragraphs = [LONG_A, P0, P1];
    moved.thai.paragraphs = [[pair(LONG_A, 't-L')], [pair(S1, 't-1'), pair(S2, 't-2')], [pair(S3, 't-3')]];
    const base = copy(moved);
    base.text.paragraphs = [P0, P1, LONG_A];
    base.thai.paragraphs = [[pair(S1, 't-1'), pair(S2, 't-2')], [pair(S3, 't-3')], [pair(LONG_A, 't-L')]];
    const saved = approveAll(build(base));
    const story = build(moved, saved);
    for (const [i, paragraph] of story.paragraphs.entries()) {
      expect(loose(story).paragraphs[i].review, `paragraph ${i} ${paragraph.text.slice(0, 10)} after a move`).toBe(
        'unreviewed',
      );
    }
    expect(reviewedOf(story), 'the pack').toBe(false);
  });

  it('ADV7 a sentence whose Thai text changes alone is unreviewed and its paragraph stays approved', () => {
    // The two sentence translations swap their split, so the joined paragraph Thai text stays equal.
    const first = basePkg();
    first.thai.paragraphs[0] = [pair(S1, 't-1 t-1b'), pair(S2, 't-2')];
    const second = basePkg();
    second.thai.paragraphs[0] = [pair(S1, 't-1'), pair(S2, 't-1b t-2')];
    const saved = approveAll(build(first));
    const story = build(second, saved);
    expect(loose(story).paragraphs[0].translation, 'the paragraph Thai text is unchanged').toBe(
      loose(parseStoryInput(saved)).paragraphs[0].translation,
    );
    expectOnlyUnreviewed(story, 'changed Thai sentences', (s) => [sentenceBy(s, S1), sentenceBy(s, S2)]);
  });

  it('ADV8 a sentence whose English text changes under the same id and Thai text is unreviewed', () => {
    const changed = basePkg();
    changed.text.paragraphs[0] = 'Pip is a tiny dog. Pip runs fast.';
    changed.thai.paragraphs[0] = [pair('Pip is a tiny dog.', 't-1'), pair(S2, 't-2')];
    const saved = approveAll(build(basePkg()));
    const story = build(changed, saved);
    // The paragraph text changed too, so it is unreviewed; the sentence keeps its id and Thai text.
    expect(sentenceBy(story, 'Pip is a tiny dog.').id, 'the sentence keeps its id').toBe(
      (saved.sentences as Loose[]).find((s) => s.text === S1)!.id,
    );
    expect(sentenceBy(story, 'Pip is a tiny dog.').review, 'the changed English sentence').toBe('unreviewed');
    expect(loose(story).paragraphs[0].review, 'the changed English paragraph').toBe('unreviewed');
    expect(sentenceBy(story, S2).review, 'the unchanged sentence').toBe('approved');
    expect(reviewedOf(story), 'the pack').toBe(false);
  });

  it('ADV9 a word whose definition changes alone is unreviewed', () => {
    const changed = basePkg();
    changed.glossary[0].definition = 'A loyal pet.';
    const saved = approveAll(build(basePkg()));
    const story = build(changed, saved);
    expectOnlyUnreviewed(story, 'changed definition', (s) => [wordBy(s, 'dog')]);
  });

  it('ADV10 a new sentence in front shifts the sentence ids, so the shifted sentence is unreviewed', () => {
    const shifted = basePkg();
    shifted.text.paragraphs[0] = 'Pip is a small dog. Pip runs fast. Pip can jump high.';
    shifted.thai.paragraphs[0] = [pair(S1, 't-1'), pair(S2, 't-2'), pair('Pip can jump high.', 't-9')];
    const saved = approveAll(build(basePkg()));
    const oldId = (saved.sentences as Loose[]).find((s) => s.text === S3)!.id;
    const story = build(shifted, saved);
    const moved = sentenceBy(story, S3);
    expect(moved.id, 'the sentence id moved').not.toBe(oldId);
    expect(moved.review, 'the sentence with a new id').toBe('unreviewed');
    expect(sentenceBy(story, 'Pip can jump high.').review, 'the new sentence').toBe('unreviewed');
    expect(reviewedOf(story), 'the pack').toBe(false);
  });

  it('ADV11 an incoming unreviewed marker wins over a saved approval for a paragraph, a sentence, and a word', () => {
    const saved = approveAll(build(basePkg()));
    const unreviewed = { origin: 'workbook', review: 'unreviewed' };

    const sentencePkg = basePkg();
    sentencePkg.thai.paragraphs[1] = [pair(S3, 't-3', unreviewed)];
    const sentenceStory = build(sentencePkg, saved);
    expect(sentenceBy(sentenceStory, S3).review, 'the sentence with an incoming unreviewed marker').toBe(
      'unreviewed',
    );
    expect(loose(sentenceStory).paragraphs[1].review, 'its paragraph').toBe('unreviewed');

    const wordPkg = basePkg();
    wordPkg.glossary[0] = { ...wordPkg.glossary[0], ...unreviewed };
    expect(wordBy(build(wordPkg, saved), 'dog').review, 'the word with an incoming unreviewed marker').toBe(
      'unreviewed',
    );
    expect(reviewedOf(build(sentencePkg, saved)), 'the pack').toBe(false);
  });

  it('ADV12 a repeat import of an unchanged package is a fixed point', () => {
    const saved = approveAll(build(basePkg()));
    const again = build(basePkg(), saved);
    expect(loose(again).paragraphs).toEqual(saved.paragraphs);
    expect(loose(again).vocabulary).toEqual(saved.vocabulary);
    expect(loose(again).sentences).toEqual(saved.sentences);
    expect(loose(again).source.review).toEqual(saved.source.review);
  });

  it('ADV12b a legacy saved pack with no markers gives unreviewed entries and invents no origin', () => {
    const legacy = copy(build(basePkg())) as Loose;
    for (const entry of [...legacy.paragraphs, ...legacy.vocabulary, ...legacy.sentences] as Loose[]) {
      delete entry.review;
      delete entry.origin;
    }
    // Someone wrote a record by hand into the legacy pack: it must not turn the old entries into approved ones.
    legacy.source.review = REVIEW_RECORD;
    const story = build(basePkg(), legacy);
    const counted = [...loose(story).paragraphs, ...loose(story).vocabulary, ...loose(story).sentences].filter(
      (entry: Loose) => entry.translation !== undefined,
    ) as Loose[];
    expect(counted.length, 'counted entries').toBeGreaterThan(0);
    for (const entry of counted) {
      expect(entry.review, 'a counted entry of a legacy saved pack').toBe('unreviewed');
      expect(entry.origin, 'a legacy entry gets no invented origin').toBeUndefined();
    }
    expect(loose(story).source.review, 'no approved entry survives, so no record').toBeUndefined();
    expect(reviewedOf(story), 'the pack').toBe(false);
  });

  const BLANK_PAIR_LISTS = [
    ['t-1', ''],
    ['', 't-2'],
    ['t-1', '   '],
  ] as const;

  it('ADV13 control: a pair with no Thai text keeps the decision of the sentence that has Thai text', () => {
    for (const th of BLANK_PAIR_LISTS) {
      const pkg = basePkg();
      pkg.thai.paragraphs[0] = [pair(S1, th[0]), pair(S2, th[1])];
      const saved = approveAll(build(pkg));
      expect(reviewedOf(parseStoryInput(saved)), `control ${JSON.stringify(th)}: the saved pack reads reviewed`).toBe(true);
      const again = build(pkg, saved);
      expect(
        sentenceBy(again, th[0].trim() ? S1 : S2).review,
        `control ${JSON.stringify(th)}: the unchanged sentence that has Thai text`,
      ).toBe('approved');
    }
  });

  // Late finding F1 (adversarial round, goes to tech debt): the paragraph Thai text is the untrimmed join of the
  // pair texts ('t-1 '), the saved text is trimmed ('t-1'), so an unchanged paragraph loses its approval.
  it.fails('ADV13b a pair with no Thai text does not cost an unchanged paragraph its approval (finding F1)', () => {
    const lost: string[] = [];
    for (const th of BLANK_PAIR_LISTS) {
      const pkg = basePkg();
      pkg.thai.paragraphs[0] = [pair(S1, th[0]), pair(S2, th[1])];
      const saved = approveAll(build(pkg));
      const again = build(pkg, saved);
      // The package did not change, so every saved decision must survive.
      if (loose(again).paragraphs[0].review !== 'approved') lost.push(JSON.stringify(th));
    }
    expect(lost, 'pair lists whose unchanged paragraph lost its approval on a repeat import').toEqual([]);
  });
});

// ---------------------------------------------------------------- 3. marker conflicts

describe('marker conflicts', () => {
  it('ADV14 a conflict marks the first pair of the English text too, not only the later pair', () => {
    const first = pair(S1, 't-1', APPROVED_MARK);
    const second = pair(S2, 't-2', APPROVED_MARK);
    const pkg = basePkg();
    pkg.thai.paragraphs = [
      [first, second],
      [pair(S3, 't-3', APPROVED_MARK), pair(S1, 't-1', APPROVED_MARK)],
      [pair(S1, 't-1x', APPROVED_MARK)],
    ];
    pkg.text.paragraphs = [P0, P1, 'Mom has a red hat.'];
    pkg.thai.paragraphs[2].push(pair('Mom has a red hat.', 't-5', APPROVED_MARK));
    // Control: with no conflicting duplicate, the same approved markers approve the paragraphs.
    const calm = basePkg();
    calm.thai.paragraphs = [[first, second], [pair(S3, 't-3', APPROVED_MARK)]];
    const calmStory = build(calm);
    expect(loose(calmStory).paragraphs[0].review, 'control: no conflict').toBe('approved');
    const story = build(pkg);
    expect(loose(story).paragraphs[0].review, 'the first pair of a conflicting text').toBe('unreviewed');
    expect(loose(story).paragraphs[1].review, 'the second pair of a conflicting text').toBe('unreviewed');
    expect(loose(story).paragraphs[2].review, 'the later pair of a conflicting text').toBe('unreviewed');
    expect(sentenceBy(story, S1).review, 'the sentence of a conflicting text').toBe('unreviewed');
  });

  it('ADV14b a duplicate pair with another marker and the same Thai text conflicts in both orders', () => {
    for (const order of [
      ['unreviewed', 'approved'],
      ['approved', 'unreviewed'],
    ] as const) {
      const pkg = basePkg();
      const a = pair(S1, 't-1', { origin: 'workbook', review: order[0] });
      const b = pair(S1, 't-1', { origin: 'workbook', review: order[1] });
      pkg.thai.paragraphs = [
        [a, pair(S2, 't-2', APPROVED_MARK)],
        [pair(S3, 't-3', APPROVED_MARK), b],
      ];
      // Control: the same two pairs with the same marker are no conflict, so the second paragraph is approved.
      const calm = basePkg();
      calm.thai.paragraphs = [
        [pair(S1, 't-1', APPROVED_MARK), pair(S2, 't-2', APPROVED_MARK)],
        [pair(S3, 't-3', APPROVED_MARK), pair(S1, 't-1', APPROVED_MARK)],
      ];
      expect(loose(build(calm)).paragraphs[1].review, `control ${order.join(',')}: no conflict`).toBe('approved');
      const story = build(pkg);
      expect(sentenceBy(story, S1).review, `sentence of a marker conflict ${order.join(',')}`).toBe('unreviewed');
      expect(loose(story).paragraphs[0].review, `first paragraph ${order.join(',')}`).toBe('unreviewed');
      expect(loose(story).paragraphs[1].review, `second paragraph ${order.join(',')}`).toBe('unreviewed');
      expect(reviewedOf(story), `the pack ${order.join(',')}`).toBe(false);
    }
  });

  it('ADV15 a conflict beats a saved approval even when the later pair repeats the saved Thai text', () => {
    // The first S1 pair says "t-1x", the later one says "t-1" (the saved text). The sentence takes the
    // last pair, so only the conflict flag stops the saved approval from matching.
    const saved = approveAll(build(basePkg()));
    const pkg = basePkg();
    pkg.thai.paragraphs = [[pair(S1, 't-1x'), pair(S2, 't-2')], [pair(S3, 't-3'), pair(S1, 't-1')]];
    const story = build(pkg, saved);
    expect(sentenceBy(story, S1).translation, 'the sentence takes the last pair').toBe('t-1');
    expect(sentenceBy(story, S1).review, 'the sentence with a conflicting duplicate pair').toBe('unreviewed');
    expect(loose(story).paragraphs[1].review, 'the paragraph that holds the conflicting duplicate').toBe(
      'unreviewed',
    );
    expect(reviewedOf(story), 'the pack').toBe(false);
  });

  it('ADV15b three pairs of one text where only the last differs mark all three paragraphs', () => {
    const pkg = basePkg();
    pkg.text.paragraphs = [P0, P1, 'Mom has a red hat.'];
    pkg.thai.paragraphs = [
      [pair(S1, 't-1', APPROVED_MARK), pair(S2, 't-2', APPROVED_MARK)],
      [pair(S3, 't-3', APPROVED_MARK), pair(S1, 't-1', APPROVED_MARK)],
      [pair('Mom has a red hat.', 't-5', APPROVED_MARK), pair(S1, 't-1x', APPROVED_MARK)],
    ];
    const story = build(pkg);
    for (const [i, paragraph] of (loose(story).paragraphs as Loose[]).entries()) {
      expect(paragraph.review, `paragraph ${i}`).toBe('unreviewed');
    }
  });
});

// ---------------------------------------------------------------- 4. safety property over random repeat imports

const mulberry32 = (seed: number) => () => {
  let s = (seed += 0x6d2b79f5);
  s = Math.imul(s ^ (s >>> 15), s | 1);
  s ^= s + Math.imul(s ^ (s >>> 7), s | 61);
  return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
};

const SENTENCE_POOL = [
  'Pip is a small dog.',
  'Pip runs fast.',
  'The dog runs to Mom.',
  'Mom has a red hat.',
  'The sun is very hot.',
  'We play in the park.',
  'Tom eats his lunch.',
  'The cat sat down.',
  'Anna likes her blue bag.',
  'The bird sings a song.',
];
const WORD_POOL = ['dog', 'Mom', 'sun', 'park', 'cat', 'hat', 'bird', 'lunch'];
const MARKS: (Loose | undefined)[] = [
  undefined,
  undefined,
  undefined,
  { origin: 'workbook', review: 'approved' },
  { origin: 'model', review: 'approved' },
  { review: 'approved' },
  { origin: 'workbook', review: 'unreviewed' },
  { origin: 'model' },
  { origin: 'workbook' },
];

/** A package of 2 to 4 paragraphs from the pool, with a pair for most sentences and a few words. */
const randomPackage = (rand: () => number): Loose => {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!;
  const pool = [...SENTENCE_POOL].sort(() => rand() - 0.5);
  const paragraphCount = 2 + Math.floor(rand() * 3);
  const paragraphs: string[] = [];
  const pairs: Loose[][] = [];
  let n = 0;
  for (let i = 0; i < paragraphCount; i += 1) {
    const take = pool.splice(0, 1 + Math.floor(rand() * 2));
    paragraphs.push(take.join(' '));
    pairs.push(take.filter(() => rand() > 0.1).map((en) => pair(en, `t-${(n += 1)}`)));
  }
  const text = paragraphs.join(' ');
  const words = [...new Set(Array.from({ length: 1 + Math.floor(rand() * 3) }, () => pick(WORD_POOL)))].filter((w) =>
    text.toLowerCase().includes(w.toLowerCase()),
  );
  const glossary = (words.length ? words : ['dog']).map((word, i) => ({
    word,
    definition: 'A thing.',
    thai: `g-${i + 1}`,
    example: `The ${word} is here.`,
  }));
  if (!words.length) paragraphs[0] = `${paragraphs[0]} The dog is here.`;
  return {
    meta: { book: 'Test', number: 1, title: 'Bank Adv One', cefrLevel: 'A0', genre: 'Story', raLevel: 1 },
    text: { paragraphs },
    glossary,
    bank: { mcq: [{ id: 'q1', question: 'Who?', options: ['Pip', 'Mom'], answer: 'Mom', evidence: paragraphs[0] }] },
    thai: { paragraphs: pairs },
    images: [],
    approval: { thai: { status: 'approved' } },
  };
};

/** One random change to a package, applied in place. */
const perturb = (pkg: Loose, rand: () => number): string => {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!;
  const flat = (pkg.thai.paragraphs as Loose[][]).flatMap((list, p) => list.map((entry, k) => ({ p, k, entry })));
  const op = Math.floor(rand() * 14);
  switch (op) {
    case 0: {
      if (!flat.length) return 'noop';
      pick(flat).entry.th += 'x';
      return 'th changed';
    }
    case 1: {
      if (!flat.length) return 'noop';
      const { p, entry } = pick(flat);
      const next = entry.en.replace('.', ' now.');
      pkg.text.paragraphs[p] = pkg.text.paragraphs[p].replace(entry.en, next);
      entry.en = next;
      return 'en changed';
    }
    case 2: {
      if (pkg.text.paragraphs.length < 2) return 'noop';
      [pkg.text.paragraphs[0], pkg.text.paragraphs[1]] = [pkg.text.paragraphs[1], pkg.text.paragraphs[0]];
      [pkg.thai.paragraphs[0], pkg.thai.paragraphs[1]] = [pkg.thai.paragraphs[1], pkg.thai.paragraphs[0]];
      return 'paragraphs swapped';
    }
    case 3: {
      if (!flat.length) return 'noop';
      const { p, k } = pick(flat);
      pkg.thai.paragraphs[p].splice(k, 1);
      return 'pair dropped';
    }
    case 4: {
      pkg.text.paragraphs.push('A new bird flew by.');
      pkg.thai.paragraphs.push([pair('A new bird flew by.', 't-new')]);
      return 'paragraph appended';
    }
    case 5: {
      pkg.text.paragraphs.unshift('A new bird flew by.');
      pkg.thai.paragraphs.unshift([pair('A new bird flew by.', 't-new')]);
      return 'paragraph prepended';
    }
    case 6: {
      if (!flat.length) return 'noop';
      const { entry } = pick(flat);
      pkg.thai.paragraphs[pkg.thai.paragraphs.length - 1].push(pair(entry.en, `${entry.th}-dup`, pick(MARKS) ?? {}));
      return 'conflicting duplicate pair';
    }
    case 7: {
      pick(pkg.glossary as Loose[]).thai += 'x';
      return 'gloss th changed';
    }
    case 8: {
      pick(pkg.glossary as Loose[]).definition = 'Another thing.';
      return 'gloss definition changed';
    }
    case 9: {
      pkg.glossary.push({ word: 'Mom', definition: 'A parent.', thai: 'g-new', example: 'Mom is here.' });
      if (!pkg.text.paragraphs.join(' ').includes('Mom')) pkg.text.paragraphs[0] += ' Mom is here.';
      pkg.glossary = [...new Map((pkg.glossary as Loose[]).map((g) => [g.word.toLowerCase(), g])).values()];
      return 'gloss added';
    }
    case 10: {
      for (const { entry } of flat) if (rand() < 0.5) Object.assign(entry, pick(MARKS) ?? {});
      return 'pair markers set';
    }
    case 11: {
      for (const g of pkg.glossary as Loose[]) if (rand() < 0.5) Object.assign(g, pick(MARKS) ?? {});
      return 'gloss markers set';
    }
    case 12: {
      pkg.approval.thai.status = pick(['pending', 'approved', 'draft']);
      return 'status set';
    }
    default:
      return 'noop';
  }
};

const SAVED_VARIANTS = ['full', 'full', 'full', 'partial', 'norecord', 'rejected', 'badpath', 'unreviewed'] as const;

const savedVariant = (kind: (typeof SAVED_VARIANTS)[number], base: StoryInput, rand: () => number): Loose => {
  const saved = approveAll(base);
  if (kind === 'partial') {
    for (const entry of [...saved.paragraphs, ...saved.vocabulary, ...saved.sentences] as Loose[]) {
      if (entry.translation !== undefined && rand() < 0.4) entry.review = 'unreviewed';
    }
  } else if (kind === 'norecord') delete saved.source.review;
  else if (kind === 'rejected') saved.source.review = { approved: false };
  else if (kind === 'badpath') saved.source.review.recordPath = 'docs/no-such-record-file.md';
  else if (kind === 'unreviewed') {
    for (const entry of [...saved.paragraphs, ...saved.vocabulary, ...saved.sentences] as Loose[]) {
      if (entry.translation !== undefined) entry.review = 'unreviewed';
    }
  }
  return saved;
};

describe('safety property: a repeat import never reads reviewed for text the saved pack did not approve', () => {
  it('ADV16 1500 seeded repeat imports keep the invariant', () => {
    const violations: string[] = [];
    const errors: string[] = [];
    let reviewedCount = 0;
    let droppedCount = 0;
    for (let seed = 1; seed <= 1500; seed += 1) {
      const rand = mulberry32(seed);
      const base = randomPackage(rand);
      let baseStory: StoryInput;
      try {
        baseStory = build(base);
      } catch (error) {
        errors.push(`seed ${seed} base: ${String(error).split('\n')[0]}`);
        continue;
      }
      const kind = SAVED_VARIANTS[Math.floor(rand() * SAVED_VARIANTS.length)]!;
      const saved = savedVariant(kind, baseStory, rand);
      const next = copy(base);
      const ops: string[] = [];
      for (let i = 0, n = Math.floor(rand() * 3); i < n; i += 1) ops.push(perturb(next, rand));
      let story: StoryInput;
      try {
        story = build(next, saved);
      } catch (error) {
        errors.push(`seed ${seed} (${ops.join(', ')}): ${String(error).split('\n')[0]}`);
        continue;
      }
      if (!reviewedOf(story)) {
        droppedCount += 1;
        continue;
      }
      reviewedCount += 1;
      // The pack reads reviewed: every counted entry must be an unchanged saved approved entry.
      const where = `seed ${seed} kind ${kind} ops [${ops.join(', ')}]`;
      const savedReview = saved.source.review as Loose | undefined;
      if (!savedReview || savedReview.approved !== true) violations.push(`${where}: no saved approval`);
      else if (savedReview.recordPath !== RECORD_PATH) violations.push(`${where}: bad record path kept`);
      for (const [i, entry] of (loose(story).paragraphs as Loose[]).entries()) {
        if (entry.translation === undefined) continue;
        const old = (saved.paragraphs as Loose[])[i];
        if (!(old && old.review === 'approved' && old.text === entry.text && old.translation === entry.translation)) {
          violations.push(`${where}: paragraph ${i} read reviewed without a saved approval`);
        }
      }
      for (const entry of loose(story).vocabulary as Loose[]) {
        const old = (saved.vocabulary as Loose[]).find(
          (w) =>
            w.id === entry.id &&
            w.term === entry.term &&
            w.definition === entry.definition &&
            w.translation === entry.translation,
        );
        if (!(old && old.review === 'approved')) violations.push(`${where}: word ${entry.id} read reviewed without a saved approval`);
      }
      for (const entry of loose(story).sentences as Loose[]) {
        if (entry.translation === undefined) continue;
        const old = (saved.sentences as Loose[]).find(
          (s) => s.id === entry.id && s.text === entry.text && s.translation === entry.translation,
        );
        if (!(old && old.review === 'approved')) violations.push(`${where}: sentence ${entry.id} read reviewed without a saved approval`);
      }
    }
    expect(errors, 'valid random packages never stop the importer').toEqual([]);
    // Non-vacuous: the run reaches both outcomes many times.
    expect(reviewedCount, 'repeat imports that read reviewed').toBeGreaterThan(40);
    expect(droppedCount, 'repeat imports that read unreviewed').toBeGreaterThan(40);
    expect(violations, 'repeat imports that read reviewed without a saved approval').toEqual([]);
  });
});

// ---------------------------------------------------------------- 5. empty and huge inputs

describe('empty and huge inputs', () => {
  it('ADV17 degenerate packages build, parse, and never read reviewed with an unreviewed entry', () => {
    const noThai = basePkg();
    noThai.thai.paragraphs = [];
    noThai.glossary = [];
    const noPairForParagraph = basePkg();
    noPairForParagraph.thai.paragraphs = [[pair(S1, 't-1'), pair(S2, 't-2')]];
    const emptyPairs = basePkg();
    emptyPairs.thai.paragraphs = [[], []];
    const oneBlank = basePkg();
    oneBlank.thai.paragraphs = [[pair(S1, ' ')], [pair(S3, '\t')]];
    const cases: [string, Loose][] = [
      ['no Thai text at all', noThai],
      ['a paragraph with no pair', noPairForParagraph],
      ['empty pair lists', emptyPairs],
      ['one blank pair in a paragraph', oneBlank],
    ];
    for (const [label, pkg] of cases) {
      const story = build(pkg);
      expect(() => parseStoryInput(story), `${label}: the output parses`).not.toThrow();
      const entries = [...loose(story).paragraphs, ...loose(story).vocabulary, ...loose(story).sentences] as Loose[];
      const counted = entries.filter((e) => typeof e.translation === 'string' && e.translation.trim() !== '');
      if (reviewedOf(story)) {
        for (const entry of counted) expect(entry.review, `${label}: a counted entry`).toBe('approved');
        expect(loose(story).source.review, `${label}: evidence only with approved text`).toBeUndefined();
      }
      // A package with no saved pack never approves anything.
      for (const entry of counted) expect(entry.review, `${label}: an entry with no saved pack`).not.toBe('approved');
    }
  });

  // Late finding F1 (adversarial round, goes to tech debt): two blank pairs join to ' ', which is truthy, so the
  // importer builds a blank translation and the schema stops it. One blank pair is fine (control: ADV17).
  it.fails('ADV17b a paragraph whose pairs all have blank Thai text imports as a paragraph with no translation (finding F1)', () => {
    const failed: string[] = [];
    for (const blanks of [['', ''], [' ', ''], ['\t', '  ']] as const) {
      const pkg = basePkg();
      pkg.thai.paragraphs[0] = [pair(S1, blanks[0]), pair(S2, blanks[1])];
      try {
        const story = build(pkg);
        expect(loose(story).paragraphs[0].translation, `blank pairs ${JSON.stringify(blanks)}: no translation`).toBeUndefined();
        expect(loose(story).paragraphs[0].origin, `blank pairs ${JSON.stringify(blanks)}: origin`).toBe('missing');
      } catch (error) {
        failed.push(`${JSON.stringify(blanks)}: ${String(error).split('\n').slice(0, 3).join(' / ')}`);
      }
    }
    expect(failed, 'blank pair lists that stop the importer or leave a translation').toEqual([]);
  });

  it('ADV18 a package with 1500 paragraphs and 400 words repeats without losing or forging an approval', () => {
    const pkg = basePkg();
    const words = Array.from({ length: 400 }, (_, i) => `word${i}`);
    pkg.text.paragraphs = Array.from({ length: 1500 }, (_, i) => `Pip runs to Mom number ${i}. Pip is a dog ${i}.`);
    pkg.text.paragraphs[0] = `${pkg.text.paragraphs[0]} ${words.join(' ')}.`;
    pkg.thai.paragraphs = (pkg.text.paragraphs as string[]).map((_, i) => [
      pair(`Pip runs to Mom number ${i}.`, `t-a${i}`),
      pair(`Pip is a dog ${i}.`, `t-b${i}`),
    ]);
    pkg.glossary = words.map((word, i) => ({ word, definition: 'A thing.', thai: `g-${i}`, example: `The ${word} is here.` }));
    const first = build(pkg);
    expect(first.paragraphs.length, 'the paragraphs of the huge package').toBe(1500);
    expect(first.vocabulary.length, 'the words of the huge package').toBe(400);
    expect(reviewedOf(first), 'no saved pack: nothing approved').toBe(false);
    const saved = approveAll(first);
    const again = build(pkg, saved);
    expect(reviewedOf(again), 'unchanged huge package keeps every approval').toBe(true);
    const changed = copy(pkg);
    changed.thai.paragraphs[777][0].th += 'x';
    const after = build(changed, saved);
    expect(reviewedOf(after), 'one changed pair makes the huge pack unreviewed').toBe(false);
    expect(loose(after).paragraphs[777].review, 'the changed paragraph').toBe('unreviewed');
    expect(loose(after).paragraphs[776].review, 'a neighbor paragraph').toBe('approved');
  });

  it('ADV19 a saved pack that is not a story stops the import with a readable error', () => {
    for (const saved of [null, 'text', 3, [], {}, { schemaVersion: 1 }] as unknown[]) {
      expect(() => build(basePkg(), saved as Loose), `saved ${JSON.stringify(saved)}`).toThrow(/Invalid .* saved story/);
    }
  });
});

// ---------------------------------------------------------------- 6. the derivation truth table and the reader warning

const baseStoryRaw = (): Loose =>
  JSON.parse(readFileSync(join(FIXTURE_DIR, 'pip-is-brave', 'story.json'), 'utf8')) as Loose;

const t = createI18n([hostStrings]).t;
const doc = createDocumentStub();
beforeAll(() => {
  vi.stubGlobal('document', doc.document);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

type Evidence = 'none' | 'rejected' | 'full' | 'incomplete';
type Kind = 'paragraph' | 'vocabulary' | 'sentence';

const EVIDENCE: Record<Evidence, Loose | undefined> = {
  none: undefined,
  rejected: { approved: false },
  full: { approved: true, reviewer: 'Reviewer A', date: '2026-12-16', recordPath: RECORD_PATH },
  incomplete: { approved: true },
};

/** A pack in which every entry other than the target reads approved by the workbook default. */
const tablePack = (
  kind: Kind,
  flag: boolean | undefined,
  evidence: Evidence,
  origin: string | undefined,
  review: string | undefined,
  translated: boolean,
): Loose => {
  const raw = baseStoryRaw();
  for (const list of [raw.paragraphs, raw.vocabulary, raw.sentences] as Loose[][]) {
    for (const entry of list) {
      delete entry.origin;
      delete entry.review;
      if (entry.translation !== undefined) entry.origin = 'workbook';
    }
  }
  raw.source = { file: raw.source.file };
  if (flag !== undefined) raw.source.translationsGenerated = flag;
  if (EVIDENCE[evidence]) raw.source.review = copy(EVIDENCE[evidence]);
  const list = kind === 'paragraph' ? raw.paragraphs : kind === 'vocabulary' ? raw.vocabulary : raw.sentences;
  const target = list[0] as Loose;
  delete target.origin;
  delete target.review;
  if (translated) target.translation = 't-target';
  else delete target.translation;
  if (origin !== undefined) target.origin = origin;
  if (review !== undefined) target.review = review;
  return raw;
};

/** The spec table, written as a decision list that does not share the code of the derivation. */
const expectedReviewed = (
  flag: boolean | undefined,
  evidence: Evidence,
  origin: string | undefined,
  review: string | undefined,
  translated: boolean,
): boolean => {
  if (evidence === 'rejected' || evidence === 'incomplete') return false;
  if (!translated) return true;
  if (review === 'unreviewed') return false;
  if (review === 'approved') return evidence === 'full';
  if (origin === 'workbook') return true;
  if (origin === 'model' || origin === 'missing') return false;
  return flag !== true;
};

type Combo = {
  kind: Kind;
  flag: boolean | undefined;
  evidence: Evidence;
  origin: string | undefined;
  review: string | undefined;
  translated: boolean;
};

const COMBOS: Combo[] = [];
for (const kind of ['paragraph', 'vocabulary', 'sentence'] as Kind[]) {
  for (const flag of [undefined, true, false]) {
    for (const evidence of ['none', 'rejected', 'full', 'incomplete'] as Evidence[]) {
      for (const origin of [undefined, 'workbook', 'model', 'missing']) {
        for (const review of [undefined, 'approved', 'unreviewed']) {
          for (const translated of kind === 'vocabulary' ? [true] : [true, false]) {
            COMBOS.push({ kind, flag, evidence, origin, review, translated });
          }
        }
      }
    }
  }
}
const label = (c: Combo): string =>
  `${c.kind} flag=${String(c.flag)} evidence=${c.evidence} origin=${String(c.origin)} review=${String(c.review)} translated=${String(c.translated)}`;

/** True when the schema accepts the combination. */
const accepted = (c: Combo): boolean =>
  c.evidence !== 'incomplete' && !(c.origin === 'missing' && c.translated);

describe('the review derivation as a full truth table', () => {
  it('ADV20 every combination of flag, evidence, origin, review, and translation follows the spec', () => {
    expect(COMBOS.length, 'the table is not empty').toBeGreaterThan(500);
    const wrong: string[] = [];
    const seen = { true: 0, false: 0 };
    for (const c of COMBOS) {
      const raw = tablePack(c.kind, c.flag, c.evidence, c.origin, c.review, c.translated);
      const want = expectedReviewed(c.flag, c.evidence, c.origin, c.review, c.translated);
      let parsed: StoryInput | undefined;
      try {
        parsed = parseStoryInput(raw);
      } catch {
        parsed = undefined;
      }
      if (accepted(c) !== (parsed !== undefined)) wrong.push(`${label(c)}: parse ${parsed ? 'accepted' : 'rejected'}`);
      // An unparsed object must give the same answer and never throw (spec: the derivation never throws).
      let got: boolean | undefined;
      try {
        got = toStoryIndexEntry((parsed ?? raw) as StoryInput).reviewed;
      } catch (error) {
        wrong.push(`${label(c)}: toStoryIndexEntry threw ${String(error)}`);
        continue;
      }
      // The schema rejects an origin of missing with a translation; the derivation reads it as unreviewed.
      if (got !== want) wrong.push(`${label(c)}: reviewed ${String(got)}, expected ${String(want)}`);
      seen[String(want) as 'true' | 'false'] += 1;
    }
    expect(seen.true, 'the table has reviewed true cases').toBeGreaterThan(50);
    expect(seen.false, 'the table has reviewed false cases').toBeGreaterThan(50);
    expect(wrong, 'combinations that disagree with the spec').toEqual([]);
  });

  it('ADV21 the reader warns exactly when the derivation reads unreviewed, for every accepted combination', () => {
    const node = new StubNode('div');
    const reader = new Reader(node as unknown as HTMLElement, t, (id, name) => `file/${id}/${name}`, {
      next() {},
      back() {},
      tap() {},
      page() {},
    });
    const needle = esc(t('host.reader.unreviewed'));
    expect(needle, 'the warning text exists').not.toBe('');
    const wrong: string[] = [];
    let warned = 0;
    let quiet = 0;
    for (const c of COMBOS.filter(accepted)) {
      const story = parseStoryInput(tablePack(c.kind, c.flag, c.evidence, c.origin, c.review, c.translated));
      for (const mode of ['read', 'lookback'] as const) {
        reader.show(story, mode, 'Monster Encounters');
        const html = node.innerHTML;
        const shows = html.includes(needle);
        const reviewed = toStoryIndexEntry(story).reviewed;
        if (shows === reviewed) wrong.push(`${label(c)} ${mode}: warning ${String(shows)}, reviewed ${String(reviewed)}`);
        if (shows) warned += 1;
        else quiet += 1;
      }
    }
    expect(warned, 'the run reaches warned renders').toBeGreaterThan(100);
    expect(quiet, 'the run reaches quiet renders').toBeGreaterThan(100);
    expect(wrong, 'reader renders that disagree with the derivation').toEqual([]);
  });
});

// ---------------------------------------------------------------- 7. the sentence review list

type RunList = { status: number | null; stdout: string; stderr: string };

const runList = (packs: string, out: string, ...extra: string[]): RunList => {
  const result = spawnSync(process.execPath, [LIST_SCRIPT, '--packs', packs, '--out', out, ...extra], {
    cwd: tempDir,
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

/** The pack ids that hold a row in a list file. */
const listedKeys = (file: string): Set<string> => {
  const keys = new Set<string>();
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.startsWith('| ') || line.startsWith('| Pack') || line.startsWith('| ---')) continue;
    const cells = line.split(' | ').map((cell) => cell.replace(/^\| /, '').replace(/ \|$/, ''));
    keys.add(`${cells[0]}/${cells[1]}`);
  }
  return keys;
};

describe('the sentence review list agrees with the derivation', () => {
  it('ADV22 a sentence is listed exactly when its pack reads unreviewed because of that sentence', () => {
    const dir = join(tempDir, 'parity-packs');
    mkdirSync(dir, { recursive: true });
    const expectations = new Map<string, boolean>();
    let n = 0;
    for (const c of COMBOS.filter((x) => x.kind === 'sentence' && x.evidence === 'full' && accepted(x))) {
      n += 1;
      const id = `parity-${n}`;
      const raw = tablePack('sentence', c.flag, 'full', c.origin, c.review, c.translated);
      raw.id = id;
      const story = parseStoryInput(raw);
      mkdirSync(join(dir, id), { recursive: true });
      writeFileSync(join(dir, id, 'story.json'), JSON.stringify(raw));
      expectations.set(`${id}/${raw.sentences[0].id}`, !toStoryIndexEntry(story).reviewed);
    }
    expect(expectations.size, 'the parity packs').toBeGreaterThan(20);
    const out = join(tempDir, 'parity-list.md');
    const run = runList(dir, out);
    expect(run.status, `the list script exit code (stderr: ${run.stderr})`).toBe(0);
    const listed = listedKeys(out);
    const wrong: string[] = [];
    let yes = 0;
    let no = 0;
    for (const [key, want] of expectations) {
      if (listed.has(key) !== want) wrong.push(`${key}: listed ${String(listed.has(key))}, pack unreviewed ${String(want)}`);
      if (want) yes += 1;
      else no += 1;
    }
    expect(yes, 'the parity run has listed sentences').toBeGreaterThan(5);
    expect(no, 'the parity run has unlisted sentences').toBeGreaterThan(5);
    expect(wrong, 'sentences that the list and the derivation judge differently').toEqual([]);
  });
});

// ---------------------------------------------------------------- 8. known gaps (it.fails)

/** A pack with a documented reviewer set to the given text. */
const packWithReviewer = (reviewer: string): Loose => {
  const raw = baseStoryRaw();
  raw.source = { ...raw.source, review: { approved: true, reviewer, date: '2026-12-16', recordPath: RECORD_PATH } };
  return raw;
};
const packWithRecordPath = (recordPath: string): Loose => {
  const raw = baseStoryRaw();
  raw.source = { ...raw.source, review: { approved: true, reviewer: 'Reviewer A', date: '2026-12-16', recordPath } };
  return raw;
};
const parseThrows = (raw: Loose): boolean => {
  try {
    parseStoryInput(raw);
    return false;
  } catch {
    return true;
  }
};

describe('known gaps from the reviews (nonblocking): each row asserts the right behavior', () => {
  it('ADV23 control: a normal reviewer and a normal record path parse; blank ones throw', () => {
    expect(parseThrows(packWithReviewer('Reviewer A')), 'a normal reviewer').toBe(false);
    expect(parseThrows(packWithRecordPath(RECORD_PATH)), 'a normal record path').toBe(false);
    expect(parseThrows(packWithReviewer(String.fromCodePoint(0x200b))), 'a zero-width reviewer').toBe(true);
    expect(parseThrows(packWithRecordPath('../x.md')), 'a parent path').toBe(true);
  });

  it('ADV23b a record path with a backslash, a drive letter, or a NUL byte is rejected', () => {
    expect(parseThrows(packWithRecordPath('docs/a b.md')), 'control: a plain path with a space').toBe(false);
    for (const value of ['docs\\thai-review-record.md', 'C:/x.md', 'c:x.md', 'C:\\x.md', 'docs/x' + String.fromCodePoint(0) + '.md', '/x.md', '//x.md']) {
      expect(parseThrows(packWithRecordPath(value)), `record path ${JSON.stringify(value)}`).toBe(true);
    }
  });

  it.fails('ADV24 a reviewer of only invisible filler characters is rejected (review B N3)', () => {
    const fillers = [0x00ad, 0x034f, 0x061c, 0x115f, 0x3164, 0x180e, 0x2800, 0xfe0f].map((cp) => String.fromCodePoint(cp));
    const accepted = fillers.filter((ch) => !parseThrows(packWithReviewer(ch)));
    expect(accepted.map((ch) => ch.codePointAt(0)!.toString(16)), 'invisible reviewers that parse').toEqual([]);
  });

  it.fails('ADV25 a record path with a URL scheme is rejected (review B N2)', () => {
    const schemes = ['javascript:alert(1)', 'data:text/plain,hi', 'mailto:a@b.c', 'file:x', 'vbscript:x'];
    const accepted = schemes.filter((value) => !parseThrows(packWithRecordPath(value)));
    expect(accepted, 'schemes that parse').toEqual([]);
  });

  it('ADV26 control: the list script writes a list to a normal --out file', () => {
    const dir = join(tempDir, 'nit-packs');
    mkdirSync(join(dir, 'p1'), { recursive: true });
    const raw = baseStoryRaw();
    raw.id = 'p1';
    raw.sentences[0].translation = 't-s';
    raw.sentences[0].origin = 'model';
    raw.sentences[0].review = 'unreviewed';
    writeFileSync(join(dir, 'p1', 'story.json'), JSON.stringify(raw));
    const out = join(tempDir, 'nit-list.md');
    const run = runList(dir, out);
    expect(run.status, `exit code (stderr: ${run.stderr})`).toBe(0);
    expect(listedKeys(out).has(`p1/${raw.sentences[0].id}`), 'the unreviewed sentence is listed').toBe(true);
  });

  it.fails('ADV27 the list script does not write through a symlink at --out (review B N4c)', () => {
    const dir = join(tempDir, 'nit-packs');
    const target = join(tempDir, 'symlink-target.md');
    writeFileSync(target, 'keep this text\n');
    const link = join(tempDir, 'symlink-out.md');
    symlinkSync(target, link);
    runList(dir, link);
    expect(readFileSync(target, 'utf8'), 'the target of the symlink').toBe('keep this text\n');
  });

  it.fails('ADV28 the list holds a translated sentence with origin missing, as the derivation counts it (review A F4)', () => {
    const dir = join(tempDir, 'nit-missing');
    mkdirSync(join(dir, 'p2'), { recursive: true });
    const raw = baseStoryRaw();
    raw.id = 'p2';
    raw.sentences[0].translation = 't-s';
    raw.sentences[0].origin = 'missing';
    delete raw.sentences[0].review;
    writeFileSync(join(dir, 'p2', 'story.json'), JSON.stringify(raw));
    // The contract reads this unparsed entry as unreviewed (row OM2), so the list must show it.
    expect(toStoryIndexEntry(raw as StoryInput).reviewed, 'control: the derivation reads unreviewed').toBe(false);
    const out = join(tempDir, 'nit-missing.md');
    runList(dir, out);
    expect(listedKeys(out).has(`p2/${raw.sentences[0].id}`), 'the translated missing sentence is listed').toBe(true);
  });
});

// ---------------------------------------------------------------- 9. the importer main() order

/** Four tiny packages, the saved packs of the first three stories, and the index of the saved packs. */
const prepareImportRoot = (name: string, options: { corruptImage: boolean; changeFirst: boolean }) => {
  const root = join(tempDir, name);
  const packages = join(root, 'packages');
  const stories = join(root, 'demo', 'public', 'stories');
  mkdirSync(join(root, 'docs'), { recursive: true });
  writeFileSync(join(root, RECORD_PATH), 'record\n');
  mkdirSync(stories, { recursive: true });
  const titles = ['Bank Adv One', 'Bank Adv Two', 'Bank Adv Three', 'Bank Adv Four'];
  const ids = titles.map((title) => title.toLowerCase().replace(/ /g, '-'));
  const index: Loose[] = [];
  for (const [i, title] of titles.entries()) {
    const pkg = basePkg();
    pkg.meta.title = title;
    pkg.meta.number = i + 1;
    mkdirSync(join(packages, `bank-${i + 1}`), { recursive: true });
    const saved = approveAll(build(pkg, undefined, ids[i]!));
    mkdirSync(join(stories, ids[i]!), { recursive: true });
    writeFileSync(join(stories, ids[i]!, 'story.json'), `${JSON.stringify(saved, null, 2)}\n`);
    index.push(toStoryIndexEntry(parseStoryInput(saved)));
    const written = copy(pkg);
    if (i === 0 && options.changeFirst) written.thai.paragraphs[0][0].th = 't-1-changed';
    if (i === 3 && options.corruptImage) {
      written.images = [{ position: 'hero', file: 'bank-4/hero.png' }];
      writeFileSync(join(packages, 'bank-4', 'hero.png'), 'this is not an image');
    }
    writeFileSync(join(packages, `bank-${i + 1}`, 'b001.json'), JSON.stringify(written));
  }
  writeFileSync(join(stories, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  return { root, packages, stories, ids };
};

const runImporter = (root: string, packages: string) => {
  const result = spawnSync(TSX, [BANK_SCRIPT], {
    cwd: root,
    env: { ...process.env, DEMO_PACKAGES: packages },
    encoding: 'utf8',
    timeout: 120000,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

/** Each story id whose row in index.json disagrees with the derivation over the pack on disk. */
const staleRows = (stories: string, ids: string[]): string[] => {
  const index = JSON.parse(readFileSync(join(stories, 'index.json'), 'utf8')) as Loose[];
  const stale: string[] = [];
  for (const id of ids) {
    const pack = parseStoryInput(JSON.parse(readFileSync(join(stories, id, 'story.json'), 'utf8')));
    const row = index.find((entry) => entry.id === id);
    if (!row || row.reviewed !== toStoryIndexEntry(pack).reviewed) {
      stale.push(`${id}: index ${String(row?.reviewed)}, pack ${String(toStoryIndexEntry(pack).reviewed)}`);
    }
  }
  return stale;
};

describe('the bank importer main() leaves index.json true to the packs', () => {
  it('ADV29 control: a clean run with a changed first package writes a consistent index', { timeout: 120000 }, () => {
    const { root, packages, stories, ids } = prepareImportRoot('main-clean', { corruptImage: false, changeFirst: true });
    const run = runImporter(root, packages);
    expect(run.status, `importer exit code (stderr: ${run.stderr})`).toBe(0);
    const first = parseStoryInput(JSON.parse(readFileSync(join(stories, ids[0]!, 'story.json'), 'utf8')));
    expect(toStoryIndexEntry(first).reviewed, 'the changed story reads unreviewed').toBe(false);
    const index = JSON.parse(readFileSync(join(stories, 'index.json'), 'utf8')) as Loose[];
    expect(index.map((row) => row.reviewed), 'the index rows').toEqual([false, true, true, true]);
    expect(staleRows(stories, ids), 'stale rows').toEqual([]);
  });

  it.fails('ADV30 a failed picture conversion leaves no pack that disagrees with index.json (reviews A F8, B N1)', { timeout: 120000 }, () => {
    const { root, packages, stories, ids } = prepareImportRoot('main-corrupt', { corruptImage: true, changeFirst: true });
    const run = runImporter(root, packages);
    expect(run.status, 'the importer stops on the corrupt picture').not.toBe(0);
    expect(staleRows(stories, ids), 'stale rows after the failed run').toEqual([]);
  });

  it('ADV31 the rows above leave the real demo and fixture folders untouched (H7)', () => {
    expect(treeHash(DEMO_DIR), 'the demo stories tree').toBe(DEMO_BEFORE);
    expect(treeHash(FIXTURE_DIR), 'the fixture stories tree').toBe(FIXTURE_BEFORE);
  });
});

// ---------------------------------------------------------------- 10. the workbook importer

const workbook = (words: Loose[], translation = '  t-1  '): Workbook =>
  ({
    lesson_title: 'Adv Lesson',
    cefr_level: 'CEFR A0',
    lesson_number: '1',
    article_paragraphs: [
      { number: 1, text: 'Pip is a puppy. Pip is brave.' },
      { number: 2, text: 'The puppy runs. The day is warm.' },
    ],
    comprehension_questions: [{ number: 1, question: 'Who is Pip?', options: ['Pip', 'Mom'] }],
    mc_answers: [{ number: 1, letter: 'A', text: 'Pip' }],
    translation_paragraphs: [{ label: 'Paragraph 1', text: translation }],
    vocabulary: words,
  }) as unknown as Workbook;

describe('the workbook importer edge cases', () => {
  it('ADV32 a whitespace-only workbook translation is missing, not workbook text', () => {
    const story = buildStory('adv-wb', 'origins-2-a0/01-Adv _workbook.json', workbook([{ word: 'puppy', definition: 'a dog', thai_definition: 't-2' }], '   '), 0);
    expect(story.paragraphs[0]!.translation, 'no translation').toBeUndefined();
    expect(story.paragraphs[0]!.origin, 'origin of the blank paragraph').toBe('missing');
    expect(story.source.translationsGenerated, 'no flag: the word came from the workbook').toBeUndefined();
  });

  it('ADV33 control: a word with no meaning and no gloss throws the named error', () => {
    expect(() =>
      buildStory('adv-wb', 'origins-2-a0/01-Adv _workbook.json', workbook([{ word: 'puppy', definition: 'a dog' }]), 0),
    ).toThrow(/no Thai meaning for/);
  });

  it.fails('ADV34 a word named like an object property gets the named error, not a type error (probe)', () => {
    const attempt = (word: string): string => {
      try {
        buildStory('the-new-student', 'adventures-1.0-a1/01-The_New_Student_workbook.json', workbook([{ word, definition: 'x' }]), 0);
        return 'built';
      } catch (error) {
        return String((error as Error).message);
      }
    };
    for (const word of ['constructor', '__proto__']) {
      expect(attempt(word), `the error for "${word}"`).toMatch(/no Thai meaning for/);
    }
  });
});

// ---------------------------------------------------------------- 11. rows for the surviving mutations

describe('the practice schema, the blank translation, and the practice flag', () => {
  const practice = (vocabulary: Loose[], sentences: Loose[]): Loose => ({
    schemaVersion: 1,
    id: 'saved',
    level: 'A0',
    vocabulary,
    sentences,
  });
  const word = (extra: Loose = {}): Loose => ({ id: 'w-dog', term: 'dog', translation: 't-1', definition: 'A pet.', ...extra });
  const sentence = (extra: Loose = {}): Loose => ({
    id: 's-1',
    text: 'Pip runs fast.',
    words: ['Pip', 'runs', 'fast.'],
    translation: 't-2',
    ...extra,
  });

  it('ADV35 a practice word or sentence with origin missing and a translation is rejected', () => {
    expect(() => parsePracticeInput(practice([word({ origin: 'model', review: 'unreviewed' })], [sentence({ origin: 'model' })])), 'control').not.toThrow();
    expect(() => parsePracticeInput(practice([word({ origin: 'missing' })], [])), 'a practice word').toThrow(/origin/);
    expect(() => parsePracticeInput(practice([], [sentence({ origin: 'missing' })])), 'a practice sentence').toThrow(/origin/);
  });

  it('ADV35b an entry whose translation is empty or blank is not counted, and one with text is', () => {
    for (const blank of ['', '   ', '\t\n']) {
      for (const kind of ['paragraphs', 'sentences'] as const) {
        const raw = tablePack('paragraph', undefined, 'full', undefined, undefined, true);
        const entry = (raw[kind] as Loose[])[0]!;
        entry.translation = blank;
        entry.origin = 'model';
        entry.review = 'unreviewed';
        expect(toStoryIndexEntry(raw as StoryInput).reviewed, `${kind} with a blank translation ${JSON.stringify(blank)}`).toBe(true);
        entry.translation = 'text';
        expect(toStoryIndexEntry(raw as StoryInput).reviewed, `${kind} control: the same entry with text`).toBe(false);
      }
    }
  });

  it('ADV36 withPractice marks the practice sentences and sets the generated flag', () => {
    const entry = STORIES.find((story) => story.practice);
    expect(entry?.practice, 'a story with a practice set').toBeDefined();
    const set = entry!.practice!;
    const wb = {
      lesson_title: 'Practice Lesson',
      cefr_level: 'CEFR A0',
      lesson_number: '1',
      article_paragraphs: set.sentences.map((s: { text: string }) => ({ text: s.text })),
      comprehension_questions: [{ number: 1, question: 'Who is Pip?', options: ['Pip', 'Mom'] }],
      mc_answers: [{ number: 1, letter: 'A', text: 'Pip' }],
      vocabulary: set.words.map((w: string) => ({ word: w, definition: 'a test word', thai_definition: 't-2' })),
    } as unknown as Workbook;
    const built = buildStory(entry!.id, entry!.file, wb, 0);
    expect(built.source.translationsGenerated, 'control: the plain workbook story has no flag').toBeUndefined();
    const story = withPractice(built, set);
    expect(story.source.translationsGenerated, 'the practice pack is flagged as generated').toBe(true);
    expect(story.sentences.length, 'practice sentences').toBeGreaterThan(0);
    for (const s of story.sentences) {
      expect(s.origin, 'a practice sentence origin').toBe('model');
      expect(s.review, 'a practice sentence review').toBe('unreviewed');
    }
    expect(reviewedOf(story), 'the practice pack reads unreviewed').toBe(false);
  });

  it('ADV37 an unknown or mistyped origin or review marker stops the import, on a pair and on a glossary item', () => {
    const control = basePkg();
    control.thai.paragraphs[0][0] = pair(S1, 't-1', { origin: 'model', review: 'unreviewed' });
    control.glossary[0] = { ...control.glossary[0], origin: 'workbook', review: 'approved' };
    expect(() => build(control), 'control: valid markers import').not.toThrow();
    const bad: unknown[] = ['machine', 'missing', '', 'Workbook', 'MODEL', 5, null, true, {}, []];
    // The importer's own message names the key and the allowed values; the schema message would not match.
    const message = { origin: /origin must be workbook or model/, review: /review must be approved or unreviewed/ };
    for (const value of bad) {
      for (const key of ['origin', 'review'] as const) {
        const onPair = basePkg();
        onPair.thai.paragraphs[0][0] = pair(S1, 't-1', { [key]: value });
        expect(() => build(onPair), `pair ${key} ${JSON.stringify(value)}`).toThrow(message[key]);
        const onWord = basePkg();
        onWord.glossary[0] = { ...onWord.glossary[0], [key]: value };
        expect(() => build(onWord), `glossary ${key} ${JSON.stringify(value)}`).toThrow(message[key]);
      }
    }
    // A word of the other key is not accepted either: 'approved' is no origin and 'model' is no review.
    const crossed = basePkg();
    crossed.thai.paragraphs[0][0] = pair(S1, 't-1', { origin: 'approved' });
    expect(() => build(crossed), 'a review word in the origin field').toThrow(message.origin);
    crossed.thai.paragraphs[0][0] = pair(S1, 't-1', { review: 'model' });
    expect(() => build(crossed), 'an origin word in the review field').toThrow(message.review);
  });

  it('ADV39 the generated flag is set when any counted entry lacks the workbook origin', () => {
    const allWorkbook = basePkg();
    const workbookMark = { origin: 'workbook' };
    allWorkbook.thai.paragraphs = [
      [pair(S1, 't-1', workbookMark), pair(S2, 't-2', workbookMark)],
      [pair(S3, 't-3', workbookMark)],
    ];
    allWorkbook.glossary[0] = { ...allWorkbook.glossary[0], ...workbookMark };
    const control = build(allWorkbook);
    expect(control.source.translationsGenerated, 'control: every counted entry is workbook').toBeUndefined();
    const oneModel = copy(allWorkbook);
    oneModel.thai.paragraphs[1] = [pair(S3, 't-3', { origin: 'model' })];
    expect(build(oneModel).source.translationsGenerated, 'one model paragraph').toBe(true);
    const noOrigin = copy(allWorkbook);
    noOrigin.glossary[0] = { word: 'dog', definition: 'A pet.', thai: 't-4', example: 'The dog runs fast.' };
    expect(build(noOrigin).source.translationsGenerated, 'one word with no origin').toBe(true);
  });
});

describe('escaping of the warning text', () => {
  const evil = '<img src=x onerror=1>&"\'';
  const hostile = (key: string, params?: Record<string, unknown>): string =>
    key === 'host.reader.unreviewed' || key === 'host.selector.unreviewed' ? evil : t(key, params as never);

  it('ADV40 both warnings pass through the escape, so catalog text with markup is shown as text', () => {
    const readerNode = new StubNode('div');
    const reader = new Reader(readerNode as unknown as HTMLElement, hostile as never, (id, name) => `file/${id}/${name}`, {
      next() {},
      back() {},
      tap() {},
      page() {},
    });
    const unreviewed = parseStoryInput(tablePack('paragraph', true, 'none', undefined, undefined, true));
    reader.show(unreviewed, 'read', 'Monster Encounters');
    expect(readerNode.innerHTML, 'the reader holds the escaped text').toContain(esc(evil));
    expect(readerNode.innerHTML, 'the reader holds no raw markup').not.toContain('<img src=x');

    const selectorNode = new StubNode('div');
    const selector = new Selector(
      selectorNode as unknown as HTMLElement,
      hostile as never,
      () => null,
      { story() {}, change() {}, hero() {}, read() {}, tap() {} },
      { level: 'A0' },
      () => ({}),
    );
    selector.setStories([{ id: 'adv-row', title: 'Adv Row', level: 'A0', series: 'Test', lesson: 1, reviewed: false }]);
    const selectorHtml = renderedText(selectorNode);
    expect(selectorHtml, 'the selector holds the escaped text').toContain(esc(evil));
    expect(selectorHtml, 'the selector holds no raw markup').not.toContain('<img src=x');
  });
});

// ---------------------------------------------------------------- 12. the record path check of the importer

const RECORD_RUNNER = `
import { readFileSync } from 'node:fs';
import { buildBankStory } from ${JSON.stringify(BANK_SCRIPT)};
const input = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const out = {};
for (const path of input.paths) {
  const saved = JSON.parse(JSON.stringify(input.saved));
  saved.source.review.recordPath = path;
  try {
    const story = buildBankStory(input.id, input.file, input.pkg, 0, saved);
    out[path] = story.source.review !== undefined;
  } catch (error) {
    out[path] = 'throws: ' + String(error && error.message).split('\\n')[0];
  }
}
console.log(JSON.stringify(out));
`;

let recordMatrixCache: Record<string, boolean | string> | undefined;
/** Runs the importer in a temporary working folder (its repository root) and reports, for each record path, whether source.review is kept. */
const recordMatrix = (): Record<string, boolean | string> => {
  if (recordMatrixCache) return recordMatrixCache;
  const root = join(tempDir, 'record-root');
  const outside = join(tempDir, 'record-outside');
  mkdirSync(join(root, 'docs'), { recursive: true });
  mkdirSync(outside, { recursive: true });
  writeFileSync(join(root, 'docs', 'record.md'), 'record\n');
  writeFileSync(join(root, 'docs', 'empty.md'), '');
  writeFileSync(join(outside, 'secret.md'), 'outside\n');
  symlinkSync(join(outside, 'secret.md'), join(root, 'link-out.md'));
  symlinkSync(outside, join(root, 'link-dir'));
  symlinkSync(join(root, 'docs', 'record.md'), join(root, 'link-in.md'));
  symlinkSync(join(root, 'loop-b'), join(root, 'loop-a'));
  symlinkSync(join(root, 'loop-a'), join(root, 'loop-b'));
  const paths = [
    'docs/record.md',
    './docs/record.md',
    'docs//record.md',
    'link-in.md',
    'docs/empty.md',
    'docs',
    'docs/',
    'missing.md',
    'link-out.md',
    'link-dir/secret.md',
    'loop-a',
    'docs/../docs/record.md',
    '/etc/passwd',
  ];
  const saved = approveAll(build(basePkg()));
  const inputFile = join(tempDir, 'record-input.json');
  writeFileSync(inputFile, JSON.stringify({ id: BANK_ID, file: BANK_FILE, pkg: basePkg(), saved, paths }));
  const runnerFile = join(tempDir, 'record-runner.mts');
  writeFileSync(runnerFile, RECORD_RUNNER);
  const result = spawnSync(TSX, [runnerFile, inputFile], { cwd: root, encoding: 'utf8', timeout: 120000 });
  if (result.status !== 0) throw new Error(`record runner failed: ${result.stderr}`);
  recordMatrixCache = JSON.parse(result.stdout.trim().split('\n').pop()!) as Record<string, boolean | string>;
  return recordMatrixCache;
};

describe('the importer record path check (isRecordFile) in a temporary repository root', () => {
  it('ADV38 only an existing file inside the repository keeps source.review', { timeout: 120000 }, () => {
    const matrix = recordMatrix();
    // Controls: the plain file and its spellings keep the record, so a drop below is real.
    expect(matrix['docs/record.md'], 'the plain record file').toBe(true);
    expect(matrix['./docs/record.md'], 'a dot segment').toBe(true);
    expect(matrix['docs//record.md'], 'a double slash').toBe(true);
    expect(matrix['link-in.md'], 'a symlink to a file inside the repository').toBe(true);
    // Drops: nothing that is not a regular file inside the repository keeps the record.
    expect(matrix.docs, 'a directory').toBe(false);
    expect(matrix['docs/'], 'a directory with a slash').toBe(false);
    expect(matrix['missing.md'], 'a missing file').toBe(false);
    expect(matrix['link-out.md'], 'a symlink to a file outside the repository').toBe(false);
    expect(matrix['link-dir/secret.md'], 'a file inside a symlinked directory that leaves the repository').toBe(false);
    expect(matrix['loop-a'], 'a symlink loop').toBe(false);
    // The schema of the saved pack already rejects these two before the file check.
    expect(String(matrix['docs/../docs/record.md']), 'a parent segment').toMatch(/^throws:/);
    expect(String(matrix['/etc/passwd']), 'an absolute path').toMatch(/^throws:/);
  });

  it.fails('ADV38b an empty record file is no evidence (strategy A2: the record must not be empty)', { timeout: 120000 }, () => {
    expect(recordMatrix()['docs/record.md'], 'control: the harness keeps a real record').toBe(true);
    expect(recordMatrix()['docs/empty.md'], 'an empty record file').toBe(false);
  });
});
