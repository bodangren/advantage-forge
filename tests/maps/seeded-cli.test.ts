/**
 * Red fix 1 (A-F2 = C-F2): every generator CLI validates its seed argument.
 *
 * Each generator CLI exits 2 with the usage text (accepted seed range) on a bad
 * seed, writes no file on a usage error, and exits 0 on a valid seed; importing
 * a generator writes nothing. At HEAD a bad seed escapes `parseSeed` and node
 * exits 1 with a stack trace, so the invalid cases below fail for the product
 * reason. Each case runs with cwd set to an isolated temp fixture, so the real
 * `scenes/maps-seeded/` tree never changes.
 */
import { describe, expect, it } from 'vitest';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SLUGS = ['labyrinth', 'village', 'grove', 'cave', 'tavern'];
const INVALID_SEEDS = ['007', 'abc', '4294967296'];
const VALID_SEED = '5';
const SEED_MAX_TEXT = '4294967295';

function makeCliFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'seeded-cli-'));
  mkdirSync(join(dir, 'scripts', 'lib'), { recursive: true });
  mkdirSync(join(dir, 'scenes', 'maps-seeded'), { recursive: true });
  for (const slug of SLUGS) {
    copyFileSync(
      fileURLToPath(new URL(`../../scripts/design-${slug}-seeded.mjs`, import.meta.url)),
      join(dir, 'scripts', `design-${slug}-seeded.mjs`),
    );
  }
  for (const lib of ['seeded-map.mjs', 'map-seed.mjs']) {
    copyFileSync(
      fileURLToPath(new URL(`../../scripts/lib/${lib}`, import.meta.url)),
      join(dir, 'scripts', 'lib', lib),
    );
  }
  copyFileSync(
    fileURLToPath(new URL('../../scripts/check-map-seeds.mjs', import.meta.url)),
    join(dir, 'scripts', 'check-map-seeds.mjs'),
  );
  copyFileSync(
    fileURLToPath(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url)),
    join(dir, 'scenes', 'maps-seeded', 'footprints.json'),
  );
  return dir;
}

function seededFiles(dir: string, slug: string): string[] {
  return readdirSync(join(dir, 'scenes', 'maps-seeded')).filter(
    (name) => name.startsWith(`${slug}-`) && (name.endsWith('.ts') || name.endsWith('.json')),
  );
}

function realSeededDir(): string[] {
  return readdirSync(new URL('../../scenes/maps-seeded/', import.meta.url));
}

describe('generator CLI seed validation', () => {
  it('A-F2: bad seeds exit 2 with the usage text and write no file', () => {
    const before = realSeededDir();
    const dir = makeCliFixture();
    try {
      for (const slug of SLUGS) {
        for (const raw of INVALID_SEEDS) {
          const run = spawnSync(process.execPath, [join(dir, 'scripts', `design-${slug}-seeded.mjs`), raw], {
            cwd: dir,
            encoding: 'utf8',
          });
          expect(run.status, `exit for ${slug} ${raw}`).toBe(2);
          expect(run.stderr, `usage for ${slug} ${raw}`).toMatch(/usage/i);
          expect(run.stderr, `range for ${slug} ${raw}`).toContain(SEED_MAX_TEXT);
          expect(run.stdout, `stdout for ${slug} ${raw}`).toBe('');
          expect(seededFiles(dir, slug), `files for ${slug} ${raw}`).toEqual([]);
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
      expect(existsSync(dir), 'fixture is removed').toBe(false);
      expect(realSeededDir()).toEqual(before);
    }
  });

  it('D-CLI adversarial: a later invalid seed prevents all writes in the same invocation', () => {
    const before = realSeededDir();
    const dir = makeCliFixture();
    try {
      for (const slug of SLUGS) {
        const run = spawnSync(process.execPath, [join(dir, 'scripts', `design-${slug}-seeded.mjs`), VALID_SEED, '007'], {
          cwd: dir, encoding: 'utf8',
        });
        expect(run.status, `exit for ${slug}`).toBe(2);
        expect(run.stderr, `usage for ${slug}`).toContain(SEED_MAX_TEXT);
        expect(run.stdout, `stdout for ${slug}`).toBe('');
        expect(seededFiles(dir, slug), `files for ${slug}`).toEqual([]);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
      expect(existsSync(dir), 'fixture is removed').toBe(false);
      expect(realSeededDir()).toEqual(before);
    }
  });

  it('A-F2: a valid seed exits 0 and writes the seed files', () => {
    const before = realSeededDir();
    const dir = makeCliFixture();
    try {
      for (const slug of SLUGS) {
        const run = spawnSync(process.execPath, [join(dir, 'scripts', `design-${slug}-seeded.mjs`), VALID_SEED], {
          cwd: dir,
          encoding: 'utf8',
        });
        expect(run.status, `exit for ${slug} ${VALID_SEED}`).toBe(0);
        expect(seededFiles(dir, slug).sort(), `files for ${slug}`).toEqual([`${slug}-${VALID_SEED}.json`, `${slug}-${VALID_SEED}.ts`]);
        const text = readFileSync(join(dir, 'scenes', 'maps-seeded', `${slug}-${VALID_SEED}.ts`), 'utf8');
        expect(text, `header for ${slug}`).toContain(`seed ${VALID_SEED}`);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
      expect(existsSync(dir), 'fixture is removed').toBe(false);
      expect(realSeededDir()).toEqual(before);
    }
  });

  it('A-F2 control: importing a generator writes nothing', () => {
    const before = realSeededDir();
    const dir = makeCliFixture();
    try {
      for (const slug of SLUGS) {
        const run = spawnSync(
          process.execPath,
          ['--input-type=module', '-e', `await import(${JSON.stringify(join(dir, 'scripts', `design-${slug}-seeded.mjs`))})`],
          { cwd: dir, encoding: 'utf8' },
        );
        expect(run.status, `import exit for ${slug}`).toBe(0);
        expect(run.stdout, `import stdout for ${slug}`).toBe('');
        expect(seededFiles(dir, slug), `import files for ${slug}`).toEqual([]);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
      expect(existsSync(dir), 'fixture is removed').toBe(false);
      expect(realSeededDir()).toEqual(before);
    }
  });
});
