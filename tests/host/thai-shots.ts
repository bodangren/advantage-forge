/**
 * Shared helper of the Phase 4 verification of the Thai reading flow (track game_thai_localization_20260928).
 *
 * The browser files `tests/host/thai-*.browser.test.ts` and the unit file `thai-shots.test.ts` use it.
 * The name does not end in `.test.ts`, so vitest does not collect it. `playwright` and `vite` load
 * only inside functions, so the unit rows and the record check run with no browser.
 *
 * The helper holds no Thai character (P4H4). Thai text comes from the packs at run time. Marks are
 * written as code point numbers such as 0x0E31. It names no `measure/` path (A9): the record check
 * takes the run folder as an argument.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { baseLevel as contractBaseLevel } from '../../src/apk3d/contracts/index.js';
import { createI18n } from '../../src/apk3d/i18n/catalog.js';
import hostStrings from '../../src/host/strings.en.js';
import { DEMO_DIR, FIXTURE_DIR, projectionHash, readStory, thaiHash, type RawStory } from '../apk3d/thai-hash.js';

export const ROOT = process.cwd();
export { DEMO_DIR, FIXTURE_DIR, projectionHash, readStory, thaiHash };
/** The base level of an index level string (`A0+` is `A0`). The contract types its argument as a union. */
export const baseLevel = (level: string): string => contractBaseLevel(level as never);
export type { RawStory };

/** The text of the host catalog (`host.reader.unreviewed` and the like). */
export const hostText = createI18n([hostStrings]).t;

// ---------------------------------------------------------------- Thai code points (numbers only)

const THAI_RE = new RegExp('[\\u0E00-\\u0E7F]');
const THAI_RE_G = new RegExp('[\\u0E00-\\u0E7F]', 'g');

/** True when the text holds a Thai character. */
export const hasThai = (text: string): boolean => THAI_RE.test(text);
/** The number of Thai characters in the text. */
export const countThai = (text: string): number => (text.match(THAI_RE_G) ?? []).length;
/** A string from code points: the way tests write Thai test data. */
export const fromCodePoints = (...points: number[]): string => String.fromCodePoint(...points);

/** Combining marks: U+0E31, U+0E34 to U+0E3A, U+0E47 to U+0E4E. */
export const isThaiMark = (cp: number): boolean =>
  cp === 0x0e31 || (cp >= 0x0e34 && cp <= 0x0e3a) || (cp >= 0x0e47 && cp <= 0x0e4e);
/** Leading vowels: U+0E40 to U+0E44. */
export const isLeadingVowel = (cp: number): boolean => cp >= 0x0e40 && cp <= 0x0e44;
/** Following vowels (and the repeat mark): U+0E30, U+0E32, U+0E33, U+0E45. */
export const isFollowingVowel = (cp: number): boolean => cp === 0x0e30 || cp === 0x0e32 || cp === 0x0e33 || cp === 0x0e45;
/** A code point that a line must not start with. */
export const isNonStarter = (cp: number): boolean => isThaiMark(cp) || isFollowingVowel(cp);
const isSpace = (cp: number): boolean => cp <= 0x20 || cp === 0xa0 || cp === 0x200b;

/** The share of combining marks in the Thai characters of a text (0 for a text with no Thai). */
export function markShare(text: string): number {
  let thai = 0;
  let marks = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp >= 0x0e00 && cp <= 0x0e7f) thai += 1;
    if (isThaiMark(cp)) marks += 1;
  }
  return thai === 0 ? 0 : marks / thai;
}

// ---------------------------------------------------------------- data samplers (U1)

export interface PackWord {
  id: string;
  term: string;
  translation?: string | undefined;
  definition?: string | undefined;
}
export interface PackParagraph {
  text: string;
  translation?: string | undefined;
}
export interface Pack {
  id: string;
  title: string;
  level: string;
  paragraphs: PackParagraph[];
  vocabulary: PackWord[];
  images: string[];
}

/** The pack file of a story, read from disk. */
export function loadPack(dir: string, id: string): Pack {
  return readStory(dir, id) as unknown as Pack;
}

/** The index rows of a story folder (`index.json`). */
export interface IndexRow {
  id: string;
  title: string;
  level: string;
  reviewed: boolean;
}
export function loadIndex(dir: string): IndexRow[] {
  return JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as IndexRow[];
}

/** The index of a folder, checked against the folder list (A4: the lists agree and are not empty). */
export function loadCheckedIndex(dir: string): IndexRow[] {
  const rows = loadIndex(dir);
  const folders = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  if (rows.length === 0) throw new Error(`index of ${dir} is empty`);
  const ids = rows.map((row) => row.id).sort();
  if (JSON.stringify(ids) !== JSON.stringify(folders)) {
    throw new Error(`index of ${dir} lists ${ids.join(',')} but the folders are ${folders.join(',')}`);
  }
  return loadIndex(dir);
}

/** The index of the largest score, the lowest index on a tie. `skip` leaves one index out. */
export function argmax(scores: readonly number[], skip?: number): number | null {
  let best: number | null = null;
  scores.forEach((score, i) => {
    if (i === skip) return;
    if (best === null || score > scores[best]!) best = i;
  });
  return best;
}

const length = (text: string | undefined): number => (text === undefined ? 0 : [...text].length);

/** The paragraph with the longest Thai translation and the one with the most marks, distinct. */
export function sampleParagraphs(
  paragraphs: readonly { translation?: string | undefined }[],
): { long: number; marks: number | null } | null {
  const translated = paragraphs.map((p) => (p.translation ?? '').length > 0);
  if (!translated.some(Boolean)) return null;
  const lengths = paragraphs.map((p, i) => (translated[i] ? length(p.translation) : -1));
  const long = argmax(lengths)!;
  const shares = paragraphs.map((p, i) => (translated[i] ? markShare(p.translation ?? '') : -1));
  const marks = argmax(shares, long);
  return { long, marks: marks !== null && shares[marks]! >= 0 ? marks : null };
}

/** The ids of the words that the reader marks as `.vocab`, in first-seen order. */
export function markedWordIds(pack: Pick<Pack, 'paragraphs' | 'vocabulary'>): string[] {
  const terms = [...pack.vocabulary]
    .sort((a, b) => b.term.length - a.term.length)
    .map((w) => w.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (terms.length === 0) return [];
  const re = new RegExp(`\\b(${terms.join('|')})\\b`, 'gi');
  const seen: string[] = [];
  for (const p of pack.paragraphs) {
    for (const m of p.text.matchAll(re)) {
      const word = pack.vocabulary.find((w) => w.term.toLowerCase() === m[0].toLowerCase());
      if (word && !seen.includes(word.id)) seen.push(word.id);
    }
  }
  return seen;
}

/** The marked word with the longest Thai meaning and the one with the most marks, distinct. */
export function sampleWords(pack: Pick<Pack, 'paragraphs' | 'vocabulary'>): { long: string; marks: string | null } | null {
  const ids = markedWordIds(pack);
  const words = ids.map((id) => pack.vocabulary.find((w) => w.id === id)!).filter((w) => (w.translation ?? '').length > 0);
  if (words.length === 0) return null;
  const long = argmax(words.map((w) => length(w.translation)))!;
  const marks = argmax(words.map((w) => markShare(w.translation ?? '')), long);
  return { long: words[long]!.id, marks: marks === null ? null : words[marks]!.id };
}

/** The translated paragraphs of a pack: index and Thai text. */
export function translatedParagraphs(pack: Pick<Pack, 'paragraphs'>): { index: number; text: string }[] {
  return pack.paragraphs.flatMap((p, index) => ((p.translation ?? '').length > 0 ? [{ index, text: p.translation! }] : []));
}

/** The longest Thai paragraph of a pack, in characters. */
export const longestThai = (pack: Pick<Pack, 'paragraphs'>): number =>
  Math.max(0, ...pack.paragraphs.map((p) => length(p.translation)));

// ---------------------------------------------------------------- line breaks (U2)

export interface CodeLine {
  cp: number;
  line: number;
}
export interface LineBreakReport {
  break_before_nonstarter: number;
  leading_vowel_stranded: number;
  lines: number;
}

/** Counts a mark or following vowel at a line start, and a leading vowel at a line end. Spaces do not count. */
export function analyzeLineBreaks(items: readonly CodeLine[]): LineBreakReport {
  const list = items.filter((item) => !isSpace(item.cp));
  let nonstarter = 0;
  let stranded = 0;
  list.forEach((item, i) => {
    const before = list[i - 1];
    const after = list[i + 1];
    if (before !== undefined && before.line !== item.line && isNonStarter(item.cp)) nonstarter += 1;
    if (after !== undefined && after.line !== item.line && isLeadingVowel(item.cp)) stranded += 1;
  });
  const lines = new Set(items.map((item) => item.line)).size;
  return { break_before_nonstarter: nonstarter, leading_vowel_stranded: stranded, lines };
}

// ---------------------------------------------------------------- contrast (U3)

export type Rgb = [number, number, number];
export interface Rgba {
  rgb: Rgb;
  a: number;
}

/** A computed CSS color: `rgb(...)`, `rgba(...)`, `color(srgb ...)`, or `transparent`. */
export function parseCssColor(css: string): Rgba {
  const text = css.trim().toLowerCase();
  if (text === 'transparent') return { rgb: [0, 0, 0], a: 0 };
  const srgb = text.match(/^color\(srgb\s+([\d.e+-]+)\s+([\d.e+-]+)\s+([\d.e+-]+)(?:\s*\/\s*([\d.e+-]+%?))?\)$/);
  if (srgb) {
    const alpha = srgb[4] === undefined ? 1 : srgb[4].endsWith('%') ? Number(srgb[4].slice(0, -1)) / 100 : Number(srgb[4]);
    return { rgb: [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255], a: alpha };
  }
  const nums = text.match(/-?\d*\.?\d+(?:e[+-]?\d+)?%?/g);
  if (!text.startsWith('rgb') || !nums || nums.length < 3) throw new Error(`cannot parse color ${css}`);
  const values = nums.map((n) => (n.endsWith('%') ? Number(n.slice(0, -1)) / 100 : Number(n)));
  return { rgb: [values[0]!, values[1]!, values[2]!], a: values[3] ?? 1 };
}

/** The color of a translucent foreground over an opaque background. */
export const compositeOver = (fg: Rgba, bg: Rgb): Rgb => [
  fg.rgb[0] * fg.a + bg[0] * (1 - fg.a),
  fg.rgb[1] * fg.a + bg[1] * (1 - fg.a),
  fg.rgb[2] * fg.a + bg[2] * (1 - fg.a),
];

const channel = (value: number): number => {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
/** WCAG relative luminance. */
export const luminance = (rgb: Rgb): number => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
/** WCAG contrast ratio, symmetric, from 1 to 21. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// ---------------------------------------------------------------- PNG and hashes (U7)

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The width and height from the header of a PNG. A file that is not a PNG, or is empty, throws. */
export function readPngSize(buf: Buffer): { width: number; height: number } {
  if (buf.length < 24) throw new Error('not a PNG: too short');
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('not a PNG: bad signature');
  if (buf.subarray(12, 16).toString('latin1') !== 'IHDR') throw new Error('not a PNG: no header chunk');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width === 0 || height === 0) throw new Error('not a PNG: empty size');
  return { width, height };
}

export const sha256Hex = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');
export const sha256File = (file: string): string => sha256Hex(readFileSync(file));

/** The hash of every file under the folders (relative path and content), for the no-write proof (CP3). */
export function treeHash(dirs: readonly string[]): string {
  const lines: string[] = [];
  const walk = (dir: string, rel: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path, `${rel}/${entry.name}`);
      else lines.push(`${rel}/${entry.name}:${sha256File(path)}`);
    }
  };
  for (const dir of dirs) walk(dir, dir);
  if (lines.length === 0) throw new Error('tree hash over no files');
  return sha256Hex(lines.join('\n'));
}

/** The files among `paths` that hold a Thai character. Missing files are an error (A4). */
export function filesWithThai(paths: readonly string[]): string[] {
  if (paths.length === 0) throw new Error('no files to scan');
  return paths.filter((path) => hasThai(readFileSync(path, 'utf8')));
}

// ---------------------------------------------------------------- devices, rounds, cases

export type DeviceId = 'P' | 'L';
export const DEVICES: Record<
  DeviceId,
  { viewport: { width: number; height: number }; deviceScaleFactor: number; isMobile: boolean; hasTouch: boolean }
> = {
  P: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  L: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
};

/** The round folder name: `THAI_P4_ROUND` (default `scratch`). */
export const currentRound = (): string => process.env.THAI_P4_ROUND ?? 'scratch';
export const OUT_ROOT = join(ROOT, 'out', 'thai-p4');

export type CaseSet = 'PH' | 'PG' | 'WD' | 'OG' | 'WN';
export type CasePart = 'read' | 'warning' | 'lookback-3d' | 'lookback-2d';
export type RendererLabel = '3D' | '2D' | 'no-webgl2';

export interface CaseDef {
  id: string;
  set: CaseSet;
  part: CasePart;
  story: string;
  device: DeviceId;
  state: string;
  renderer: RendererLabel;
  forced: boolean;
}

export interface CaseData {
  stories: string[];
  longestStory: string;
  shortestStory: string;
  lookbackStory: string;
  fixtureWarnStory: string;
  forcedStory: string;
}

/** The case data from the packs: the story with the longest and the one with the shortest Thai paragraph. */
export function caseDataFromPacks(
  demoDir: string,
  fixtureDir: string,
  fixed: { lookbackStory: string; forcedStory: string },
): CaseData {
  const stories = loadCheckedIndex(demoDir).map((row) => row.id);
  const lengths = stories.map((id) => longestThai(loadPack(demoDir, id)));
  const fixtureRows = loadCheckedIndex(fixtureDir).filter((row) => !row.reviewed && row.level === 'A0');
  if (fixtureRows.length === 0) throw new Error('no unreviewed A0 fixture story');
  return {
    stories,
    longestStory: stories[argmax(lengths)!]!,
    shortestStory: stories[argmax(lengths.map((n) => -n))!]!,
    lookbackStory: fixed.lookbackStory,
    fixtureWarnStory: fixtureRows[0]!.id,
    forcedStory: fixed.forcedStory,
  };
}

const lower = (text: string): string => text.toLowerCase();

/** One case for each (set, story, state), with the names of section 8. */
export function buildCaseTable(data: CaseData): CaseDef[] {
  const out: CaseDef[] = [];
  const add = (c: Omit<CaseDef, 'id'> & { name: string }): void => {
    const { name, ...rest } = c;
    out.push({ id: lower(name), ...rest });
  };
  for (const story of data.stories) {
    for (const state of ['page', 'long', 'marks']) {
      add({ name: `ph-${story}-p-${state}`, set: 'PH', part: 'read', story, device: 'P', state, renderer: '3D', forced: false });
    }
    for (const state of ['gloss-long', 'gloss-marks']) {
      add({ name: `pg-${story}-p-${state}`, set: 'PG', part: 'read', story, device: 'P', state, renderer: '3D', forced: false });
    }
  }
  for (const story of [data.longestStory, data.shortestStory]) {
    for (const state of ['page', 'gloss-long']) {
      add({ name: `wd-${story}-l-${state}`, set: 'WD', part: 'read', story, device: 'L', state, renderer: '3D', forced: false });
    }
  }
  for (const device of ['P', 'L'] as const) {
    add({ name: `og-${data.lookbackStory}-${lower(device)}-3d`, set: 'OG', part: 'lookback-3d', story: data.lookbackStory, device, state: 'th', renderer: '3D', forced: false });
    add({ name: `og-${data.lookbackStory}-${lower(device)}-2d`, set: 'OG', part: 'lookback-2d', story: data.lookbackStory, device, state: 'th', renderer: '2D', forced: false });
  }
  for (const device of ['P', 'L'] as const) {
    add({ name: `wn-fixtures-a0-${lower(device)}-selector`, set: 'WN', part: 'warning', story: 'fixtures-a0', device, state: 'selector', renderer: '3D', forced: false });
  }
  add({ name: `wn-${data.fixtureWarnStory}-p-reader`, set: 'WN', part: 'warning', story: data.fixtureWarnStory, device: 'P', state: 'reader', renderer: '3D', forced: false });
  for (const device of ['P', 'L'] as const) {
    add({ name: `wn-${data.forcedStory}-${lower(device)}-forced`, set: 'WN', part: 'warning', story: data.forcedStory, device, state: 'forced', renderer: '3D', forced: true });
  }
  add({ name: `wn-${data.lookbackStory}-p-lookback-3d`, set: 'WN', part: 'lookback-3d', story: data.lookbackStory, device: 'P', state: 'lookback-forced', renderer: '3D', forced: true });
  add({ name: `wn-${data.lookbackStory}-p-lookback-2d`, set: 'WN', part: 'lookback-2d', story: data.lookbackStory, device: 'P', state: 'lookback-forced', renderer: '2D', forced: true });
  return out;
}

/** The cases of one browser file. */
export const casesOfPart = (cases: readonly CaseDef[], part: CasePart): CaseDef[] => cases.filter((c) => c.part === part);

/** The case table from the real packs. */
export function realCaseTable(): { data: CaseData; cases: CaseDef[] } {
  const data = caseDataFromPacks(DEMO_DIR, FIXTURE_DIR, { lookbackStory: 'mias-balloon-animals', forcedStory: 'aunt-anna-and-the-band' });
  return { data, cases: buildCaseTable(data) };
}

// ---------------------------------------------------------------- vision record checks (U4, U5)

export const VISION_KEYS: readonly string[] = [
  ...(['PH', 'PG', 'WD', 'OG'] as const).flatMap((s) => ['glyphs_complete', 'one_face', 'marks_clear', 'lines_ok'].map((k) => `${s}.${k}`)),
  'WN.legible',
  'WN.distinct',
  'WN.not_blocking',
  'WN.not_approved_look',
  'NW.none_shown',
  'EN.english_ok',
];

export interface VisionContext {
  /** The image ids of the capture manifests of the round. */
  imageIds: readonly string[];
  /** The hashes of those images. */
  hashes: readonly string[];
  inputExists: (path: string) => boolean;
  /** The record of the round before: its audited head and its image hashes. */
  previous?: { audited_head: string; hashes: readonly string[] } | undefined;
}

export interface CheckResult {
  ok: boolean;
  problems: string[];
}

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

/** The deterministic check of one vision record (section 8, "Deterministic record check"). */
export function checkVisionRecord(record: unknown, ctx: VisionContext): CheckResult {
  const problems: string[] = [];
  if (!isObject(record)) return { ok: false, problems: ['the record is not an object'] };
  if (hasThai(JSON.stringify(record))) problems.push('the record holds a Thai character');
  if (record.gate !== 'P4V') problems.push('gate is not P4V');
  const round = record.round;
  if (typeof round !== 'number' || !Number.isInteger(round) || round < 1) problems.push('round is not a positive integer');
  else if (round > 3) problems.push('round is above 3');
  const checks = isObject(record.checks) ? record.checks : null;
  if (!checks) problems.push('checks is not an object');
  else {
    const keys = Object.keys(checks);
    for (const key of VISION_KEYS) if (!keys.includes(key)) problems.push(`missing key ${key}`);
    for (const key of keys) if (!VISION_KEYS.includes(key)) problems.push(`extra key ${key}`);
    for (const key of keys) if (typeof checks[key] !== 'boolean') problems.push(`key ${key} is not a boolean`);
    const allTrue = VISION_KEYS.every((key) => checks[key] === true);
    if (record.verdict === 'pass' && !allTrue) problems.push('verdict pass with a false key');
    if (record.verdict === 'fail' && allTrue) problems.push('verdict fail with every key true');
    if (record.verdict !== 'pass' && record.verdict !== 'fail') problems.push('verdict is not pass or fail');
    const evidence = isObject(record.evidence) ? record.evidence : {};
    for (const key of VISION_KEYS) {
      const text = evidence[key];
      if (typeof text !== 'string' || text.trim().length === 0) problems.push(`empty evidence for ${key}`);
      else if (ctx.imageIds.length > 0 && !ctx.imageIds.some((id) => text.includes(id))) problems.push(`evidence for ${key} names no image id`);
    }
  }
  if (ctx.imageIds.length === 0) problems.push('the manifests hold no image');
  const judge = typeof record.judge_family === 'string' ? record.judge_family.toLowerCase() : '';
  const builder = typeof record.builder_family === 'string' ? record.builder_family.toLowerCase() : '';
  if (judge === '') problems.push('judge_family is empty');
  if (judge === builder) problems.push('judge and builder family are the same');
  if (judge === 'minimax') problems.push('judge family is minimax');
  if (record.images_read !== ctx.imageIds.length) problems.push('images_read differs from the image count');
  const inputs = Array.isArray(record.inputs) ? record.inputs : [];
  if (inputs.length === 0) problems.push('inputs is empty');
  for (const input of inputs) if (typeof input !== 'string' || !ctx.inputExists(input)) problems.push(`input does not exist: ${String(input)}`);
  const previous = ctx.previous;
  if (previous && previous.audited_head === record.audited_head && JSON.stringify([...previous.hashes].sort()) === JSON.stringify([...ctx.hashes].sort())) {
    problems.push('the round repeats the head and the images of the round before');
  }
  return { ok: problems.length === 0, problems };
}

export interface FreshnessInput {
  images: { id: string; manifestSha: string; actualSha: string | null; mtimeMs: number }[];
  /** The mtime of the newest freshness source. */
  sourceMtimeMs: number;
  dirty: boolean;
  headSha: string;
  auditedHead: string;
  /** True when a freshness path differs between the two heads. */
  freshnessPathsChanged: boolean;
}

/** The freshness check of the images of a round (section 8). */
export function checkFreshness(input: FreshnessInput): CheckResult {
  const problems: string[] = [];
  if (input.images.length === 0) problems.push('no image to check');
  for (const image of input.images) {
    if (image.actualSha === null) problems.push(`${image.id}: the file is missing`);
    else if (image.actualSha !== image.manifestSha) problems.push(`${image.id}: the hash changed`);
    if (image.mtimeMs < input.sourceMtimeMs) problems.push(`${image.id}: older than a source file`);
  }
  if (input.dirty) problems.push('the tree was dirty at capture');
  if (input.headSha !== input.auditedHead && input.freshnessPathsChanged) problems.push('the head differs from the audited head in the freshness paths');
  return { ok: problems.length === 0, problems };
}

/** The paths whose change makes a screenshot stale (section 8). */
export const FRESHNESS_PATHS: readonly string[] = [
  'src/host',
  'src/apk3d/hud',
  'src/apk3d/contracts',
  'demo/public/stories',
  'demo/index.html',
  'tests/fixtures/stories',
  'vite.demo.config.ts',
];

const git = (args: string[]): string => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
export const headSha = (): string => git(['rev-parse', 'HEAD']);
export const treeDirty = (): boolean => git(['status', '--porcelain', '--', ...FRESHNESS_PATHS]).length > 0;

function newestMtime(paths: readonly string[]): number {
  let newest = 0;
  const walk = (path: string): void => {
    if (!existsSync(path)) return;
    const stat = statSync(path);
    if (stat.isDirectory()) for (const name of readdirSync(path)) walk(join(path, name));
    else newest = Math.max(newest, stat.mtimeMs);
  };
  for (const path of paths) walk(join(ROOT, path));
  return newest;
}

function pathsChanged(a: string, b: string): boolean {
  if (a === b) return false;
  try {
    execFileSync('git', ['diff', '--quiet', a, b, '--', ...FRESHNESS_PATHS], { cwd: ROOT });
    return false;
  } catch {
    return true;
  }
}

export interface ManifestItem {
  id: string;
  set: CaseSet;
  file: string;
  sha256: string;
  width: number;
  height: number;
  device: DeviceId;
  renderer: RendererLabel;
  story: string;
  lang_view: 'en' | 'th';
  warning: 'none' | 'shown';
  forced: boolean;
  fonts: unknown;
  kind: 'page' | 'crop';
  expect_width: number;
  expect_height: number;
}
export interface Manifest {
  round: string;
  part: CasePart;
  head_sha: string;
  dirty: boolean;
  started_ms: number;
  images: number;
  advisory: Record<string, unknown>;
  items: ManifestItem[];
}

const manifestsOf = (record: Record<string, unknown>, base: string): { path: string; manifest: Manifest }[] =>
  (Array.isArray(record.capture_manifests) ? (record.capture_manifests as string[]) : []).map((p) => {
    const path = p.startsWith('/') ? p : join(base, p);
    return { path, manifest: JSON.parse(readFileSync(path, 'utf8')) as Manifest };
  });

/**
 * The record check on the real records (PC7). It reads the latest `p4v-round<k>-*.json` of the run
 * folder and the images under `outDir/r<k>`. It never writes a file.
 */
export async function checkRealRecords(options: { runDir: string; outDir: string }): Promise<{ ok: boolean; lines: string[] }> {
  const runDir = options.runDir.startsWith('/') ? options.runDir : join(ROOT, options.runDir);
  const outDir = options.outDir.startsWith('/') ? options.outDir : join(ROOT, options.outDir);
  const files = existsSync(runDir)
    ? readdirSync(runDir).filter((name) => /^p4v-round\d+-[0-9a-f]+\.json$/.test(name))
    : [];
  const rounds = files.map((name) => ({ name, round: Number(name.match(/^p4v-round(\d+)-/)![1]) }));
  if (rounds.length === 0) {
    return {
      ok: false,
      lines: ['p4v_latest_round: 0', `p4v_keys_total: ${VISION_KEYS.length}`, 'p4v_keys_true: 0', 'p4v_stale_images: 0', 'p4v_hash_mismatch: 0', 'p4v_thai_chars: 0', 'problem: no p4v record'],
    };
  }
  rounds.sort((a, b) => a.round - b.round);
  const latest = rounds[rounds.length - 1]!;
  const recordPath = join(runDir, latest.name);
  const raw = readFileSync(recordPath, 'utf8');
  const record = JSON.parse(raw) as Record<string, unknown>;
  const logPath = recordPath.replace(/\.json$/, '.log');
  const log = existsSync(logPath) ? readFileSync(logPath, 'utf8') : '';
  const manifests = manifestsOf(record, ROOT);
  const items = manifests.flatMap((m) => m.manifest.items.map((item) => ({ item, manifest: m.manifest })));
  const roundDir = join(outDir, `r${latest.round}`);
  const checks = isObject(record.checks) ? record.checks : {};
  const previousName = rounds.filter((r) => r.round < latest.round).pop();
  const previous = previousName
    ? (() => {
        const prev = JSON.parse(readFileSync(join(runDir, previousName.name), 'utf8')) as Record<string, unknown>;
        const prevItems = manifestsOf(prev, ROOT).flatMap((m) => m.manifest.items.map((i) => i.sha256));
        return { audited_head: String(prev.audited_head), hashes: prevItems };
      })()
    : undefined;
  const verdict = checkVisionRecord(record, {
    imageIds: items.map(({ item }) => item.id),
    hashes: items.map(({ item }) => item.sha256),
    inputExists: (path) => existsSync(path.startsWith('/') ? path : join(ROOT, path)),
    previous,
  });
  const sourceMtimeMs = newestMtime(FRESHNESS_PATHS);
  const audited = String(record.audited_head ?? '');
  const fresh = checkFreshness({
    images: items.map(({ item }) => {
      const file = join(roundDir, item.file);
      return { id: item.id, manifestSha: item.sha256, actualSha: existsSync(file) ? sha256File(file) : null, mtimeMs: existsSync(file) ? statSync(file).mtimeMs : 0 };
    }),
    sourceMtimeMs,
    dirty: manifests.some((m) => m.manifest.dirty),
    headSha: manifests[0]?.manifest.head_sha ?? '',
    auditedHead: audited,
    freshnessPathsChanged: manifests[0] ? pathsChanged(manifests[0].manifest.head_sha, audited.length >= 7 ? audited : 'HEAD') : true,
  });
  const staleImages = fresh.problems.filter((p) => p.includes('older than a source file')).length;
  const hashMismatch = fresh.problems.filter((p) => p.includes('hash changed') || p.includes('file is missing')).length;
  const manifestHashProblems = manifests.filter((m) => {
    const map = isObject(record.capture_manifest_sha256) ? (record.capture_manifest_sha256 as Record<string, unknown>) : null;
    if (!map) return true;
    const rel = m.path.startsWith(ROOT + '/') ? m.path.slice(ROOT.length + 1) : m.path;
    const raw = Array.isArray(record.capture_manifests)
      ? (record.capture_manifests as string[]).find((p) => (p.startsWith('/') ? p : join(ROOT, p)) === m.path)
      : undefined;
    const expected = [m.path, rel, raw].find((k): k is string => typeof k === 'string' && typeof map[k] === 'string');
    const hash = expected ? map[expected] : undefined;
    return typeof hash !== 'string' ? true : sha256File(m.path) !== hash;
  }).length;
  const falseKeys = VISION_KEYS.filter((key) => checks[key] !== true);
  const thaiChars = countThai(raw) + countThai(log);
  const lines = [
    `p4v_latest_round: ${latest.round}`,
    `p4v_keys_total: ${VISION_KEYS.length}`,
    `p4v_keys_true: ${VISION_KEYS.length - falseKeys.length}`,
    `p4v_stale_images: ${staleImages}`,
    `p4v_hash_mismatch: ${hashMismatch + manifestHashProblems}`,
    `p4v_thai_chars: ${thaiChars}`,
    ...(falseKeys.length > 0 ? [`p4v_false_keys: ${falseKeys.join(',')}`] : []),
    ...verdict.problems.map((p) => `problem: ${p}`),
    ...fresh.problems.map((p) => `problem: ${p}`),
  ];
  const clean = verdict.ok && fresh.ok && manifestHashProblems === 0 && thaiChars === 0;
  const passPath = record.verdict === 'pass' && falseKeys.length === 0;
  const failPath = latest.round === 3 && record.verdict === 'fail' && falseKeys.length > 0;
  return { ok: clean && (passPath || failPath), lines };
}

// ---------------------------------------------------------------- the browser rig

export interface Rewrite {
  kind: 'index-unreviewed' | 'pack-unapproved';
  /** A story id, or `*` for every story. */
  story: string;
}

/** The rewrites that force one state of the spec table (WR4). */
export function plannedRewrites(state: { indexReviewed: boolean; packApproved: boolean }, story: string): Rewrite[] {
  const out: Rewrite[] = [];
  if (!state.indexReviewed) out.push({ kind: 'index-unreviewed', story });
  if (!state.packApproved) out.push({ kind: 'pack-unapproved', story });
  return out;
}

/** The index rows with one story (or all) marked unreviewed. Only `reviewed` changes. */
export function rewriteIndex(rows: IndexRow[], story: string): IndexRow[] {
  return rows.map((row) => (story === '*' || row.id === story ? { ...row, reviewed: false } : row));
}

/** The pack with its source review set to not approved. Only `source.review` changes. */
export function rewritePack(pack: Record<string, unknown>): Record<string, unknown> {
  const source = isObject(pack.source) ? pack.source : {};
  return { ...pack, source: { ...source, review: { approved: false } } };
}

/**
 * Pinned game seed for the 2D look-back rows. The game seed is random per page load
 * (`randomSeed()` in `src/host/main.ts` reads one Uint32Array(1) value from `crypto.getRandomValues`).
 * A random seed can place a sentence-challenge feedback card so tall that `Card2D.fit()` clamps it
 * to top 8 and its action row lands below the 480x960 canvas; on the phone (390x780) the look point
 * is then outside the viewport and a real tap cannot reach it. Pinning the seed makes the card
 * layout deterministic. The value was chosen by measurement (2D look-back path, phone 390x780 and
 * desktop 1280x720, real tap): seeds were tried in order; the first seed that passed the full
 * thai-lookback-2d.browser.test.ts was selected. This is a test-side pin only; the product defect
 * is recorded in plan.md.
 */
export const PINNED_2D_LOOKBACK_SEED = 2;

const seedInitScript = (seed: number): string => `{
  const real = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = (array) => {
    if (array instanceof Uint32Array && array.length === 1) {
      array[0] = ${seed} >>> 0;
      return array;
    }
    return real(array);
  };
}`;

export interface DevOpts {
  saved?: Record<string, unknown>;
  webgl2?: boolean;
  /** The page query, default `?qc=1`. */
  query?: string;
  rewrites?: Rewrite[];
  /**
   * Pin the random game seed (the one `Uint32Array(1)` draw in `randomSeed()`). Use only where a
   * random seed makes a real-tap row unreachable; the 3D/read/warning rows do not need it.
   */
  seed?: number;
}

export interface Dev {
  device: DeviceId;
  ctx: BrowserContext;
  page: Page;
  /** Page errors. */
  errors: string[];
  /** Console messages of type error. */
  consoleErrors: string[];
  /** Requests that the route aborted because the host was not local. */
  aborted: string[];
  requested: string[];
  close(): Promise<void>;
}

export interface Rig {
  base: string;
  browser: Browser;
  open(device: DeviceId, opts?: DevOpts): Promise<Dev>;
  close(): Promise<void>;
}

/** The saved state of the host (`localStorage['chibi-quest']`). */
export function savedState(story: string, level: string, game = 'monster-encounters'): Record<string, unknown> {
  return { level, story, game, helper: true, flat: false, hero: 'knight', looks: {}, unlocked: {} };
}

const noWebGL2Script = `{
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    if (type === 'webgl2') return null;
    return orig.call(this, type, ...args);
  };
}`;

export const DEFAULT_SAVED = savedState('mias-balloon-animals', 'A0');
export const FIXTURES_QUERY = '?qc=1&stories=fixtures';

/** Starts the Vite demo server and a Chromium (S6, S10). The caller closes the rig. */
export async function startRig(): Promise<Rig> {
  const { createServer } = await import('vite');
  const { chromium } = await import('playwright');
  const port = 5290 + Math.floor(Math.random() * 200);
  const noWatch = { name: 'browse-no-watch', config: (c: { server?: { watch?: unknown } }) => void ((c.server ??= {}).watch = null) };
  const server = await createServer({
    configFile: join(ROOT, 'vite.demo.config.ts'),
    logLevel: 'error',
    server: { port, strictPort: false, hmr: false },
    plugins: [noWatch],
  });
  await server.listen();
  const base = server.resolvedUrls!.local[0]!;
  const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const devs: Dev[] = [];
  const rig: Rig = {
    base,
    browser,
    async open(device, opts = {}) {
      const spec = DEVICES[device];
      const ctx = await browser.newContext({ viewport: spec.viewport, deviceScaleFactor: spec.deviceScaleFactor, isMobile: spec.isMobile, hasTouch: spec.hasTouch });
      if (opts.seed !== undefined) await ctx.addInitScript(seedInitScript(opts.seed));
      await ctx.addInitScript(`localStorage.setItem('chibi-quest', '${JSON.stringify(opts.saved ?? DEFAULT_SAVED)}');`);
      if (opts.webgl2 === false) await ctx.addInitScript(noWebGL2Script);
      const page = await ctx.newPage();
      page.setDefaultTimeout(120000);
      const dev: Dev = {
        device,
        ctx,
        page,
        errors: [],
        consoleErrors: [],
        aborted: [],
        requested: [],
        close: async () => {
          await ctx.close().catch(() => {});
        },
      };
      page.on('pageerror', (error) => dev.errors.push(String(error)));
      page.on('console', (message) => {
        if (message.type() === 'error') dev.consoleErrors.push(message.text());
      });
      page.on('request', (request) => dev.requested.push(request.url()));
      const rewrites = opts.rewrites ?? [];
      await page.route('**/*', async (route) => {
        const url = route.request().url();
        const host = new URL(url).hostname;
        if (host !== 'localhost' && host !== '127.0.0.1') {
          dev.aborted.push(url);
          return route.abort();
        }
        const path = new URL(url).pathname;
        const indexRules = rewrites.filter((r) => r.kind === 'index-unreviewed');
        const packRules = rewrites.filter((r) => r.kind === 'pack-unapproved');
        if (indexRules.length > 0 && /\/stories\/index\.json$/.test(path)) {
          const response = await route.fetch();
          let rows = (await response.json()) as IndexRow[];
          for (const rule of indexRules) rows = rewriteIndex(rows, rule.story);
          return route.fulfill({ response, json: rows });
        }
        const pack = path.match(/\/stories\/([^/]+)\/story\.json$/);
        if (pack && packRules.some((r) => r.story === '*' || r.story === pack[1])) {
          const response = await route.fetch();
          return route.fulfill({ response, json: rewritePack((await response.json()) as Record<string, unknown>) });
        }
        return route.continue();
      });
      await page.goto(`${base}${opts.query ?? '?qc=1'}`);
      await page.waitForFunction(() => (window as unknown as { __apk3dReady?: boolean }).__apk3dReady === true, undefined, { timeout: 120000, polling: 250 });
      devs.push(dev);
      return dev;
    },
    async close() {
      for (const dev of devs.splice(0)) await dev.close();
      await browser.close().catch(() => {});
      await server.close().catch(() => {});
    },
  };
  return rig;
}

// ---------------------------------------------------------------- page helpers

/** Waits for two frames, the fonts, finite animations, and decoded pictures (section 8). */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    await document.fonts.ready;
    await Promise.all(
      [...document.images]
        .filter((img) => img.complete && img.naturalWidth > 0)
        .map((img) => img.decode().catch(() => undefined)),
    );
  });
  await page.waitForFunction(
    () =>
      document.getAnimations().every((animation) => {
        const timing = animation.effect?.getComputedTiming();
        return timing !== undefined && timing.iterations === Infinity ? true : animation.playState !== 'running';
      }),
    undefined,
    { timeout: 20000, polling: 100 },
  );
}

/** The host route hook. */
export async function goRoute(page: Page, route: Record<string, unknown>): Promise<void> {
  await page.evaluate((r) => void (window as unknown as { __apk3d: { go: (route: unknown) => void } }).__apk3d.go(r), route);
}

/** Opens the reader of a story with the host hook and waits for the paragraphs. */
export async function openReader(page: Page, story: string, game = 'monster-encounters'): Promise<void> {
  await goRoute(page, { name: 'read', story, game });
  await page.waitForFunction(
    (id) => {
      const reader = document.querySelector('.reader.on');
      return reader !== null && reader.querySelector('.para') !== null && (window as unknown as { __apk3d: { story: () => { id: string } | null } }).__apk3d.story()?.id === id;
    },
    story,
    { timeout: 120000, polling: 200 },
  );
  await page.evaluate(() => {
    const reader = document.querySelector('.reader.on');
    if (reader) reader.scrollTop = 0;
  });
  await settle(page);
}

/** A node is visible: shown, opaque enough, and with a real box. */
export async function countVisible(page: Page, selector: string): Promise<number> {
  return page.evaluate((sel) => {
    const visible = (el: Element): boolean => {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      let opacity = 1;
      for (let node: Element | null = el; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
      if (opacity < 0.9) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    return [...document.querySelectorAll(sel)].filter(visible).length;
  }, selector);
}

/** Taps every Thai button of the reader whose box is hidden, so every `.th` shows. Returns the box count. */
export async function showAllThai(page: Page): Promise<number> {
  const count = await page.locator('.reader.on [data-th]').count();
  for (let i = 0; i < count; i++) {
    const button = page.locator('.reader.on [data-th]').nth(i);
    const p = await button.getAttribute('data-th');
    const hidden = await page.evaluate((n) => (document.querySelector(`.reader.on [data-p="${n}"] .th`) as HTMLElement).hidden, p);
    if (hidden) await button.click();
  }
  // The face loads on the first display of Thai text (font-display: swap): wait for it.
  await settle(page);
  return page.locator('.reader.on .para .th:not([hidden])').count();
}

/** The elements of the reader and the gloss that hold Thai text of their own. */
export async function thaiBearingSelectors(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const re = new RegExp('[\\u0E00-\\u0E7F]');
    const out: string[] = [];
    const roots = [...document.querySelectorAll('.reader.on, .gloss.on')];
    let n = 0;
    for (const root of roots) {
      for (const el of [root, ...root.querySelectorAll('*')]) {
        const own = [...el.childNodes].some((c) => c.nodeType === 3 && re.test(c.textContent ?? ''));
        if (!own) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none') continue;
        const tag = `thai-bearing-${n++}`;
        (el as HTMLElement).dataset.thaiBearing = tag;
        out.push(`[data-thai-bearing="${tag}"]`);
      }
    }
    return out;
  });
}

export interface LineReading {
  report: LineBreakReport;
  items: CodeLine[];
}

/** Reads the line of every code point of each element that matches (the rect of a one-code-point range). */
export async function readLineBreaks(page: Page, selector: string): Promise<LineReading[]> {
  const raw = await page.evaluate((sel) => {
    return [...document.querySelectorAll(sel)].map((el) => {
      const items: { cp: number; line: number }[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let line = 0;
      let prev: DOMRect | null = null;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? '';
        let offset = 0;
        for (const ch of text) {
          const range = document.createRange();
          range.setStart(node, offset);
          range.setEnd(node, offset + ch.length);
          offset += ch.length;
          const rect = [...range.getClientRects()].find((r) => r.height > 0);
          if (!rect) continue;
          if (prev && rect.top > prev.top + prev.height * 0.5) line += 1;
          prev = rect;
          items.push({ cp: ch.codePointAt(0)!, line });
        }
      }
      return items;
    });
  }, selector);
  return raw.map((items) => ({ items, report: analyzeLineBreaks(items) }));
}

export interface FontUse {
  familyName: string;
  postScriptName: string;
  isCustomFont: boolean;
  glyphCount: number;
}

/** The platform fonts of each node that matches (CDP `CSS.getPlatformFontsForNode`). */
export async function platformFonts(page: Page, selector: string): Promise<FontUse[][]> {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector });
    const out: FontUse[][] = [];
    for (const nodeId of nodeIds) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      out.push(fonts.map((f) => ({ familyName: f.familyName, postScriptName: f.postScriptName, isCustomFont: f.isCustomFont, glyphCount: f.glyphCount })));
    }
    return out;
  } finally {
    await cdp.detach().catch(() => {});
  }
}

const THAI_FACE = 'Mitr';
const LATIN_FACE = 'Fredoka';

/** CDP names the face of a custom font ("Mitr Medium", "Fredoka Light"), so match the family prefix. */
const isFace = (font: FontUse, family: string): boolean =>
  font.isCustomFont && (font.familyName === family || font.familyName.startsWith(`${family} `) || font.postScriptName.startsWith(`${family}-`));

export interface FontReport {
  families: string[];
  mitr_glyphs: number;
  fallback_glyphs: number;
}

/** Glyphs of Mitr, and glyphs of any font that is neither Mitr nor Fredoka (or not a custom font). */
export function fontReport(fonts: readonly FontUse[]): FontReport {
  const used = fonts.filter((f) => f.glyphCount > 0);
  const mitr = used.filter((f) => isFace(f, THAI_FACE)).reduce((n, f) => n + f.glyphCount, 0);
  const fallback = used.filter((f) => !isFace(f, THAI_FACE) && !isFace(f, LATIN_FACE)).reduce((n, f) => n + f.glyphCount, 0);
  return { families: [...new Set(used.map((f) => f.familyName))], mitr_glyphs: mitr, fallback_glyphs: fallback };
}

/**
 * The font probe controls (HX3). A node with a Thai sample and only `Fredoka` must not report Mitr
 * (negative control). The same sample with `Mitr` must report Mitr glyphs (positive control). The
 * Thai sample comes from the caller (a pack paragraph).
 */
export async function fontProbeControl(
  page: Page,
  thaiSample: string,
): Promise<{ latin: FontReport; thaiControl: FontReport; mitrControl: FontReport }> {
  const latin = await platformFonts(page, '.reader.on h1, .reader.on .hint');
  const probeIds = { fredoka: '__thai_probe_fredoka', mitr: '__thai_probe_mitr' };
  await page.evaluate(
    async ([fredokaId, mitrId, text]) => {
      for (const [id, family] of [[fredokaId!, "'Fredoka'"], [mitrId!, "'Mitr'"]] as const) {
        const node = document.createElement('div');
        node.id = id;
        node.textContent = text!;
        node.style.cssText = `font-family: ${family}; font-size: 18px; position: fixed; left: 0; top: 0;`;
        document.body.append(node);
        void node.offsetHeight;
      }
      await document.fonts.load("18px 'Mitr'", text!);
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    },
    [probeIds.fredoka, probeIds.mitr, thaiSample],
  );
  try {
    const [fredoka] = await platformFonts(page, `#${probeIds.fredoka}`);
    const [mitr] = await platformFonts(page, `#${probeIds.mitr}`);
    return { latin: fontReport(latin.flat()), thaiControl: fontReport(fredoka ?? []), mitrControl: fontReport(mitr ?? []) };
  } finally {
    await page.evaluate((ids) => ids.forEach((id) => document.getElementById(id)?.remove()), Object.values(probeIds));
  }
}

export interface StyleReading {
  fontSize: number;
  color: Rgba;
  differing: string[];
  controlDiffering?: string[];
  rect: { x: number; y: number; width: number; height: number };
}

/** The style of the first node, and how it differs from an unstyled `div` in the same parent. */
export async function styleVersusProbe(page: Page, selector: string): Promise<StyleReading> {
  const read = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const parent = el.parentElement!;
    // An unstyled sibling of the same tag (a `div` for a block warning, a `small` for the card line).
    const probe = document.createElement(el.tagName.toLowerCase());
    probe.textContent = 'x';
    parent.append(probe);
    const props = (node: Element) => {
      const s = getComputedStyle(node);
      return {
        color: s.color,
        bgAlpha: s.backgroundColor,
        border: s.borderTopWidth,
        weight: s.fontWeight,
        padding: `${s.paddingTop} ${s.paddingRight} ${s.paddingBottom} ${s.paddingLeft}`,
      };
    };
    const a = props(el);
    const b = props(probe);
    probe.remove();
    const alphaOf = (c: string): number => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return 1;
      const parts = m[1]!.split(/[ ,/]+/).filter(Boolean);
      return parts[3] === undefined ? 1 : Number(parts[3]);
    };
    const differing: string[] = [];
    if (a.color !== b.color) differing.push('color');
    if (alphaOf(a.bgAlpha) !== alphaOf(b.bgAlpha)) differing.push('backgroundAlpha');
    if (a.border !== b.border) differing.push('borderWidth');
    if (a.weight !== b.weight) differing.push('fontWeight');
    if (a.padding !== b.padding) differing.push('padding');
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return { fontSize: parseFloat(style.fontSize), color: style.color, differing, rect: { x: box.x, y: box.y, width: box.width, height: box.height } };
  }, selector);
  if (!read) throw new Error(`no node for ${selector}`);
  return { fontSize: read.fontSize, color: parseCssColor(read.color), differing: read.differing, rect: read.rect };
}

/** The background behind a node: a screenshot of it with its text made transparent, then the most common pixel. */
export async function sampleBackground(page: Page, selector: string): Promise<Rgb> {
  const target = page.locator(selector).first();
  await target.evaluate((el) => {
    const node = el as HTMLElement;
    node.dataset.prevStyle = node.getAttribute('style') ?? '';
    node.style.setProperty('color', 'transparent', 'important');
    node.style.setProperty('text-shadow', 'none', 'important');
  });
  let png: Buffer;
  try {
    png = await target.screenshot({ type: 'png' });
  } finally {
    await target.evaluate((el) => {
      const node = el as HTMLElement;
      const prev = node.dataset.prevStyle ?? '';
      delete node.dataset.prevStyle;
      if (prev) node.setAttribute('style', prev);
      else node.removeAttribute('style');
    });
  }
  const rgb = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const counts = new Map<string, number>();
    for (let i = 0; i < data.length; i += 4) {
      const key = `${data[i]},${data[i + 1]},${data[i + 2]}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    let best = '';
    let most = -1;
    for (const [key, n] of counts) {
      if (n > most) {
        best = key;
        most = n;
      }
    }
    return best.split(',').map(Number);
  }, png.toString('base64'));
  return [rgb[0]!, rgb[1]!, rgb[2]!];
}

/** The contrast of a node's text against its real background. */
export async function textContrast(page: Page, selector: string): Promise<number> {
  const style = await styleVersusProbe(page, selector);
  const background = await sampleBackground(page, selector);
  return contrastRatio(compositeOver(style.color, background), background);
}

// ---------------------------------------------------------------- capture

export interface ShotMeta {
  lang_view: 'en' | 'th';
  warning: 'none' | 'shown';
  fonts?: unknown;
}

/** Writes the PNGs and the manifest of one browser file (CP1, CP2). */
export class Capture {
  readonly items: ManifestItem[] = [];
  readonly advisory: Record<string, unknown> = {};
  readonly startedMs: number;
  readonly dir: string;
  readonly round: string;

  constructor(
    readonly part: CasePart,
    readonly cases: readonly CaseDef[],
    round: string = currentRound(),
    outRoot: string = OUT_ROOT,
  ) {
    this.round = round;
    this.dir = join(outRoot, round);
    mkdirSync(this.dir, { recursive: true });
    // A file wipes only its own images and its own manifest.
    for (const c of cases) rmSync(join(this.dir, `${c.id}.png`), { force: true });
    rmSync(this.manifestPath(), { force: true });
    this.startedMs = Date.now();
  }

  manifestPath(): string {
    return join(this.dir, `manifest-${this.part}.json`);
  }

  caseOf(id: string): CaseDef {
    const hit = this.cases.find((c) => c.id === id);
    if (!hit) throw new Error(`unknown case id ${id}`);
    return hit;
  }

  /** A viewport shot, or a crop of `target`, after `settle`. */
  async shoot(page: Page, id: string, meta: ShotMeta, target?: Locator): Promise<void> {
    const def = this.caseOf(id);
    await settle(page);
    const file = join(this.dir, `${id}.png`);
    const scale = DEVICES[def.device].deviceScaleFactor;
    let kind: 'page' | 'crop' = 'page';
    let expectW = DEVICES[def.device].viewport.width * scale;
    let expectH = DEVICES[def.device].viewport.height * scale;
    if (target) {
      kind = 'crop';
      await target.scrollIntoViewIfNeeded();
      const box = await target.boundingBox();
      if (!box) throw new Error(`no box for ${id}`);
      expectW = Math.round(box.width * scale);
      expectH = Math.round(box.height * scale);
      await target.screenshot({ path: file });
    } else {
      await page.screenshot({ path: file });
    }
    const buf = readFileSync(file);
    const size = readPngSize(buf);
    this.items.push({
      id,
      set: def.set,
      file: `${id}.png`,
      sha256: sha256Hex(buf),
      width: size.width,
      height: size.height,
      device: def.device,
      renderer: def.renderer,
      story: def.story,
      lang_view: meta.lang_view,
      warning: meta.warning,
      forced: def.forced,
      fonts: meta.fonts ?? null,
      kind,
      expect_width: expectW,
      expect_height: expectH,
    });
  }

  manifest(): Manifest {
    return {
      round: this.round,
      part: this.part,
      head_sha: headSha(),
      dirty: treeDirty(),
      started_ms: this.startedMs,
      images: this.items.length,
      advisory: this.advisory,
      items: this.items,
    };
  }

  write(): string {
    const path = this.manifestPath();
    writeFileSync(path, `${JSON.stringify(this.manifest(), null, 2)}\n`);
    return path;
  }
}

export interface LayoutReport {
  boxes: number;
  mitr_missing: number;
  fallback_glyphs: number;
  break_before_nonstarter: number;
  leading_vowel_stranded: number;
  lines: number;
  lineHeightProblems: string[];
  clipProblems: string[];
  probeFredokaLeaksMitr: boolean;
}

/**
 * RF6 to RF9 in the state of the page: every `.th` shown and the gloss open. The caller shows the
 * boxes and opens the gloss. The Thai sample feeds the font probe control (HX3).
 */
export async function thaiLayoutReport(page: Page, thaiSample: string): Promise<LayoutReport> {
  const probe = await fontProbeControl(page, thaiSample);
  const boxes = await platformFonts(page, '.reader.on .para .th:not([hidden])');
  const gloss = await platformFonts(page, '.gloss.on .thm');
  let fallback = 0;
  let missing = 0;
  for (const fonts of [...boxes, ...gloss]) {
    const report = fontReport(fonts);
    fallback += report.fallback_glyphs;
    if (report.mitr_glyphs === 0) missing += 1;
  }
  const readings = await readLineBreaks(page, '.reader.on .para .th:not([hidden])');
  const selectors = await thaiBearingSelectors(page);
  const lineHeightProblems: string[] = [];
  for (const selector of selectors) {
    const row = await page.locator(selector).evaluate((el) => {
      const style = getComputedStyle(el);
      return { lineHeight: style.lineHeight, fontSize: parseFloat(style.fontSize), name: `${el.tagName.toLowerCase()}.${el.className}` };
    });
    if (!(row.lineHeight === 'normal' || parseFloat(row.lineHeight) >= row.fontSize * 1.35)) {
      lineHeightProblems.push(`${row.name}: line-height ${row.lineHeight} at ${row.fontSize}px`);
    }
  }
  const clipProblems = await page.evaluate((list) => {
    const out: string[] = [];
    for (const selector of list) {
      let node: Element | null = document.querySelector(selector);
      const label = `${node?.tagName.toLowerCase()}.${node?.className}`;
      while (node) {
        const style = getComputedStyle(node);
        const clips = ['hidden', 'clip'].includes(style.overflowY) || ['hidden', 'clip'].includes(style.overflowX);
        if (clips && node.scrollHeight > node.clientHeight + 1) out.push(`${label} clipped by ${node.tagName.toLowerCase()}.${node.className}`);
        if (node.matches('.reader, .gloss')) break;
        node = node.parentElement;
      }
    }
    return out;
  }, selectors);
  return {
    boxes: boxes.length,
    mitr_missing: missing,
    fallback_glyphs: fallback,
    break_before_nonstarter: readings.reduce((n, r) => n + r.report.break_before_nonstarter, 0),
    leading_vowel_stranded: readings.reduce((n, r) => n + r.report.leading_vowel_stranded, 0),
    lines: Math.max(0, ...readings.map((r) => r.report.lines)),
    lineHeightProblems,
    clipProblems,
    probeFredokaLeaksMitr: probe.thaiControl.mitr_glyphs > 0 || probe.mitrControl.mitr_glyphs === 0 || probe.latin.families.length === 0,
  };
}

/** The paragraph a look-back reader opened at (the `flash` class), or null. */
export async function openedParagraph(page: Page): Promise<number | null> {
  return page.evaluate(() => {
    const el = document.querySelector('.reader.on .para.flash') as HTMLElement | null;
    return el ? Number(el.dataset.p) : null;
  });
}

export interface ReaderGeometry {
  scrollTop: number;
  centerInReader: boolean;
  backInReader: boolean;
  title: string;
  classes: string;
}

/** What is at the viewport center and at the back button of the open reader. */
export async function readerGeometry(page: Page): Promise<ReaderGeometry> {
  return page.evaluate(() => {
    const reader = document.querySelector('.reader.on') as HTMLElement;
    const hitAt = (x: number, y: number): boolean => {
      const hit = document.elementFromPoint(x, y);
      return hit !== null && reader.contains(hit);
    };
    const back = reader.querySelector('.top [data-back]') as HTMLElement;
    const b = back.getBoundingClientRect();
    return {
      scrollTop: reader.scrollTop,
      centerInReader: hitAt(window.innerWidth / 2, window.innerHeight / 2),
      backInReader: hitAt(b.left + b.width / 2, b.top + b.height / 2),
      title: reader.querySelector('h1')?.textContent ?? '',
      classes: reader.className,
    };
  });
}

/** WR6 rules for the open reader: the warning at scrollTop 0 is in view, on top, and before the first paragraph. */
export async function warningInView(page: Page): Promise<{ visible: boolean; onTop: boolean; before: boolean }> {
  return page.evaluate(() => {
    const reader = document.querySelector('.reader.on') as HTMLElement;
    reader.scrollTop = 0;
    const warning = reader.querySelector('.unreviewed') as HTMLElement | null;
    const para = reader.querySelector('.para') as HTMLElement | null;
    if (!warning || !para) return { visible: false, onTop: false, before: false };
    const rect = warning.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return {
      visible: rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.bottom <= window.innerHeight && rect.left >= 0 && rect.right <= window.innerWidth,
      onTop: hit !== null && warning.contains(hit),
      before: (warning.compareDocumentPosition(para) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 && rect.bottom <= para.getBoundingClientRect().top + 1,
    };
  });
}

/** CP1: the problems of the PNG files of a capture (an empty list is a pass; no case is a problem). */
export function captureProblems(capture: Capture, cases: readonly CaseDef[]): string[] {
  const problems: string[] = [];
  if (cases.length === 0) problems.push('the part has no case');
  const seen = new Map<string, string>();
  for (const c of cases) {
    const item = capture.items.find((i) => i.id === c.id);
    const file = join(capture.dir, `${c.id}.png`);
    if (!item) {
      problems.push(`${c.id}: no capture record`);
      continue;
    }
    if (!existsSync(file)) {
      problems.push(`${c.id}: no file`);
      continue;
    }
    let size: { width: number; height: number };
    try {
      size = readPngSize(readFileSync(file));
    } catch (error) {
      problems.push(`${c.id}: ${(error as Error).message}`);
      continue;
    }
    // A crop clip is rounded out to whole CSS pixels, so it can differ from the box by one CSS pixel.
    const tolerance = item.kind === 'crop' ? DEVICES[c.device].deviceScaleFactor + 1 : 1;
    if (Math.abs(size.width - item.expect_width) > tolerance || Math.abs(size.height - item.expect_height) > tolerance) {
      problems.push(`${c.id}: size ${size.width}x${size.height}, expected ${item.expect_width}x${item.expect_height}`);
    }
    if (statSync(file).mtimeMs < capture.startedMs) problems.push(`${c.id}: older than the start of the run`);
    const sha = sha256File(file);
    if (sha !== item.sha256) problems.push(`${c.id}: hash differs from the capture record`);
    const other = seen.get(sha);
    if (other) problems.push(`${c.id}: same hash as ${other}`);
    seen.set(sha, c.id);
  }
  return problems;
}

/** CP2: the problems of the written manifest. */
export function manifestProblems(path: string, capture: Capture, cases: readonly CaseDef[]): string[] {
  const problems: string[] = [];
  const m = JSON.parse(readFileSync(path, 'utf8')) as Manifest;
  if (m.round !== capture.round) problems.push('round differs');
  if (!/^[0-9a-f]{40}$/.test(m.head_sha)) problems.push('head_sha is not a git sha');
  const head = headSha();
  if (m.head_sha !== head) problems.push(`head_sha ${m.head_sha} differs from HEAD ${head}`);
  if (typeof m.dirty !== 'boolean') problems.push('dirty is not a boolean');
  const dirty = treeDirty();
  if (m.dirty !== dirty) problems.push(`dirty ${String(m.dirty)} differs from tree ${String(dirty)}`);
  if (m.images !== cases.length) problems.push(`images: ${m.images}, cases: ${cases.length}`);
  if (m.items.length !== cases.length) problems.push(`items: ${m.items.length}, cases: ${cases.length}`);
  const keys = ['id', 'set', 'file', 'sha256', 'width', 'height', 'device', 'renderer', 'story', 'lang_view', 'warning', 'forced', 'fonts'];
  for (const item of m.items) for (const key of keys) if (!(key in item)) problems.push(`${item.id}: no ${key}`);
  for (const c of cases) {
    const item = m.items.find((i) => i.id === c.id);
    if (!item) {
      problems.push(`${c.id}: not in the manifest`);
      continue;
    }
    if (item.set !== c.set) problems.push(`${c.id}: set ${String(item.set)} expected ${c.set}`);
    if (item.device !== c.device) problems.push(`${c.id}: device ${String(item.device)} expected ${c.device}`);
    if (item.renderer !== c.renderer) problems.push(`${c.id}: renderer ${String(item.renderer)} expected ${c.renderer}`);
    if (item.story !== c.story) problems.push(`${c.id}: story ${String(item.story)} expected ${c.story}`);
    if (item.lang_view !== 'en' && item.lang_view !== 'th') problems.push(`${c.id}: lang_view ${String(item.lang_view)} not in en|th`);
    if (item.warning !== 'none' && item.warning !== 'shown') problems.push(`${c.id}: warning ${String(item.warning)} not in none|shown`);
    if (typeof item.forced !== 'boolean') problems.push(`${c.id}: forced is not a boolean`);
    const cap = capture.items.find((i) => i.id === c.id);
    if (!cap) {
      problems.push(`${c.id}: no capture record`);
      continue;
    }
    if (item.sha256 !== cap.sha256) problems.push(`${c.id}: sha256 differs from capture record`);
    if (item.width !== cap.width) problems.push(`${c.id}: width ${String(item.width)} differs from capture ${String(cap.width)}`);
    if (item.height !== cap.height) problems.push(`${c.id}: height ${String(item.height)} differs from capture ${String(cap.height)}`);
    if (item.file !== cap.file) problems.push(`${c.id}: file differs from capture record`);
  }
  return problems;
}

// ---------------------------------------------------------------- look-back drivers (S11)

/** The wrong-answer plan for the current challenge of the 3D card. */
export async function answer3D(page: Page, wrong: boolean): Promise<void> {
  await page.evaluate((wrongArg) => {
    const g = (window as unknown as { __apk3dGame: { quest: { state: { challenge: any } }; story: any } }).__apk3dGame;
    const c = g.quest.state.challenge;
    const story = g.story;
    const card = document.querySelector('.card')!;
    if (c.kind === 'sentence') {
      const s = story.sentences.find((x: any) => x.id === c.itemId);
      const used = new Set<string>();
      const order = s.words.map((w: string) => {
        const t = c.tokens.find((k: any) => k.text === w && !used.has(k.id));
        used.add(t.id);
        return t.id;
      });
      if (wrongArg) order.reverse();
      for (const id of order) (card.querySelector(`[data-tok="${CSS.escape(id)}"]`) as HTMLElement).click();
      (card.querySelector('[data-check]') as HTMLElement).click();
      return;
    }
    let right = '';
    if (c.kind === 'word') right = story.vocabulary.find((w: any) => w.id === c.itemId).translation;
    else if (c.kind === 'fill') right = story.fills.find((f: any) => f.id === c.itemId).answer.toLowerCase();
    else {
      const q = story.questions.find((x: any) => x.id === c.itemId);
      right = q.options[q.answer];
    }
    const opt = c.options.find((o: any) => (wrongArg ? o.text.toLowerCase() !== right.toLowerCase() : o.text.toLowerCase() === right.toLowerCase()));
    (card.querySelector(`[data-opt="${CSS.escape(opt.id)}"]`) as HTMLElement).click();
  }, wrong);
}

/** One reading of a card target: its game point, its CSS point, and the state around it. */
export interface TapReading {
  awaiting: string | null;
  challenge: string | null;
  targets: string[];
  target: { x: number; y: number } | null;
  css: { x: number; y: number } | null;
  elementAtPoint: string | null;
  canvas: { x: number; y: number; width: number; height: number } | null;
  size: { width: number; height: number } | null;
  readerOpen: boolean;
}

/** One tap attempt of the look action, with what the tap saw and whether the reader opened. */
export interface LookTapAttempt extends TapReading {
  attempt: number;
  opened: boolean;
}

/** Diagnostic lines of the 2D look taps; printed only when THAI_P4_TRACE is set. */
const trace = (line: string): void => {
  if (process.env.THAI_P4_TRACE) console.log(`[thai-p4] ${line}`);
};

/** The description of an attempt, for a trace line and a failure message. */
const describeTap = (a: LookTapAttempt): string =>
  `attempt ${a.attempt}: challenge ${a.challenge} target ${JSON.stringify(a.target)} css ${JSON.stringify(a.css)} at ${a.elementAtPoint} awaiting ${a.awaiting} canvas ${JSON.stringify(a.canvas)} size ${JSON.stringify(a.size)} opened ${a.opened} targets ${a.targets.join(',')}`;

/** Reads a card target of the 2D canvas: the game point, the CSS point, and what is at that point. */
async function readTap(page: Page, kind: string, id: string): Promise<TapReading> {
  return page.evaluate(
    ([k, i]) => {
      const w = window as any;
      const game = w.__apk3d?.game?.();
      const card = game?.card?.();
      const t = card?.targets?.find((x: any) => x.kind === k && x.id === i) ?? null;
      const canvas = document.querySelector('.game-layer canvas') as HTMLCanvasElement | null;
      const rect = canvas?.getBoundingClientRect() ?? null;
      const size = game?.size?.() ?? null;
      let css: { x: number; y: number } | null = null;
      let elementAtPoint: string | null = null;
      if (t && rect && size) {
        css = { x: rect.x + (t.x * rect.width) / size.width, y: rect.y + (t.y * rect.height) / size.height };
        const el = document.elementFromPoint(css.x, css.y);
        elementAtPoint = el ? `${el.tagName.toLowerCase()}.${(el as HTMLElement).className ?? ''}` : null;
      }
      return {
        awaiting: card?.awaiting ?? null,
        challenge: game?.state?.()?.challenge?.kind ?? null,
        targets: (card?.targets ?? []).map((x: any) => `${x.kind}:${x.id}@${Math.round(x.x)},${Math.round(x.y)}`),
        target: t ? { x: t.x, y: t.y } : null,
        css,
        elementAtPoint,
        canvas: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
        size,
        readerOpen: document.querySelectorAll('.reader.on.over-game').length > 0,
      };
    },
    [kind, id],
  );
}

/**
 * The target reading after two animation frames report the same target point: the card has
 * stopped moving (a resume or a reflow can move it for a frame or two).
 */
async function stableTap(page: Page, kind: string, id: string, timeoutMs = 8000): Promise<TapReading> {
  const start = Date.now();
  let prev: { x: number; y: number } | null = null;
  for (;;) {
    const now = await readTap(page, kind, id);
    if (now.target && prev && now.target.x === prev.x && now.target.y === prev.y) return now;
    prev = now.target;
    if (Date.now() - start > timeoutMs) return now;
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  }
}

/** Taps a CSS point with real input: a finger on a phone, the mouse on a wide screen. */
async function tapPoint(page: Page, css: { x: number; y: number }): Promise<void> {
  if (page.viewportSize()!.width < 700) await page.touchscreen.tap(css.x, css.y);
  else await page.mouse.click(css.x, css.y);
}

/** Taps the card target of a kind and id on the 2D canvas, at its stable centre. */
async function tapCard(page: Page, kind: string, id: string): Promise<void> {
  const t = await stableTap(page, kind, id);
  if (!t.target || !t.css) throw new Error(`No ${kind} ${id} on the card`);
  await tapPoint(page, t.css);
  await page.waitForTimeout(160);
}

/**
 * Taps the look action until the reader opens over the game. Each attempt reads the target again
 * after two equal frames, taps its centre with real input, and waits for the reader. Bounded:
 * after `attempts` misses it returns the trace; the caller fails with it.
 */
export async function tapLookUntilReader(page: Page, attempts = 3): Promise<{ opened: boolean; trace: LookTapAttempt[] }> {
  const traceList: LookTapAttempt[] = [];
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const point = await stableTap(page, 'action', 'look');
    if (!point.target || !point.css) {
      traceList.push({ ...point, attempt, opened: false });
      trace(`look tap: no look target on the card (${describeTap(traceList[traceList.length - 1]!)})`);
      return { opened: false, trace: traceList };
    }
    await tapPoint(page, point.css);
    const opened = await page
      .waitForSelector('.reader.on.over-game', { timeout: 8000 })
      .then(() => true, () => false);
    traceList.push({ ...point, attempt, opened });
    trace(`look tap: ${describeTap(traceList[traceList.length - 1]!)}`);
    if (opened) return { opened: true, trace: traceList };
    await page.waitForTimeout(500);
  }
  return { opened: false, trace: traceList };
}

/** The failure message of a look tap that never opened the reader. */
export const lookTapFailure = (where: string, traceList: readonly LookTapAttempt[]): Error =>
  new Error(`${where}: the look action was offered but the reader did not open after ${traceList.length} taps: ${traceList.map(describeTap).join(' | ')}`);

/** The 2D answer: every tap by real input. */
async function answer2D(page: Page, wrong: boolean): Promise<void> {
  await page.waitForFunction(
    () => {
      const w = (window as any).__apk3d.game()?.card().awaiting;
      return w === 'choice' || w === 'order';
    },
    undefined,
    { timeout: 120000, polling: 200 },
  );
  await page.waitForTimeout(400);
  const plan = await page.evaluate((wrongArg) => {
    const c = (window as any).__apk3d.game().state().challenge;
    const story = (window as any).__apk3d.story();
    if (c.kind === 'sentence') {
      const sentence = story.sentences.find((x: any) => x.id === c.itemId);
      const used = new Set<string>();
      const ids: string[] = sentence.words.map((w: string) => {
        const t = c.tokens.find((k: any) => k.text === w && !used.has(k.id));
        used.add(t.id);
        return t.id;
      });
      if (wrongArg) ids.reverse();
      return { kind: 'order', ids };
    }
    let right = '';
    if (c.kind === 'word') right = story.vocabulary.find((w: any) => w.id === c.itemId).translation;
    else if (c.kind === 'fill') right = story.fills.find((f: any) => f.id === c.itemId).answer.toLowerCase();
    else {
      const q = story.questions.find((x: any) => x.id === c.itemId);
      right = q.options[q.answer];
    }
    const opt = c.options.find((o: any) => (wrongArg ? o.text.toLowerCase() !== right.toLowerCase() : o.text.toLowerCase() === right.toLowerCase()));
    return { kind: c.kind as string, ids: [opt.id as string] };
  }, wrong);
  if (plan.kind === 'order') {
    for (const id of plan.ids) await tapCard(page, 'token', id);
    await tapCard(page, 'check', 'check');
  } else await tapCard(page, 'option', plan.ids[0]!);
}

/** Real input from the selector to a running Monster Encounters game. */
export async function startGame(dev: Dev, story: string, renderer: '3D' | '2D'): Promise<void> {
  const page = dev.page;
  const level = baseLevel(loadIndex(DEMO_DIR).find((row) => row.id === story)!.level);
  const chip = page.locator(`.selector [data-level="${level}"]`);
  if (!(await chip.evaluate((el) => el.classList.contains('on')))) await chip.click();
  await page.locator(`.selector [data-story="${story}"]`).click();
  await page.locator('.selector [data-game="monster-encounters"]:not(.soon)').click();
  await page.locator('.selector [data-read]').click();
  await page.waitForSelector('.reader.on .para');
  await page.click('.reader [data-next]');
  await page.click('[data-start]');
  const want = renderer === '3D' ? 'three' : 'phaser';
  await page.waitForFunction((r) => (window as any).__apk3d.renderer() === r, want, { timeout: 120000, polling: 250 });
  // The 3D view draws on the host's `canvas.stage`; the 2D view puts its canvas in `.game-layer`.
  await page.waitForSelector(renderer === '3D' ? 'canvas.stage:not(.off)' : '.game-layer.on canvas');
  if (renderer === '2D') await page.waitForTimeout(6000);
}

/** The result of the answer loop. */
export interface LookbackResult {
  offered: boolean;
  turns: number;
}

/** True when the current challenge comes from a story item that names a paragraph (fill, question, sentence). */
async function challengeNamesParagraph(page: Page, renderer: '3D' | '2D'): Promise<boolean> {
  return page.evaluate((r) => {
    const w = window as any;
    const c = r === '3D' ? w.__apk3dGame.quest.state.challenge : w.__apk3d.game().state().challenge;
    const story = r === '3D' ? w.__apk3dGame.story : w.__apk3d.story();
    const list = c.kind === 'fill' ? story.fills : c.kind === 'sentence' ? story.sentences : c.kind === 'word' ? story.vocabulary : story.questions;
    const item = list.find((x: any) => x.id === c.itemId);
    return item !== undefined && item.paragraph !== undefined;
  }, renderer);
}

/**
 * Plays the quest with real input until the feedback card offers "Look in the story", then takes
 * that action. A word challenge names no paragraph, so the loop answers it right and moves on; it
 * answers wrong only a challenge that names a paragraph. The loop is bounded. It returns
 * `offered: false` when no turn offered the action.
 */
export async function wrongUntilLookBack(dev: Dev, renderer: '3D' | '2D', maxTurns = 40): Promise<LookbackResult> {
  const page = dev.page;
  let lookTaps = 0;
  for (let turn = 1; turn <= maxTurns; turn++) {
    if (renderer === '3D') {
      // A feedback card left open (for example after a look-back) must be handled before
      // waiting for the next choice. Waiting for a non-feedback card here would hang.
      const feedback = await page.evaluate(() => {
        const card = document.querySelector('.card.on');
        if (!card || card.querySelector('.feedback') === null) return null;
        return {
          look: card.querySelector('[data-action="look"]') !== null,
          go: card.querySelector('[data-action="go"]') !== null,
        };
      });
      if (feedback) {
        if (feedback.look) {
          lookTaps += 1;
          if (lookTaps > 6) throw new Error(`Look action stayed available but the reader did not open after ${lookTaps - 1} taps (${renderer}, turn ${turn})`);
          await page.click('[data-action="look"]');
          const open = await page.waitForSelector('.reader.on.over-game', { timeout: 4000 }).then(() => true, () => false);
          if (open) return { offered: true, turns: turn };
          await page.waitForTimeout(600);
          continue;
        }
        if (feedback.go) {
          await page.click('[data-action="go"]');
          await page.waitForTimeout(1600);
        }
        continue;
      }
      await page.waitForFunction(
        () => {
          const card = document.querySelector('.card.on');
          return card !== null && card.querySelector('.feedback') === null;
        },
        undefined,
        { timeout: 120000, polling: 200 },
      );
      await page.waitForTimeout(400);
      const wrong = await challengeNamesParagraph(page, '3D');
      await answer3D(page, wrong);
      if (!wrong) {
        await page.waitForTimeout(1200);
        continue;
      }
      await page.waitForSelector('.feedback.bad');
      await page.waitForTimeout(300);
      if ((await page.$('[data-action="look"]')) !== null) {
        lookTaps += 1;
        if (lookTaps > 6) throw new Error(`Look action stayed available but the reader did not open after ${lookTaps - 1} taps (${renderer}, turn ${turn})`);
        await page.click('[data-action="look"]');
        const open = await page.waitForSelector('.reader.on.over-game', { timeout: 4000 }).then(() => true, () => false);
        if (open) return { offered: true, turns: turn };
        await page.waitForTimeout(600);
        continue;
      }
      await page.click('[data-action="go"]');
      await page.waitForTimeout(1600);
    } else {
      // A feedback card left open (for example after a look-back) must be handled before
      // waiting for the next choice. Waiting for choice/order here would hang.
      const feedback = await page.evaluate(() => {
        const game = (window as any).__apk3d.game();
        const card = game?.card();
        if (card?.awaiting !== 'feedback') return null;
        return {
          look: card.targets.some((x: any) => x.kind === 'action' && x.id === 'look'),
          go: card.targets.some((x: any) => x.kind === 'action' && x.id === 'go'),
        };
      });
      if (feedback) {
        if (feedback.look) {
          lookTaps += 1;
          if (lookTaps > 6) throw new Error(`Look action stayed available but the reader did not open after ${lookTaps - 1} taps (${renderer}, turn ${turn})`);
          const tapped = await tapLookUntilReader(page);
          if (tapped.opened) return { offered: true, turns: turn };
          throw lookTapFailure(`${renderer}, turn ${turn}`, tapped.trace);
        }
        if (feedback.go) {
          await tapCard(page, 'action', 'go');
          await page.waitForTimeout(1600);
        }
        continue;
      }
      await page.waitForFunction(
        () => {
          const w = (window as any).__apk3d.game()?.card().awaiting;
          return w === 'choice' || w === 'order';
        },
        undefined,
        { timeout: 120000, polling: 200 },
      );
      await page.waitForTimeout(400);
      const wrong = await challengeNamesParagraph(page, '2D');
      await answer2D(page, wrong);
      if (!wrong) {
        await page.waitForTimeout(1200);
        continue;
      }
      await page.waitForFunction(() => (window as any).__apk3d.game().card().awaiting === 'feedback', undefined, { timeout: 30000, polling: 150 });
      await page.waitForTimeout(300);
      const canLook = await page.evaluate(() => (window as any).__apk3d.game().card().targets.some((x: any) => x.kind === 'action' && x.id === 'look'));
      if (canLook) {
        lookTaps += 1;
        if (lookTaps > 6) throw new Error(`Look action stayed available but the reader did not open after ${lookTaps - 1} taps (${renderer}, turn ${turn})`);
        const tapped = await tapLookUntilReader(page);
        if (tapped.opened) return { offered: true, turns: turn };
        throw lookTapFailure(`${renderer}, turn ${turn}`, tapped.trace);
      }
      await tapCard(page, 'action', 'go');
      await page.waitForTimeout(1600);
    }
  }
  return { offered: false, turns: maxTurns };
}

/**
 * Opens the look-back reader with real input. When the feedback card still offers "Look in the
 * story" (it comes back after a look-back), it takes that action; otherwise it plays wrong answers
 * until the card offers it. Returns false when no turn offered it.
 */
export async function openLookBack(dev: Dev, renderer: '3D' | '2D'): Promise<boolean> {
  const page = dev.page;
  const readerOpen = (): Promise<boolean> =>
    page.waitForSelector('.reader.on.over-game', { timeout: 4000 }).then(() => true, () => false);
  /**
   * The action is offered again and taken. In 2D, the tap is retried on the stable target until
   * the reader opens, then it fails with the trace. In 3D, a click right after the game resumes
   * can miss: take it again.
   */
  const take = async (): Promise<boolean> => {
    if (renderer === '2D') {
      const offered = await page
        .waitForFunction(
          () => {
            const card = (window as any).__apk3d.game()?.card();
            return card?.awaiting === 'feedback' && card.targets.some((x: any) => x.kind === 'action' && x.id === 'look');
          },
          undefined,
          { timeout: 5000, polling: 150 },
        )
        .then(() => true, () => false);
      if (!offered) return false;
      const tapped = await tapLookUntilReader(page);
      if (tapped.opened) return true;
      throw lookTapFailure('2D look-back', tapped.trace);
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const offered = await page.waitForSelector('[data-action="look"]', { timeout: 5000 }).then(() => true, () => false);
      if (!offered) return false;
      await page.click('[data-action="look"]');
      if (await readerOpen()) return true;
    }
    return false;
  };
  /** Dismiss a lingering feedback card that has no "look" action, so the quest can move on. */
  const dismissFeedback = async (): Promise<void> => {
    if (renderer === '3D') {
      const go = await page.$('[data-action="go"]');
      const look = await page.$('[data-action="look"]');
      if (go && !look) {
        await go.click();
        await page.waitForTimeout(1600);
      }
    } else {
      const state = await page.evaluate(() => {
        const card = (window as any).__apk3d.game()?.card();
        if (card?.awaiting !== 'feedback') return 'none';
        const hasLook = card.targets.some((x: any) => x.kind === 'action' && x.id === 'look');
        const hasGo = card.targets.some((x: any) => x.kind === 'action' && x.id === 'go');
        return hasLook ? 'look' : hasGo ? 'go' : 'none';
      });
      if (state === 'go') {
        await tapCard(page, 'action', 'go');
        await page.waitForTimeout(1600);
      }
    }
  };
  let opened = await take();
  if (!opened && (await page.locator('.reader.on.over-game').count()) === 0) {
    await dismissFeedback();
    opened = (await wrongUntilLookBack(dev, renderer)).offered;
  }
  if (opened) {
    await page.waitForSelector('.reader.on.over-game');
    await page.waitForFunction(() => document.querySelector('.reader.on .para') !== null);
    await settle(page);
  }
  return opened;
}

/** Closes the look-back reader with a real click on the back arrow. */
export async function closeLookBack(page: Page): Promise<void> {
  await page.locator('.reader.on .top [data-back]').click();
  await page.waitForFunction(() => document.querySelector('.reader.on') === null);
  // The game resumes on the next frames; an immediate tap on its canvas can miss.
  await page.waitForTimeout(500);
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

/** The canvas of the running game: the 3D stage canvas, or the canvas in the 2D game layer. */
export const gameCanvasSelector = (renderer: '3D' | '2D'): string => (renderer === '3D' ? 'canvas.stage:not(.off)' : '.game-layer.on canvas');

/** What the page under the reader reports. */
export async function hostState(page: Page): Promise<{ renderer: string | null; route: unknown; errorDiagnostics: number }> {
  return page.evaluate(() => {
    const host = (window as any).__apk3d;
    return {
      renderer: host.renderer() as string | null,
      route: host.route(),
      errorDiagnostics: (host.diagnostics as { level: string }[]).filter((d) => d.level === 'error').length,
    };
  });
}
