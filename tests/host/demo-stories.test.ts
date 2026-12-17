import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseStoryIndex, parseStoryInput, toStoryIndexEntry } from '../../src/apk3d/contracts/index.js';
import { createI18n, hasKey } from '../../src/apk3d/i18n/catalog.js';
import hostStrings from '../../src/host/strings.en.js';
import { BASELINE, DEMO_IDS, demoStory, fixtureStory, projectionHash, thaiHash } from '../apk3d/thai-hash.js';
import type { RawEntry, RawStory } from '../apk3d/thai-hash.js';

const DIR = join(process.cwd(), 'demo', 'public', 'stories');
const index = parseStoryIndex(JSON.parse(readFileSync(join(DIR, 'index.json'), 'utf8')));
// The Thai range is written with escapes so that this file holds no Thai character (H6).
const THAI = /[\u0E00-\u0E7F]/;

describe('the published demo stories (one extra article per level)', () => {
  it('lists four stories, one for each of Pre-A1, A0, A0+ and A1', () => {
    expect(index.map((s) => s.level)).toEqual(['Pre-A1', 'A0', 'A0+', 'A1']);
  });

  for (const entry of index) {
    describe(entry.id, () => {
      const story = parseStoryInput(JSON.parse(readFileSync(join(DIR, entry.id, 'story.json'), 'utf8')), entry.id);

      it('has a Thai translation for every paragraph and every word', () => {
        expect(story.paragraphs.every((p) => THAI.test(p.translation ?? ''))).toBe(true);
        expect(story.vocabulary.every((w) => THAI.test(w.translation))).toBe(true);
      });

      it('has recorded audio whose files exist and whose sentences follow the story', () => {
        const audio = story.audio!;
        expect(existsSync(join(DIR, entry.id, audio.article))).toBe(true);
        expect(existsSync(join(DIR, entry.id, audio.words!))).toBe(true);
        audio.sentences.forEach((s, i) => {
          expect(story.paragraphs[s.paragraph]!.text).toContain(s.text);
          if (i > 0) expect(s.start).toBeGreaterThanOrEqual(audio.sentences[i - 1]!.end);
        });
        for (const w of audio.wordTimes!) expect(w.end).toBeGreaterThan(w.start);
      });

      it('has its pictures', () => {
        for (const image of story.images) expect(existsSync(join(DIR, entry.id, image))).toBe(true);
      });
    });
  }
});

// ---------------------------------------------------------------- G5b: the demo pack migration
// Rows DM1 to DM9 of section 6 of the Thai localization test strategy.
// The rows read the four demo packs, the demo index, and the review record from disk. They hold no
// Thai character (H6): the hash helper reads the Thai text from the packs and the test never types
// it. The rows write nothing and run no importer (H7).

/** The approval record of track `game_thai_localization_20260928`. */
const RECORD_PATH = 'docs/thai-review-record.md';
const RECORD_FILE = join(process.cwd(), RECORD_PATH);
const recordText = readFileSync(RECORD_FILE, 'utf8');

/** The `source.review` object of a raw pack. */
type SourceReview = {
  approved?: boolean | undefined;
  reviewer?: string | undefined;
  date?: string | undefined;
  recordPath?: string | undefined;
};

/** True when the entry holds a translation to review. */
const hasTranslation = (entry: RawEntry): boolean =>
  typeof entry.translation === 'string' && entry.translation.trim() !== '';

/** The cells of one Markdown table row. */
const cellsOf = (line: string): string[] =>
  line
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim());

/**
 * The labeled integer of the "Glosses" column in the record row that names the pack id. The column
 * comes from the table header, so no other number in the file can satisfy the check (A3).
 */
const glossCountOf = (id: string): number => {
  const rows = recordText.split('\n').filter((line) => line.trim().startsWith('|'));
  const header = rows.find((line) => cellsOf(line).includes('Glosses'));
  expect(header, 'the record table has a Glosses column').toBeDefined();
  const column = cellsOf(header!).indexOf('Glosses');
  expect(column, 'the Glosses column has an index').toBeGreaterThan(-1);
  const row = rows.find((line) => cellsOf(line)[0] === `\`${id}\``);
  expect(row, `the record names ${id}`).toBeDefined();
  const value = cellsOf(row!)[column]!;
  expect(value, `the Glosses cell of ${id} holds a labeled integer`).toMatch(/^\d+$/);
  return Number(value);
};

/** The index row of a pack derived from its raw JSON. */
const derivedRow = (story: RawStory) => toStoryIndexEntry(parseStoryInput(JSON.parse(JSON.stringify(story))));

describe('the demo packs carry the review state (G5b)', () => {
  it('DM1 each demo pack carries a documented approval from the record', () => {
    expect(existsSync(RECORD_FILE), 'the approval record exists').toBe(true);
    expect(recordText.trim().length, 'the approval record is not empty').toBeGreaterThan(0);
    for (const id of DEMO_IDS) {
      const pack = demoStory(id);
      expect(pack.source.translationsGenerated, `${id} translationsGenerated`).toBe(true);
      const review = pack.source.review as SourceReview | undefined;
      expect(review, `${id} source.review`).toBeDefined();
      expect(review!.approved, `${id} source.review.approved`).toBe(true);
      expect(String(review!.reviewer), `${id} source.review.reviewer`).toMatch(/Daniel/);
      expect(review!.date, `${id} source.review.date`).toBe('2026-12-16');
      expect(review!.recordPath, `${id} source.review.recordPath`).toBe(RECORD_PATH);
    }
  });

  it('DM2 paragraph and vocabulary entries are model origin and approved', () => {
    for (const id of DEMO_IDS) {
      const pack = demoStory(id);
      const paragraphs = pack.paragraphs.filter(hasTranslation);
      expect(paragraphs.length, `${id} paragraphs with a translation`).toBeGreaterThan(0);
      expect(pack.vocabulary.length, `${id} vocabulary entries`).toBeGreaterThan(0);
      for (const paragraph of paragraphs) {
        expect(paragraph.origin, `${id} paragraph origin`).toBe('model');
        expect(paragraph.review, `${id} paragraph review`).toBe('approved');
      }
      for (const word of pack.vocabulary) {
        expect(word.origin, `${id} word origin`).toBe('model');
        expect(word.review, `${id} word review`).toBe('approved');
      }
      // The record counts glosses: the paragraph and vocabulary entries. The sentence approvals
      // are checked separately in DM3 and DM9.
      const approved = [...pack.paragraphs, ...pack.vocabulary].filter(
        (entry) => entry.review === 'approved',
      ).length;
      const recorded = glossCountOf(id);
      expect(recorded, `${id} recorded gloss count`).toBeGreaterThan(0);
      expect(approved, `${id} approved gloss entries`).toBe(recorded);
    }
  });

  it('DM3 sentence translations are model origin and approved', () => {
    // Guard (A4): the loop over untranslated sentences must have members, or it passes vacuously.
    const untranslatedTotal = DEMO_IDS.flatMap((id) =>
      demoStory(id).sentences.filter((sentence) => !hasTranslation(sentence)),
    );
    expect(untranslatedTotal.length, 'the demo packs hold sentences with no translation').toBeGreaterThan(0);
    let translatedSentences = 0;
    for (const id of DEMO_IDS) {
      const pack = demoStory(id);
      const translated = pack.sentences.filter(hasTranslation);
      const untranslated = pack.sentences.filter((sentence) => !hasTranslation(sentence));
      expect(translated.length, `${id} sentences with a translation`).toBeGreaterThan(0);
      for (const sentence of translated) {
        expect(sentence.origin, `${id} sentence origin`).toBe('model');
        expect(sentence.review, `${id} sentence review`).toBe('approved');
      }
      for (const sentence of untranslated) {
        expect(sentence.review, `${id} untranslated sentence review`).not.toBe('approved');
        expect(sentence.origin, `${id} untranslated sentence origin`).not.toBe('model');
      }
      translatedSentences += translated.length;
    }
    expect(translatedSentences, 'the translated sentences of the four packs').toBeGreaterThan(0);
  });

  it('DM4 the demo index rows match the packs and each pack reads reviewed true', () => {
    expect(index.map((row) => row.id), 'the demo index order').toEqual([...DEMO_IDS]);
    expect(index.map((row) => row.level), 'the demo index levels').toEqual(['Pre-A1', 'A0', 'A0+', 'A1']);
    for (const row of index) {
      expect(derivedRow(demoStory(row.id)), `${row.id} index row`).toEqual(row);
      expect(row.reviewed, `${row.id} index row reviewed`).toBe(true);
    }
  });

  it('DM5 each demo row reads true because the sentences are approved', () => {
    for (const id of DEMO_IDS) {
      const row = index.find((candidate) => candidate.id === id);
      expect(row, `${id} index row`).toBeDefined();
      expect(row!.reviewed, `${id} index row reviewed`).toBe(true);
      const pack = demoStory(id);
      expect(derivedRow(pack).reviewed, `${id} derived reviewed`).toBe(true);
      // The true result comes from the sentence approvals: a clone with every translated sentence
      // marked unreviewed reads false.
      const clone = JSON.parse(JSON.stringify(pack)) as RawStory;
      let resetSentences = 0;
      for (const sentence of clone.sentences) {
        if (!hasTranslation(sentence)) continue;
        sentence.review = 'unreviewed';
        resetSentences += 1;
      }
      expect(resetSentences, `${id} sentences with a translation`).toBeGreaterThan(0);
      expect(derivedRow(clone).reviewed, `${id} clone with unreviewed sentences`).toBe(false);
    }
  });

  it('DM6 the thai text hash is unchanged', () => {
    for (const id of DEMO_IDS) {
      const baseline = BASELINE[`demo/${id}`];
      expect(baseline, `the baseline table names ${id}`).toBeDefined();
      expect(thaiHash(demoStory(id)), `${id} thai hash`).toBe(baseline!.thaiHash);
      expect(projectionHash(demoStory(id)), `${id} projection hash`).toBe(baseline!.projectionHash);
    }
    // The helper self-test: one changed Thai character and one moved translation change the hash.
    const pack = demoStory(DEMO_IDS[0]);
    const translations = [...pack.paragraphs, ...pack.vocabulary, ...pack.sentences].map((entry) =>
      entry.translation ?? '',
    );
    const source = translations.find((text) => {
      const characters = [...text];
      return characters.findIndex((character, i) => i > 0 && character !== characters[0]) > 0;
    });
    expect(source, 'a Thai translation with two different characters').toBeDefined();
    const characters = [...source!];
    const at = characters.findIndex((character, i) => i > 0 && character !== characters[0]);
    characters[at] = characters[0]!;
    const changed = characters.join('');
    expect(changed, 'the changed Thai character').not.toBe(source);
    const mutated = { ...pack, paragraphs: [{ ...pack.paragraphs[0]!, translation: changed }, ...pack.paragraphs.slice(1)] };
    expect(thaiHash(mutated), 'a changed Thai character').not.toBe(thaiHash(pack));
    const first = pack.paragraphs[0]!.translation;
    const second = pack.paragraphs[1]!.translation;
    expect(second, 'two different paragraph translations').not.toBe(first);
    const moved = { ...pack, paragraphs: [{ ...pack.paragraphs[0]!, translation: second }, ...pack.paragraphs.slice(1)] };
    expect(thaiHash(moved), 'a translation moved to another entry').not.toBe(thaiHash(pack));
  });

  it('DM7 the A1 fixtures read reviewed false and carry no approval', () => {
    const fixtureIndex = parseStoryIndex(
      JSON.parse(readFileSync(join(process.cwd(), 'tests', 'fixtures', 'stories', 'index.json'), 'utf8')),
    );
    for (const id of ['the-new-student', 'the-school-garden']) {
      const pack = fixtureStory(id);
      expect(pack.source.review, `${id} source.review`).toBeUndefined();
      expect(derivedRow(pack).reviewed, `${id} derived reviewed`).toBe(false);
      const row = fixtureIndex.find((candidate) => candidate.id === id);
      expect(row, `${id} fixture index row`).toBeDefined();
      expect(row!.reviewed, `${id} fixture index row reviewed`).toBe(false);
    }
  });

  it('DM8 the review record names every demo pack', () => {
    expect(existsSync(RECORD_FILE), 'the approval record exists').toBe(true);
    expect(recordText.trim().length, 'the approval record is not empty').toBeGreaterThan(0);
    for (const id of DEMO_IDS) {
      expect(recordText.includes(`\`${id}\``), `the record names ${id}`).toBe(true);
      expect(glossCountOf(id), `${id} recorded gloss count`).toBeGreaterThan(0);
    }
  });

  it('DM9 the review record holds the sentence review answer', () => {
    expect(existsSync(RECORD_FILE), 'the approval record exists').toBe(true);
    let sentenceCount = 0;
    for (const id of DEMO_IDS) {
      const translated = demoStory(id).sentences.filter(hasTranslation);
      expect(translated.length, `${id} sentences with a translation`).toBeGreaterThan(0);
      sentenceCount += translated.length;
    }
    expect(sentenceCount, 'the translated sentences of the four packs').toBeGreaterThan(0);
    expect(recordText.includes('Z28zcy1Xa3czS1QtaFhUZw'), 'the record names the Google Task id').toBe(true);
    expect(recordText.includes('S3V6c2NRd1VMLVliUWU1aw'), 'the record names the reply subtask id').toBe(true);
    expect(recordText.includes('2026-12-17'), 'the record names the answer date').toBe(true);
    expect(
      recordText.includes(`${sentenceCount} sentences approved, no correction`),
      'the record states that Daniel approved the sentences with no correction',
    ).toBe(true);
  });
});

// ---------------------------------------------------------------- G6: the unreviewed warning catalog
// Row UW1 of the test strategy. The wording is public-facing text (default D7): this row limits
// only its length, digits, tags, and Thai characters. The test holds no Thai literal (H6).

describe('the unreviewed warning catalog (G6)', () => {
  const KEYS = ['host.selector.unreviewed', 'host.reader.unreviewed'] as const;
  const t = createI18n([hostStrings]).t;

  it('UW1 the warning strings exist in the english catalog', () => {
    for (const key of KEYS) {
      expect(hasKey(hostStrings, key), `${key} exists in the English catalog`).toBe(true);
      const text = t(key);
      expect(text, `${key} resolves to text`).not.toBe(key);
      const trimmed = text.trim();
      expect(trimmed.length, `${key} is not empty`).toBeGreaterThan(0);
      expect(THAI.test(text), `${key} holds no Thai character`).toBe(false);
      expect(/\d/.test(text), `${key} holds no digit`).toBe(false);
      expect(/<[a-z/][^>]*>/i.test(text), `${key} holds no HTML tag`).toBe(false);
      const words = trimmed.split(/\s+/).filter(Boolean);
      expect(words.length, `${key} has at least one word`).toBeGreaterThan(0);
      expect(words.length, `${key} has 25 words or fewer`).toBeLessThanOrEqual(25);
    }
  });
});
