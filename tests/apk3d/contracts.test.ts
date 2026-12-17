import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  APK3D_CAPABILITIES,
  CARTRIDGE_3D_RUNTIME_API_VERSION,
  DEVICE_REQUIREMENTS_DEFAULT,
  MODEL_LICENSE,
  baseLevel,
  calculateXP,
  cartridge3DManifestSchema,
  classBossDamage,
  fromStoryPack,
  gameBriefingSchema,
  gameResultsSchema,
  isCompatible,
  missingFor,
  parsePracticeInput,
  parseStoryInput,
  modelPackSchema,
  normalizeCefrLevel,
  parseStoryIndex,
  practiceInputSchema,
  practiceOf,
  runtimeCartridgeManifestSchema,
  runtimeEdition3DSchema,
  sentenceInputSchema,
  starsFor,
  starsOf,
  storyGameEvidenceSchema,
  storyIndexEntrySchema,
  storyInputSchema,
  toGameResults,
  toOutcome,
  toPracticeInput,
  toSentenceInput,
  toStoryIndexEntry,
  toVocabularyInput,
  validateCartridge3DManifest,
  vocabularyInputSchema,
  type Cartridge3DManifest,
  type StoryGameEvidence,
  type StoryGameEvidenceItem,
  type StoryInput,
} from '../../src/apk3d/contracts/index.js';

const STORIES_DIR = join(process.cwd(), 'tests', 'fixtures', 'stories');
const STORY_IDS = readdirSync(STORIES_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

/** The pack files on disk (StoryInput, written by scripts/apk3d-import.ts). */
const loadStory = (id: string): StoryInput =>
  parseStoryInput(readJson(join(STORIES_DIR, id, 'story.json')), id);

/** The A1 stories: no images, generated Thai glosses, `reviewed: false`. */
const GENERATED_IDS = ['the-new-student', 'the-school-garden'];
/** The practice pack: three practice sentences carry model origin and unreviewed (G4). */
const PRACTICE_ID = 'pip-the-curious-puppy-feels';
/** Packs whose `source.translationsGenerated` flag is true: the two A1 stories and the practice pack. */
const FLAGGED_IDS = [...GENERATED_IDS, PRACTICE_ID];
/** Packs that keep only a chosen practice set (scripts/apk3d-import.ts `practice`): exact counts. */
const PRACTICE_IDS: Record<string, { words: number; sentences: number }> = { 'pip-the-curious-puppy-feels': { words: 6, sentences: 3 } };

const manifest = (over: Partial<Cartridge3DManifest> = {}): Cartridge3DManifest =>
  validateCartridge3DManifest({
    id: 'potion-rush',
    title: 'Potion Rush',
    description: 'Serve every customer the sentence they ask for.',
    runtimeApiVersion: CARTRIDGE_3D_RUNTIME_API_VERSION,
    inputMode: 'sentence',
    requiredAssetBindings: [],
    capabilities: [...APK3D_CAPABILITIES],
    renderers: ['three'],
    simulation: 'realtime',
    orientation: 'portrait',
    levels: ['A0', 'A1'],
    needs: { sentences: 2 },
    requiredModelBindings: ['hero.knight', 'set.shop'],
    packs: ['heroes', 'potion-shop'],
    device: {},
    budget: { firstLoadBytes: 4_000_000, totalBytes: 6_000_000 },
    briefingKey: 'potionRush',
    ...over,
  });

const item = (over: Partial<StoryGameEvidenceItem> = {}): StoryGameEvidenceItem => ({
  itemId: 'w-brave',
  itemKind: 'word',
  label: 'brave',
  attempts: 1,
  correctFirstTry: true,
  solved: true,
  ...over,
});

const evidence = (items: StoryGameEvidenceItem[]): StoryGameEvidence =>
  storyGameEvidenceSchema.parse({
    schemaVersion: 1,
    kind: 'story-game',
    gameId: 'monster-encounters',
    inputId: 'pip-is-brave',
    level: 'A0',
    seed: 7,
    durationMs: 120_000,
    items,
    practice: practiceOf(items),
  });

describe('story input', () => {
  it('finds the nine real story packs', () => {
    expect(STORY_IDS.sort()).toEqual([
      'fun-day-at-the-beach',
      'pip-and-the-red-car',
      'pip-is-brave',
      'pip-sees-colors',
      'pip-the-curious-puppy-feels',
      'pips-happy-night',
      'squeaky-the-small-mouse',
      'the-new-student',
      'the-school-garden',
    ]);
  });

  it.each(STORY_IDS)('accepts the real pack %s as written by the importer', (id) => {
    const story = loadStory(id);
    const generated = GENERATED_IDS.includes(id);
    expect(storyInputSchema.safeParse(story).success).toBe(true);
    expect(story.schemaVersion).toBe(1);
    expect(story.id).toBe(id);
    expect(story.level).toBe(generated ? 'A1' : 'A0');
    expect(story.source.translationsGenerated).toBe(FLAGGED_IDS.includes(id) ? true : undefined);
    expect(story.images.length).toBe(generated ? 0 : 3);
    expect(story.vocabulary.length).toBeGreaterThan(0);
    const practice = PRACTICE_IDS[id];
    if (practice) {
      expect(story.vocabulary.length).toBe(practice.words);
      expect(story.sentences.length).toBe(practice.sentences);
    } else {
      expect(story.sentences.length).toBeGreaterThanOrEqual(6);
      expect(story.sentences.length).toBeLessThanOrEqual(12);
    }
    for (const w of story.vocabulary) {
      expect(w.term.length).toBeGreaterThan(0);
      expect(w.translation.length).toBeGreaterThan(0);
      expect(w).not.toHaveProperty('word');
      expect(w).not.toHaveProperty('th');
    }
    for (const s of story.sentences) {
      expect(s.words.join(' ')).toBe(s.text);
      expect(s).not.toHaveProperty('answer');
    }
    for (const p of story.paragraphs) expect(p).not.toHaveProperty('th');
  });

  it('rejects the old field names and unknown keys (strict)', () => {
    const story = loadStory('pip-is-brave');
    const old = { ...story, vocabulary: [{ id: 'w', word: 'x', th: 'y', definition: 'z' }] };
    expect(storyInputSchema.safeParse(old).success).toBe(false);
    expect(storyInputSchema.safeParse({ ...story, extra: 1 }).success).toBe(false);
    expect(storyInputSchema.safeParse({ ...story, schemaVersion: 2 }).success).toBe(false);
  });

  it('checks ids, paragraph indexes, blanks, and answer indexes', () => {
    const story = loadStory('pip-is-brave');
    const fill = story.fills[0]!;
    expect(storyInputSchema.safeParse({ ...story, fills: [fill, fill] }).success).toBe(false);
    expect(storyInputSchema.safeParse({ ...story, fills: [{ ...fill, paragraph: 99 }] }).success).toBe(false);
    expect(
      storyInputSchema.safeParse({ ...story, fills: [{ ...fill, sentence: 'No blank.' }] }).success,
    ).toBe(false);
    const q = story.questions[0]!;
    expect(
      storyInputSchema.safeParse({ ...story, questions: [{ ...q, answer: q.options.length }] }).success,
    ).toBe(false);
  });

  it('fromStoryPack converts the old demo shape and keeps the source flag as translationsGenerated', () => {
    const story = loadStory('pip-is-brave');
    const old = {
      ...story,
      level: 'CEFR A0',
      paragraphs: story.paragraphs.map(({ text, translation }) => ({ text, th: translation })),
      vocabulary: story.vocabulary.map(({ term, translation, ...rest }) => ({
        ...rest,
        word: term,
        th: translation,
      })),
      sentences: story.sentences.map(({ text, ...rest }) => ({ ...rest, answer: text })),
      source: { file: story.source.file, thaiGlossesGenerated: true },
    };
    delete (old as { schemaVersion?: number }).schemaVersion;
    const converted = fromStoryPack(old);
    expect(converted.source.translationsGenerated).toBe(true);
    expect(converted.source).not.toHaveProperty('thaiGlossesGenerated');
    expect({ ...converted, source: story.source }).toEqual(story);
    expect(toStoryIndexEntry(converted).reviewed).toBe(false);
    expect(toStoryIndexEntry(story).reviewed).toBe(true);
  });
});

describe('CEFR level', () => {
  it('normalizes the three real workbook values', () => {
    expect(normalizeCefrLevel('CEFR A0')).toBe('A0');
    expect(normalizeCefrLevel('CEFR A0+')).toBe('A0+');
    expect(normalizeCefrLevel('A1')).toBe('A1');
    expect(normalizeCefrLevel('  cefr  A2 ')).toBe('A2');
    expect(() => normalizeCefrLevel('CEFR C1')).toThrow(/unknown CEFR level/);
    expect(() => normalizeCefrLevel('')).toThrow();
  });

  it('drops the half step for the selector chip', () => {
    expect(baseLevel('A0+')).toBe('A0');
    expect(baseLevel('A1+')).toBe('A1');
    expect(baseLevel('A0')).toBe('A0');
    expect(baseLevel('Pre-A1')).toBe('Pre-A1');
  });
});

describe('story index', () => {
  it('builds an entry per real pack with level, cover, and reviewed', () => {
    const entries = STORY_IDS.map((id) => toStoryIndexEntry(loadStory(id)));
    expect(parseStoryIndex(entries)).toEqual(entries);
    for (const e of entries) {
      expect(storyIndexEntrySchema.safeParse(e).success).toBe(true);
      if (GENERATED_IDS.includes(e.id)) {
        expect(e.level).toBe('A1');
        expect(e.cover).toBeUndefined();
        expect(e.reviewed).toBe(false);
      } else if (e.id === PRACTICE_ID) {
        expect(e.level).toBe('A0');
        expect(e.cover).toBe('img-1.webp');
        expect(e.reviewed).toBe(false);
      } else {
        expect(e.level).toBe('A0');
        expect(e.cover).toBe('img-1.webp');
        expect(e.reviewed).toBe(true);
      }
    }
  });

  it('practice pack is reviewed false', () => {
    const index = parseStoryIndex(readJson(join(STORIES_DIR, 'index.json')));
    // Existing behaviour: the two A1 fixtures stay unreviewed and hold no approval (H2).
    for (const id of GENERATED_IDS) {
      expect(toStoryIndexEntry(loadStory(id)).reviewed, `${id} derivation`).toBe(false);
      const a1Row = index.find((e) => e.id === id);
      expect(a1Row, `${id} fixture index row`).toBeDefined();
      expect(a1Row?.reviewed, `${id} fixture index row reviewed`).toBe(false);
    }
    const pack = loadStory(PRACTICE_ID);
    const derived = toStoryIndexEntry(pack);
    expect(derived.reviewed, 'the practice pack derivation').toBe(false);
    const row = index.find((e) => e.id === PRACTICE_ID);
    expect(row, 'the practice fixture index row').toBeDefined();
    if (!row) throw new Error('no practice fixture index row');
    expect(row.reviewed, 'the practice fixture index row reviewed').toBe(false);
    expect(row, 'the practice fixture index row equals the derivation').toEqual(derived);
  });

  it('index.json on disk is what the importer builds from the packs', () => {
    const current = parseStoryIndex(readJson(join(STORIES_DIR, 'index.json')));
    const rebuilt = current.map((e) => toStoryIndexEntry(loadStory(e.id)));
    expect(current).toEqual(rebuilt);
    expect(current.map((e) => e.level)).toEqual(['A0', 'A0', 'A0', 'A0', 'A0', 'A0', 'A0', 'A1', 'A1']);
  });

  it('rejects duplicate ids and a missing reviewed flag', () => {
    const e = toStoryIndexEntry(loadStory('pip-is-brave'));
    expect(() => parseStoryIndex([e, e])).toThrow(/duplicate/);
    const { reviewed: _reviewed, ...noReviewed } = e;
    expect(storyIndexEntrySchema.safeParse(noReviewed).success).toBe(false);
  });
});

describe('derived inputs', () => {
  it('toVocabularyInput has the APK VocabularyInput shape', () => {
    const story = loadStory('pip-is-brave');
    const input = toVocabularyInput(story);
    expect(vocabularyInputSchema.safeParse(input).success).toBe(true);
    expect(input.length).toBe(story.vocabulary.length);
    expect(input[0]).toEqual({
      term: story.vocabulary[0]!.term,
      translation: story.vocabulary[0]!.translation,
    });
    expect(Object.keys(input[0]!)).toEqual(['term', 'translation']);
  });

  it('toSentenceInput has the APK SentenceInput shape and splits back into the words', () => {
    const story = loadStory('pip-and-the-red-car');
    const input = toSentenceInput(story);
    expect(sentenceInputSchema.safeParse(input).success).toBe(true);
    expect(input.length).toBe(story.sentences.length);
    input.forEach((s, i) => {
      expect(s.term.split(' ')).toEqual(story.sentences[i]!.words);
      expect(s.translation).toBe('');
    });
  });
});

describe('practice input', () => {
  const saved = {
    schemaVersion: 1,
    id: 'saved',
    level: 'A1',
    vocabulary: [
      { id: '3f1c0d52-0000-4000-8000-000000000001', term: 'bridge', translation: 't-bridge' },
      { id: '3f1c0d52-0000-4000-8000-000000000002', term: 'lantern', translation: 't-lantern' },
    ],
    sentences: [
      { id: '3f1c0d52-0000-4000-8000-000000000003', text: 'The river is wide.', words: ['The', 'river', 'is', 'wide.'] },
    ],
  };

  it('accepts saved flashcards: record ids, no English definition, no paragraphs', () => {
    expect(parsePracticeInput(saved).vocabulary[0]!.term).toBe('bridge');
  });

  it('every real story is a valid practice input', () => {
    for (const id of STORY_IDS) {
      const story = loadStory(id);
      const input = toPracticeInput(story);
      expect(practiceInputSchema.safeParse(input).success, id).toBe(true);
      expect(input).toEqual({ schemaVersion: 1, id: story.id, level: story.level, vocabulary: story.vocabulary, sentences: story.sentences });
    }
  });

  it('rejects duplicate ids, words that do not join to the text, and unknown keys', () => {
    const twice = { ...saved, vocabulary: [saved.vocabulary[0], saved.vocabulary[0]] };
    expect(practiceInputSchema.safeParse(twice).success).toBe(false);
    const broken = { ...saved, sentences: [{ ...saved.sentences[0], words: ['The', 'river'] }] };
    expect(practiceInputSchema.safeParse(broken).success).toBe(false);
    expect(practiceInputSchema.safeParse({ ...saved, title: 'x' }).success).toBe(false);
  });

  it('missingFor counts the items a game still needs', () => {
    expect(missingFor({ needs: { vocabulary: 4, sentences: 0, fills: 0, questions: 0 } }, saved)).toEqual({ vocabulary: 2, sentences: 0 });
    expect(missingFor({ needs: { vocabulary: 0, sentences: 3, fills: 0, questions: 0 } }, saved)).toEqual({ vocabulary: 0, sentences: 2 });
    expect(missingFor({ needs: { vocabulary: 2, sentences: 1, fills: 0, questions: 0 } }, saved)).toEqual({ vocabulary: 0, sentences: 0 });
  });
});

describe('manifest', () => {
  it('extends the APK manifest with the 3D fields and keeps the base validation', () => {
    const m = manifest();
    expect(m.renderers).toEqual(['three']);
    expect(m.needs).toEqual({ vocabulary: 0, sentences: 2, fills: 0, questions: 0 });
    expect(m.device).toEqual(DEVICE_REQUIREMENTS_DEFAULT);
    expect(m.device.minTextureSize).toBe(2048);
    // The APK validator accepts the base fields of a 3D manifest.
    const {
      renderers,
      simulation,
      orientation,
      levels,
      needs,
      requiredModelBindings,
      packs,
      device,
      budget,
      briefingKey,
      ...base
    } = m;
    expect(runtimeCartridgeManifestSchema.safeParse({ ...base, inputMode: 'sentence' }).success).toBe(true);
    expect(cartridge3DManifestSchema.safeParse({ ...m, id: 'Bad Id' }).success).toBe(false);
    expect(cartridge3DManifestSchema.safeParse({ ...m, capabilities: ['bounded'] }).success).toBe(false);
    expect(
      cartridge3DManifestSchema.safeParse({ ...m, requiredModelBindings: ['/knight.glb'] }).success,
    ).toBe(false);
    expect(cartridge3DManifestSchema.safeParse({ ...m, levels: [] }).success).toBe(false);
    expect(() => validateCartridge3DManifest({ ...m, renderers: [] })).toThrow(/renderers/);
    expect(() => validateCartridge3DManifest({ ...m, renderers: ['three', 'three'] })).toThrow(/unique/);
    expect(() => validateCartridge3DManifest({ ...m, renderers: ['canvas'] })).toThrow(/renderers/);
    expect(manifest({ renderers: ['three', 'phaser'] }).renderers).toEqual(['three', 'phaser']);
    expect(manifest({ renderers: ['phaser'] }).renderers).toEqual(['phaser']);
    expect(manifest({ inputMode: 'story' }).inputMode).toBe('story');
    expect(manifest({ inputMode: 'practice' }).inputMode).toBe('practice');
  });

  it('isCompatible checks the level and the item minimums', () => {
    const story = loadStory('pip-is-brave');
    expect(isCompatible(manifest(), story)).toBe(true);
    expect(isCompatible(manifest({ levels: ['A1'] }), story)).toBe(false);
    expect(isCompatible(manifest({ needs: { sentences: story.sentences.length + 1 } as never }), story)).toBe(
      false,
    );
    expect(isCompatible(manifest({ needs: { vocabulary: story.vocabulary.length } as never }), story)).toBe(
      true,
    );
    expect(isCompatible(manifest({ needs: { questions: story.questions.length + 1 } as never }), story)).toBe(
      false,
    );
    expect(isCompatible(manifest({ needs: { fills: story.fills.length + 1 } as never }), story)).toBe(false);
  });

  it('every real story fits Monster Encounters (section 11 step 8) and a sentence game with 6 orders (3 for a practice pack)', () => {
    const monsterEncounters = manifest({
      inputMode: 'story',
      simulation: 'turn',
      levels: ['A0', 'A0+', 'A1'],
      needs: { vocabulary: 4, questions: 1 } as never,
    });
    const potionRush = (sentences: number) => manifest({ levels: ['A0', 'A1'], needs: { sentences } as never });
    for (const id of STORY_IDS) {
      const story = loadStory(id);
      expect(isCompatible(monsterEncounters, story), id).toBe(true);
      expect(isCompatible(potionRush(PRACTICE_IDS[id]?.sentences ?? 6), story), id).toBe(true);
    }
  });
});

describe('results', () => {
  it('copies the apps XP rule: 8 correct of 10 gives 6 XP, 0 attempts give 0', () => {
    expect(calculateXP(0, 8, 10)).toBe(6);
    expect(calculateXP(999, 8, 10)).toBe(6);
    expect(calculateXP(0, 10, 10)).toBe(10);
    expect(calculateXP(0, 5, 10)).toBe(2);
    expect(calculateXP(0, 0, 0)).toBe(0);
    expect(calculateXP(0, 0, 4)).toBe(0);
  });

  it('toGameResults counts one correct response per solved item and every attempt', () => {
    const items = [
      ...Array.from({ length: 6 }, (_, i) => item({ itemId: `w-${i}` })),
      item({ itemId: 'f-1', itemKind: 'fill', label: 'Pip is a ___.', attempts: 2, correctFirstTry: false }),
      item({
        itemId: 'f-2',
        itemKind: 'fill',
        label: 'The room is ___.',
        attempts: 2,
        correctFirstTry: false,
      }),
    ];
    const r = toGameResults(evidence(items), 42);
    expect(gameResultsSchema.safeParse(r).success).toBe(true);
    expect(r).toEqual({ correctAnswers: 8, totalAttempts: 10, accuracy: 0.8, xp: 6, score: 42 });
    expect(toGameResults(evidence([]), 0)).toEqual({
      correctAnswers: 0,
      totalAttempts: 0,
      accuracy: 0,
      xp: 0,
      score: 0,
    });
    const unsolved = item({ attempts: 3, correctFirstTry: false, solved: false });
    expect(toGameResults(evidence([unsolved]), 0)).toMatchObject({
      correctAnswers: 0,
      totalAttempts: 3,
      xp: 0,
    });
    expect(toGameResults(evidence(items), 7.9).score).toBe(7);
    expect(toGameResults(evidence(items), -3).score).toBe(0);
    expect(classBossDamage(r)).toBe(16);
  });

  it('never sends defeat', () => {
    expect(toOutcome(true)).toBe('victory');
    expect(toOutcome(false)).toBe('complete');
  });

  it('stars: 3 at 90% first try, 2 at 70%, else 1', () => {
    expect(starsFor(1)).toBe(3);
    expect(starsFor(0.9)).toBe(3);
    expect(starsFor(0.89)).toBe(2);
    expect(starsFor(0.7)).toBe(2);
    expect(starsFor(0.69)).toBe(1);
    expect(starsFor(0)).toBe(1);
    const mk = (firstTry: number, total: number) =>
      evidence(
        Array.from({ length: total }, (_, i) =>
          item({ itemId: `w-${i}`, correctFirstTry: i < firstTry, attempts: i < firstTry ? 1 : 2 }),
        ),
      );
    expect(starsOf(mk(9, 10))).toBe(3);
    expect(starsOf(mk(7, 10))).toBe(2);
    expect(starsOf(mk(6, 10))).toBe(1);
    expect(starsOf(evidence([]))).toBe(1);
    expect(mk(7, 10).practice.length).toBe(3);
  });

  it('evidence rejects a first-try item that is not solved, and more than 200 items', () => {
    expect(() => evidence([item({ solved: false })])).toThrow();
    expect(() => evidence(Array.from({ length: 201 }, (_, i) => item({ itemId: `w-${i}` })))).toThrow();
    expect(() => evidence([item({ attempts: 0 })])).toThrow();
  });
});

describe('briefing (APK copy)', () => {
  it('accepts a briefing built from resolved strings and rejects an empty one', () => {
    const briefing = {
      title: 'Potion Rush',
      objective: 'Serve every customer the sentence they ask for.',
      instructions: [{ title: 'Read the order', description: 'Each customer asks for one sentence.' }],
      learningPreview: { heading: 'Sentences from your story' },
      controls: [{ mode: 'touch', label: 'Drag', action: 'Move a word into a cauldron' }],
      tip: 'A wrong word goes into the trash portal.',
    };
    expect(gameBriefingSchema.safeParse(briefing).success).toBe(true);
    expect(gameBriefingSchema.safeParse({ ...briefing, instructions: [] }).success).toBe(false);
    expect(gameBriefingSchema.safeParse({ ...briefing, title: '  ' }).success).toBe(false);
    expect(gameBriefingSchema.safeParse({ ...briefing, startAction: 'Go' }).success).toBe(false);
  });
});

describe('model assets', () => {
  const file = (id: string, byteSize: number) => ({
    id,
    path: `${id}.glb`,
    kind: 'model',
    format: 'glb',
    byteSize,
    triangles: 12_000,
    textureSize: 512,
    skinned: true,
    clips: ['idle', 'walk'],
    presets: ['ranger'],
    provenance: {
      source: `advantage-forge/assets/${id}.ts`,
      license: MODEL_LICENSE,
      forgeCommit: 'ce692ca',
      tool: 'scripts/apk3d-models.ts',
    },
  });
  const pack = {
    id: 'heroes',
    version: '1.0.0',
    root: 'packs/heroes',
    files: { knight: file('knight', 500_000), wizard: file('wizard', 480_000) },
    byteSize: 980_000,
  };

  it('validates a pack and its provenance license', () => {
    expect(MODEL_LICENSE).toBe('AGPL-3.0-or-later');
    expect(modelPackSchema.safeParse(pack).success).toBe(true);
    expect(modelPackSchema.safeParse({ ...pack, byteSize: 1 }).success).toBe(false);
    const mit = { ...file('knight', 1), provenance: { ...file('knight', 1).provenance, license: 'MIT' } };
    expect(modelPackSchema.safeParse({ ...pack, files: { knight: mit }, byteSize: 1 }).success).toBe(false);
    // No hash field on the model kind (the monorepo hashing policy): a pack with one is rejected.
    expect(
      modelPackSchema.safeParse({
        ...pack,
        files: { knight: { ...file('knight', 980_000), sha256: 'a'.repeat(64) } },
      }).success,
    ).toBe(false);
  });

  it('validates an edition whose bindings point at pack files', () => {
    const edition = {
      id: 'standard',
      title: 'Standard',
      runtimeApiVersion: '1.0.0',
      packs: { heroes: pack },
      bindings: { 'hero.knight': { pack: 'heroes', file: 'knight' } },
      tuning: { speed: 1, intensity: 0.8 },
    };
    expect(runtimeEdition3DSchema.safeParse(edition).success).toBe(true);
    expect(
      runtimeEdition3DSchema.safeParse({ ...edition, bindings: { 'hero.x': { pack: 'heroes', file: 'x' } } })
        .success,
    ).toBe(false);
    expect(
      runtimeEdition3DSchema.safeParse({
        ...edition,
        bindings: { 'hero.x': { pack: 'nope', file: 'knight' } },
      }).success,
    ).toBe(false);
    expect(runtimeEdition3DSchema.safeParse({ ...edition, id: 'huge' }).success).toBe(false);
  });
});

// ---------------------------------------------------------------- G1: origin, review, source.review
// Rows SC1 to SC10 of section 6 of the Thai localization test strategy.
// No Thai literal: translations are ASCII placeholders (hard rule H6).

type Pack = Record<string, any>;
type Issue = { code: string; path: PropertyKey[]; message: string };

const ENTRY_KINDS = ['paragraphs', 'vocabulary', 'sentences'] as const;
const ORIGINS = ['workbook', 'model', 'missing'] as const;
const REVIEWS = ['approved', 'unreviewed'] as const;
const DEMO_DIR = join(process.cwd(), 'demo', 'public', 'stories');
const DEMO_IDS = readdirSync(DEMO_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

/** A writable copy of the base pack (the parsed fixture `pip-is-brave`: workbook text, flag absent). */
const basePack = (): Pack => JSON.parse(JSON.stringify(loadStory('pip-is-brave')));

/** The base pack with `patch` on the first entry of each kind in `kinds`. Each gets a placeholder translation. */
const withMarkers = (patch: Pack, kinds: readonly (typeof ENTRY_KINDS)[number][] = ENTRY_KINDS): Pack => {
  const pack = basePack();
  for (const kind of kinds) {
    pack[kind] = pack[kind].map((e: Pack, i: number) => (i === 0 ? { ...e, translation: 't-1', ...patch } : e));
  }
  return pack;
};

const COMPLETE_REVIEW = {
  approved: true,
  reviewer: 'Reviewer A',
  date: '2026-12-16',
  recordPath: 'docs/thai-review-record.md',
};

const withReview = (review: unknown): Pack => {
  const pack = basePack();
  return { ...pack, source: { ...pack.source, review } };
};

const lastKey = (issue: Issue): PropertyKey | undefined => issue.path[issue.path.length - 1];

const issuesOf = (pack: unknown): Issue[] => {
  const result = storyInputSchema.safeParse(pack);
  return result.success ? [] : (result.error.issues as unknown as Issue[]);
};

const expectParses = (pack: unknown, why: string): Pack => {
  const result = storyInputSchema.safeParse(pack);
  expect(result.success, `${why}: ${result.success ? '' : JSON.stringify(result.error.issues)}`).toBe(true);
  return result.success ? (result.data as unknown as Pack) : {};
};

describe('story review markers (G1)', () => {
  it('strict schemas accept origin and review on paragraphs, vocabulary, and sentences', () => {
    // Origin `missing` names an entry with no translation, so it applies to the two kinds whose
    // translation is optional and carries no translation (rows OM1 to OM3 pin the pair).
    const kindsOf = (origin: string): readonly (typeof ENTRY_KINDS)[number][] =>
      origin === 'missing' ? ['paragraphs', 'sentences'] : ENTRY_KINDS;
    const markedInput = (patch: Pack, origin: string): Pack => {
      const input = withMarkers(patch, kindsOf(origin));
      if (origin === 'missing') for (const kind of kindsOf(origin)) delete input[kind][0].translation;
      return input;
    };
    let checked = 0;
    let expected = 0;
    for (const origin of ORIGINS) {
      for (const review of REVIEWS) {
        const input = markedInput({ origin, review }, origin);
        const parsed = expectParses(input, `origin ${origin}, review ${review}`);
        for (const kind of kindsOf(origin)) {
          expect(parsed[kind][0].origin, `${kind} origin ${origin}`).toBe(origin);
          expect(parsed[kind][0].review, `${kind} review ${review}`).toBe(review);
          expect(parsed[kind][0], `${kind} entry`).toEqual(input[kind][0]);
          checked += 1;
        }
        expected += kindsOf(origin).length;
      }
    }
    expect(expected).toBe(ENTRY_KINDS.length * 2 * REVIEWS.length + 2 * REVIEWS.length);
    expect(checked).toBe(expected);
    // Each field also stands alone.
    for (const origin of ORIGINS) expectParses(markedInput({ origin }, origin), `origin ${origin} alone`);
    for (const review of REVIEWS) expectParses(withMarkers({ review }), `review ${review} alone`);
  });

  it('practice words and sentences accept origin and review, and toPracticeInput keeps them', () => {
    const input = withMarkers({ origin: 'model', review: 'unreviewed' }, ['vocabulary', 'sentences']);
    const story = expectParses(input, 'marked story') as unknown as StoryInput;
    const practice = toPracticeInput(story) as unknown as Pack;
    expect(practice.vocabulary[0].origin).toBe('model');
    expect(practice.vocabulary[0].review).toBe('unreviewed');
    expect(practice.sentences[0].origin).toBe('model');
    expect(practice.sentences[0].review).toBe('unreviewed');
    const parsed = parsePracticeInput(practice) as unknown as Pack;
    expect(parsed.vocabulary[0]).toEqual(practice.vocabulary[0]);
    expect(parsed.sentences[0]).toEqual(practice.sentences[0]);
    // A saved-flashcard input with markers (record ids, no English definition).
    const flashcards = {
      schemaVersion: 1,
      id: 'saved',
      level: 'A1',
      vocabulary: [{ id: 'rec-1', term: 'bridge', translation: 't-1', origin: 'model', review: 'approved' }],
      sentences: [
        { id: 'rec-2', text: 'The river is wide.', words: ['The', 'river', 'is', 'wide.'], translation: 't-2', origin: 'workbook', review: 'unreviewed' },
      ],
    };
    const savedParsed = parsePracticeInput(flashcards) as unknown as Pack;
    expect(savedParsed.vocabulary[0].origin).toBe('model');
    expect(savedParsed.vocabulary[0].review).toBe('approved');
    expect(savedParsed.sentences[0].origin).toBe('workbook');
    expect(savedParsed.sentences[0].review).toBe('unreviewed');
  });

  it('rejects unknown origin and review values', () => {
    // Control: the allowed values parse. Without it, the strict schema alone passes the loop below.
    for (const kind of ENTRY_KINDS) {
      expectParses(withMarkers({ origin: 'model', review: 'approved' }, [kind]), `control ${kind}`);
    }
    const bad = ['generated', '', null, 'Model', 'pending', true, 1];
    let rejected = 0;
    for (const kind of ENTRY_KINDS) {
      for (const field of ['origin', 'review'] as const) {
        for (const value of bad) {
          const issues = issuesOf(withMarkers({ [field]: value }, [kind]));
          const tag = `${kind}.${field}=${JSON.stringify(value)}`;
          expect(issues.length, `${tag} is rejected`).toBeGreaterThan(0);
          expect(
            issues.some((i) => lastKey(i) === field),
            `${tag}: an issue path ends in ${field}: ${JSON.stringify(issues)}`,
          ).toBe(true);
          expect(
            issues.some((i) => i.code === 'unrecognized_keys'),
            `${tag}: the value fails, not the key`,
          ).toBe(false);
          rejected += 1;
        }
      }
    }
    expect(rejected).toBe(ENTRY_KINDS.length * 2 * bad.length);
  });

  it('source.review accepts approved false without evidence', () => {
    const notApproved = expectParses(withReview({ approved: false }), 'approved false alone');
    expect(notApproved.source.review).toEqual({ approved: false });
    const approved = expectParses(withReview(COMPLETE_REVIEW), 'complete approval');
    expect(approved.source.review).toEqual(COMPLETE_REVIEW);
    // Evidence may accompany approved false.
    expectParses(withReview({ ...COMPLETE_REVIEW, approved: false }), 'approved false with evidence');
  });

  it('parseStoryInput throws when approved is true and reviewer, date, or recordPath is missing or empty', () => {
    // Control: a complete approval parses.
    expect(() => parseStoryInput(withReview(COMPLETE_REVIEW))).not.toThrow();
    let thrown = 0;
    for (const field of ['reviewer', 'date', 'recordPath'] as const) {
      const missing: Pack = { ...COMPLETE_REVIEW };
      delete missing[field];
      expect(() => parseStoryInput(withReview(missing)), `${field} missing`).toThrow(field);
      expect(() => parseStoryInput(withReview({ ...COMPLETE_REVIEW, [field]: '' })), `${field} empty`).toThrow(field);
      thrown += 2;
    }
    expect(() => parseStoryInput(withReview({ approved: true })), 'approved true alone').toThrow();
    expect(thrown).toBe(6);
  });

  it('parseStoryInput throws on a date that is not an ISO date', () => {
    // Control: an ISO date parses.
    expect(() => parseStoryInput(withReview(COMPLETE_REVIEW))).not.toThrow();
    const bad = ['16/12/2026', '2026-1-6', 'Dec 16 2026', '20261216', '2026-12-16T04:20:00Z'];
    for (const date of bad) {
      expect(() => parseStoryInput(withReview({ ...COMPLETE_REVIEW, date })), `date ${date}`).toThrow(/date/);
    }
  });

  it('extra keys still fail at the story, a paragraph, a word, a sentence, and source', () => {
    const pack = basePack();
    const variants: Record<string, Pack> = {
      story: { ...pack, extra: 1 },
      paragraph: { ...pack, paragraphs: pack.paragraphs.map((p: Pack, i: number) => (i === 0 ? { ...p, extra: 1 } : p)) },
      word: { ...pack, vocabulary: pack.vocabulary.map((w: Pack, i: number) => (i === 0 ? { ...w, extra: 1 } : w)) },
      sentence: { ...pack, sentences: pack.sentences.map((s: Pack, i: number) => (i === 0 ? { ...s, extra: 1 } : s)) },
      source: { ...pack, source: { ...pack.source, extra: 1 } },
    };
    expect(Object.keys(variants).length).toBe(5);
    for (const [where, variant] of Object.entries(variants)) {
      expect(storyInputSchema.safeParse(variant).success, `extra key on ${where}`).toBe(false);
    }
    expect(storyInputSchema.safeParse(pack).success).toBe(true);
  });

  it('every fixture pack and every demo pack still parses', () => {
    expect(STORY_IDS.length).toBeGreaterThan(0);
    expect(DEMO_IDS.length).toBeGreaterThan(0);
    for (const id of STORY_IDS) {
      expect(storyInputSchema.safeParse(readJson(join(STORIES_DIR, id, 'story.json'))).success, `fixture ${id}`).toBe(true);
    }
    for (const id of DEMO_IDS) {
      expect(storyInputSchema.safeParse(readJson(join(DEMO_DIR, id, 'story.json'))).success, `demo ${id}`).toBe(true);
    }
  });

  it('source.review rejects an unknown key with the unrecognized_keys code', () => {
    // Control: a valid source.review parses. Without it this row passes before the schema exists.
    expectParses(withReview(COMPLETE_REVIEW), 'control');
    expectParses(withReview({ approved: false }), 'control approved false');
    const issues = issuesOf(withReview({ ...COMPLETE_REVIEW, extra: 1 }));
    expect(issues.some((i) => i.code === 'unrecognized_keys' && lastKey(i) === 'review')).toBe(true);
    const falseIssues = issuesOf(withReview({ approved: false, extra: 1 }));
    expect(falseIssues.some((i) => i.code === 'unrecognized_keys' && lastKey(i) === 'review')).toBe(true);
  });

  it('a pack with no marker parses to entries with no origin, no review, and no source.review key', () => {
    const parsed = expectParses(basePack(), 'base pack');
    let seen = 0;
    for (const kind of ENTRY_KINDS) {
      expect(parsed[kind].length, kind).toBeGreaterThan(0);
      for (const entry of parsed[kind] as Pack[]) {
        expect('origin' in entry, `${kind} origin key`).toBe(false);
        expect('review' in entry, `${kind} review key`).toBe(false);
        seen += 1;
      }
    }
    expect(seen).toBeGreaterThan(0);
    expect('review' in parsed.source).toBe(false);
  });

  it('legacy conversion keeps the generated flag and adds no marker', () => {
    const story = loadStory('pip-is-brave');
    const old = {
      ...story,
      level: 'CEFR A0',
      paragraphs: story.paragraphs.map(({ text, translation }) => ({ text, th: translation })),
      vocabulary: story.vocabulary.map(({ term, translation, ...rest }) => ({ ...rest, word: term, th: translation })),
      sentences: story.sentences.map(({ text, ...rest }) => ({ ...rest, answer: text })),
      source: { file: story.source.file, thaiGlossesGenerated: true },
    };
    delete (old as { schemaVersion?: number }).schemaVersion;
    const converted = fromStoryPack(old) as unknown as Pack;
    expect(converted.source.translationsGenerated).toBe(true);
    expect('review' in converted.source).toBe(false);
    for (const kind of ENTRY_KINDS) {
      expect(converted[kind].length, kind).toBeGreaterThan(0);
      for (const entry of converted[kind] as Pack[]) {
        expect('origin' in entry, `${kind} origin key`).toBe(false);
        expect('review' in entry, `${kind} review key`).toBe(false);
      }
    }
  });

  it('a story with markers still maps to the two APK shapes without them', () => {
    const marked = expectParses(
      withMarkers({ origin: 'model', review: 'unreviewed' }),
      'marked story',
    ) as unknown as StoryInput;
    expect(toVocabularyInput(marked).length).toBeGreaterThan(0);
    expect(toSentenceInput(marked).length).toBeGreaterThan(0);
    expect(Object.keys(toVocabularyInput(marked)[0]!)).toEqual(['term', 'translation']);
    expect(Object.keys(toSentenceInput(marked)[0]!)).toEqual(['term', 'translation']);
  });
});

// ---------------------------------------------------------------- G5a: derive reviewed from entries
// Rows DV1 to DV12 of section 6 of the Thai localization test strategy.
// Tests read Thai from the fixture packs and use ASCII placeholders for new translation text (H6).

type DeriveKind = (typeof ENTRY_KINDS)[number];

/** The base pack with every entry of `kinds` given a translation and `patch` (origin/review). */
const markEveryEntry = (patch: Pack, kinds: readonly DeriveKind[] = ENTRY_KINDS): Pack => {
  const pack = basePack();
  for (const kind of kinds) {
    pack[kind] = pack[kind].map((entry: Pack) => ({ ...entry, translation: 't-1', ...patch }));
  }
  return pack;
};

/** Parse a pack and derive its index row's reviewed flag. */
const deriveReviewed = (pack: Pack): boolean => toStoryIndexEntry(parseStoryInput(pack)).reviewed;

/** Derive the row from an object that skipped the parser. */
const deriveUnparsed = (pack: Pack): boolean => toStoryIndexEntry(pack as unknown as StoryInput).reviewed;

/** An old-shape demo pack built from the fixture, with `thaiGlossesGenerated: true`. */
const legacyGeneratedPack = (): Pack => {
  const story = loadStory('pip-is-brave');
  const old: Pack = {
    ...story,
    level: 'CEFR A0',
    paragraphs: story.paragraphs.map(({ text, translation }) => ({ text, th: translation })),
    vocabulary: story.vocabulary.map(({ term, translation, ...rest }) => ({ ...rest, word: term, th: translation })),
    sentences: story.sentences.map(({ text, ...rest }) => ({ ...rest, answer: text })),
    source: { file: story.source.file, thaiGlossesGenerated: true },
  };
  delete old.schemaVersion;
  return old;
};

describe('story review derivation (G5a)', () => {
  it('DV1 no marker and flag absent reads true; flag true and legacy generated read false', () => {
    expect(deriveReviewed(basePack())).toBe(true);
    const flagged = basePack();
    flagged.source.translationsGenerated = true;
    expect(deriveReviewed(flagged)).toBe(false);
    const converted = fromStoryPack(legacyGeneratedPack());
    expect(converted.source.translationsGenerated).toBe(true);
    expect(toStoryIndexEntry(converted).reviewed).toBe(false);
  });

  it('DV2 explicit unreviewed overrides the workbook default', () => {
    expect(deriveReviewed(markEveryEntry({ origin: 'workbook' }))).toBe(true);
    for (const kind of ENTRY_KINDS) {
      const pack = markEveryEntry({ origin: 'workbook' });
      pack[kind][0].review = 'unreviewed';
      expect(deriveReviewed(pack), `${kind} review unreviewed`).toBe(false);
    }
  });

  it('DV3 source.review approved false reads false', () => {
    const rejected = basePack();
    rejected.source.review = { approved: false };
    expect(deriveReviewed(rejected)).toBe(false);
    const allApproved = markEveryEntry({ origin: 'model', review: 'approved' });
    allApproved.source.review = { approved: false };
    expect(deriveReviewed(allApproved)).toBe(false);
  });

  it('DV4 incomplete approval evidence reads false from toStoryIndexEntry without throwing', () => {
    const explicitApproved = markEveryEntry({ origin: 'model', review: 'approved' });
    const reviews: Pack[] = [{ approved: true }];
    for (const field of ['reviewer', 'date', 'recordPath'] as const) {
      const missing: Pack = { ...COMPLETE_REVIEW };
      delete missing[field];
      reviews.push(missing, { ...COMPLETE_REVIEW, [field]: '' });
    }
    expect(reviews.length).toBe(7);
    let checked = 0;
    for (const review of reviews) {
      const pack = JSON.parse(JSON.stringify(explicitApproved)) as Pack;
      pack.source.review = review;
      let reviewed: boolean | undefined;
      expect(() => {
        reviewed = deriveUnparsed(pack);
      }, `review ${JSON.stringify(review)} does not throw`).not.toThrow();
      expect(reviewed, `review ${JSON.stringify(review)}`).toBe(false);
      checked += 1;
    }
    expect(checked).toBe(7);
    // Default D2: incomplete evidence with only workbook-default entries also reads false.
    const workbookDefault = markEveryEntry({ origin: 'workbook' });
    workbookDefault.source.review = { approved: true };
    let reviewed: boolean | undefined;
    expect(() => {
      reviewed = deriveUnparsed(workbookDefault);
    }, 'workbook-default entries do not throw').not.toThrow();
    expect(reviewed).toBe(false);
  });

  it('DV5 approved entries without a documented approval read false', () => {
    for (const origin of ['model', 'workbook'] as const) {
      const pack = markEveryEntry({ origin: 'workbook' });
      pack.vocabulary[0].origin = origin;
      pack.vocabulary[0].review = 'approved';
      expect('review' in pack.source, 'no source.review').toBe(false);
      expect(deriveReviewed(pack), `explicit approved ${origin} entry`).toBe(false);
    }
  });

  it('DV6 model entries with no review field stay unreviewed under a documented approval', () => {
    for (const mode of ['absent', 'true'] as const) {
      const pack = markEveryEntry({ origin: 'model' });
      if (mode === 'true') pack.source.translationsGenerated = true;
      else expect('translationsGenerated' in pack.source).toBe(false);
      pack.source.review = { ...COMPLETE_REVIEW };
      expect(deriveReviewed(pack), `flag ${mode}`).toBe(false);
    }
  });

  it('DV7 partial approval reads false', () => {
    const pack = basePack();
    pack.paragraphs = pack.paragraphs.map((p: Pack) => ({ ...p, origin: 'model', review: 'approved' }));
    pack.vocabulary = pack.vocabulary.map((w: Pack) => ({ ...w, origin: 'model', review: 'approved' }));
    pack.sentences = pack.sentences.map((s: Pack) => ({
      ...s,
      translation: 't-1',
      origin: 'model',
      review: 'unreviewed',
    }));
    pack.source.review = { ...COMPLETE_REVIEW };
    expect(pack.paragraphs.length).toBeGreaterThan(0);
    expect(pack.vocabulary.length).toBeGreaterThan(0);
    expect(pack.sentences.length).toBeGreaterThan(0);
    expect('translationsGenerated' in pack.source).toBe(false);
    expect(deriveReviewed(pack)).toBe(false);
  });

  it('DV8 full approval reads true and a mixed approval reads true', () => {
    const full = markEveryEntry({ origin: 'model', review: 'approved' });
    full.source.translationsGenerated = true;
    full.source.review = { ...COMPLETE_REVIEW };
    expect(deriveReviewed(full), 'flag true, every counted entry approved').toBe(true);

    const mixed = basePack();
    mixed.paragraphs = mixed.paragraphs.map((p: Pack, i: number) =>
      i === 0 ? { ...p, origin: 'model', review: 'approved' } : { ...p, origin: 'workbook' },
    );
    mixed.vocabulary = mixed.vocabulary.map((w: Pack, i: number) =>
      i === 0 ? { ...w, origin: 'model', review: 'approved' } : { ...w, origin: 'workbook' },
    );
    mixed.sentences = mixed.sentences.map((s: Pack) => ({ ...s, translation: 't-1', origin: 'workbook' }));
    mixed.source.review = { ...COMPLETE_REVIEW };
    expect('translationsGenerated' in mixed.source).toBe(false);
    expect(deriveReviewed(mixed), 'mix of explicit approved model entries and workbook defaults').toBe(true);
  });

  it('DV9 approved model text keeps the generated origin and reads true', () => {
    const pack = markEveryEntry({ origin: 'model', review: 'approved' });
    pack.source.translationsGenerated = true;
    pack.source.review = { ...COMPLETE_REVIEW };
    const story = parseStoryInput(pack);
    const before = JSON.parse(JSON.stringify(story)) as Pack;
    const entry = toStoryIndexEntry(story);
    expect(entry.reviewed).toBe(true);
    for (const kind of ENTRY_KINDS) {
      expect(story[kind].length, kind).toBeGreaterThan(0);
      for (const e of story[kind] as Pack[]) expect(e.origin, `${kind} origin`).toBe('model');
    }
    expect(story as unknown as Pack).toEqual(before);
  });

  it('DV10 translation-less entries and missing-origin entries are not counted', () => {
    const pack = basePack();
    delete pack.paragraphs[0].translation;
    expect('translation' in pack.paragraphs[0]).toBe(false);
    expect('origin' in pack.paragraphs[0]).toBe(false);
    expect('review' in pack.paragraphs[0]).toBe(false);
    const untranslated = pack.sentences.filter((s: Pack) => !('translation' in s));
    expect(untranslated.length).toBeGreaterThan(0);
    for (const s of untranslated) {
      expect('origin' in s).toBe(false);
      expect('review' in s).toBe(false);
    }
    // A missing-origin entry has no translation (the schema rejects the pair, rows OM1 to OM3).
    // Its explicit unreviewed marker must not count either.
    pack.paragraphs[0] = { ...pack.paragraphs[0], origin: 'missing', review: 'unreviewed' };
    expect('translation' in pack.paragraphs[0]).toBe(false);
    pack.source.review = { ...COMPLETE_REVIEW };
    const countedApproved =
      pack.paragraphs.filter((p: Pack) => 'translation' in p).length + pack.vocabulary.length;
    expect(countedApproved).toBeGreaterThan(0);
    expect(deriveReviewed(pack)).toBe(true);
  });

  it('DV11 the derived row passes the index schema and holds no marker keys', () => {
    const story = parseStoryInput(markEveryEntry({ origin: 'model', review: 'unreviewed' }));
    const entry = toStoryIndexEntry(story);
    expect(storyIndexEntrySchema.safeParse(entry).success).toBe(true);
    expect(Object.keys(entry).sort()).toEqual(['cover', 'id', 'lesson', 'level', 'reviewed', 'series', 'title']);

    const noImages = basePack();
    noImages.images = [];
    const noCoverEntry = toStoryIndexEntry(parseStoryInput(noImages));
    expect(storyIndexEntrySchema.safeParse(noCoverEntry).success).toBe(true);
    expect(Object.keys(noCoverEntry).sort()).toEqual(['id', 'lesson', 'level', 'reviewed', 'series', 'title']);
    expect('cover' in noCoverEntry).toBe(false);
  });

  it('DV12 the nine derivation table rows give the stated parse and reviewed results', () => {
    const row1 = basePack();

    const row2 = basePack();
    row2.source.translationsGenerated = true;

    const row3 = markEveryEntry({ origin: 'workbook' });
    row3.vocabulary[0].review = 'unreviewed';

    const row4 = basePack();
    row4.source.review = { approved: false };

    const row5 = markEveryEntry({ origin: 'model', review: 'approved' });
    row5.source.review = { approved: true };

    const row6 = markEveryEntry({ origin: 'model', review: 'approved' });

    const row7 = markEveryEntry({ origin: 'model' });
    row7.source.review = { ...COMPLETE_REVIEW };

    const row8 = markEveryEntry({ origin: 'model', review: 'approved' });
    row8.sentences[0].review = 'unreviewed';
    row8.source.review = { ...COMPLETE_REVIEW };

    const row9 = markEveryEntry({ origin: 'model', review: 'approved' });
    row9.vocabulary = row9.vocabulary.map((w: Pack) => {
      const { review: _review, ...rest } = w;
      return { ...rest, origin: 'workbook' };
    });
    row9.source.review = { ...COMPLETE_REVIEW };

    const rows: { name: string; pack: Pack; parses: boolean; reviewed: boolean }[] = [
      { name: 'row 1: no review, no markers, flag absent (workbook text)', pack: row1, parses: true, reviewed: true },
      { name: 'row 2: no review, no markers, flag true (legacy generated)', pack: row2, parses: true, reviewed: false },
      { name: 'row 3: one workbook entry review unreviewed', pack: row3, parses: true, reviewed: false },
      { name: 'row 4: source.review approved false', pack: row4, parses: true, reviewed: false },
      { name: 'row 5: approved true with incomplete evidence', pack: row5, parses: false, reviewed: false },
      { name: 'row 6: explicit approved entries, no documented approval', pack: row6, parses: true, reviewed: false },
      { name: 'row 7: documented approval, model entries with no review field', pack: row7, parses: true, reviewed: false },
      { name: 'row 8: documented approval, partial (one entry unreviewed)', pack: row8, parses: true, reviewed: false },
      { name: 'row 9: documented approval, every counted entry approved', pack: row9, parses: true, reviewed: true },
    ];
    expect(rows.length).toBe(9);
    const results: boolean[] = [];
    for (const row of rows) {
      if (row.parses) {
        const entry = toStoryIndexEntry(parseStoryInput(row.pack));
        expect(entry.reviewed, row.name).toBe(row.reviewed);
        results.push(entry.reviewed);
      } else {
        expect(() => parseStoryInput(row.pack), `${row.name}: parser throws`).toThrow();
        let reviewed: boolean | undefined;
        expect(() => {
          reviewed = deriveUnparsed(row.pack);
        }, `${row.name}: derivation does not throw`).not.toThrow();
        expect(reviewed, row.name).toBe(row.reviewed);
        results.push(reviewed === true);
      }
    }
    expect(results).toContain(true);
    expect(results).toContain(false);
  });
});

// ---------------------------------------------------------------- Phase 3 remediation: origin missing and evidence
// Rows OM1 to OM2 and EV1 to EV3 pin the review findings of the Phase 3 audit (R4 and R5).
// No Thai literal (H6). The invisible characters below are written as escape sequences.

describe('origin missing carries no translation (Phase 3 remediation R4)', () => {
  /** The base pack with the first entry of `kind` given a translation and origin `missing`. */
  const missingWithTranslation = (kind: DeriveKind): Pack => {
    const pack = basePack();
    pack[kind] = pack[kind].map((entry: Pack, i: number) =>
      i === 0 ? { ...entry, translation: 't-1', origin: 'missing' } : entry,
    );
    return pack;
  };

  it('OM1 the schema rejects origin missing together with a translation and names the entry', () => {
    // Controls: the same entries parse with origin model, and an untranslated entry parses with origin missing.
    for (const kind of ENTRY_KINDS) {
      const pack = missingWithTranslation(kind);
      pack[kind][0].origin = 'model';
      expectParses(pack, `control ${kind}: origin model with a translation`);
    }
    for (const kind of ['paragraphs', 'sentences'] as const) {
      const pack = basePack();
      const { translation: _translation, ...rest } = pack[kind][0];
      pack[kind][0] = { ...rest, origin: 'missing' };
      expect('translation' in pack[kind][0], `control ${kind}: no translation`).toBe(false);
      expectParses(pack, `control ${kind}: origin missing without a translation`);
    }
    // The contract: origin missing with a translation cannot exist after parsing.
    const parsed: string[] = [];
    const unnamed: string[] = [];
    for (const kind of ENTRY_KINDS) {
      const pack = missingWithTranslation(kind);
      const issues = issuesOf(pack);
      if (issues.length === 0) {
        parsed.push(kind);
        continue;
      }
      const names = issues.some(
        (i) => i.path[0] === kind && i.path[1] === 0 && (lastKey(i) === 'origin' || lastKey(i) === 'translation'),
      );
      if (!names) unnamed.push(`${kind}: ${JSON.stringify(issues)}`);
      expect(() => parseStoryInput(pack), `${kind}: parseStoryInput throws`).toThrow(/origin|translation/);
    }
    expect(parsed, 'kinds where origin missing with a translation still parses').toEqual([]);
    expect(unnamed, 'rejections whose issue path does not name the entry and its origin or translation').toEqual([]);
  });

  it('OM2 an entry with origin missing, a translation, and no approval counts as unreviewed', () => {
    // Control: every entry is a workbook entry and the pack reads reviewed.
    expect(deriveUnparsed(markEveryEntry({ origin: 'workbook' })), 'control: workbook entries read reviewed').toBe(true);
    const reads: string[] = [];
    for (const kind of ENTRY_KINDS) {
      for (const review of ['unreviewed', undefined] as const) {
        const pack = markEveryEntry({ origin: 'workbook' });
        pack[kind][0] = { ...pack[kind][0], origin: 'missing', ...(review === undefined ? {} : { review }) };
        expect(pack[kind][0].translation, `${kind}: the entry keeps its translation`).toBe('t-1');
        if (deriveUnparsed(pack)) reads.push(`${kind} review ${review ?? 'absent'}`);
      }
    }
    expect(reads, 'unparsed packs with a translated missing-origin entry that still read reviewed').toEqual([]);
  });
});

describe('source.review evidence is checked (Phase 3 remediation R5)', () => {
  /** The thrown message of parseStoryInput for a source.review, or undefined when it parses. */
  const thrownBy = (review: Pack): string | undefined => {
    try {
      parseStoryInput(withReview(review));
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };

  /** The values of `field` that parse, and the rejected ones whose message does not name the field. */
  const audit = (field: 'date' | 'reviewer' | 'recordPath', values: string[]) => {
    const accepted: string[] = [];
    const unnamed: string[] = [];
    for (const value of values) {
      const message = thrownBy({ ...COMPLETE_REVIEW, [field]: value });
      if (message === undefined) accepted.push(JSON.stringify(value));
      else if (!message.includes(field)) unnamed.push(JSON.stringify(value));
    }
    return { accepted, unnamed };
  };

  it('EV1 the date must be a real calendar date', () => {
    for (const date of ['2026-12-17', '2026-12-16', '2024-02-29']) {
      expect(thrownBy({ ...COMPLETE_REVIEW, date }), `control: ${date} parses`).toBeUndefined();
    }
    const bad = ['2026-99-99', '2026-02-30', '2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '0000-00-00'];
    const { accepted, unnamed } = audit('date', bad);
    expect(accepted, 'dates that parse but are not calendar dates').toEqual([]);
    expect(unnamed, 'rejected dates whose error does not name the date field').toEqual([]);
  });

  it('EV2 the reviewer must contain a visible character', () => {
    for (const reviewer of ['Reviewer A', 'Daniel']) {
      expect(thrownBy({ ...COMPLETE_REVIEW, reviewer }), `control: ${reviewer} parses`).toBeUndefined();
    }
    // Guard: whitespace-only text is rejected today.
    const whitespace = audit('reviewer', ['   ', '\t\n ']);
    expect(whitespace.accepted, 'whitespace-only reviewers that parse').toEqual([]);
    // Zero-width characters are not visible (zero-width space, joiner, word joiner, byte order mark).
    const invisible = audit('reviewer', ['\u200B', '\u200B\u200B\u200B', ' \u200B ', '\u200D', '\u2060', '\uFEFF']);
    expect(invisible.accepted, 'zero-width-only reviewers that parse').toEqual([]);
    expect(invisible.unnamed, 'rejected reviewers whose error does not name the reviewer field').toEqual([]);
  });

  it('EV3 the record path must be a plain relative path', () => {
    for (const recordPath of ['docs/thai-review-record.md', 'docs/sub/record.md']) {
      expect(thrownBy({ ...COMPLETE_REVIEW, recordPath }), `control: ${recordPath} parses`).toBeUndefined();
    }
    const bad = [
      '/etc/passwd',
      '/docs/thai-review-record.md',
      'http://evil.example/x',
      'https://evil.example/x.md',
      'file:///etc/passwd',
      'docs/a\u0000b.md',
      '../docs/thai-review-record.md',
      'docs/../../x.md',
      'docs/..',
      'C:\\docs\\record.md',
    ];
    const { accepted, unnamed } = audit('recordPath', bad);
    expect(accepted, 'record paths that parse but are not plain relative paths').toEqual([]);
    expect(unnamed, 'rejected record paths whose error does not name the recordPath field').toEqual([]);
  });
});
