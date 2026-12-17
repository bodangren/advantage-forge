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
import { buildStory, THAI_GLOSSES, type Workbook } from '../../scripts/apk3d-import.js';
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
