/**
 * Adversarial rows of Phase 4 (track game_thai_localization_20260928).
 *
 * The Phase 4 unit rows left mutations alive in three areas:
 * 1. captureProblems (CP1): the stale-file, duplicate-hash, size, and missing-record checks.
 * 2. manifestProblems (CP2): the head, dirty, item-set, and sha256 cross-checks.
 * 3. checkRealRecords (PC7) and the freshness wiring: Thai characters, stale images, a
 *    round-2 fail record, a changed head, a dirty manifest, a wrong gate id, an empty family.
 *
 * Round 2 (run 12352) adds ADV-P4-15, which pins the exact CP1 crop tolerance window on phone
 * (3 device px), desktop (2 device px), and page (1 px) that the 29px line box of TD-89 relies on,
 * and ADV-P4-16, which scans every Phase 4 Thai test file for Thai characters.
 *
 * The rows use synthetic data in the OS temporary folder and clean it up. They hold no Thai
 * character: Thai test data comes from code point numbers (P4H4). One row is it.fails: the
 * record check currently accepts a record without audited_head or built_by_commit (F-pin).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  Capture,
  ROOT,
  VISION_KEYS,
  captureProblems,
  checkRealRecords,
  checkVisionRecord,
  filesWithThai,
  fromCodePoints,
  headSha,
  manifestProblems,
  type CaseDef,
  type ManifestItem,
} from './thai-shots.js';

const sha = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** A minimal buffer that readPngSize accepts: signature, IHDR length, IHDR, width, height. */
const pngOf = (width: number, height: number): Buffer => {
  const buf = Buffer.alloc(32);
  PNG_SIGNATURE.copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'latin1');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
};

const caseDef = (id: string, device: 'P' | 'L' = 'P'): CaseDef => ({
  id,
  set: 'WN',
  part: 'warning',
  story: 'synthetic',
  device,
  state: 'reader',
  renderer: '3D',
  forced: false,
});

const itemOf = (c: CaseDef, buf: Buffer, expectWidth = 10, expectHeight = 10): ManifestItem => ({
  id: c.id,
  set: c.set,
  file: `${c.id}.png`,
  sha256: sha(buf),
  width: 10,
  height: 10,
  device: c.device,
  renderer: c.renderer,
  story: c.story,
  lang_view: 'en',
  warning: 'none',
  forced: c.forced,
  fonts: null,
  kind: 'page',
  expect_width: expectWidth,
  expect_height: expectHeight,
});

/** A fresh mtime (after the capture started and after any source file). */
const freshMtime = (capture: Capture, file: string): void => {
  const t = new Date(capture.startedMs + 60_000);
  utimesSync(file, t, t);
};

const withTempDir = async (fn: (base: string) => Promise<void>): Promise<void> => {
  const base = mkdtempSync(join(tmpdir(), 'thai-p4-adv-'));
  try {
    await fn(base);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
};

describe('adversarial capture checks (CP1)', () => {
  it('ADV-P4-1 captureProblems rejects a PNG older than the start of the run', async () => {
    await withTempDir(async (base) => {
      const c = caseDef('adv-a');
      const capture = new Capture('warning', [c], 'r-adv', base);
      const buf = pngOf(10, 10);
      const file = join(capture.dir, `${c.id}.png`);
      writeFileSync(file, buf);
      const old = new Date(capture.startedMs - 60_000);
      utimesSync(file, old, old);
      capture.items.push(itemOf(c, buf));
      const problems = captureProblems(capture, [c]);
      expect(problems.some((p) => p.includes('older than the start of the run')), `problems: ${problems.join(' | ')}`).toBe(true);
      // Control: the same capture with a fresh mtime passes.
      freshMtime(capture, file);
      expect(captureProblems(capture, [c])).toEqual([]);
    });
  });

  it('ADV-P4-2 captureProblems rejects a PNG whose hash repeats another case', async () => {
    await withTempDir(async (base) => {
      const a = caseDef('adv-a');
      const b = caseDef('adv-b');
      const capture = new Capture('warning', [a, b], 'r-adv', base);
      const buf = pngOf(10, 10);
      for (const c of [a, b]) {
        const file = join(capture.dir, `${c.id}.png`);
        writeFileSync(file, buf);
        freshMtime(capture, file);
        capture.items.push(itemOf(c, buf));
      }
      expect(capture.items.length, 'two capture records').toBe(2);
      expect(capture.items[0]!.sha256).toBe(capture.items[1]!.sha256);
      const problems = captureProblems(capture, [a, b]);
      expect(problems.some((p) => p.includes('same hash as')), `problems: ${problems.join(' | ')}`).toBe(true);
      // Control: a different image for the second case removes the duplicate problem.
      const other = pngOf(10, 11);
      const fileB = join(capture.dir, `${b.id}.png`);
      writeFileSync(fileB, other);
      freshMtime(capture, fileB);
      capture.items[1] = itemOf(b, other, 10, 11);
      expect(captureProblems(capture, [a, b])).toEqual([]);
    });
  });

  it('ADV-P4-3 captureProblems rejects a PNG whose size differs from the expected box', async () => {
    await withTempDir(async (base) => {
      const c = caseDef('adv-a');
      const capture = new Capture('warning', [c], 'r-adv', base);
      const buf = pngOf(10, 10);
      const file = join(capture.dir, `${c.id}.png`);
      writeFileSync(file, buf);
      freshMtime(capture, file);
      capture.items.push(itemOf(c, buf, 50, 50));
      const problems = captureProblems(capture, [c]);
      expect(problems.some((p) => p.includes('size 10x10')), `problems: ${problems.join(' | ')}`).toBe(true);
    });
  });

  it('ADV-P4-4 captureProblems rejects a case with no capture record and an empty part', async () => {
    await withTempDir(async (base) => {
      const a = caseDef('adv-a');
      const b = caseDef('adv-b');
      const capture = new Capture('warning', [a, b], 'r-adv', base);
      const buf = pngOf(10, 10);
      const file = join(capture.dir, `${a.id}.png`);
      writeFileSync(file, buf);
      freshMtime(capture, file);
      capture.items.push(itemOf(a, buf));
      const problems = captureProblems(capture, [a, b]);
      expect(problems.some((p) => p.includes('adv-b: no capture record')), `problems: ${problems.join(' | ')}`).toBe(true);
      expect(problems.some((p) => p.includes('adv-a:')), `control: the recorded case has no problem: ${problems.join(' | ')}`).toBe(false);
      expect(captureProblems(capture, []), 'an empty case list is a problem (A4)').toEqual(['the part has no case']);
    });
  });

  it('ADV-P4-15 captureProblems keeps the exact crop tolerance window on phone (3px), desktop (2px), and page (1px)', async () => {
    const put = (capture: Capture, c: CaseDef, width: number, height: number, kind: 'page' | 'crop'): void => {
      const buf = pngOf(width, height);
      const file = join(capture.dir, `${c.id}.png`);
      writeFileSync(file, buf);
      freshMtime(capture, file);
      capture.items.push({ ...itemOf(c, buf, 200, 100), width, height, kind });
    };
    await withTempDir(async (base) => {
      // Phone P has deviceScaleFactor 2 (crop tolerance 3); desktop L has 1 (crop tolerance 2).
      const pIn = caseDef('adv-crop-p-in', 'P');
      const lIn = caseDef('adv-crop-l-in', 'L');
      const pageIn = caseDef('adv-page-in', 'P');
      const inside = new Capture('read', [pIn, lIn, pageIn], 'r-adv-in', base);
      put(inside, pIn, 203, 97, 'crop');
      put(inside, lIn, 202, 98, 'crop');
      put(inside, pageIn, 201, 99, 'page');
      expect(captureProblems(inside, [pIn, lIn, pageIn]), 'boundary sizes inside tolerance pass').toEqual([]);

      // One device pixel past the window fails on each device and kind, in both directions.
      const pOut = caseDef('adv-crop-p-out', 'P');
      const pNeg = caseDef('adv-crop-p-neg', 'P');
      const lOut = caseDef('adv-crop-l-out', 'L');
      const pageOut = caseDef('adv-page-out', 'P');
      const outside = new Capture('read', [pOut, pNeg, lOut, pageOut], 'r-adv-out', base);
      put(outside, pOut, 204, 100, 'crop');
      put(outside, pNeg, 196, 100, 'crop');
      put(outside, lOut, 203, 100, 'crop');
      put(outside, pageOut, 202, 100, 'page');
      const problems = captureProblems(outside, [pOut, pNeg, lOut, pageOut]);
      expect(problems.length, `one size problem per out-of-window case: ${problems.join(' | ')}`).toBe(4);
      for (const c of [pOut, pNeg, lOut, pageOut]) {
        expect(problems.some((p) => p.startsWith(`${c.id}: size `) && p.endsWith(', expected 200x100')), `size problem for ${c.id}: ${problems.join(' | ')}`).toBe(true);
      }
    });
  });
});

describe('adversarial manifest checks (CP2)', () => {
  const setup = async (base: string): Promise<{ capture: Capture; c: CaseDef; path: string; good: Record<string, unknown> }> => {
    const c = caseDef('adv-a');
    const capture = new Capture('warning', [c], 'r-adv', base);
    const buf = pngOf(10, 10);
    const file = join(capture.dir, `${c.id}.png`);
    writeFileSync(file, buf);
    freshMtime(capture, file);
    capture.items.push(itemOf(c, buf));
    const path = capture.write();
    const good = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    return { capture, c, path, good };
  };

  it('ADV-P4-5 manifestProblems rejects a head_sha that differs from HEAD', async () => {
    await withTempDir(async (base) => {
      const { capture, c, path, good } = await setup(base);
      expect(manifestProblems(path, capture, [c])).toEqual([]);
      const bad = { ...good, head_sha: 'b'.repeat(40) };
      writeFileSync(path, JSON.stringify(bad));
      const problems = manifestProblems(path, capture, [c]);
      expect(problems.some((p) => p.includes('differs from HEAD')), `problems: ${problems.join(' | ')}`).toBe(true);
    });
  });

  it('ADV-P4-6 manifestProblems rejects a dirty flag that differs from the tree', async () => {
    await withTempDir(async (base) => {
      const { capture, c, path, good } = await setup(base);
      const bad = { ...good, dirty: !(good.dirty as boolean) };
      writeFileSync(path, JSON.stringify(bad));
      const problems = manifestProblems(path, capture, [c]);
      expect(problems.some((p) => p.includes('differs from tree')), `problems: ${problems.join(' | ')}`).toBe(true);
    });
  });

  it('ADV-P4-7 manifestProblems rejects a wrong item set', async () => {
    await withTempDir(async (base) => {
      const { capture, c, path, good } = await setup(base);
      const items = good.items as Record<string, unknown>[];
      const bad = { ...good, items: [{ ...items[0]!, set: 'PH' }] };
      writeFileSync(path, JSON.stringify(bad));
      const problems = manifestProblems(path, capture, [c]);
      expect(problems.some((p) => p.includes(': set PH expected WN')), `problems: ${problems.join(' | ')}`).toBe(true);
    });
  });

  it('ADV-P4-8 manifestProblems rejects an item sha256 that differs from the capture record', async () => {
    await withTempDir(async (base) => {
      const { capture, c, path, good } = await setup(base);
      const items = good.items as Record<string, unknown>[];
      const bad = { ...good, items: [{ ...items[0]!, sha256: 'f'.repeat(64) }] };
      writeFileSync(path, JSON.stringify(bad));
      const problems = manifestProblems(path, capture, [c]);
      expect(problems.some((p) => p.includes('sha256 differs from capture record')), `problems: ${problems.join(' | ')}`).toBe(true);
    });
  });
});

interface FixtureOptions {
  round?: number;
  verdict?: 'pass' | 'fail';
  falseKeys?: string[];
  manifest?: Record<string, unknown>;
  record?: Record<string, unknown>;
  log?: string;
  imageMtime?: Date;
}

const IMAGE_ID = 'ph-a-p-page';

/** A synthetic record fixture in a temp folder: one image, one manifest, one record JSON. */
const realFixture = (opts: FixtureOptions = {}) => {
  const base = mkdtempSync(join(tmpdir(), 'thai-p4-real-'));
  const runDir = join(base, 'run');
  const outDir = join(base, 'out');
  const round = opts.round ?? 1;
  const roundDir = join(outDir, `r${round}`);
  mkdirSync(runDir, { recursive: true });
  mkdirSync(roundDir, { recursive: true });
  const imagePath = join(roundDir, `${IMAGE_ID}.png`);
  writeFileSync(imagePath, pngOf(100, 100));
  const mtime = opts.imageMtime ?? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  utimesSync(imagePath, mtime, mtime);
  const imageSha = sha(readFileSync(imagePath));
  const head = headSha();
  const manifest = {
    round: `r${round}`,
    part: 'read',
    head_sha: head,
    dirty: false,
    started_ms: Date.now(),
    images: 1,
    advisory: {},
    items: [
      {
        id: IMAGE_ID,
        set: 'PH',
        file: `${IMAGE_ID}.png`,
        sha256: imageSha,
        width: 100,
        height: 100,
        device: 'P',
        renderer: '3D',
        story: 'synthetic',
        lang_view: 'th',
        warning: 'none',
        forced: false,
        fonts: [],
        kind: 'page',
        expect_width: 100,
        expect_height: 100,
      },
    ],
    ...(opts.manifest ?? {}),
  };
  const manifestPath = join(base, 'manifest-read.json');
  writeFileSync(manifestPath, JSON.stringify(manifest));
  const manifestSha = sha(readFileSync(manifestPath));
  const falseKeys = opts.falseKeys ?? [];
  const checks: Record<string, boolean> = {};
  const evidence: Record<string, string> = {};
  for (const key of VISION_KEYS) {
    checks[key] = !falseKeys.includes(key);
    evidence[key] = `read ${IMAGE_ID} and found it fine`;
  }
  const record: Record<string, unknown> = {
    gate: 'P4V',
    round,
    judge_route: 'route/x',
    judge_family: 'claude',
    builder_family: 'glm',
    audited_head: head,
    built_by_commit: 'bbbbbbbb',
    capture_manifests: [manifestPath],
    capture_manifest_sha256: { [manifestPath]: manifestSha },
    images_read: 1,
    inputs: [manifestPath],
    verdict: opts.verdict ?? 'pass',
    checks,
    evidence,
    advisory: {},
    notes: 'synthetic',
    ...(opts.record ?? {}),
  };
  const recordPath = join(runDir, `p4v-round${round}-aaaaaaaa.json`);
  writeFileSync(recordPath, JSON.stringify(record));
  if (opts.log !== undefined) writeFileSync(recordPath.replace(/\.json$/, '.log'), opts.log);
  return { base, runDir, outDir, imagePath, manifestPath, recordPath };
};

const withRealFixture = async (opts: FixtureOptions, fn: (f: ReturnType<typeof realFixture>) => Promise<void>): Promise<void> => {
  const f = realFixture(opts);
  try {
    await fn(f);
  } finally {
    rmSync(f.base, { recursive: true, force: true });
  }
};

describe('adversarial real-record checks (PC7)', () => {
  it('ADV-P4-9 checkRealRecords accepts a good record and rejects a Thai character in the log or record', async () => {
    await withRealFixture({}, async (f) => {
      const good = await checkRealRecords({ runDir: f.runDir, outDir: f.outDir });
      expect(good.ok, `good record lines: ${good.lines.join(' | ')}`).toBe(true);
      expect(good.lines).toContain('p4v_thai_chars: 0');
    });
    await withRealFixture({ log: fromCodePoints(0x0e01) }, async (f) => {
      const res = await checkRealRecords({ runDir: f.runDir, outDir: f.outDir });
      expect(res.ok, 'a Thai character in the log is rejected').toBe(false);
      expect(res.lines.some((l) => /^p4v_thai_chars: [1-9]/.test(l)), `lines: ${res.lines.join(' | ')}`).toBe(true);
    });
    await withRealFixture({ record: { notes: fromCodePoints(0x0e01) } }, async (f) => {
      const res = await checkRealRecords({ runDir: f.runDir, outDir: f.outDir });
      expect(res.ok, 'a Thai character in the record is rejected').toBe(false);
    });
  });

  it('ADV-P4-10 checkRealRecords rejects a stale image older than a freshness source', async () => {
    await withRealFixture({ imageMtime: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) }, async (f) => {
      const res = await checkRealRecords({ runDir: f.runDir, outDir: f.outDir });
      expect(res.ok, `stale image lines: ${res.lines.join(' | ')}`).toBe(false);
      expect(res.lines.some((l) => /^p4v_stale_images: [1-9]/.test(l)), `lines: ${res.lines.join(' | ')}`).toBe(true);
    });
  });

  it('ADV-P4-11 checkRealRecords rejects a round-2 fail record and accepts a round-3 fail record with its false key', async () => {
    await withRealFixture({ round: 2, verdict: 'fail', falseKeys: ['PH.one_face'] }, async (f) => {
      const res = await checkRealRecords({ runDir: f.runDir, outDir: f.outDir });
      expect(res.ok, `round-2 fail lines: ${res.lines.join(' | ')}`).toBe(false);
      expect(res.lines.some((l) => l.startsWith('p4v_false_keys:') && l.includes('PH.one_face')), `lines: ${res.lines.join(' | ')}`).toBe(true);
    });
    await withRealFixture({ round: 3, verdict: 'fail', falseKeys: ['PH.one_face'] }, async (f) => {
      const res = await checkRealRecords({ runDir: f.runDir, outDir: f.outDir });
      expect(res.ok, `round-3 fail lines: ${res.lines.join(' | ')}`).toBe(true);
      expect(res.lines, 'the false key is listed').toContain('p4v_false_keys: PH.one_face');
      expect(res.lines, 'the true key count is 21').toContain('p4v_keys_true: 21');
    });
  });

  it('ADV-P4-12 checkRealRecords rejects a changed head in the freshness paths and a dirty manifest', async () => {
    const history = execFileSync('git', ['rev-list', 'HEAD', '--', 'src/host'], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
    const differs = (commit: string): boolean => {
      try {
        execFileSync('git', ['diff', '--quiet', commit, 'HEAD', '--', 'src/host'], { stdio: 'ignore' });
        return false;
      } catch {
        return true;
      }
    };
    const changedHead = history.find((commit) => commit !== headSha() && differs(commit));
    if (!changedHead) throw new Error('no commit differs from HEAD in src/host');
    expect(changedHead, 'a real commit whose freshness paths differ from HEAD').toMatch(/^[0-9a-f]{40}$/);
    expect(changedHead, 'the commit differs from HEAD in src/host').not.toBe(headSha());
    await withRealFixture({ manifest: { head_sha: changedHead } }, async (f) => {
      const res = await checkRealRecords({ runDir: f.runDir, outDir: f.outDir });
      expect(res.ok, `changed head lines: ${res.lines.join(' | ')}`).toBe(false);
      expect(res.lines.some((l) => l.includes('the head differs from the audited head in the freshness paths')), `lines: ${res.lines.join(' | ')}`).toBe(true);
    });
    await withRealFixture({ manifest: { dirty: true } }, async (f) => {
      const res = await checkRealRecords({ runDir: f.runDir, outDir: f.outDir });
      expect(res.ok, `dirty manifest lines: ${res.lines.join(' | ')}`).toBe(false);
      expect(res.lines.some((l) => l.includes('the tree was dirty at capture')), `lines: ${res.lines.join(' | ')}`).toBe(true);
    });
  });

  it('ADV-P4-13 checkVisionRecord rejects a wrong gate id and an empty judge_family', () => {
    const checks: Record<string, boolean> = {};
    const evidence: Record<string, string> = {};
    for (const key of VISION_KEYS) {
      checks[key] = true;
      evidence[key] = `read ${IMAGE_ID} and found it fine`;
    }
    const base: Record<string, unknown> = {
      gate: 'P4V',
      round: 1,
      judge_route: 'route/x',
      judge_family: 'claude',
      builder_family: 'glm',
      audited_head: 'aaaaaaaa',
      built_by_commit: 'bbbbbbbb',
      capture_manifests: ['m.json'],
      capture_manifest_sha256: { 'm.json': 'x' },
      images_read: 1,
      inputs: ['m.json'],
      verdict: 'pass',
      checks,
      evidence,
      advisory: {},
      notes: 'synthetic',
    };
    const ctx = { imageIds: [IMAGE_ID], hashes: ['h1'], inputExists: () => true };
    expect(checkVisionRecord(base, ctx).ok, 'control: the base record passes').toBe(true);
    expect(checkVisionRecord({ ...base, gate: 'P3' }, ctx).ok, 'a wrong gate id').toBe(false);
    expect(checkVisionRecord({ ...base, judge_family: '' }, ctx).ok, 'an empty judge_family').toBe(false);
  });

  it.fails('ADV-P4-14 [it.fails, F-pin] checkRealRecords rejects a record missing audited_head or built_by_commit', async () => {
    await withRealFixture({ record: { audited_head: undefined, built_by_commit: undefined } }, async (f) => {
      const res = await checkRealRecords({ runDir: f.runDir, outDir: f.outDir });
      expect(res.ok, `a record with no audited_head or built_by_commit must be rejected: ${res.lines.join(' | ')}`).toBe(false);
    });
  });
});

describe('adversarial Phase 4 file hygiene (P4H4)', () => {
  it('ADV-P4-16 every Phase 4 Thai test file holds no Thai character', () => {
    const dir = join(ROOT, 'tests', 'host');
    const files = readdirSync(dir)
      .filter((name) => /^thai-.*\.ts$/.test(name))
      .sort()
      .map((name) => join(dir, name));
    expect(files.length, 'the Phase 4 Thai test files are listed').toBeGreaterThanOrEqual(9);
    expect(files.some((f) => f.endsWith('thai-adversarial.test.ts')), 'this file is scanned').toBe(true);
    expect(files.some((f) => f.endsWith('thai-adversarial.browser.test.ts')), 'the adversarial browser file is scanned').toBe(true);
    expect(filesWithThai(files), 'no Phase 4 test file holds a Thai character').toEqual([]);
  });
});
