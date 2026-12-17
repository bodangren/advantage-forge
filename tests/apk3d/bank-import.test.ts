/**
 * Rows BI1 to BI18 of the Phase 3 test strategy: the bank importer review markers (G3).
 * Row BI19 is the Phase 3 remediation row for review finding F1 (changed text under a saved record).
 *
 * The rows build small lesson package literals with ASCII placeholders and call
 * `buildBankStory`. The repeat-import rows pass a saved pack through seam S2.
 * The rows never run `main()` and never write a file (H7). The file holds no Thai character (H6).
 * It names no Measure path (A9).
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  parseStoryInput,
  toStoryIndexEntry,
  type StoryInput,
} from '../../src/apk3d/contracts/index.js';
import { buildBankStory } from '../../scripts/apk3d-import-bank.js';

/** A loose JSON value, for package and saved-pack fixtures that carry marker keys. */
type Loose = Record<string, any>;

/** Seam S2: the optional saved pack is the fifth parameter of `buildBankStory`. */
type BuildBankStory = (
  id: string,
  file: string,
  pkg: Loose,
  imageCount: number,
  saved?: Loose,
) => StoryInput;

const bankBuild = buildBankStory as unknown as BuildBankStory;

const BANK_ID = 'bank-test-one';
const BANK_FILE = 'bank-1/b001';
const RECORD_PATH = 'docs/thai-review-record.md';
const MISSING_RECORD_PATH = 'docs/thai-review-record-missing.md';
const DEMO_STORIES_DIR = join(process.cwd(), 'demo', 'public', 'stories');

const P0 = 'Pip is a small dog. Pip runs fast.';
const P1 = 'The dog runs to Mom.';
const LONG_TEXT =
  'This new paragraph has far too many words in one single sentence for the extractor to keep it.';
const S1 = 'Pip is a small dog.';
const S2 = 'Pip runs fast.';
const S3 = 'The dog runs to Mom.';

const REVIEW_RECORD = {
  approved: true,
  reviewer: 'Reviewer A',
  date: '2026-12-16',
  recordPath: RECORD_PATH,
};

/** The base package: two paragraphs, three sentences, one word, and no markers. */
const basePkg = (): Loose => ({
  meta: { book: 'Test', number: 1, title: 'Bank Test One', cefrLevel: 'A0', genre: 'Story', raLevel: 1 },
  text: { paragraphs: [P0, P1] },
  glossary: [{ word: 'dog', definition: 'A pet.', thai: 't-4', example: 'The dog runs fast.' }],
  bank: {
    mcq: [{ id: 'q1', question: 'Who runs?', options: ['Pip', 'Mom'], answer: 'Mom', evidence: P1 }],
  },
  thai: {
    paragraphs: [
      [{ en: S1, th: 't-1' }, { en: S2, th: 't-2' }],
      [{ en: S3, th: 't-3' }],
    ],
  },
  images: [],
  approval: { thai: { status: 'approved' } },
});

const pair = (en: string, th: string, marker: Loose = {}): Loose => ({ en, th, ...marker });

const pkgWithPairs = (index: number, pairs: Loose[], status = 'approved'): Loose => {
  const pkg = basePkg();
  pkg.thai.paragraphs[index] = pairs;
  pkg.approval.thai.status = status;
  return pkg;
};

const pkgWithGlossaryMarker = (marker: Loose, status = 'approved'): Loose => {
  const pkg = basePkg();
  pkg.glossary[0] = { ...pkg.glossary[0], ...marker };
  pkg.approval.thai.status = status;
  return pkg;
};

const looseCopy = (value: unknown): Loose => JSON.parse(JSON.stringify(value)) as Loose;

/** Every story built through `build`, for the parse check of row BI18. */
const outputs: StoryInput[] = [];

const build = (pkg: Loose, saved?: Loose, imageCount = 0): StoryInput => {
  const story = bankBuild(BANK_ID, BANK_FILE, pkg, imageCount, saved);
  outputs.push(story);
  return story;
};

const entriesOf = (list: unknown, label: string): Loose[] => {
  const entries = list as Loose[];
  if (!Array.isArray(entries) || entries.length === 0) throw new Error(`no ${label}`);
  return entries;
};

const wordByTerm = (story: StoryInput, term: string): Loose => {
  const word = story.vocabulary.find((entry) => entry.term === term) as Loose | undefined;
  if (!word) throw new Error(`no word "${term}"`);
  return word;
};

const sentenceByText = (story: StoryInput, text: string): Loose => {
  const sentence = story.sentences.find((entry) => entry.text === text) as Loose | undefined;
  if (!sentence) throw new Error(`no sentence "${text}"`);
  return sentence;
};

/**
 * A saved pack built from the base package with explicit markers. The markers are written in the
 * test, so the fixture is the same before and after Green.
 */
const makeSavedPack = (
  options: {
    paragraphsReview?: string;
    wordsReview?: string;
    sentenceReview?: string;
    recordPath?: string;
  } = {},
): Loose => {
  const saved = looseCopy(build(basePkg()));
  for (const entry of saved.paragraphs as Loose[]) {
    if (entry.translation === undefined) continue;
    entry.origin = 'workbook';
    entry.review = options.paragraphsReview ?? 'approved';
  }
  for (const entry of saved.vocabulary as Loose[]) {
    entry.origin = 'workbook';
    entry.review = options.wordsReview ?? 'approved';
  }
  for (const entry of saved.sentences as Loose[]) {
    if (entry.translation === undefined) continue;
    entry.origin = 'workbook';
    entry.review = options.sentenceReview ?? 'approved';
  }
  saved.source.review = {
    ...REVIEW_RECORD,
    ...(options.recordPath ? { recordPath: options.recordPath } : {}),
  };
  return saved;
};

/** The tree hash of a folder: sorted relative paths and file bytes. */
const treeHash = (dir: string): { hash: string; files: number } => {
  const files: string[] = [];
  const walk = (current: string, prefix: string): void => {
    const entries = readdirSync(current, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full, rel);
      else files.push(rel);
    }
  };
  walk(dir, '');
  const hash = createHash('sha256');
  for (const rel of files) {
    hash.update(rel);
    hash.update('\0');
    hash.update(readFileSync(join(dir, rel)));
    hash.update('\0');
  }
  return { hash: hash.digest('hex'), files: files.length };
};

/** Snapshot before the rows run (H7). */
const INITIAL_TREE = treeHash(DEMO_STORIES_DIR);

describe('the bank importer review markers (G3)', () => {
  it('BI1 absent pair marker writes an explicit unreviewed entry', () => {
    const pkg = basePkg();
    expect(pkg.approval.thai.status, 'the package status').toBe('approved');
    const story = build(pkg);

    const paragraphs = entriesOf(story.paragraphs, 'paragraphs');
    for (const paragraph of paragraphs) {
      expect(paragraph, 'the paragraph review').toHaveProperty('review', 'unreviewed');
    }

    const words = entriesOf(story.vocabulary, 'words');
    for (const word of words) {
      expect(word, 'the word review').toHaveProperty('review', 'unreviewed');
    }

    const sentences = entriesOf(
      story.sentences.filter((sentence) => sentence.translation !== undefined),
      'translated sentences',
    );
    for (const sentence of sentences) {
      expect(sentence, 'the sentence review').toHaveProperty('review', 'unreviewed');
    }

    expect(story.source.translationsGenerated, 'the generated flag of the pack').toBe(true);
  });

  it('BI2 conflicting markers leave the entry unreviewed', () => {
    // Control: two identical pairs are no conflict and keep the marker.
    const control = build(
      pkgWithPairs(0, [
        pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
        pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
      ]),
    );
    const controlParagraph = entriesOf(control.paragraphs, 'paragraphs')[0]!;
    expect(controlParagraph.review, 'the identical pair paragraph review').toBe('approved');
    expect(controlParagraph.origin, 'the identical pair paragraph origin').toBe('workbook');
    const controlSentence = sentenceByText(control, S1);
    expect(controlSentence.review, 'the identical pair sentence review').toBe('approved');

    // Conflict: same en, another th.
    const otherThai = build(
      pkgWithPairs(0, [
        pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
        pair(S1, 't-9', { origin: 'workbook', review: 'approved' }),
      ]),
    );
    expect(sentenceByText(otherThai, S1).review, 'the conflict sentence review').toBe('unreviewed');
    expect(
      entriesOf(otherThai.paragraphs, 'paragraphs')[0]!.review,
      'the conflict paragraph review',
    ).toBe('unreviewed');

    // Conflict: same en, another marker.
    const otherMarker = build(
      pkgWithPairs(0, [
        pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
        pair(S1, 't-1', { origin: 'workbook', review: 'unreviewed' }),
      ]),
    );
    expect(sentenceByText(otherMarker, S1).review, 'the marker conflict sentence review').toBe(
      'unreviewed',
    );
    expect(
      entriesOf(otherMarker.paragraphs, 'paragraphs')[0]!.review,
      'the marker conflict paragraph review',
    ).toBe('unreviewed');
  });

  it('BI3 an approved marker is not accepted when approval.thai.status is not approved', () => {
    // Control: approved markers with status approved keep the marker and origin.
    const controlPkg = pkgWithPairs(
      0,
      [
        pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
        pair(S2, 't-2', { origin: 'workbook', review: 'approved' }),
      ],
      'approved',
    );
    controlPkg.glossary[0] = { ...controlPkg.glossary[0], origin: 'workbook', review: 'approved' };
    const control = build(controlPkg);
    const controlParagraph = entriesOf(control.paragraphs, 'paragraphs')[0]!;
    expect(controlParagraph.review, 'the approved pair review').toBe('approved');
    expect(controlParagraph.origin, 'the approved pair origin').toBe('workbook');
    const controlWord = wordByTerm(control, 'dog');
    expect(controlWord.review, 'the approved glossary review').toBe('approved');
    expect(controlWord.origin, 'the approved glossary origin').toBe('workbook');

    for (const status of ['pending', 'rejected']) {
      const pairStory = build(
        pkgWithPairs(
          0,
          [
            pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
            pair(S2, 't-2', { origin: 'workbook', review: 'approved' }),
          ],
          status,
        ),
      );
      expect(
        entriesOf(pairStory.paragraphs, 'paragraphs')[0]!.review,
        `the pair review with status ${status}`,
      ).toBe('unreviewed');

      const wordStory = build(
        pkgWithGlossaryMarker({ origin: 'workbook', review: 'approved' }, status),
      );
      expect(
        wordByTerm(wordStory, 'dog').review,
        `the glossary review with status ${status}`,
      ).toBe('unreviewed');
    }
  });

  it('BI4 mixed pair origins give the paragraph model origin', () => {
    const workbookModel = build(
      pkgWithPairs(0, [
        pair(S1, 't-1', { origin: 'workbook' }),
        pair(S2, 't-2', { origin: 'model' }),
      ]),
    );
    expect(
      entriesOf(workbookModel.paragraphs, 'paragraphs')[0]!.origin,
      'the workbook then model origin',
    ).toBe('model');

    const modelWorkbook = build(
      pkgWithPairs(0, [
        pair(S1, 't-1', { origin: 'model' }),
        pair(S2, 't-2', { origin: 'workbook' }),
      ]),
    );
    expect(
      entriesOf(modelWorkbook.paragraphs, 'paragraphs')[0]!.origin,
      'the model then workbook origin',
    ).toBe('model');

    const allWorkbook = build(
      pkgWithPairs(0, [
        pair(S1, 't-1', { origin: 'workbook' }),
        pair(S2, 't-2', { origin: 'workbook' }),
      ]),
    );
    expect(
      entriesOf(allWorkbook.paragraphs, 'paragraphs')[0]!.origin,
      'the all workbook origin',
    ).toBe('workbook');

    const oneAbsent = build(
      pkgWithPairs(0, [pair(S1, 't-1', { origin: 'workbook' }), pair(S2, 't-2')]),
    );
    const paragraph = entriesOf(oneAbsent.paragraphs, 'paragraphs')[0]!;
    expect(paragraph.translation, 'the paragraph stays translated').toBe('t-1 t-2');
    expect(paragraph.origin, 'the origin with an absent marker').toBeUndefined();
  });

  it('BI5 a paragraph is approved only when every pair is approved', () => {
    const allApproved = build(
      pkgWithPairs(0, [
        pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
        pair(S2, 't-2', { origin: 'workbook', review: 'approved' }),
      ]),
    );
    expect(
      entriesOf(allApproved.paragraphs, 'paragraphs')[0]!.review,
      'the all approved paragraph review',
    ).toBe('approved');

    const approvedUnreviewed = build(
      pkgWithPairs(0, [
        pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
        pair(S2, 't-2', { origin: 'workbook', review: 'unreviewed' }),
      ]),
    );
    expect(
      entriesOf(approvedUnreviewed.paragraphs, 'paragraphs')[0]!.review,
      'the approved then unreviewed paragraph review',
    ).toBe('unreviewed');

    const approvedAbsent = build(
      pkgWithPairs(0, [
        pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
        pair(S2, 't-2'),
      ]),
    );
    expect(
      entriesOf(approvedAbsent.paragraphs, 'paragraphs')[0]!.review,
      'the approved then absent paragraph review',
    ).toBe('unreviewed');
  });

  it('BI6 a sentence takes the markers of its matching pair', () => {
    const marked = build(
      pkgWithPairs(0, [
        pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
        pair(S2, 't-2', { origin: 'model', review: 'unreviewed' }),
      ]),
    );
    const first = sentenceByText(marked, S1);
    expect(first.translation, 'the first sentence translation').toBe('t-1');
    expect(first.review, 'the first sentence review').toBe('approved');
    expect(first.origin, 'the first sentence origin').toBe('workbook');
    const second = sentenceByText(marked, S2);
    expect(second.translation, 'the second sentence translation').toBe('t-2');
    expect(second.review, 'the second sentence review').toBe('unreviewed');
    expect(second.origin, 'the second sentence origin').toBe('model');

    const noPairPkg = basePkg();
    noPairPkg.text.paragraphs = [P0, P1, 'A fox naps outside.'];
    noPairPkg.thai.paragraphs = [
      [{ en: S1, th: 't-1' }],
      [{ en: S3, th: 't-3' }],
    ];
    const noPair = build(noPairPkg);
    // Control: a sentence that has a pair keeps its translation.
    expect(sentenceByText(noPair, S1).translation, 'the paired sentence translation').toBe('t-1');
    const absent = sentenceByText(noPair, 'A fox naps outside.');
    expect(absent.translation, 'the sentence without a pair translation').toBeUndefined();
    expect(absent.origin, 'the sentence without a pair origin').toBe('missing');
  });

  it('BI7 an unknown marker value stops the import', () => {
    // Control: valid marker values import.
    const validPkg = pkgWithPairs(
      0,
      [
        pair(S1, 't-1', { origin: 'workbook', review: 'approved' }),
        pair(S2, 't-2', { origin: 'model', review: 'unreviewed' }),
      ],
      'approved',
    );
    validPkg.glossary[0] = { ...validPkg.glossary[0], origin: 'workbook', review: 'approved' };
    expect(() => build(validPkg), 'the valid markers import').not.toThrow();

    const invalid: { label: string; pkg: () => Loose; field: RegExp }[] = [
      {
        label: 'a pair with an unknown origin',
        pkg: () => pkgWithPairs(0, [pair(S1, 't-1', { origin: 'generated', review: 'approved' })]),
        field: /origin/i,
      },
      {
        label: 'a pair with an unknown review',
        pkg: () => pkgWithPairs(0, [pair(S1, 't-1', { origin: 'workbook', review: 'pending' })]),
        field: /review/i,
      },
      {
        label: 'a pair with a non-string origin',
        pkg: () => pkgWithPairs(0, [pair(S1, 't-1', { origin: 42, review: 'approved' })]),
        field: /origin/i,
      },
      {
        label: 'a pair with a non-string review',
        pkg: () => pkgWithPairs(0, [pair(S1, 't-1', { origin: 'workbook', review: true })]),
        field: /review/i,
      },
      {
        label: 'a glossary item with an unknown origin',
        pkg: () => pkgWithGlossaryMarker({ origin: 'generated' }),
        field: /origin/i,
      },
      {
        label: 'a glossary item with an unknown review',
        pkg: () => pkgWithGlossaryMarker({ review: 'pending' }),
        field: /review/i,
      },
      {
        label: 'a glossary item with a non-string origin',
        pkg: () => pkgWithGlossaryMarker({ origin: 42 }),
        field: /origin/i,
      },
      {
        label: 'a glossary item with a non-string review',
        pkg: () => pkgWithGlossaryMarker({ review: true }),
        field: /review/i,
      },
    ];
    for (const item of invalid) {
      expect(() => build(item.pkg()), `${item.label} stops the import`).toThrow(item.field);
    }
  });

  it('BI8 repeat import keeps a saved decision for an unchanged entry that has no marker', () => {
    const saved = makeSavedPack();
    const story = build(basePkg(), saved);

    const paragraphs = entriesOf(story.paragraphs, 'paragraphs');
    for (const paragraph of paragraphs) {
      expect(paragraph.review, 'the kept paragraph review').toBe('approved');
      expect(paragraph.origin, 'the kept paragraph origin').toBe('workbook');
    }
    const word = wordByTerm(story, 'dog');
    expect(word.review, 'the kept word review').toBe('approved');
    expect(word.origin, 'the kept word origin').toBe('workbook');
    const sentences = entriesOf(
      story.sentences.filter((sentence) => sentence.translation !== undefined),
      'translated sentences',
    );
    for (const sentence of sentences) {
      expect(sentence.review, 'the kept sentence review').toBe('approved');
      expect(sentence.origin, 'the kept sentence origin').toBe('workbook');
    }

    // Control: the same import with no saved pack gives unreviewed (BI1).
    const control = build(basePkg());
    expect(
      entriesOf(control.paragraphs, 'paragraphs')[0]!.review,
      'the same import with no saved pack',
    ).toBe('unreviewed');
  });

  it('BI9 repeat import makes a changed entry unreviewed', () => {
    // (a) A changed Thai text.
    const changedThai = basePkg();
    changedThai.glossary[0].thai = 't-4x';
    const changedThaiStory = build(changedThai, makeSavedPack());
    expect(wordByTerm(changedThaiStory, 'dog').review, 'the changed Thai word review').toBe(
      'unreviewed',
    );
    for (const paragraph of entriesOf(changedThaiStory.paragraphs, 'paragraphs')) {
      expect(paragraph.review, 'the unchanged paragraph review after a Thai change').toBe(
        'approved',
      );
    }
    const changedThaiSentences = entriesOf(
      changedThaiStory.sentences.filter((sentence) => sentence.translation !== undefined),
      'translated sentences',
    );
    for (const sentence of changedThaiSentences) {
      expect(sentence.review, 'the unchanged sentence review after a Thai change').toBe('approved');
    }

    // (b) A changed English text of the word.
    const savedEnglish = makeSavedPack();
    const savedWord = (savedEnglish.vocabulary as Loose[]).find((entry) => entry.id === 'w-dog');
    if (!savedWord) throw new Error('no saved word w-dog');
    savedWord.term = 'puppy';
    const changedEnglishStory = build(basePkg(), savedEnglish);
    expect(wordByTerm(changedEnglishStory, 'dog').review, 'the changed English word review').toBe(
      'unreviewed',
    );
    for (const paragraph of entriesOf(changedEnglishStory.paragraphs, 'paragraphs')) {
      expect(paragraph.review, 'the unchanged paragraph review after an English change').toBe(
        'approved',
      );
    }
    const changedEnglishSentences = entriesOf(
      changedEnglishStory.sentences.filter((sentence) => sentence.translation !== undefined),
      'translated sentences',
    );
    for (const sentence of changedEnglishSentences) {
      expect(sentence.review, 'the unchanged sentence review after an English change').toBe(
        'approved',
      );
    }

    // (c) A new word id.
    const newWordPkg = basePkg();
    newWordPkg.glossary.push({
      word: 'runs',
      definition: 'Moves fast.',
      thai: 't-5',
      example: 'Pip runs fast.',
    });
    const newWordStory = build(newWordPkg, makeSavedPack());
    expect(wordByTerm(newWordStory, 'dog').review, 'the unchanged word review').toBe('approved');
    expect(wordByTerm(newWordStory, 'runs').review, 'the new word review').toBe('unreviewed');
    for (const paragraph of entriesOf(newWordStory.paragraphs, 'paragraphs')) {
      expect(paragraph.review, 'the unchanged paragraph review after a new word').toBe('approved');
    }

    // (d) A paragraph moved to another index.
    const movedPkg = basePkg();
    movedPkg.text.paragraphs = [P0, LONG_TEXT, P1];
    movedPkg.thai.paragraphs = [
      [{ en: S1, th: 't-1' }, { en: S2, th: 't-2' }],
      [],
      [{ en: P1, th: 't-3' }],
    ];
    const movedStory = build(movedPkg, makeSavedPack());
    const movedParagraphs = entriesOf(movedStory.paragraphs, 'paragraphs');
    expect(movedParagraphs[0]!.review, 'the paragraph that kept its index').toBe('approved');
    expect(movedParagraphs[2]!.text, 'the moved paragraph text').toBe(P1);
    expect(movedParagraphs[2]!.translation, 'the moved paragraph Thai').toBe('t-3');
    expect(movedParagraphs[2]!.review, 'the moved paragraph review').toBe('unreviewed');
    expect(wordByTerm(movedStory, 'dog').review, 'the unchanged word review after a move').toBe(
      'approved',
    );
    const movedSentences = entriesOf(
      movedStory.sentences.filter((sentence) => sentence.translation !== undefined),
      'translated sentences',
    );
    for (const sentence of movedSentences) {
      expect(sentence.review, 'the unchanged sentence review after a move').toBe('approved');
    }
  });

  it('BI10 repeat import keeps source.review while a saved approved entry survives', () => {
    // Control: one saved approved entry survives, so source.review is kept.
    const kept = build(basePkg(), makeSavedPack());
    expect(entriesOf(kept.paragraphs, 'paragraphs').length, 'the kept paragraphs').toBeGreaterThan(
      0,
    );
    expect((kept.source as Loose).review, 'the kept source review').toEqual(REVIEW_RECORD);

    // Every saved approved entry changed: only the word was approved, and its Thai text changes.
    const onlyWordApproved = makeSavedPack({
      paragraphsReview: 'unreviewed',
      sentenceReview: 'unreviewed',
      wordsReview: 'approved',
    });
    const changed = basePkg();
    changed.glossary[0].thai = 't-4x';
    const dropped = build(changed, onlyWordApproved);
    expect(wordByTerm(dropped, 'dog').review, 'the changed approved word').toBe('unreviewed');
    expect((dropped.source as Loose).review, 'the dropped source review').toBeUndefined();

    // The saved pack has no approved entry.
    const noApproved = makeSavedPack({
      paragraphsReview: 'unreviewed',
      sentenceReview: 'unreviewed',
      wordsReview: 'unreviewed',
    });
    expect((noApproved.source as Loose).review, 'the saved source review').toEqual(REVIEW_RECORD);
    const noApprovedStory = build(basePkg(), noApproved);
    expect(wordByTerm(noApprovedStory, 'dog').review, 'the saved unreviewed word').toBe(
      'unreviewed',
    );
    expect(
      (noApprovedStory.source as Loose).review,
      'the source review with no saved approved entry',
    ).toBeUndefined();
  });

  it('BI11 repeat import drops source.review when its record path does not exist', () => {
    // Control: the real record path keeps source.review.
    expect(existsSync(join(process.cwd(), RECORD_PATH)), 'the real record file').toBe(true);
    const kept = build(basePkg(), makeSavedPack());
    expect((kept.source as Loose).review, 'the kept source review').toEqual(REVIEW_RECORD);

    // A record path that does not exist drops source.review, though approved entries survive.
    expect(existsSync(join(process.cwd(), MISSING_RECORD_PATH)), 'the missing record path').toBe(
      false,
    );
    const missing = makeSavedPack({ recordPath: MISSING_RECORD_PATH });
    expect((missing.source as Loose).review, 'the saved review with a missing path').toEqual({
      ...REVIEW_RECORD,
      recordPath: MISSING_RECORD_PATH,
    });
    const dropped = build(basePkg(), missing);
    expect(wordByTerm(dropped, 'dog').review, 'an approved entry survives').toBe('approved');
    expect((dropped.source as Loose).review, 'the dropped source review').toBeUndefined();
  });

  it('BI12 an incoming marker that passes the checks wins', () => {
    // Incoming unreviewed over a saved approved word.
    const incomingUnreviewed = build(
      pkgWithGlossaryMarker({ origin: 'workbook', review: 'unreviewed' }, 'approved'),
      makeSavedPack(),
    );
    expect(
      wordByTerm(incomingUnreviewed, 'dog').review,
      'the incoming unreviewed marker over a saved approved',
    ).toBe('unreviewed');

    // Incoming approved (status approved) over a saved unreviewed word.
    const incomingApproved = build(
      pkgWithGlossaryMarker({ origin: 'workbook', review: 'approved' }, 'approved'),
      makeSavedPack({ wordsReview: 'unreviewed' }),
    );
    expect(
      wordByTerm(incomingApproved, 'dog').review,
      'the incoming approved marker over a saved unreviewed',
    ).toBe('approved');

    // Incoming approved that fails the status check gives unreviewed.
    const blockedApproved = build(
      pkgWithGlossaryMarker({ origin: 'workbook', review: 'approved' }, 'pending'),
      makeSavedPack(),
    );
    expect(
      wordByTerm(blockedApproved, 'dog').review,
      'the blocked incoming approved marker',
    ).toBe('unreviewed');
  });

  it('BI13 a saved pack rebuilds to its derived reviewed state', () => {
    // Partial: paragraphs and words approved, sentences unreviewed.
    const partial = build(basePkg(), makeSavedPack({ sentenceReview: 'unreviewed' }));
    const partialParagraphs = entriesOf(partial.paragraphs, 'paragraphs');
    for (const paragraph of partialParagraphs) {
      expect(paragraph.review, 'the partial paragraph review').toBe('approved');
    }
    const partialWords = entriesOf(partial.vocabulary, 'words');
    for (const word of partialWords) {
      expect(word.review, 'the partial word review').toBe('approved');
    }
    const partialSentences = entriesOf(
      partial.sentences.filter((sentence) => sentence.translation !== undefined),
      'translated sentences',
    );
    for (const sentence of partialSentences) {
      expect(sentence.review, 'the partial sentence review').toBe('unreviewed');
    }
    expect((partial.source as Loose).review, 'the partial source review').toEqual(REVIEW_RECORD);
    expect(toStoryIndexEntry(partial).reviewed, 'the partial row').toBe(false);

    // Full: every entry approved.
    const full = build(basePkg(), makeSavedPack());
    const fullParagraphs = entriesOf(full.paragraphs, 'paragraphs');
    for (const paragraph of fullParagraphs) {
      expect(paragraph.review, 'the full paragraph review').toBe('approved');
    }
    const fullWords = entriesOf(full.vocabulary, 'words');
    for (const word of fullWords) {
      expect(word.review, 'the full word review').toBe('approved');
    }
    const fullSentences = entriesOf(
      full.sentences.filter((sentence) => sentence.translation !== undefined),
      'translated sentences',
    );
    for (const sentence of fullSentences) {
      expect(sentence.review, 'the full sentence review').toBe('approved');
    }
    expect((full.source as Loose).review, 'the full source review').toEqual(REVIEW_RECORD);
    expect(toStoryIndexEntry(full).reviewed, 'the full row').toBe(true);
  });

  it('BI14 a package supplies no source review', () => {
    const pkg = basePkg();
    pkg.review = { ...REVIEW_RECORD };
    pkg.source = { review: { ...REVIEW_RECORD } };
    pkg.sourceReview = { ...REVIEW_RECORD };
    expect((pkg.source as Loose).review, 'the package extra review').toEqual(REVIEW_RECORD);

    const story = build(pkg);
    // Control: the source object exists and holds the file.
    expect((story.source as Loose).file, 'the source file').toBe(`content/primary/${BANK_FILE}.json`);
    expect((story.source as Loose).review, 'no source review from the package').toBeUndefined();
  });

  it('BI15 pair translations join with a space and sentences map their pair', () => {
    const story = build(basePkg());
    const paragraphs = entriesOf(story.paragraphs, 'paragraphs');
    expect(paragraphs[0]!.translation, 'the joined paragraph translation').toBe('t-1 t-2');
    expect(sentenceByText(story, S1).translation, 'the first sentence translation').toBe('t-1');
    expect(sentenceByText(story, S2).translation, 'the second sentence translation').toBe('t-2');
    expect(sentenceByText(story, S3).translation, 'the third sentence translation').toBe('t-3');
  });

  it('BI16 fills, questions, audio, and levels stay unchanged', () => {
    const richPkg = (cefrLevel = 'A0-'): Loose => {
      const pkg = basePkg();
      pkg.meta.cefrLevel = cefrLevel;
      pkg.audio = {
        article: 'article.mp3',
        sentences: [
          { text: S1, startTime: 0, endTime: 1 },
          { text: S2, startTime: 1, endTime: 2 },
          { text: S3, startTime: 2, endTime: 3 },
        ],
        words: 'words.mp3',
        wordTimes: [{ text: 'dog', startTime: 0, endTime: 1 }],
      };
      return pkg;
    };

    const levels: [string, string][] = [
      ['A0-', 'Pre-A1'],
      ['A0', 'A0'],
      ['A0+', 'A0+'],
      ['A1-', 'A1'],
    ];
    for (const [cefr, expected] of levels) {
      const story = build(richPkg(cefr), undefined, 2);
      expect(story.level, `the level of ${cefr}`).toBe(expected);
      expect(story.images, `the images of ${cefr}`).toEqual(['img-1.webp', 'img-2.webp']);
    }

    const story = build(richPkg(), undefined, 2);
    const fills = entriesOf(story.fills, 'fills');
    expect(fills[0]!.id, 'the fill id').toBe('f-1');
    expect(fills[0]!.sentence, 'the fill sentence').toBe('The ___ runs fast.');
    expect(fills[0]!.answer, 'the fill answer').toBe('dog');

    const questions = entriesOf(story.questions, 'questions');
    expect(questions[0]!.id, 'the question id').toBe('q-1');
    expect(questions[0]!.question, 'the question text').toBe('Who runs?');
    expect(questions[0]!.options, 'the question options').toEqual(['Pip', 'Mom']);
    expect(questions[0]!.answer, 'the question answer index').toBe(1);
    expect(questions[0]!.paragraph, 'the question paragraph').toBe(1);

    expect(story.audio, 'the audio block').toEqual({
      article: 'article.mp3',
      sentences: [
        { text: S1, start: 0, end: 1, paragraph: 0 },
        { text: S2, start: 1, end: 2, paragraph: 0 },
        { text: S3, start: 2, end: 3, paragraph: 1 },
      ],
      words: 'words.mp3',
      wordTimes: [{ text: 'dog', start: 0, end: 1 }],
    });
  });

  it('BI17 the demo stories tree does not change', () => {
    expect(INITIAL_TREE.files, 'the demo stories files').toBeGreaterThan(0);
    expect(INITIAL_TREE.hash, 'the demo stories tree hash').toMatch(/^[0-9a-f]{64}$/);
    build(basePkg());
    const after = treeHash(DEMO_STORIES_DIR);
    expect(after.files, 'the demo stories file count').toBe(INITIAL_TREE.files);
    expect(after.hash, 'the demo stories tree hash after the test file').toBe(INITIAL_TREE.hash);
  });

  it('BI18 every output parses and derives a boolean row', () => {
    expect(outputs.length, 'the built outputs of the rows').toBeGreaterThan(0);
    for (const [index, output] of outputs.entries()) {
      expect(() => parseStoryInput(output), `output ${index} parses`).not.toThrow();
      const row = toStoryIndexEntry(output);
      expect(typeof row.reviewed, `the reviewed flag of output ${index}`).toBe('boolean');
    }
  });

  it('BI19 a package marker cannot approve changed text under a saved source.review', () => {
    const approvedMark = { origin: 'workbook', review: 'approved' };
    const saved = makeSavedPack();

    // Control: the saved pack reads reviewed, and an unchanged repeat import keeps it. A kept
    // record on changed text is then a real regression, not a state that never held.
    expect(toStoryIndexEntry(parseStoryInput(saved)).reviewed, 'the saved pack reads reviewed').toBe(
      true,
    );
    const unchanged = build(basePkg(), saved);
    expect((unchanged.source as Loose).review, 'the unchanged import keeps the record').toEqual(
      REVIEW_RECORD,
    );
    expect(toStoryIndexEntry(unchanged).reviewed, 'the unchanged import reads reviewed').toBe(true);

    /** The approved output entries that no saved approved entry matches by text and Thai text. */
    const approvedNotSaved = (story: StoryInput): string[] => {
      const out: string[] = [];
      for (const [i, entry] of story.paragraphs.entries()) {
        if (entry.translation === undefined || (entry as Loose).review !== 'approved') continue;
        const old = (saved.paragraphs as Loose[])[i];
        const match =
          old?.review === 'approved' && old.text === entry.text && old.translation === entry.translation;
        if (!match) out.push(`paragraph ${i}`);
      }
      for (const entry of story.vocabulary as Loose[]) {
        if (entry.review !== 'approved') continue;
        const match = (saved.vocabulary as Loose[]).some(
          (old) =>
            old.review === 'approved' &&
            old.id === entry.id &&
            old.term === entry.term &&
            old.definition === entry.definition &&
            old.translation === entry.translation,
        );
        if (!match) out.push(`word ${String(entry.id)}`);
      }
      for (const entry of story.sentences as Loose[]) {
        if (entry.translation === undefined || entry.review !== 'approved') continue;
        const match = (saved.sentences as Loose[]).some(
          (old) =>
            old.review === 'approved' &&
            old.id === entry.id &&
            old.text === entry.text &&
            old.translation === entry.translation,
        );
        if (!match) out.push(`sentence ${String(entry.id)}`);
      }
      return out;
    };

    const changedThai = pkgWithPairs(0, [pair(S1, 't-1x', approvedMark), pair(S2, 't-2x', approvedMark)]);

    const changedEnglish = basePkg();
    changedEnglish.text.paragraphs = ['Pip is a tiny dog. Pip runs fast.', P1];
    changedEnglish.thai.paragraphs[0] = [
      pair('Pip is a tiny dog.', 't-1', approvedMark),
      pair(S2, 't-2', approvedMark),
    ];

    const changedWord = pkgWithGlossaryMarker({ ...approvedMark, thai: 't-4x' });

    const cases: { label: string; pkg: Loose }[] = [
      { label: 'a changed Thai paragraph with approved pairs', pkg: changedThai },
      { label: 'a changed English paragraph with approved pairs', pkg: changedEnglish },
      { label: 'a changed Thai word with an approved marker', pkg: changedWord },
    ];
    const readReviewed: string[] = [];
    const keptRecord: string[] = [];
    for (const { label, pkg } of cases) {
      expect(pkg.approval.thai.status, `${label}: the package status is approved`).toBe('approved');
      const story = build(pkg, saved);
      const unsaved = approvedNotSaved(story);
      // The changed text was never seen by the reviewer, so the pack cannot read reviewed.
      if (toStoryIndexEntry(story).reviewed) readReviewed.push(label);
      // A kept record may not cover an approved entry that is not an unchanged saved entry.
      if (unsaved.length > 0 && (story.source as Loose).review !== undefined) {
        keptRecord.push(`${label} (approved but not saved: ${unsaved.join(', ')})`);
      }
    }
    expect(readReviewed, 'repeat imports of changed text that read reviewed').toEqual([]);
    expect(keptRecord, 'repeat imports that keep source.review for changed approved text').toEqual([]);
  });
});
