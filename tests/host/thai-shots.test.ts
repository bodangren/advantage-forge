/**
 * Unit rows of the Phase 4 helper `thai-shots.ts` (rows U1 to U7, track
 * game_thai_localization_20260928). Default config, node environment, no browser.
 *
 * All Thai test data comes from the packs at run time or from code point numbers (P4H4).
 * The rows pass at Red: they test the helper that Red writes, with synthetic controls.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEMO_DIR,
  ROOT,
  VISION_KEYS,
  analyzeLineBreaks,
  argmax,
  buildCaseTable,
  casesOfPart,
  checkFreshness,
  checkRealRecords,
  checkVisionRecord,
  compositeOver,
  contrastRatio,
  filesWithThai,
  fromCodePoints,
  loadCheckedIndex,
  loadPack,
  markShare,
  markedWordIds,
  parseCssColor,
  readPngSize,
  realCaseTable,
  sampleParagraphs,
  sampleWords,
  type CaseData,
  type CodeLine,
  type FreshnessInput,
  type VisionContext,
} from './thai-shots.js';

const ids = loadCheckedIndex(DEMO_DIR).map((row) => row.id);

/** An independent argmax: sort by score, high first, then by index. */
const sortedFirst = (scores: number[], skip?: number): number | null => {
  const order = scores
    .map((score, index) => ({ score, index }))
    .filter((entry) => entry.index !== skip)
    .sort((a, b) => b.score - a.score || a.index - b.index);
  return order[0]?.index ?? null;
};

const items = (...pairs: [number, number][]): CodeLine[] => pairs.map(([cp, line]) => ({ cp, line }));

describe('thai-shots helper (U1 to U7)', () => {
  it('U1 the samplers return the argmax of an independent sort for the four real packs', () => {
    expect(ids.length, 'the demo index lists stories').toBeGreaterThan(0);
    for (const id of ids) {
      const pack = loadPack(DEMO_DIR, id);
      const paragraphs = pack.paragraphs;
      const sample = sampleParagraphs(paragraphs);
      expect(sample, `${id} has a translated paragraph`).not.toBeNull();
      const lengths = paragraphs.map((p) => [...(p.translation ?? '')].length);
      expect(sample!.long, `${id} longest paragraph`).toBe(sortedFirst(lengths));
      const shares = paragraphs.map((p) => ((p.translation ?? '').length > 0 ? markShare(p.translation!) : -1));
      expect(sample!.marks, `${id} marks paragraph`).toBe(sortedFirst(shares, sample!.long));
      expect(sample!.marks, `${id} marks paragraph differs from the long one`).not.toBe(sample!.long);
      expect(paragraphs[sample!.long]!.translation, `${id} long paragraph exists`).toBeTruthy();
      expect(paragraphs[sample!.marks!]!.translation, `${id} marks paragraph exists`).toBeTruthy();

      const marked = markedWordIds(pack);
      expect(marked.length, `${id} has marked words`).toBeGreaterThan(0);
      const words = sampleWords(pack);
      expect(words, `${id} has a sampled word`).not.toBeNull();
      const pool = marked.map((wid) => pack.vocabulary.find((w) => w.id === wid)!).filter((w) => (w.translation ?? '').length > 0);
      const wordLengths = pool.map((w) => [...w.translation!].length);
      expect(words!.long, `${id} longest word`).toBe(pool[sortedFirst(wordLengths)!]!.id);
      const wordShares = pool.map((w) => markShare(w.translation!));
      expect(words!.marks, `${id} marks word`).toBe(pool[sortedFirst(wordShares, sortedFirst(wordLengths)!)!]!.id);
      expect(words!.marks).not.toBe(words!.long);
    }
  });

  it('U1 a synthetic tie gives the lowest index', () => {
    const same = fromCodePoints(0x0e01, 0x0e31, 0x0e01, 0x0e01);
    const tie = sampleParagraphs([{ translation: same }, { translation: same }, { translation: same }]);
    expect(tie).toEqual({ long: 0, marks: 1 });
    expect(argmax([1, 3, 3, 2])).toBe(1);
    expect(argmax([1, 3, 3, 2], 1)).toBe(2);
    expect(argmax([])).toBeNull();
    // An untranslated paragraph never wins.
    expect(sampleParagraphs([{ translation: '' }, { translation: same }])).toEqual({ long: 1, marks: null });
    expect(sampleParagraphs([{}, { translation: undefined }])).toBeNull();
  });

  it('U2 the line-break reader counts a mark at a line start and a stranded leading vowel', () => {
    const clean = analyzeLineBreaks(items([0x0e01, 0], [0x0e31, 0], [0x0e01, 0], [0x0e01, 1], [0x0e34, 1], [0x0e01, 1]));
    expect(clean, 'a clean list gives no break').toEqual({ break_before_nonstarter: 0, leading_vowel_stranded: 0, lines: 2 });
    const markAtStart = analyzeLineBreaks(items([0x0e01, 0], [0x0e01, 0], [0x0e31, 1], [0x0e01, 1]));
    expect(markAtStart.break_before_nonstarter, 'a mark at a line start').toBe(1);
    const followingAtStart = analyzeLineBreaks(items([0x0e01, 0], [0x0e32, 1]));
    expect(followingAtStart.break_before_nonstarter, 'a following vowel at a line start').toBe(1);
    const leadingAtEnd = analyzeLineBreaks(items([0x0e01, 0], [0x0e40, 0], [0x0e01, 1], [0x0e01, 1]));
    expect(leadingAtEnd.leading_vowel_stranded, 'a leading vowel at a line end').toBe(1);
    const leadingInside = analyzeLineBreaks(items([0x0e01, 0], [0x0e40, 0], [0x0e01, 0], [0x0e01, 1]));
    expect(leadingInside.leading_vowel_stranded, 'a leading vowel inside a line').toBe(0);
    const spaceAtEnd = analyzeLineBreaks(items([0x0e01, 0], [0x0e01, 0], [0x20, 0], [0x0e01, 1]));
    expect(spaceAtEnd, 'a space at a line end').toEqual({ break_before_nonstarter: 0, leading_vowel_stranded: 0, lines: 2 });
    for (const cp of [0x0e31, 0x0e34, 0x0e3a, 0x0e47, 0x0e4e]) {
      expect(analyzeLineBreaks(items([0x0e01, 0], [cp, 1])).break_before_nonstarter, `mark ${cp.toString(16)}`).toBe(1);
    }
    for (const cp of [0x0e40, 0x0e41, 0x0e42, 0x0e43, 0x0e44]) {
      expect(analyzeLineBreaks(items([cp, 0], [0x0e01, 1])).leading_vowel_stranded, `vowel ${cp.toString(16)}`).toBe(1);
    }
  });

  it('U3 the contrast function follows the WCAG values and is symmetric', () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 9);
    expect(contrastRatio([10, 20, 30], [10, 20, 30])).toBeCloseTo(1, 9);
    expect(Math.abs(contrastRatio([0x76, 0x76, 0x76], [255, 255, 255]) - 4.54)).toBeLessThan(0.01);
    const a: [number, number, number] = [200, 30, 40];
    const b: [number, number, number] = [10, 120, 230];
    expect(contrastRatio(a, b)).toBeCloseTo(contrastRatio(b, a), 12);
    expect(contrastRatio(a, b), 'two colors differ in contrast from a constant').not.toBeCloseTo(21, 0);
    expect(parseCssColor('rgb(10, 20, 30)')).toEqual({ rgb: [10, 20, 30], a: 1 });
    expect(parseCssColor('rgba(10, 20, 30, 0.5)')).toEqual({ rgb: [10, 20, 30], a: 0.5 });
    expect(parseCssColor('rgb(10 20 30 / 0.25)').a).toBe(0.25);
    expect(parseCssColor('transparent').a).toBe(0);
    expect(compositeOver({ rgb: [0, 0, 0], a: 0.5 }, [255, 255, 255])).toEqual([127.5, 127.5, 127.5]);
  });

  const imageIds = ['ph-a-p-page', 'pg-a-p-gloss-long'];
  const hashes = ['h1', 'h2'];
  const goodRecord = (): Record<string, unknown> => ({
    gate: 'P4V',
    round: 1,
    judge_route: 'claude-agent/sonnet#xhigh',
    judge_family: 'claude',
    builder_family: 'glm',
    audited_head: 'aaaaaaaa',
    built_by_commit: 'bbbbbbbb',
    capture_manifests: ['m.json'],
    capture_manifest_sha256: { 'm.json': 'x' },
    images_read: imageIds.length,
    inputs: ['m.json'],
    verdict: 'pass',
    checks: Object.fromEntries(VISION_KEYS.map((key) => [key, true])),
    evidence: Object.fromEntries(VISION_KEYS.map((key) => [key, `read ${imageIds[0]} and found it fine`])),
    advisory: {},
    notes: 'synthetic',
  });
  const ctx = (extra: Partial<VisionContext> = {}): VisionContext => ({ imageIds, hashes, inputExists: () => true, ...extra });
  const mutate = (change: (r: Record<string, any>) => void): Record<string, unknown> => {
    const r = goodRecord();
    change(r);
    return r;
  };

  it('U4 the record checker accepts a good record and rejects each defect', () => {
    expect(VISION_KEYS.length, 'the key set').toBe(22);
    expect(new Set(VISION_KEYS).size).toBe(22);
    const good = checkVisionRecord(goodRecord(), ctx());
    expect(good, `a good record is accepted: ${good.problems.join('; ')}`).toEqual({ ok: true, problems: [] });
    const rejects: [string, Record<string, unknown>, Partial<VisionContext>?][] = [
      ['missing key', mutate((r) => delete r.checks['WN.legible'])],
      ['extra key', mutate((r) => (r.checks['XX.extra'] = true))],
      ['pass with a false key', mutate((r) => (r.checks['PH.one_face'] = false))],
      ['fail with all keys true', mutate((r) => (r.verdict = 'fail'))],
      ['same family', mutate((r) => (r.judge_family = 'glm'))],
      ['family minimax', mutate((r) => (r.judge_family = 'minimax'))],
      ['an input that does not exist', goodRecord(), { inputExists: () => false }],
      ['a Thai character', mutate((r) => (r.notes = `note ${fromCodePoints(0x0e01)}`))],
      ['empty evidence', mutate((r) => (r.evidence['EN.english_ok'] = '  '))],
      ['evidence with no image id', mutate((r) => (r.evidence['EN.english_ok'] = 'looked fine'))],
      ['round above 3', mutate((r) => (r.round = 4))],
      ['images_read differs', mutate((r) => (r.images_read = 1))],
      ['a round that repeats the images of the round before', goodRecord(), { previous: { audited_head: 'aaaaaaaa', hashes } }],
    ];
    for (const [name, record, extra] of rejects) {
      const result = checkVisionRecord(record, ctx(extra));
      expect(result.ok, `rejects: ${name}`).toBe(false);
      expect(result.problems.length, `a problem is named for: ${name}`).toBeGreaterThan(0);
    }
    // A round with the same hashes but a new head is a valid new round.
    expect(checkVisionRecord(goodRecord(), ctx({ previous: { audited_head: 'cccccccc', hashes } })).ok).toBe(true);
    // A fail record with a false key and its evidence is a valid fail.
    const fail = mutate((r) => {
      r.verdict = 'fail';
      r.checks['PH.one_face'] = false;
    });
    expect(checkVisionRecord(fail, ctx()).ok).toBe(true);
  });

  it('U4b the real-record check reports no record in an empty run folder', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'thai-p4-unit-'));
    try {
      const result = await checkRealRecords({ runDir: dir, outDir: dir });
      expect(result.ok).toBe(false);
      expect(result.lines).toContain('p4v_latest_round: 0');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('U4b a good record with repo-relative manifest paths passes and a wrong hash fails', async () => {
    const root = '/home/daniebo/Desktop/advantage-forge';
    const base = mkdtempSync(join('/home/daniebo/.cache/opencode-scratch', 'thai-p4-unit-'));
    try {
      const runDir = join(base, 'run');
      const outDir = join(base, 'out');
      const roundDir = join(outDir, 'r1');
      mkdirSync(runDir, { recursive: true });
      mkdirSync(roundDir, { recursive: true });

      const imageId = 'ph-a-p-page';
      const imageFile = `${imageId}.png`;
      const imagePath = join(roundDir, imageFile);
      writeFileSync(imagePath, Buffer.from('png-bytes'));
      const future = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
      utimesSync(imagePath, future, future);
      const imageSha = createHash('sha256').update(readFileSync(imagePath)).digest('hex');

      const head = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
      const manifest = {
        round: 'r1',
        part: 'read',
        head_sha: head,
        dirty: false,
        started_ms: Date.now(),
        images: 1,
        advisory: {},
        items: [
          {
            id: imageId,
            set: 'PH',
            file: imageFile,
            sha256: imageSha,
            width: 100,
            height: 100,
            device: 'P',
            renderer: 'phaser',
            story: 's',
            lang_view: 'th',
            warning: 'none',
            forced: false,
            fonts: [],
            kind: 'page',
            expect_width: 100,
            expect_height: 100,
          },
        ],
      };
      const manifestPath = join(base, 'manifest-read.json');
      writeFileSync(manifestPath, JSON.stringify(manifest));
      const manifestSha = createHash('sha256').update(readFileSync(manifestPath)).digest('hex');
      const manifestRel = relative(root, manifestPath);

      const record = {
        gate: 'P4V',
        round: 1,
        judge_route: 'claude-agent/sonnet#xhigh',
        judge_family: 'claude',
        builder_family: 'glm',
        audited_head: head,
        built_by_commit: 'bbbbbbbb',
        capture_manifests: [manifestRel],
        capture_manifest_sha256: { [manifestRel]: manifestSha },
        images_read: 1,
        inputs: [manifestRel],
        verdict: 'pass',
        checks: Object.fromEntries(VISION_KEYS.map((key) => [key, true])),
        evidence: Object.fromEntries(VISION_KEYS.map((key) => [key, `read ${imageId} and found it fine`])),
        advisory: {},
        notes: 'synthetic',
      };
      writeFileSync(join(runDir, 'p4v-round1-aaaaaaaa.json'), JSON.stringify(record));

      const good = await checkRealRecords({ runDir, outDir });
      expect(good.ok, `relative manifest path should pass: ${good.lines.join(' | ')}`).toBe(true);
      expect(good.lines).toContain('p4v_hash_mismatch: 0');

      const bad = {
        ...record,
        capture_manifest_sha256: { [manifestRel]: '0'.repeat(64) },
      };
      writeFileSync(join(runDir, 'p4v-round1-aaaaaaaa.json'), JSON.stringify(bad));
      const badResult = await checkRealRecords({ runDir, outDir });
      expect(badResult.ok, 'wrong manifest hash must fail').toBe(false);
      expect(badResult.lines.some((line) => line.startsWith('p4v_hash_mismatch:') && line !== 'p4v_hash_mismatch: 0')).toBe(true);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  it('U5 the freshness checker accepts fresh images and rejects each defect', () => {
    const fresh = (): FreshnessInput => ({
      images: [
        { id: 'a', manifestSha: 's1', actualSha: 's1', mtimeMs: 2000 },
        { id: 'b', manifestSha: 's2', actualSha: 's2', mtimeMs: 2500 },
      ],
      sourceMtimeMs: 1000,
      dirty: false,
      headSha: 'h1',
      auditedHead: 'h1',
      freshnessPathsChanged: false,
    });
    expect(checkFreshness(fresh())).toEqual({ ok: true, problems: [] });
    const older = fresh();
    older.sourceMtimeMs = 2200;
    expect(checkFreshness(older).ok, 'an image older than a source file').toBe(false);
    const changed = fresh();
    changed.images[0]!.actualSha = 'other';
    expect(checkFreshness(changed).ok, 'a changed hash').toBe(false);
    const missing = fresh();
    missing.images[1]!.actualSha = null;
    expect(checkFreshness(missing).ok, 'a missing file').toBe(false);
    const dirty = fresh();
    dirty.dirty = true;
    expect(checkFreshness(dirty).ok, 'a dirty tree').toBe(false);
    const moved = fresh();
    moved.headSha = 'h0';
    moved.freshnessPathsChanged = true;
    expect(checkFreshness(moved).ok, 'a head that differs in the freshness paths').toBe(false);
    const movedSafe = fresh();
    movedSafe.headSha = 'h0';
    expect(checkFreshness(movedSafe).ok, 'a head that differs outside the freshness paths').toBe(true);
    expect(checkFreshness({ ...fresh(), images: [] }).ok, 'no image is no proof').toBe(false);
  });

  it('U6 the case table has one id for each (set, story, state) and the sizes of section 8', () => {
    const { data, cases } = realCaseTable();
    const n = data.stories.length;
    expect(n, 'the demo index lists stories').toBeGreaterThan(0);
    expect(n, 'the index equals the folder list').toBe(ids.length);
    const count = (set: string): number => cases.filter((c) => c.set === set).length;
    expect(count('PH')).toBe(3 * n);
    expect(count('PG')).toBe(2 * n);
    expect(count('WD')).toBe(4);
    expect(count('OG')).toBe(4);
    expect(count('WN')).toBe(7);
    expect(cases.length).toBe(5 * n + 15);
    expect(new Set(cases.map((c) => c.id)).size, 'no id repeats').toBe(cases.length);
    expect(new Set(cases.map((c) => `${c.set}|${c.story}|${c.device}|${c.state}|${c.renderer}`)).size, 'one case for each key').toBe(cases.length);
    for (const story of data.stories) {
      expect(cases.filter((c) => c.set === 'PH' && c.story === story).map((c) => c.state).sort()).toEqual(['long', 'marks', 'page']);
      expect(cases.filter((c) => c.set === 'PG' && c.story === story).map((c) => c.state).sort()).toEqual(['gloss-long', 'gloss-marks']);
    }
    for (const c of cases) expect(c.id, `${c.id} is lower case`).toBe(c.id.toLowerCase());
    expect(data.stories).toContain(data.longestStory);
    expect(data.stories).toContain(data.shortestStory);
    expect(data.longestStory).not.toBe(data.shortestStory);
    const parts = ['read', 'warning', 'lookback-3d', 'lookback-2d'] as const;
    expect(parts.flatMap((p) => casesOfPart(cases, p)).length, 'every case has a part').toBe(cases.length);
    // A synthetic data set changes the sizes with the story count (no typed count).
    const synthetic: CaseData = { stories: ['s1', 's2'], longestStory: 's1', shortestStory: 's2', lookbackStory: 's1', fixtureWarnStory: 'f1', forcedStory: 's2' };
    expect(buildCaseTable(synthetic).length).toBe(5 * 2 + 15);
  });

  it('U7 the PNG reader accepts a PNG and rejects other files, and the new files hold no Thai character', () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    expect(readPngSize(png)).toEqual({ width: 1, height: 1 });
    expect(() => readPngSize(Buffer.alloc(0)), 'an empty file').toThrow();
    expect(() => readPngSize(Buffer.from('not a png file at all, but long enough to read')), 'not a PNG').toThrow();
    const zero = Buffer.from(png);
    zero.writeUInt32BE(0, 16);
    expect(() => readPngSize(zero), 'a zero width').toThrow();

    const dir = mkdtempSync(join(tmpdir(), 'thai-p4-unit-'));
    try {
      const planted = join(dir, 'planted.ts');
      writeFileSync(planted, `const x = '${fromCodePoints(0x0e01, 0x0e31)}';\n`);
      const plain = join(dir, 'plain.ts');
      writeFileSync(plain, 'const x = 1;\n');
      expect(filesWithThai([planted, plain]), 'the control finds a planted Thai character').toEqual([planted]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    const newFiles = [
      'thai-shots.ts',
      'thai-shots.test.ts',
      'thai-read.browser.test.ts',
      'thai-warning.browser.test.ts',
      'thai-lookback-3d.browser.test.ts',
      'thai-lookback-2d.browser.test.ts',
      'thai-lookback-2d-scroll.browser.test.ts',
    ].map((name) => join(ROOT, 'tests', 'host', name));
    for (const file of newFiles) expect(existsSync(file), `${file} exists`).toBe(true);
    expect(newFiles.length).toBe(7);
    expect(filesWithThai(newFiles), 'no new file holds a Thai character').toEqual([]);
    expect(readFileSync(newFiles[0]!, 'utf8').length, 'the scan reads real content').toBeGreaterThan(1000);
  });
});
