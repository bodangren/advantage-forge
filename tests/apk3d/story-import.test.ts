/**
 * Rows WI1 to WI9 of the Phase 3 test strategy: the workbook importer origins (G2).
 *
 * The rows build small `Workbook` literals with ASCII placeholders and call `buildStory`.
 * They never run `main()` of the importer and never write in a pack folder (H7).
 * The file holds no Thai character (H6): Thai text comes from `THAI_GLOSSES` and from the pack
 * files on disk. It names no Measure path (A9).
 */
import { describe, expect, it } from 'vitest';
import {
  parseStoryInput,
  toStoryIndexEntry,
  type StoryInput,
  type StoryParagraph,
  type StoryVocabulary,
} from '../../src/apk3d/contracts/index.js';
import * as importer from '../../scripts/apk3d-import.js';
import { buildStory, STORIES, THAI_GLOSSES, type Workbook } from '../../scripts/apk3d-import.js';
import { BASELINE, FIXTURE_IDS, fixtureStory, projectionHash, thaiHash } from './thai-hash.js';

/** A loose copy of a pack, for the rows that change a marker before the derivation reads it. */
type Loose = Record<string, any>;

/** The workbook file of the workbook-only pack: the lesson number and the series come from it. */
const WORKBOOK_FILE = 'origins-2-a0/12-Test Workbook _workbook.json';
/** The workbook file of the mixed pack: an A1 lesson, the one that holds a gloss table. */
const A1_FILE = 'adventures-1.0-a1/01-The_New_Student_workbook.json';
/** The id of the pack whose words all come from the workbook. */
const WORKBOOK_ONLY_ID = 'wb-only';
/** The id of the pack with a gloss from the table: the table holds this id. */
const MIXED_ID = 'the-new-student';
/** The word of the mixed pack that only the gloss table can translate. */
const MODEL_WORD = 'nervous';

/** A complete approval: the evidence that the derivation needs before an approval counts. */
const COMPLETE_REVIEW = {
  approved: true,
  reviewer: 'Reviewer A',
  date: '2026-12-16',
  recordPath: 'docs/thai-review-record.md',
};

/** The shared shape of the two workbooks: two paragraphs, one question, one translation. */
const baseWorkbook = {
  lesson_title: 'Test Lesson',
  cefr_level: 'CEFR A0',
  article_paragraphs: [
    { number: 1, text: 'Pip is a puppy. Pip is brave.' },
    { number: 2, text: 'The puppy runs. The day is warm.' },
  ],
  comprehension_questions: [{ number: 1, question: 'Who is Pip?', options: ['Pip', 'Mom'] }],
  mc_answers: [{ number: 1, letter: 'A', text: 'Pip' }],
  translation_paragraphs: [{ label: 'Paragraph 1', text: '  t-1  ' }],
};

/** A workbook whose every word carries a Thai meaning of its own. */
const workbookOnlyWorkbook = (): Workbook => ({
  ...baseWorkbook,
  lesson_number: '12',
  vocabulary: [{ word: 'puppy', definition: 'a young dog', thai_definition: '  t-2  ' }],
});

/** A workbook with one word of its own and one word that only the gloss table can translate. */
const mixedWorkbook = (): Workbook => ({
  ...baseWorkbook,
  lesson_number: '1',
  vocabulary: [
    { word: 'puppy', definition: 'a young dog', thai_definition: '  t-2  ' },
    { word: MODEL_WORD, definition: 'not calm' },
  ],
});

/** The pack of the workbook-only workbook. */
const workbookOnlyPack = () => buildStory(WORKBOOK_ONLY_ID, WORKBOOK_FILE, workbookOnlyWorkbook(), 0);

/** The pack of the mixed workbook: one workbook word and one gloss from the table. */
const mixedPack = () => buildStory(MIXED_ID, A1_FILE, mixedWorkbook(), 0);

/** A Thai gloss of the table. The test never types Thai text (H6). */
const glossFor = (id: string, word: string): string => {
  const table = THAI_GLOSSES[id];
  if (!table) throw new Error(`no gloss table for ${id}`);
  const gloss = table[word];
  if (!gloss) throw new Error(`no gloss for ${word} in ${id}`);
  return gloss;
};

/** One paragraph of a pack. */
const paragraphAt = (story: StoryInput, index: number): StoryParagraph => {
  const paragraph = story.paragraphs[index];
  if (!paragraph) throw new Error(`no paragraph ${index}`);
  return paragraph;
};

/** One word of a pack. */
const wordAt = (story: StoryInput, index: number): StoryVocabulary => {
  const word = story.vocabulary[index];
  if (!word) throw new Error(`no word ${index}`);
  return word;
};

/** One word of a pack, found by its term. */
const wordByTerm = (story: StoryInput, term: string): StoryVocabulary => {
  const word = story.vocabulary.find((entry) => entry.term === term);
  if (!word) throw new Error(`no word "${term}"`);
  return word;
};

/** The reviewed flag of a pack that the importer already parsed. */
const reviewedOf = (story: StoryInput): boolean => toStoryIndexEntry(story).reviewed;

/** The reviewed flag of a pack that the test changed and the parser reads again. */
const reviewedOfLoose = (pack: Loose): boolean => toStoryIndexEntry(parseStoryInput(pack)).reviewed;

/** A writable copy of a pack. */
const looseCopy = (story: unknown): Loose => JSON.parse(JSON.stringify(story)) as Loose;

// ---------------------------------------------------------------- G4: practice pack markers
// Rows PP1, PP2, PP5, and PP6 of the Phase 3 test strategy. The practice input comes from
// `STORIES`; the test holds no Thai character (H6) and names no Measure path (A9).

/** The pack with a practice set: its `STORIES` entry holds the words and sentence translations. */
const PRACTICE_ID = 'pip-the-curious-puppy-feels';
/** The workbook path of the practice pack: lesson 1, series Origins 2. */
const PRACTICE_FILE = 'origins-2-a0/01-Pip the Curious Puppy Feels _workbook.json';
/** The two A1 fixture packs: they stay unreviewed and hold no approval (H2). */
const A1_FIXTURE_IDS = ['the-new-student', 'the-school-garden'] as const;

/** The practice set shape of a `STORIES` entry. */
type PracticeSetShape = { words: string[]; sentences: { text: string; translation: string }[] };

/** The practice set of `STORIES` for the practice pack. */
const practiceSet = (): PracticeSetShape => {
  const entry = STORIES.find((story) => story.id === PRACTICE_ID);
  const practice = entry?.practice;
  if (!practice) throw new Error(`STORIES has no practice set for ${PRACTICE_ID}`);
  return practice;
};

/** Seam S1: Green exports `withPractice`; Red reads it through the namespace import and checks `typeof` first. */
const withPracticeFromImporter = (): ((story: StoryInput, practice: PracticeSetShape) => StoryInput) | undefined => {
  const exported = (importer as unknown as Record<string, unknown>).withPractice;
  return typeof exported === 'function'
    ? (exported as (story: StoryInput, practice: PracticeSetShape) => StoryInput)
    : undefined;
};

/** A workbook whose paragraphs hold the practice sentences and whose words are the practice words. */
const practiceWorkbook = (practice: PracticeSetShape): Workbook => ({
  lesson_title: 'Practice Lesson',
  cefr_level: 'CEFR A0',
  lesson_number: '1',
  article_paragraphs: practice.sentences.map((sentence) => ({ text: sentence.text })),
  comprehension_questions: [{ number: 1, question: 'Who is Pip?', options: ['Pip', 'Mom'] }],
  mc_answers: [{ number: 1, letter: 'A', text: 'Pip' }],
  vocabulary: practice.words.map((word) => ({ word, definition: 'a test word', thai_definition: 't-2' })),
});

/** The practice pack the importer builds, after `withPractice` keeps the practice set. */
const practiceStory = (withPractice: (story: StoryInput, practice: PracticeSetShape) => StoryInput): StoryInput => {
  const practice = practiceSet();
  return withPractice(buildStory(PRACTICE_ID, PRACTICE_FILE, practiceWorkbook(practice), 0), practice);
};

describe('the workbook importer origins (G2)', () => {
  it('WI1 workbook text gets the workbook origin', () => {
    const story = workbookOnlyPack();
    expect(story.paragraphs.length).toBeGreaterThan(0);
    expect(story.vocabulary.length).toBeGreaterThan(0);

    const paragraph = paragraphAt(story, 0);
    expect(paragraph.translation, 'the workbook paragraph text').toBe('  t-1  '.trim());
    expect(paragraph.origin, 'the workbook paragraph origin').toBe('workbook');

    const word = wordAt(story, 0);
    expect(word.translation, 'the workbook word text').toBe('  t-2  '.trim());
    expect(word.origin, 'the workbook word origin').toBe('workbook');
  });

  it('WI2 a gloss from the table gets the model origin', () => {
    const story = mixedPack();
    expect(story.vocabulary.length).toBeGreaterThan(0);

    const word = wordByTerm(story, MODEL_WORD);
    expect(word.translation, 'the gloss text').toBe(glossFor(MIXED_ID, MODEL_WORD));
    expect(word.origin, 'the gloss origin').toBe('model');
  });

  it('WI3 a paragraph without a translation gets the missing origin', () => {
    const story = workbookOnlyPack();
    expect(story.paragraphs.length).toBeGreaterThan(1);

    // Control: the neighbour paragraph holds a translation.
    const translated = paragraphAt(story, 0);
    expect(translated.translation, 'the neighbour translation').toBe('  t-1  '.trim());

    const absent = paragraphAt(story, 1);
    expect(absent.translation, 'the absent translation').toBeUndefined();
    expect(absent.origin, 'the absent origin').toBe('missing');

    expect(translated.origin, 'the neighbour origin').toBe('workbook');
  });

  it('WI4 a mixed pack reads false without an approval and a workbook pack reads true', () => {
    const mixed = mixedPack();
    expect(mixed.source.translationsGenerated, 'the mixed pack flag').toBe(true);
    expect(reviewedOf(mixed), 'the mixed pack without an approval').toBe(false);

    const only = workbookOnlyPack();
    expect('translationsGenerated' in only.source, 'the workbook pack flag').toBe(false);
    expect(reviewedOf(only), 'the workbook pack').toBe(true);
  });

  it('WI5 a mixed pack with a documented approval and approved model glosses reads true', () => {
    const pack = looseCopy(mixedPack());
    pack.source.review = { ...COMPLETE_REVIEW };

    const modelGlosses = (pack.vocabulary as Loose[]).filter((word) => word.term === MODEL_WORD);
    expect(modelGlosses.length, 'the model glosses of the mixed pack').toBe(1);
    for (const word of modelGlosses) word.review = 'approved';

    expect(reviewedOfLoose(pack), 'the approved mixed pack').toBe(true);
  });

  it('WI6 the generated flag follows the model glosses', () => {
    const mixed = mixedPack();
    expect(mixed.source.translationsGenerated, 'one model gloss sets the flag').toBe(true);

    const only = workbookOnlyPack();
    expect('translationsGenerated' in only.source, 'no model gloss leaves the flag absent').toBe(false);
  });

  it('WI7 a word with no meaning and no fallback stops the import', () => {
    // Control: the same workbook with a meaning of its own builds.
    expect(workbookOnlyPack().vocabulary.length).toBeGreaterThan(0);

    const workbook: Workbook = {
      ...baseWorkbook,
      lesson_number: '12',
      vocabulary: [
        { word: 'puppy', definition: 'a young dog', thai_definition: '  t-2  ' },
        { word: MODEL_WORD, definition: 'not calm' },
      ],
    };
    expect(() => buildStory(WORKBOOK_ONLY_ID, WORKBOOK_FILE, workbook, 0)).toThrow(/no Thai meaning for/);
  });

  it('WI8 the importer approves nothing and writes no source review', () => {
    for (const story of [workbookOnlyPack(), mixedPack()]) {
      expect(story.vocabulary.length, 'the words of the pack').toBeGreaterThan(0);
      // Control: the source object exists and holds data.
      expect(story.source.file, 'the source file').toBeTruthy();
      expect('review' in story.source, 'no source review').toBe(false);
      for (const entry of [...story.paragraphs, ...story.vocabulary, ...story.sentences]) {
        expect(entry.review, 'no entry is approved').not.toBe('approved');
      }
      expect(() => parseStoryInput(story), 'the pack parses').not.toThrow();

      const sentences = story.sentences.filter((sentence) => sentence.translation === undefined);
      expect(sentences.length, 'the sentences without a translation').toBeGreaterThan(0);
      for (const sentence of sentences) {
        expect(sentence, 'a sentence without a translation holds no marker').not.toHaveProperty('origin');
        expect(sentence, 'a sentence without a translation holds no marker').not.toHaveProperty('review');
      }
    }
  });

  it('WI9 the fixture packs keep their Thai and projection hashes', () => {
    expect(FIXTURE_IDS.length, 'the fixture packs').toBeGreaterThan(0);
    for (const id of FIXTURE_IDS) {
      const story = fixtureStory(id);
      const baseline = BASELINE[`fixture/${id}`];
      expect(baseline, `the baseline of ${id}`).toBeDefined();
      if (!baseline) throw new Error(`no baseline for ${id}`);
      expect(thaiHash(story), `the Thai hash of ${id}`).toBe(baseline.thaiHash);
      expect(projectionHash(story), `the projection hash of ${id}`).toBe(baseline.projectionHash);
    }
  });
});

describe('the practice pack markers (G4)', () => {
  it('hardcoded practice sentences get model origin and unreviewed', () => {
    const practice = practiceSet();
    expect(practice.sentences.length, 'the practice sentences').toBeGreaterThan(0);
    expect(practice.words.length, 'the practice words').toBeGreaterThan(0);

    const withPractice = withPracticeFromImporter();
    expect(typeof withPractice, 'S1: withPractice is exported by scripts/apk3d-import.ts').toBe('function');
    if (!withPractice) return;

    const story = practiceStory(withPractice);
    expect(story.sentences.length, 'the practice sentences of the pack').toBe(practice.sentences.length);
    let checked = 0;
    for (const [i, practiceSentence] of practice.sentences.entries()) {
      const id = `s-${i + 1}`;
      const sentence = story.sentences.find((entry) => entry.id === id);
      expect(sentence, `the pack sentence ${id}`).toBeDefined();
      if (!sentence) continue;
      expect(sentence.text, `${id} text`).toBe(practiceSentence.text);
      expect(sentence.translation, `${id} translation equals the STORIES value`).toBe(practiceSentence.translation);
      expect(sentence.origin, `${id} origin`).toBe('model');
      expect(sentence.review, `${id} review`).toBe('unreviewed');
      checked += 1;
    }
    expect(checked, 'the checked practice sentences').toBe(practice.sentences.length);
  });

  it('the stored practice pack carries the flag and the sentence markers the importer writes', () => {
    const stored = fixtureStory(PRACTICE_ID);
    expect(stored.sentences.length, 'the stored sentences').toBeGreaterThan(0);
    expect(stored.source.translationsGenerated, 'the stored translationsGenerated flag').toBe(true);

    const practice = practiceSet();
    const withPractice = withPracticeFromImporter();
    expect(typeof withPractice, 'S1: withPractice is exported by scripts/apk3d-import.ts').toBe('function');
    if (!withPractice) return;

    const produced = practiceStory(withPractice);
    expect(stored.sentences.length, 'the stored practice sentence count').toBe(practice.sentences.length);
    let checked = 0;
    for (const producedSentence of produced.sentences) {
      const storedSentence = stored.sentences.find((entry) => entry.id === producedSentence.id);
      expect(storedSentence, `the stored sentence ${producedSentence.id}`).toBeDefined();
      if (!storedSentence) continue;
      expect(producedSentence.translation, `${producedSentence.id} produced translation`).toBeTruthy();
      expect(storedSentence.translation, `${producedSentence.id} stored translation`).toBe(producedSentence.translation);
      expect(storedSentence.origin, `${producedSentence.id} stored origin equals the importer marker`).toBe(
        producedSentence.origin,
      );
      expect(storedSentence.review, `${producedSentence.id} stored review equals the importer marker`).toBe(
        producedSentence.review,
      );
      expect(storedSentence.origin, `${producedSentence.id} stored origin`).toBe('model');
      expect(storedSentence.review, `${producedSentence.id} stored review`).toBe('unreviewed');
      checked += 1;
    }
    expect(checked, 'the checked stored sentences').toBe(practice.sentences.length);
  });

  it('PP5 the practice pack keeps its Thai and projection hashes and the practice set counts', () => {
    const practice = practiceSet();
    const stored = fixtureStory(PRACTICE_ID);
    const baseline = BASELINE[`fixture/${PRACTICE_ID}`];
    expect(baseline, 'the baseline of the practice pack').toBeDefined();
    if (!baseline) throw new Error('no baseline for the practice pack');
    expect(thaiHash(stored), 'the Thai hash of the practice pack').toBe(baseline.thaiHash);
    expect(projectionHash(stored), 'the projection hash of the practice pack').toBe(baseline.projectionHash);
    expect(stored.vocabulary.length, 'the stored practice word count').toBe(practice.words.length);
    expect(stored.sentences.length, 'the stored practice sentence count').toBe(practice.sentences.length);
  });

  it('PP6 the other six workbook fixtures read reviewed true', () => {
    const excluded = new Set<string>([...A1_FIXTURE_IDS, PRACTICE_ID]);
    const others = FIXTURE_IDS.filter((id) => !excluded.has(id));
    expect(others.length, 'the other workbook fixtures').toBeGreaterThan(0);
    for (const id of others) {
      const story = parseStoryInput(fixtureStory(id), id);
      expect(toStoryIndexEntry(story).reviewed, `${id} reads reviewed true`).toBe(true);
    }
  });
});
