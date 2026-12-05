/**
 * Red (Phase 4 fix round 1): reject CLI contract for `scripts/map-review-page.mjs`.
 *
 * Fix-round pins on top of the 4.1 rows (C0-C5, C0, C1, C2, C3, C4, J0, all passing at
 * HEAD 166a8924). Each pin fails at HEAD for the product reason unless marked as a
 * passing test fix:
 * - A-F4 = B-F2 = C-F3: an existing `rejected.json` entry with an unknown slug key, a
 *   string seed, a seed above 2^32 - 1, or a negative seed is reported (exit 2, the
 *   message names the entry), never kept on a write. The `--reject` CLI, the page
 *   build, and the check script skip only valid numeric entries consistently.
 * - A-F5 (test fix, passes at HEAD): a `--reject` run with cwd outside the fixture
 *   repository root still writes `rejected.json` under the script root (the given
 *   repository root) and writes nothing under the invocation cwd. The real-tree guard
 *   compares `rejected.json` bytes (or absence), not directory names.
 * - A-F3 node: `--maps <dir>` without `cards.json`, or with malformed `cards.json`,
 *   exits 2 instead of silently building the default cards.
 * - B-F1 node: a `cards.json` entry with a non-allowed slug, a non-numeric seed, or an
 *   HTML/script payload is rejected by the builder (exit 2, no page).
 * Rows: C0, C1, C2, C3, C4, C5+F6, J0 (passing guards of the contract); A-F3 node,
 * A-F4 (CLI, page, checker), B-F1 node (failing pins); A-F5 (passing test fix).
 */
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PAGE_SCRIPT = fileURLToPath(new URL('../../scripts/map-review-page.mjs', import.meta.url));
const CHECK_SCRIPT = fileURLToPath(new URL('../../scripts/check-map-seeds.mjs', import.meta.url));
const LIB_FILES = ['map-seed.mjs', 'seeded-map.mjs'];
const SUBSET = fileURLToPath(new URL('./fixtures-subset', import.meta.url));
const FOOTPRINTS = fileURLToPath(
  new URL('../../scenes/maps-seeded/footprints.json', import.meta.url),
);
const DUNGEON_SEED_FILES = [1, 2, 3].flatMap((seed) => [
  `labyrinth-${seed}.ts`,
  `labyrinth-${seed}.json`,
]);

const INVALID_SLUGS = [
  'dungeon',
  'forest',
  'Cave',
  'cave ',
  '../cave',
  'cave/1',
  '__proto__',
  'constructor',
  '',
];
const INVALID_SEEDS = [
  '',
  '-1',
  '+1',
  '1.5',
  '1e3',
  '0x10',
  'abc',
  '1abc',
  ' 1',
  '1 ',
  '007',
  '-0',
  '4294967296',
  '99999999999999999999',
  'NaN',
  'Infinity',
];
const INVALID_TABLES: [string, Record<string, unknown>, string][] = [
  ['unknown slug', { cave: 2, unknown: 1 }, 'unknown'],
  ['string seed', { cave: '2' }, 'cave'],
  ['seed above the limit', { cave: 4294967296 }, 'cave'],
  ['negative seed', { cave: -1 }, 'cave'],
];
const MALICIOUS_CARDS: [string, unknown][] = [
  ['non-allowed slug', [{ slug: 'castle', seed: 1 }]],
  ['non-numeric seed', [{ slug: 'cave', seed: 'one' }]],
  ['script payload in slug', [{ slug: '<img src=x onerror="window.__pwned=1">', seed: 1 }]],
  ['script payload in seed', [{ slug: 'cave', seed: '1<script>alert(1)</script>' }]],
  [
    'script payload in title',
    [{ slug: 'cave', seed: 1, title: '<script>window.__pwned=1</script>' }],
  ],
];

function makeFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'review-reject-'));
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  copyFileSync(PAGE_SCRIPT, join(dir, 'scripts', 'map-review-page.mjs'));
  return dir;
}

function makeCheckFixture(): string {
  const dir = makeFixture();
  mkdirSync(join(dir, 'scripts', 'lib'), { recursive: true });
  copyFileSync(CHECK_SCRIPT, join(dir, 'scripts', 'check-map-seeds.mjs'));
  for (const lib of LIB_FILES) {
    copyFileSync(
      fileURLToPath(new URL(`../../scripts/lib/${lib}`, import.meta.url)),
      join(dir, 'scripts', 'lib', lib),
    );
  }
  mkdirSync(join(dir, 'scenes', 'maps-seeded'), { recursive: true });
  copyFileSync(FOOTPRINTS, join(dir, 'scenes', 'maps-seeded', 'footprints.json'));
  for (const name of DUNGEON_SEED_FILES) {
    copyFileSync(
      fileURLToPath(new URL(`../../scenes/maps-seeded/${name}`, import.meta.url)),
      join(dir, 'scenes', 'maps-seeded', name),
    );
  }
  return dir;
}

/** A fixture repository root for page builds: the script plus an optional table. */
function makePageRoot(rejected?: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), 'review-page-root-'));
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  copyFileSync(PAGE_SCRIPT, join(dir, 'scripts', 'map-review-page.mjs'));
  if (rejected !== undefined) {
    mkdirSync(join(dir, 'scenes', 'maps-seeded'), { recursive: true });
    writeFileSync(rejectedPath(dir), `${JSON.stringify(rejected)}\n`);
  }
  return dir;
}

/** A `--maps` input directory holding only the given cards. */
function makeMapsInput(cards: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), 'review-maps-'));
  writeFileSync(join(dir, 'cards.json'), `${JSON.stringify(cards, null, 2)}\n`);
  return dir;
}

function runPage(dir: string, args: string[], cwd: string = dir) {
  return spawnSync(process.execPath, [join(dir, 'scripts', 'map-review-page.mjs'), ...args], {
    cwd,
    encoding: 'utf8',
  });
}

function buildPage(dir: string, mapsDir: string) {
  return runPage(dir, ['--maps', mapsDir]);
}

function rejectedPath(dir: string): string {
  return join(dir, 'scenes', 'maps-seeded', 'rejected.json');
}

function pageHtml(dir: string): string {
  return join(dir, 'docs', 'map-review.html');
}

const REAL_REJECTED = fileURLToPath(
  new URL('../../scenes/maps-seeded/rejected.json', import.meta.url),
);

/** The real tree guard compares `rejected.json` bytes, not directory names. */
function realTreeBytes(): string {
  return existsSync(REAL_REJECTED) ? readFileSync(REAL_REJECTED, 'utf8') : 'ABSENT';
}

function cleanup(dir: string, before: string): void {
  rmSync(dir, { recursive: true, force: true });
  expect(existsSync(dir), 'fixture is removed').toBe(false);
  expect(realTreeBytes(), 'the real rejected.json bytes are unchanged').toBe(before);
}

describe('reject CLI contract', () => {
  it('C0: --reject labyrinth-2 writes rejected.json and skips the build', () => {
    const before = realTreeBytes();
    const dir = makeFixture();
    try {
      const run = runPage(dir, ['--reject', 'labyrinth-2']);
      expect(run.status, 'exit for --reject labyrinth-2').toBe(0);
      expect(run.stderr, 'stderr for --reject labyrinth-2').toBe('');
      const written = JSON.parse(readFileSync(rejectedPath(dir), 'utf8'));
      expect(written, 'rejected.json after labyrinth-2').toEqual({ labyrinth: 2 });
      expect(typeof written.labyrinth, 'seed is a number').toBe('number');
      expect(
        existsSync(join(dir, 'docs', 'map-review.html')),
        'no page build on --reject',
      ).toBe(false);
    } finally {
      cleanup(dir, before);
    }
  });

  it('C1: an invalid slug exits 2 and leaves rejected.json unchanged', () => {
    const before = realTreeBytes();
    const dir = makeFixture();
    try {
      mkdirSync(join(dir, 'scenes', 'maps-seeded'), { recursive: true });
      writeFileSync(rejectedPath(dir), `${JSON.stringify({ cave: 2 })}\n`);
      const bytes = readFileSync(rejectedPath(dir));
      for (const slug of INVALID_SLUGS) {
        const run = runPage(dir, ['--reject', `${slug}-1`]);
        expect(run.status, `exit for slug ${JSON.stringify(slug)}`).toBe(2);
        expect(run.stderr.length > 0, `stderr for slug ${JSON.stringify(slug)}`).toBe(true);
        expect(readFileSync(rejectedPath(dir)), `bytes for slug ${JSON.stringify(slug)}`).toEqual(
          bytes,
        );
      }
      expect(
        readdirSync(dir).sort(),
        'no file escapes the fixture on a traversal slug',
      ).toEqual(['scenes', 'scripts']);
    } finally {
      cleanup(dir, before);
    }
  });

  it('C2: an invalid seed exits 2 and leaves rejected.json unchanged', () => {
    const before = realTreeBytes();
    const dir = makeFixture();
    try {
      mkdirSync(join(dir, 'scenes', 'maps-seeded'), { recursive: true });
      writeFileSync(rejectedPath(dir), `${JSON.stringify({ cave: 2 })}\n`);
      const bytes = readFileSync(rejectedPath(dir));
      for (const raw of INVALID_SEEDS) {
        const run = runPage(dir, ['--reject', `cave-${raw}`]);
        expect(run.status, `exit for seed ${JSON.stringify(raw)}`).toBe(2);
        expect(run.stderr.length > 0, `stderr for seed ${JSON.stringify(raw)}`).toBe(true);
        expect(readFileSync(rejectedPath(dir)), `bytes for seed ${JSON.stringify(raw)}`).toEqual(
          bytes,
        );
      }
    } finally {
      cleanup(dir, before);
    }
  });

  it('C3: a second rejection of the same slug replaces the first', () => {
    const before = realTreeBytes();
    const dir = makeFixture();
    try {
      expect(runPage(dir, ['--reject', 'cave-2']).status, 'exit for cave-2').toBe(0);
      expect(runPage(dir, ['--reject', 'cave-3']).status, 'exit for cave-3').toBe(0);
      expect(JSON.parse(readFileSync(rejectedPath(dir), 'utf8')), 'cave-3 replaces cave-2').toEqual(
        { cave: 3 },
      );
      expect(runPage(dir, ['--reject', 'cave-2']).status, 'exit for repeated cave-2').toBe(0);
      const first = readFileSync(rejectedPath(dir));
      expect(runPage(dir, ['--reject', 'cave-2']).status, 'exit for repeated cave-2 again').toBe(0);
      expect(readFileSync(rejectedPath(dir)), 'a repeated rejection keeps the bytes').toEqual(first);
      expect(JSON.parse(first.toString('utf8')), 'repeated cave-2 stays').toEqual({ cave: 2 });
    } finally {
      cleanup(dir, before);
    }
  });

  it('C4: rejections of two slugs accumulate', () => {
    const before = realTreeBytes();
    const dir = makeFixture();
    try {
      expect(runPage(dir, ['--reject', 'cave-2']).status, 'exit for cave-2').toBe(0);
      expect(runPage(dir, ['--reject', 'tavern-3']).status, 'exit for tavern-3').toBe(0);
      expect(JSON.parse(readFileSync(rejectedPath(dir), 'utf8')), 'both slugs kept').toEqual({
        cave: 2,
        tavern: 3,
      });
    } finally {
      cleanup(dir, before);
    }
  });

  it('C5+F6: a corrupt or array rejected.json is reported with exit 2, never crashed', () => {
    const before = realTreeBytes();
    const dir = makeFixture();
    try {
      for (const [name, text] of [
        ['corrupt', 'not json{{{'],
        ['array', '[1,2]'],
      ] as const) {
        mkdirSync(join(dir, 'scenes', 'maps-seeded'), { recursive: true });
        writeFileSync(rejectedPath(dir), text);
        const run = runPage(dir, ['--reject', 'cave-1']);
        expect(run.status, `exit for a ${name} rejected.json`).toBe(2);
        expect(run.stderr, `stderr names rejected.json for a ${name} file`).toContain(
          'rejected.json',
        );
        expect(readFileSync(rejectedPath(dir), 'utf8'), `a ${name} file keeps its bytes`).toBe(
          text,
        );
      }
      for (const args of [['--reject'], ['--reject', 'cave-1', 'tavern-2']] as const) {
        const run = runPage(dir, [...args]);
        expect(run.status, `exit for ${JSON.stringify(args)}`).toBe(2);
        expect(run.stderr.length > 0, `stderr for ${JSON.stringify(args)}`).toBe(true);
      }
    } finally {
      cleanup(dir, before);
    }
  });

  it('J0: after --reject labyrinth-2, CHECK dungeon --seeds 3 skips seed 2', () => {
    const before = realTreeBytes();
    const dir = makeCheckFixture();
    try {
      const rejected = runPage(dir, ['--reject', 'labyrinth-2']);
      expect(rejected.status, 'exit for --reject labyrinth-2').toBe(0);
      const check = spawnSync(
        process.execPath,
        [join(dir, 'scripts', 'check-map-seeds.mjs'), 'dungeon', '--seeds', '3'],
        { cwd: dir, encoding: 'utf8' },
      );
      expect(check.status, 'exit for CHECK dungeon --seeds 3').toBe(0);
      const report = JSON.parse(
        readFileSync(
          join(dir, 'measure', 'runs', 'map_variants_randomized_20261003', 'check-dungeon.json'),
          'utf8',
        ),
      );
      expect(report.skipped, 'skipped holds the rejected seed').toEqual([2]);
      expect(report.checked, 'checked holds the other seeds').toEqual([1, 3]);
      expect(report.failures, 'no failures').toEqual([]);
    } finally {
      cleanup(dir, before);
    }
  });

  it('A-F5: the CLI writes under the script root even when cwd is elsewhere', () => {
    const before = realTreeBytes();
    const dir = makeFixture();
    const elsewhere = mkdtempSync(join(tmpdir(), 'review-reject-cwd-'));
    try {
      const run = runPage(dir, ['--reject', 'labyrinth-2'], elsewhere);
      expect(run.status, 'exit for --reject from another cwd').toBe(0);
      expect(
        JSON.parse(readFileSync(rejectedPath(dir), 'utf8')),
        'the write lands under the script root',
      ).toEqual({ labyrinth: 2 });
      expect(readdirSync(elsewhere), 'no write under the invocation cwd').toEqual([]);
    } finally {
      rmSync(elsewhere, { recursive: true, force: true });
      cleanup(dir, before);
    }
  });

  it('A-F4 CLI: an invalid entry in rejected.json is reported, never kept on a write', () => {
    const before = realTreeBytes();
    const dir = makeFixture();
    try {
      for (const [name, table, entry] of INVALID_TABLES) {
        mkdirSync(join(dir, 'scenes', 'maps-seeded'), { recursive: true });
        const text = `${JSON.stringify(table)}\n`;
        writeFileSync(rejectedPath(dir), text);
        const run = runPage(dir, ['--reject', 'tavern-3']);
        expect(run.status, `exit for ${name}`).toBe(2);
        expect(run.stderr, `stderr names the entry for ${name}`).toContain(entry);
        expect(readFileSync(rejectedPath(dir), 'utf8'), `bytes preserved for ${name}`).toBe(text);
        expect(existsSync(pageHtml(dir)), `no build for ${name}`).toBe(false);
      }
    } finally {
      cleanup(dir, before);
    }
  });

  it('A-F4 page: a build with an invalid rejected.json exits 2 and writes no page', () => {
    const before = realTreeBytes();
    for (const [name, table, entry] of INVALID_TABLES) {
      const dir = makePageRoot(table);
      try {
        const build = buildPage(dir, SUBSET);
        expect(build.status, `exit for ${name}`).toBe(2);
        expect(build.stderr, `stderr names the entry for ${name}`).toContain(entry);
        expect(existsSync(pageHtml(dir)), `no page for ${name}`).toBe(false);
        expect(
          readFileSync(rejectedPath(dir), 'utf8'),
          `bytes preserved for ${name}`,
        ).toBe(`${JSON.stringify(table)}\n`);
      } finally {
        cleanup(dir, before);
      }
    }
  });

  it('A-F4 checker: CHECK with an invalid rejected.json exits 2 and names the entry', () => {
    const before = realTreeBytes();
    const dir = makeCheckFixture();
    try {
      for (const [name, table, entry] of INVALID_TABLES) {
        writeFileSync(rejectedPath(dir), `${JSON.stringify(table)}\n`);
        const check = spawnSync(
          process.execPath,
          [join(dir, 'scripts', 'check-map-seeds.mjs'), 'dungeon', '--seeds', '3'],
          { cwd: dir, encoding: 'utf8' },
        );
        expect(check.status, `exit for ${name}`).toBe(2);
        expect(check.stderr, `stderr names the entry for ${name}`).toContain(entry);
      }
    } finally {
      cleanup(dir, before);
    }
  });

  it('A-F3 node: a missing or malformed cards.json is rejected with exit 2', () => {
    const before = realTreeBytes();
    const cases: [string, string][] = [['missing cards.json', 'absent'], ['malformed JSON', 'bad']];
    for (const [name, kind] of cases) {
      const dir = makePageRoot();
      const input = mkdtempSync(join(tmpdir(), 'review-maps-'));
      try {
        if (kind === 'bad') writeFileSync(join(input, 'cards.json'), 'not json{{{');
        const build = buildPage(dir, input);
        expect(build.status, `exit for ${name}`).toBe(2);
        expect(build.stderr.length > 0, `stderr for ${name}`).toBe(true);
        expect(existsSync(pageHtml(dir)), `no page for ${name}`).toBe(false);
      } finally {
        rmSync(input, { recursive: true, force: true });
        cleanup(dir, before);
      }
    }
  });

  it('B-F1 node: a malicious cards.json entry is rejected with exit 2', () => {
    const before = realTreeBytes();
    for (const [name, cards] of MALICIOUS_CARDS) {
      const dir = makePageRoot();
      const input = makeMapsInput(cards);
      try {
        const build = buildPage(dir, input);
        expect(build.status, `exit for ${name}`).toBe(2);
        expect(build.stderr.length > 0, `stderr for ${name}`).toBe(true);
        expect(existsSync(pageHtml(dir)), `no page for ${name}`).toBe(false);
      } finally {
        rmSync(input, { recursive: true, force: true });
        cleanup(dir, before);
      }
    }
  });
});
