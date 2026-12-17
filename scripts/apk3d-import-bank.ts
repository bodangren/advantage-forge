/**
 * Lesson packages (the "bank" articles) to StoryInput packs for the published demo.
 *
 *   node --import tsx scripts/apk3d-import-bank.ts [--force]
 *
 * Reads the chosen packages from ../Workbooks/content/primary (or $DEMO_PACKAGES), writes
 * demo/public/stories/<id>/story.json (validated with `storyInputSchema`), converts the pictures to
 * WebP (img-1.webp, ...), and writes demo/public/stories/index.json. The demo shows one extra
 * article per level (bank-1 to bank-4). These are not in the published workbooks.
 * The workbook stories stay in tests/fixtures/stories (scripts/apk3d-import.ts).
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { isAbsolute, join, resolve, sep } from 'node:path';
import sharp from 'sharp';
import {
  parseStoryInput,
  toStoryIndexEntry,
  type CefrLevel,
  type StoryFill,
  type StoryIndexEntry,
  type StoryInput,
  type StoryQuestion,
} from '../src/apk3d/contracts/story-input.js';
import { extractSentences, findParagraph, slug, splitSentences, storyCase } from './apk3d-import.js';

const ROOT = process.cwd();
const PACKAGES = process.env.DEMO_PACKAGES ?? resolve(ROOT, '..', 'Workbooks', 'content', 'primary');
const OUT = join(ROOT, 'demo', 'public', 'stories');
const FORCE = process.argv.includes('--force');
const IMAGE_WIDTH = 1024;
const IMAGE_QUALITY = 80;
const MAX_FILLS = 8;

/** One extra article per level, in selector order (file relative to PACKAGES). */
export const BANK_STORIES: string[] = ['bank-1/b001', 'bank-2/b001', 'bank-3/b001', 'bank-4/b001'];

/** The package CEFR labels with a minus half step map to the demo's level labels. */
const LEVELS: Record<string, CefrLevel> = { 'A0-': 'Pre-A1', A0: 'A0', 'A0+': 'A0+', 'A1-': 'A1' };

interface Pair {
  en: string;
  th: string;
  /** Optional review markers: `origin` is workbook or model, `review` is approved or unreviewed. */
  origin?: string;
  review?: string;
}
export interface LessonPackage {
  meta: { book: string; number: number; title: string; cefrLevel: string; genre: string; raLevel: number };
  text: { paragraphs: string[] };
  glossary: {
    word: string;
    definition: string;
    thai: string;
    example: string;
    origin?: string;
    review?: string;
  }[];
  bank: { mcq: { id: string; question: string; options: string[]; answer: string; evidence: string }[] };
  thai: { paragraphs: Pair[][] };
  images: { position: string; file: string }[];
  audio?: {
    article?: string;
    sentences?: { text: string; startTime: number; endTime: number }[];
    words?: string;
    wordTimes?: { text: string; startTime: number; endTime: number }[];
  };
  approval: { thai: { status: string } };
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A sentence with its first `word` (or longer form of it) written as one blank, or null. */
function blankOut(sentence: string, word: string): StoryFill | null {
  const m = new RegExp(`\\b${escapeRegExp(word)}\\w*`, 'i').exec(sentence);
  if (!m) return null;
  const blanked = `${sentence.slice(0, m.index)}___${sentence.slice(m.index + m[0].length)}`;
  return blanked.split('___').length === 2 ? { id: '', sentence: blanked, answer: m[0] } : null;
}

const span = (s: { text: string; startTime: number; endTime: number }) => ({ text: s.text, start: s.startTime, end: s.endTime });

/** The read-aloud block: each sentence tied to its paragraph, in order; null when the package has none. */
function buildAudio(id: string, pkg: LessonPackage, paragraphTexts: readonly string[]) {
  const a = pkg.audio;
  if (!a?.article || !a.sentences?.length) return null;
  let paragraph = 0;
  let cursor = 0;
  const sentences = a.sentences.map((s) => {
    for (; paragraph < paragraphTexts.length; paragraph++, cursor = 0) {
      const at = paragraphTexts[paragraph]!.indexOf(s.text, cursor);
      if (at >= 0) {
        cursor = at + s.text.length;
        return { ...span(s), paragraph };
      }
    }
    throw new Error(`${id}: audio sentence "${s.text}" is not in the story text, in order`);
  });
  return {
    article: 'article.mp3',
    sentences,
    ...(a.words && a.wordTimes?.length ? { words: 'words.mp3', wordTimes: a.wordTimes.map(span) } : {}),
  };
}

type Origin = 'workbook' | 'model';
type Review = 'approved' | 'unreviewed';
/** The two marker keys of one package entry. Undefined means the key is absent. */
interface Marker {
  origin: Origin | undefined;
  review: Review | undefined;
}
interface MarkedPair extends Marker {
  en: string;
  th: string;
}

const ORIGINS: readonly string[] = ['workbook', 'model'];
const REVIEWS: readonly string[] = ['approved', 'unreviewed'];

/** Reads the marker keys of one package entry. An unknown value or a wrong type stops the import. */
function markerOf(id: string, where: string, origin: unknown, review: unknown): Marker {
  if (origin !== undefined && !(typeof origin === 'string' && ORIGINS.includes(origin))) {
    throw new Error(`${id}: ${where} origin must be workbook or model`);
  }
  if (review !== undefined && !(typeof review === 'string' && REVIEWS.includes(review))) {
    throw new Error(`${id}: ${where} review must be approved or unreviewed`);
  }
  return { origin: origin as Origin | undefined, review: review as Review | undefined };
}

const hasMarker = (m: Marker) => m.origin !== undefined || m.review !== undefined;

/** The origin and review keys of one output entry. An absent key is left out. */
const marks = (m: { origin?: Origin | 'missing' | undefined; review?: Review | undefined }) => ({
  ...(m.origin === undefined ? {} : { origin: m.origin }),
  ...(m.review === undefined ? {} : { review: m.review }),
});

/** The saved paragraph at the same index when its English and Thai text match, or undefined. */
const savedParagraph = (prior: StoryInput | undefined, index: number, text: string, translation: string) => {
  const entry = prior?.paragraphs[index];
  return entry && entry.text === text && entry.translation === translation ? entry : undefined;
};

/** The saved sentence with the same id, English text, and Thai text, or undefined. */
const savedSentence = (prior: StoryInput | undefined, id: string, text: string, translation: string) =>
  prior?.sentences.find((s) => s.id === id && s.text === text && s.translation === translation);

/** The saved word with the same id, English term and definition, and Thai text, or undefined. */
const savedWord = (
  prior: StoryInput | undefined,
  id: string,
  term: string,
  definition: string,
  translation: string,
) =>
  prior?.vocabulary.find(
    (w) => w.id === id && w.term === term && w.definition === definition && w.translation === translation,
  );

/** True when a record path names an existing file in the repository. Absolute paths and `..` fail. */
function isRecordFile(recordPath: string): boolean {
  if (isAbsolute(recordPath) || recordPath.split(/[\\/]/).includes('..')) return false;
  const full = resolve(ROOT, recordPath);
  if (!full.startsWith(`${ROOT}${sep}`)) return false;
  try {
    const real = realpathSync(full);
    return statSync(real).isFile() && real.startsWith(`${realpathSync(ROOT)}${sep}`);
  } catch {
    return false;
  }
}

/**
 * A validated StoryInput from one lesson package; `imageCount` pictures are named img-N.webp.
 * `saved` is the story already written for this id (seam S2, untrusted JSON, validated here). An entry
 * keeps its saved decision only when its text is unchanged and the package gives it no marker.
 */
export function buildBankStory(
  id: string,
  file: string,
  pkg: LessonPackage,
  imageCount: number,
  saved?: unknown,
): StoryInput {
  const prior = saved === undefined ? undefined : parseStoryInput(saved, `${id} saved story`);
  const approvalOpen = pkg.approval.thai.status === 'approved';
  const paragraphTexts = pkg.text.paragraphs.map((p) => p.trim());
  const story = paragraphTexts.join('\n');

  // Every marker is read before any entry is built, so a bad value stops the import.
  const pairs = pkg.thai.paragraphs.map((list) =>
    list.map((pair): MarkedPair => {
      const { origin, review } = markerOf(id, 'pair', pair.origin, pair.review);
      return { en: pair.en.trim(), th: pair.th.trim(), origin, review };
    }),
  );
  const glossMarks = pkg.glossary.map((g) => markerOf(id, 'glossary item', g.origin, g.review));

  // A conflict: two pairs with one English text and another Thai text or another marker.
  const flat = pairs.flat();
  const firstOf = new Map<string, MarkedPair>();
  const conflicts = new Set<string>();
  for (const pair of flat) {
    const first = firstOf.get(pair.en);
    if (!first) firstOf.set(pair.en, pair);
    else if (first.th !== pair.th || first.origin !== pair.origin || first.review !== pair.review) {
      conflicts.add(pair.en);
    }
  }
  // The last pair of an English text is its translation, as before.
  const pairOf = new Map(flat.map((pair) => [pair.en, pair] as const));
  const approvedPair = (pair: MarkedPair) =>
    pair.review === 'approved' && approvalOpen && !conflicts.has(pair.en);
  const contested = (pair: MarkedPair) => hasMarker(pair) || conflicts.has(pair.en);

  /** A saved decision: it keeps its saved origin and review. */
  const kept = (hit: { origin?: Origin | 'missing' | undefined; review?: Review | undefined }) =>
    marks({ origin: hit.origin, review: hit.review ?? 'unreviewed' });

  const paragraphs = paragraphTexts.map((text, i): StoryInput['paragraphs'][number] => {
    const list = pairs[i] ?? [];
    const translation = list.map((pair) => pair.th).join(' ');
    if (!translation) return { text, ...marks({ origin: 'missing' }) };
    const hit = list.some(contested) ? undefined : savedParagraph(prior, i, text, translation);
    if (hit) return { text, translation, ...kept(hit) };
    const origins = list.map((pair) => pair.origin);
    const origin = origins.includes('model')
      ? 'model'
      : origins.every((o) => o === 'workbook')
        ? 'workbook'
        : undefined;
    const review = list.every(approvedPair) ? 'approved' : 'unreviewed';
    return { text, translation, ...marks({ origin, review }) };
  });

  const vocabulary = pkg.glossary.map((g, i): StoryInput['vocabulary'][number] => {
    const term = storyCase(g.word.trim(), story);
    const wordId = `w-${slug(term)}`;
    const translation = g.thai.trim();
    const definition = g.definition.trim();
    const mark = glossMarks[i]!;
    const hit = hasMarker(mark) ? undefined : savedWord(prior, wordId, term, definition, translation);
    if (hit) return { id: wordId, term, translation, definition, ...kept(hit) };
    const review = mark.review === 'approved' && approvalOpen ? 'approved' : 'unreviewed';
    return { id: wordId, term, translation, definition, ...marks({ origin: mark.origin, review }) };
  });

  const sentences = extractSentences(paragraphTexts, []).map((s): StoryInput['sentences'][number] => {
    const pair = pairOf.get(s.text);
    if (!pair || !pair.th) return { ...s, ...marks({ origin: 'missing' }) };
    const hit = contested(pair) ? undefined : savedSentence(prior, s.id, s.text, pair.th);
    if (hit) return { ...s, translation: pair.th, ...kept(hit) };
    const review = approvedPair(pair) ? 'approved' : 'unreviewed';
    return { ...s, translation: pair.th, ...marks({ origin: pair.origin, review }) };
  });

  const fills: StoryFill[] = [];
  for (const g of pkg.glossary) {
    if (fills.length >= MAX_FILLS) break;
    // A quotation cut at a sentence end leaves one quote mark; drop the unpaired mark.
    const raw = splitSentences(g.example.trim())[0];
    const sentence = raw && (raw.match(/["“”]/g) ?? []).length % 2 === 1 ? raw.replace(/["“”]/g, '') : raw;
    const fill = sentence ? blankOut(sentence, g.word.trim()) : null;
    if (!fill || fills.some((f) => f.sentence === fill.sentence)) continue;
    const paragraph = findParagraph(sentence!, paragraphTexts);
    fills.push({ ...fill, id: `f-${fills.length + 1}`, ...(paragraph === undefined ? {} : { paragraph }) });
  }

  const questions: StoryQuestion[] = pkg.bank.mcq.map((q, i) => {
    const answer = q.options.indexOf(q.answer);
    if (answer < 0) throw new Error(`${id}: question ${q.id} answer "${q.answer}" is not an option`);
    const paragraph = findParagraph(q.evidence.replace(/["“”]/g, ''), paragraphTexts);
    return {
      id: `q-${i + 1}`,
      question: q.question.trim(),
      options: q.options.map((o) => o.trim()),
      answer,
      ...(paragraph === undefined ? {} : { paragraph }),
    };
  });

  // The pack is generated when any counted entry has no workbook origin. Rule 6 skips the uncounted ones.
  const counted = [
    ...paragraphs.filter((p) => p.translation !== undefined),
    ...vocabulary,
    ...sentences.filter((s) => s.translation !== undefined),
  ];
  const generated = counted.some((entry) => entry.origin !== 'workbook');
  // Every approved output entry must match a saved approved entry with the same text and Thai text.
  // A package marker that approves changed or new text leaves the approval unmatched, so the
  // saved record is dropped and the pack reads unreviewed.
  const approvedSaved: boolean[] = [];
  for (const [i, entry] of paragraphs.entries()) {
    if (entry.review !== 'approved') continue;
    const old = entry.translation === undefined ? undefined : savedParagraph(prior, i, entry.text, entry.translation);
    approvedSaved.push(old?.review === 'approved');
  }
  for (const entry of vocabulary) {
    if (entry.review !== 'approved') continue;
    approvedSaved.push(
      savedWord(prior, entry.id, entry.term, entry.definition, entry.translation)?.review === 'approved',
    );
  }
  for (const entry of sentences) {
    if (entry.review !== 'approved') continue;
    const old = entry.translation === undefined ? undefined : savedSentence(prior, entry.id, entry.text, entry.translation);
    approvedSaved.push(old?.review === 'approved');
  }
  const everyApprovedSaved = approvedSaved.length > 0 && approvedSaved.every(Boolean);
  // The saved approval survives only while every approved output entry is a saved approved entry
  // and the record file exists. A package that re-asserts an approved marker on unchanged text
  // matches the saved entry, so the approval is kept.
  const priorReview = prior?.source.review;
  const keepReview =
    priorReview !== undefined &&
    priorReview.approved &&
    everyApprovedSaved &&
    priorReview.recordPath !== undefined &&
    isRecordFile(priorReview.recordPath);

  const audio = buildAudio(id, pkg, paragraphTexts);
  const level = LEVELS[pkg.meta.cefrLevel];
  if (!level) throw new Error(`${id}: no demo level for "${pkg.meta.cefrLevel}"`);
  return parseStoryInput(
    {
      schemaVersion: 1,
      id,
      title: pkg.meta.title.trim(),
      series: `Level ${pkg.meta.raLevel}`,
      lesson: pkg.meta.number,
      level,
      genre: pkg.meta.genre.trim(),
      paragraphs,
      images: Array.from({ length: imageCount }, (_, i) => `img-${i + 1}.webp`),
      vocabulary,
      sentences,
      fills,
      questions,
      ...(audio ? { audio } : {}),
      source: {
        file: `content/primary/${file}.json`,
        ...(generated ? { translationsGenerated: true } : {}),
        ...(keepReview ? { review: { ...priorReview } } : {}),
      },
    },
    `${id} story`,
  );
}

/** Hero first, then the inline pictures in order; only files that exist. */
function pictures(pkg: LessonPackage): string[] {
  const order = (position: string) => (position === 'hero' ? 0 : 1);
  return [...pkg.images]
    .sort((a, b) => order(a.position) - order(b.position) || a.position.localeCompare(b.position))
    .map((i) => join(PACKAGES, i.file))
    .filter((f) => existsSync(f));
}

async function main(): Promise<void> {
  if (!existsSync(PACKAGES)) throw new Error(`package folder not found: ${PACKAGES} (set DEMO_PACKAGES)`);
  // Build every story before any write, so a bad package leaves every pack and the index untouched.
  const plans: { id: string; path: string; pkg: LessonPackage; dir: string; files: string[]; built: StoryInput }[] = [];
  for (const file of BANK_STORIES) {
    const path = join(PACKAGES, `${file}.json`);
    const pkg = JSON.parse(readFileSync(path, 'utf8')) as LessonPackage;
    const id = slug(pkg.meta.title.replace(/['’]/g, ''));
    const dir = join(OUT, id);
    // The saved pack of this id, read before any write. buildBankStory validates it.
    const savedPath = join(dir, 'story.json');
    const saved: unknown = existsSync(savedPath) ? JSON.parse(readFileSync(savedPath, 'utf8')) : undefined;
    const files = pictures(pkg);
    for (const [name, source] of [['article.mp3', pkg.audio?.article], ['words.mp3', pkg.audio?.words]] as const) {
      const from = source ? join(PACKAGES, source) : '';
      if (from && existsSync(from)) continue;
      if (pkg.audio?.[name === 'article.mp3' ? 'article' : 'words']) throw new Error(`${id}: the package lists ${name}, but the file is missing`);
    }
    const built = buildBankStory(id, file, pkg, files.length, saved);
    plans.push({ id, path, pkg, dir, files, built });
  }
  const index: StoryIndexEntry[] = [];
  for (const { id, path, pkg, dir, files, built } of plans) {
    mkdirSync(dir, { recursive: true });
    console.log(`${id} <- ${path}`);
    for (const [i, source] of files.entries()) {
      const target = join(dir, `img-${i + 1}.webp`);
      if (existsSync(target) && !FORCE) continue;
      await sharp(source).resize({ width: IMAGE_WIDTH, withoutEnlargement: true }).webp({ quality: IMAGE_QUALITY }).toFile(target);
      console.log(`  ${target.split('/').pop()}`);
    }
    for (const [name, source] of [['article.mp3', pkg.audio?.article], ['words.mp3', pkg.audio?.words]] as const) {
      const from = source ? join(PACKAGES, source) : '';
      if (from && existsSync(from)) copyFileSync(from, join(dir, name));
      else if (pkg.audio?.[name === 'article.mp3' ? 'article' : 'words']) throw new Error(`${id}: the package lists ${name}, but the file is missing`);
    }
    writeFileSync(join(dir, 'story.json'), JSON.stringify(built, null, 2) + '\n');
    console.log(
      `  story.json: ${built.level}, ${built.paragraphs.length} paragraphs, ${built.vocabulary.length} words, ` +
        `${built.sentences.length} sentences, ${built.fills.length} fills, ${built.questions.length} questions`,
    );
    index.push(toStoryIndexEntry(built));
  }
  writeFileSync(join(OUT, 'index.json'), JSON.stringify(index, null, 2) + '\n');
  console.log(`index.json: ${index.length} stories`);
}

const isMain = process.argv[1] !== undefined && resolve(process.argv[1]) === resolve(import.meta.filename);
if (isMain) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
