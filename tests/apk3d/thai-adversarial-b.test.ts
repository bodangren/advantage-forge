/**
 * Adversarial probes for Phase 3 of the Thai localization track (duel side b).
 *
 * Each row kills a mutation that survived the Phase 3 suite at fad385e9. The row names the
 * mutation in its title. The rows pass on the current code. The file holds no Thai character:
 * every translation is an ASCII placeholder. The rows never run the bank importer `main()`.
 * Only rows ADVB22 and ADVB23 write files, and only in a new temporary folder.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  parsePracticeInput,
  parseStoryInput,
  toStoryIndexEntry,
  type StoryInput,
} from '../../src/apk3d/contracts/index.js';
import { buildBankStory } from '../../scripts/apk3d-import-bank.js';
import { buildStory, STORIES, withPractice, type Workbook } from '../../scripts/apk3d-import.js';

/** A loose JSON value, for package, saved-pack, and unparsed fixtures. */
type Loose = Record<string, any>;

const RECORD = { approved: true, reviewer: 'Reviewer B', date: '2026-12-16', recordPath: 'docs/thai-review-record.md' };

const P0 = 'Pip is a small dog. Pip runs fast.';
const P1 = 'The dog runs to Mom.';
const S1 = 'Pip is a small dog.';
const S2 = 'Pip runs fast.';
const S3 = 'The dog runs to Mom.';

/** A lesson package: two paragraphs, three sentence pairs, one word, and no markers. */
const pkgOf = (): Loose => ({
  meta: { book: 'Test', number: 1, title: 'Bank Probe', cefrLevel: 'A0', genre: 'Story', raLevel: 1 },
  text: { paragraphs: [P0, P1] },
  glossary: [{ word: 'dog', definition: 'A pet.', thai: 't-4', example: 'The dog runs fast.' }],
  bank: { mcq: [{ id: 'q1', question: 'Who runs?', options: ['Pip', 'Mom'], answer: 'Mom', evidence: P1 }] },
  thai: { paragraphs: [[{ en: S1, th: 't-1' }, { en: S2, th: 't-2' }], [{ en: S3, th: 't-3' }]] },
  images: [],
  approval: { thai: { status: 'approved' } },
});

const bank = (pkg: Loose, saved?: Loose): StoryInput =>
  (buildBankStory as unknown as (...args: unknown[]) => StoryInput)('bank-probe', 'bank-1/b001', pkg, 0, saved);

/** A saved pack of the base package with explicit reviews and a documented approval. */
const savedPack = (reviews: { paragraphs?: string; words?: string; sentences?: string } = {}): Loose => {
  const saved = JSON.parse(JSON.stringify(bank(pkgOf()))) as Loose;
  for (const entry of saved.paragraphs as Loose[]) {
    if (entry.translation === undefined) continue;
    entry.origin = 'workbook';
    entry.review = reviews.paragraphs ?? 'approved';
  }
  for (const entry of saved.vocabulary as Loose[]) {
    entry.origin = 'workbook';
    entry.review = reviews.words ?? 'approved';
  }
  for (const entry of saved.sentences as Loose[]) {
    if (entry.translation === undefined) continue;
    entry.origin = 'workbook';
    entry.review = reviews.sentences ?? 'approved';
  }
  saved.source.review = { ...RECORD };
  return saved;
};

/** Every pair of the package gets the approved marker. The Thai text stays the same. */
const approveEveryPair = (pkg: Loose): Loose => {
  for (const list of pkg.thai.paragraphs as Loose[][]) for (const pair of list) pair.review = 'approved';
  return pkg;
};

const reviewed = (story: unknown): boolean => toStoryIndexEntry(story as StoryInput).reviewed;

describe('adversarial b: a package marker cannot approve text that the reviewer left unreviewed', () => {
  it('ADVB1 an approved marker on an unchanged word saved as unreviewed drops source.review (kills old !== undefined at :311)', () => {
    // Control: the saved pack with every entry approved reads reviewed, and a re-asserted marker on
    // unchanged saved-approved text keeps the record (the Green decision of the remediation).
    const allApproved = savedPack();
    expect(reviewed(parseStoryInput(allApproved)), 'control: the saved pack reads reviewed').toBe(true);
    const reassert = pkgOf();
    reassert.glossary[0].review = 'approved';
    const kept = bank(reassert, allApproved);
    expect(kept.source.review, 'control: the re-asserted marker keeps the record').toEqual(RECORD);
    expect(reviewed(kept), 'control: the re-asserted marker reads reviewed').toBe(true);

    // The reviewer left the word unreviewed. The package marker may approve it, but the record
    // does not cover it, so the record goes and the pack reads unreviewed.
    const saved = savedPack({ words: 'unreviewed' });
    expect(reviewed(parseStoryInput(saved)), 'the saved pack with an unreviewed word').toBe(false);
    const story = bank(reassert, saved);
    expect(story.vocabulary[0]?.review, 'the marker approves the word').toBe('approved');
    expect(story.source.review, 'the record that does not cover the word').toBeUndefined();
    expect(reviewed(story), 'the pack with a word that no reviewer approved').toBe(false);
  });

  it('ADVB2 approved pair markers on unchanged paragraphs saved as unreviewed drop source.review (kills :306)', () => {
    const saved = savedPack({ paragraphs: 'unreviewed' });
    expect(reviewed(parseStoryInput(saved)), 'the saved pack with unreviewed paragraphs').toBe(false);
    const story = bank(approveEveryPair(pkgOf()), saved);
    const paragraphs = story.paragraphs.filter((entry) => entry.translation !== undefined);
    expect(paragraphs.length, 'the translated paragraphs').toBe(2);
    for (const entry of paragraphs) expect(entry.review, 'the marker approves the paragraph').toBe('approved');
    // Control: the sentences match saved approved sentences, so only the paragraphs are uncovered.
    for (const entry of story.sentences) expect(entry.review, 'the sentence review').toBe('approved');
    expect(story.source.review, 'the record that does not cover the paragraphs').toBeUndefined();
    expect(reviewed(story), 'the pack with paragraphs that no reviewer approved').toBe(false);
  });

  it('ADVB3 approved pair markers on unchanged sentences saved as unreviewed drop source.review (kills :317)', () => {
    const saved = savedPack({ sentences: 'unreviewed' });
    expect(reviewed(parseStoryInput(saved)), 'the saved pack with unreviewed sentences').toBe(false);
    const story = bank(approveEveryPair(pkgOf()), saved);
    expect(story.sentences.length, 'the sentences').toBe(3);
    for (const entry of story.sentences) expect(entry.review, 'the marker approves the sentence').toBe('approved');
    // Control: the paragraphs match saved approved paragraphs, so only the sentences are uncovered.
    for (const entry of story.paragraphs) expect(entry.review, 'the paragraph review').toBe('approved');
    expect(story.source.review, 'the record that does not cover the sentences').toBeUndefined();
    expect(reviewed(story), 'the pack with sentences that no reviewer approved').toBe(false);
  });
});

const sentenceOf = (story: StoryInput, text: string): Loose => {
  const sentence = story.sentences.find((entry) => entry.text === text);
  if (!sentence) throw new Error(`no sentence "${text}"`);
  return sentence as Loose;
};

describe('adversarial b: marker conflicts', () => {
  it('ADVB11 two pairs with one text and another review conflict, whatever their order', () => {
    // Control: two identical approved pairs are no conflict.
    const same = pkgOf();
    same.thai.paragraphs[0] = [
      { en: S1, th: 't-1', review: 'approved' },
      { en: S1, th: 't-1', review: 'approved' },
    ];
    expect(sentenceOf(bank(same), S1).review, 'control: identical pairs').toBe('approved');
    // The last pair is the sentence translation. With the approved pair last, only the conflict
    // check keeps the sentence unreviewed.
    const pkg = pkgOf();
    pkg.thai.paragraphs[0] = [
      { en: S1, th: 't-1', review: 'unreviewed' },
      { en: S1, th: 't-1', review: 'approved' },
    ];
    expect(sentenceOf(bank(pkg), S1).review, 'a review conflict with the approved pair last').toBe('unreviewed');
  });

  it('ADVB12 two pairs with one text and another origin conflict', () => {
    const pkg = pkgOf();
    pkg.thai.paragraphs[0] = [
      { en: S1, th: 't-1', origin: 'model', review: 'approved' },
      { en: S1, th: 't-1', origin: 'workbook', review: 'approved' },
    ];
    const story = bank(pkg);
    expect(sentenceOf(story, S1).review, 'an origin conflict').toBe('unreviewed');
    expect(story.paragraphs[0]?.review, 'the paragraph of an origin conflict').toBe('unreviewed');
  });

  it('ADVB13 a conflict with no marker blocks the saved decision of the sentence', () => {
    const saved = savedPack();
    // Two pairs for S1 with another Thai text and no marker. The last pair holds the saved Thai
    // text, so only the conflict check stops the saved approval.
    const pkg = pkgOf();
    pkg.thai.paragraphs[0] = [{ en: S1, th: 't-9' }, { en: S1, th: 't-1' }, { en: S2, th: 't-2' }];
    const story = bank(pkg, saved);
    expect(sentenceOf(story, S1).translation, 'the sentence keeps the saved Thai text').toBe('t-1');
    expect(sentenceOf(story, S2).review, 'control: the unchanged sentence keeps its approval').toBe('approved');
    expect(sentenceOf(story, S1).review, 'the conflicting sentence').toBe('unreviewed');
  });
});

describe('adversarial b: the saved-pack match keys of a repeat import', () => {
  it('ADVB14 a changed Thai sentence with no marker loses its saved approval', () => {
    const pkg = pkgOf();
    pkg.thai.paragraphs[0][0].th = 't-1x';
    const story = bank(pkg, savedPack());
    expect(sentenceOf(story, S2).review, 'control: the unchanged sentence').toBe('approved');
    expect(sentenceOf(story, S1).translation, 'the new Thai text').toBe('t-1x');
    expect(sentenceOf(story, S1).review, 'the changed sentence').toBe('unreviewed');
  });

  it('ADVB15 a changed English paragraph with the same Thai text and no marker loses its saved approval', () => {
    const pkg = pkgOf();
    pkg.text.paragraphs = [P0, 'The dog runs to Dad.'];
    const story = bank(pkg, savedPack());
    expect(story.paragraphs[0]?.review, 'control: the unchanged paragraph').toBe('approved');
    expect(story.paragraphs[1]?.translation, 'the paragraph keeps its Thai text').toBe('t-3');
    expect(story.paragraphs[1]?.review, 'the paragraph with new English text').toBe('unreviewed');
    expect(reviewed(story), 'the pack with new English text').toBe(false);
  });

  it('ADVB16 a changed Thai paragraph with no marker loses its saved approval', () => {
    const pkg = pkgOf();
    pkg.thai.paragraphs[1][0].th = 't-3x';
    const story = bank(pkg, savedPack());
    expect(story.paragraphs[0]?.review, 'control: the unchanged paragraph').toBe('approved');
    expect(story.paragraphs[1]?.review, 'the paragraph with new Thai text').toBe('unreviewed');
  });

  it('ADVB17 a changed word definition loses the saved approval of the word', () => {
    const pkg = pkgOf();
    pkg.glossary[0].definition = 'A small pet.';
    const story = bank(pkg, savedPack());
    expect(story.paragraphs[0]?.review, 'control: the unchanged paragraph').toBe('approved');
    expect(story.vocabulary[0]?.review, 'the word with a new definition').toBe('unreviewed');
  });

  it('ADVB18 an incoming unreviewed pair marker wins over a saved approved paragraph and sentence', () => {
    const pkg = pkgOf();
    pkg.thai.paragraphs[1][0].review = 'unreviewed';
    const story = bank(pkg, savedPack());
    expect(story.paragraphs[0]?.review, 'control: the paragraph with no marker').toBe('approved');
    expect(story.paragraphs[1]?.review, 'the paragraph with an unreviewed marker').toBe('unreviewed');
    expect(sentenceOf(story, S3).review, 'the sentence with an unreviewed marker').toBe('unreviewed');
  });

  it('ADVB19 a saved entry with no review field becomes an explicit unreviewed entry', () => {
    const saved = savedPack();
    delete saved.vocabulary[0].review;
    expect(saved.vocabulary[0].origin, 'the saved word origin').toBe('workbook');
    const story = bank(pkgOf(), saved);
    expect(story.vocabulary[0]?.origin, 'the kept origin').toBe('workbook');
    expect(story.vocabulary[0]?.review, 'the importer approves nothing on its own').toBe('unreviewed');
  });

  it('ADVB20 a record path that names a folder drops source.review', () => {
    const control = bank(pkgOf(), savedPack());
    expect(control.source.review, 'control: the record file keeps the record').toEqual(RECORD);
    const saved = savedPack();
    saved.source.review.recordPath = 'docs';
    const story = bank(pkgOf(), saved);
    expect(story.source.review, 'a folder is no record file').toBeUndefined();
    expect(reviewed(story), 'the pack with no record').toBe(false);
  });

  it('ADVB21 an untranslated paragraph does not make a workbook pack generated', () => {
    const pkg = pkgOf();
    pkg.glossary[0].origin = 'workbook';
    for (const list of pkg.thai.paragraphs as Loose[][]) for (const p of list) p.origin = 'workbook';
    // Control: every entry is a workbook entry, so the flag is absent.
    expect('translationsGenerated' in bank(pkg).source, 'control: the workbook pack').toBe(false);
    pkg.text.paragraphs = [P0, P1, 'Mom smiles.'];
    const story = bank(pkg);
    expect(story.paragraphs[2]?.origin, 'the untranslated paragraph').toBe('missing');
    expect('translationsGenerated' in story.source, 'the workbook pack with an untranslated paragraph').toBe(false);
  });
});

/** A small valid story with one translated entry of each kind. */
const storyOf = (): Loose => ({
  schemaVersion: 1,
  id: 'probe-story',
  title: 'Probe Story',
  series: 'Probe',
  lesson: 1,
  level: 'A0',
  genre: 'Story',
  paragraphs: [{ text: 'Pip runs. Pip is fast.', translation: 't-1', origin: 'model', review: 'approved' }],
  images: [],
  vocabulary: [{ id: 'w-pip', term: 'Pip', translation: 't-2', definition: 'A dog.', origin: 'model', review: 'approved' }],
  sentences: [{ id: 's-1', text: 'Pip runs.', words: ['Pip', 'runs.'], translation: 't-3', paragraph: 0, origin: 'model', review: 'approved' }],
  fills: [],
  questions: [],
  source: { file: 'probe.json', translationsGenerated: true, review: { ...RECORD } },
});

describe('adversarial b: the schema edges', () => {
  it('ADVB4 a day of 00 is not a calendar date (kills the removed day < 1 check)', () => {
    expect(() => parseStoryInput(storyOf()), 'control: the probe story parses').not.toThrow();
    const withDate = (date: string): Loose => {
      const story = storyOf();
      story.source.review.date = date;
      return story;
    };
    expect(() => parseStoryInput(withDate('2026-12-01')), 'control: day 01 parses').not.toThrow();
    expect(() => parseStoryInput(withDate('2026-12-00')), 'day 00').toThrow(/date/);
    expect(() => parseStoryInput(withDate('2024-02-00')), 'day 00 in a leap February').toThrow(/date/);
  });

  it('ADVB5 a backslash alone and a drive letter alone are rejected in recordPath', () => {
    const withPath = (recordPath: string): Loose => {
      const story = storyOf();
      story.source.review.recordPath = recordPath;
      return story;
    };
    expect(() => parseStoryInput(withPath('docs/sub/record.md')), 'control: a plain relative path').not.toThrow();
    // Each value breaks exactly one rule, so each check needs its own value.
    expect(() => parseStoryInput(withPath('docs\\thai-review-record.md')), 'a backslash, no drive').toThrow(/recordPath/);
    expect(() => parseStoryInput(withPath('C:docs/thai-review-record.md')), 'a drive, no backslash').toThrow(/recordPath/);
  });

  it('ADVB6 a practice word with origin missing is rejected (a practice word always has a translation)', () => {
    const practice = (origin: string): Loose => ({
      schemaVersion: 1,
      id: 'saved',
      level: 'A0',
      vocabulary: [{ id: 'w-pip', term: 'Pip', translation: 't-2', origin }],
      sentences: [],
    });
    expect(() => parsePracticeInput(practice('model')), 'control: origin model parses').not.toThrow();
    expect(() => parsePracticeInput(practice('missing')), 'origin missing with a translation').toThrow(/origin/);
  });
});

describe('adversarial b: the derivation on objects that skipped the parser', () => {
  it('ADVB7 a whitespace-only translation is no translation and is not counted', () => {
    const story = storyOf();
    expect(reviewed(story), 'control: the approved probe story reads reviewed').toBe(true);
    story.paragraphs.push({ text: 'Pip sleeps.', translation: 't-5', origin: 'model' });
    expect(reviewed(story), 'control: a translated model paragraph with no review reads unreviewed').toBe(false);
    story.paragraphs[1].translation = ' \t ';
    expect(reviewed(story), 'a whitespace-only model paragraph is not counted').toBe(true);
  });

  it('ADVB8 a missing paragraph list or source object does not throw', () => {
    const noParagraphs = storyOf();
    delete noParagraphs.paragraphs;
    expect(() => toStoryIndexEntry(noParagraphs as unknown as StoryInput), 'no paragraphs').not.toThrow();
    expect(reviewed(noParagraphs), 'no paragraphs: the other entries are approved').toBe(true);

    const noSource = storyOf();
    delete noSource.source;
    expect(() => toStoryIndexEntry(noSource as unknown as StoryInput), 'no source').not.toThrow();
    expect(reviewed(noSource), 'no source: approved entries with no evidence').toBe(false);
  });

  it('ADVB9 a truthy approved value that is not true is no documented approval', () => {
    for (const approved of ['yes', 1, 'true']) {
      const story = storyOf();
      story.source.review.approved = approved;
      expect(reviewed(story), `approved ${JSON.stringify(approved)} with approved entries`).toBe(false);
    }
  });
});

describe('adversarial b: the sentence review list', () => {
  const script = join(process.cwd(), 'scripts', 'thai-sentence-review-list.mjs');

  /** Writes the packs into a new temporary folder, runs the list script, and returns the list. */
  const listOf = (packs: Record<string, Loose>, index?: Loose[]): string => {
    const dir = mkdtempSync(join(tmpdir(), 'thai-adversarial-b-'));
    try {
      for (const [id, story] of Object.entries(packs)) {
        mkdirSync(join(dir, 'packs', id), { recursive: true });
        writeFileSync(join(dir, 'packs', id, 'story.json'), JSON.stringify(story));
      }
      if (index) writeFileSync(join(dir, 'packs', 'index.json'), JSON.stringify(index));
      const out = join(dir, 'list.md');
      const result = spawnSync(process.execPath, [script, '--packs', join(dir, 'packs'), '--out', out], {
        encoding: 'utf8',
      });
      expect(result.status, `the list script exit: ${result.stderr}`).toBe(0);
      return readFileSync(out, 'utf8');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  const pack = (id: string, sentence: Loose, generated = true): Loose => ({
    id,
    source: { file: 'probe.json', ...(generated ? { translationsGenerated: true } : {}) },
    sentences: [{ id: 's-1', text: 'Pip runs.', words: ['Pip', 'runs.'], translation: 't-3', ...sentence }],
  });

  it('ADVB22 a pack folder that the index does not name is still listed', () => {
    const list = listOf(
      { 'pack-a': pack('pack-a', { origin: 'model' }), 'pack-b': pack('pack-b', { origin: 'model' }) },
      [{ id: 'pack-a' }],
    );
    expect(list, 'control: the pack the index names').toContain('| pack-a | s-1 |');
    expect(list, 'the pack the index does not name').toContain('| pack-b | s-1 |');
  });

  it('ADVB23 a sentence with no markers in a generated pack is listed (rule 5)', () => {
    const list = listOf({ 'pack-a': pack('pack-a', {}), 'pack-b': pack('pack-b', {}, false) });
    expect(list, 'the generated pack with no markers').toContain('| pack-a | s-1 |');
    expect(list, 'control: the legacy workbook pack with no markers').not.toContain('| pack-b |');
  });
});

describe('adversarial b: the practice pack flag', () => {
  it('ADVB10 withPractice sets translationsGenerated on a pack whose workbook meanings are all present', () => {
    const entry = STORIES.find((story) => story.practice !== undefined);
    const practice = entry?.practice;
    expect(practice, 'a STORIES entry with a practice set').toBeDefined();
    if (!entry || !practice) return;
    const workbook: Workbook = {
      lesson_title: 'Practice Lesson',
      cefr_level: 'CEFR A0',
      lesson_number: '1',
      article_paragraphs: practice.sentences.map((sentence) => ({ text: sentence.text })),
      comprehension_questions: [{ number: 1, question: 'Who is Pip?', options: ['Pip', 'Mom'] }],
      mc_answers: [{ number: 1, letter: 'A', text: 'Pip' }],
      vocabulary: practice.words.map((word) => ({ word, definition: 'a test word', thai_definition: 't-2' })),
    };
    const story = buildStory(entry.id, 'origins-2-a0/01-Practice _workbook.json', workbook, 0);
    // Control: every meaning comes from the workbook, so the importer does not set the flag.
    expect('translationsGenerated' in story.source, 'control: the workbook pack has no flag').toBe(false);
    const practicePack = withPractice(story, practice);
    expect(practicePack.source.translationsGenerated, 'the practice pack flag').toBe(true);
  });
});
