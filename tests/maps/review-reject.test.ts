/**
 * Red (Phase 4, task 4.1): reject CLI contract for `scripts/map-review-page.mjs`.
 *
 * The review page is static, so rejection is a download plus a CLI step (spec D10).
 * `node scripts/map-review-page.mjs --reject <slug>-<seed>` validates the slug against
 * the five seeded slugs (labyrinth, village, grove, cave, tavern) and the seed as an
 * unsigned 32-bit integer (canonical decimal, section 5 table), writes
 * `scenes/maps-seeded/rejected.json` (`{<slug>: <seed>}`, a second rejection of the
 * same slug replaces the first), skips the page build, and exits 2 on bad input.
 * At HEAD the script takes no `--reject` flag and crashes on the missing bench log,
 * so every row below fails for the product reason. Each case runs with cwd set to an
 * isolated temp fixture, so the real `scenes/maps-seeded/rejected.json` never changes.
 * Rows: C0, C1, C2, C3, C4, C5, J0 (strategy section 4), plus F6 (a malformed existing
 * rejected.json is reported with exit 2, not crashed).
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

function runPage(dir: string, args: string[]) {
  return spawnSync(process.execPath, [join(dir, 'scripts', 'map-review-page.mjs'), ...args], {
    cwd: dir,
    encoding: 'utf8',
  });
}

function rejectedPath(dir: string): string {
  return join(dir, 'scenes', 'maps-seeded', 'rejected.json');
}

function realSeededDir(): string[] {
  return readdirSync(
    fileURLToPath(new URL('../../scenes/maps-seeded/', import.meta.url)),
  ).sort();
}

function cleanup(dir: string, before: string[]): void {
  rmSync(dir, { recursive: true, force: true });
  expect(existsSync(dir), 'fixture is removed').toBe(false);
  expect(realSeededDir(), 'the real seeded tree is unchanged').toEqual(before);
}

describe('reject CLI contract', () => {
  it('C0: --reject labyrinth-2 writes rejected.json and skips the build', () => {
    const before = realSeededDir();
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
    const before = realSeededDir();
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
    const before = realSeededDir();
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
    const before = realSeededDir();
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
    const before = realSeededDir();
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
    const before = realSeededDir();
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
    const before = realSeededDir();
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
});
