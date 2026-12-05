/**
 * Adversarial (Phase 4): pins for the mutants that survived the Phase 4 suite at
 * 5b21e4e1. Each test passes at HEAD and fails under the named mutation of
 * `scripts/map-review-page.mjs` or `scripts/lib/map-seed.mjs`.
 *
 * - P4-ADV-1/2/3: the `cards.json` entry validation (allowed slug, safe title, no
 *   unknown key) exits 2 even when the card's images exist. The B-F1 node rows of
 *   `review-reject.test.ts` give their malicious cards no images, so the later
 *   missing-image check also exits 2 and hides a validation mutant. These rows give
 *   the malicious card its images: only the validation can reject it.
 * - P4-ADV-4: a bench-log note holding `</script>` cannot break out of the inline
 *   JSON of the built page. The `safeJson` `<` escape is the only barrier, and no
 *   row exercised it: the card payloads of B-F1 are rejected before they reach
 *   `safeJson`, and the old-card fields come from the bench log unchecked.
 * - P4-ADV-5: `validateRejected` throws its contract message on a non-object table.
 *   The check script pre-checks the shape in `readTable`, so the lib guard is
 *   unreachable from the only caller and no CLI row pins it.
 */
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRejected } from '../../scripts/lib/map-seed.mjs';

const PAGE_SCRIPT = fileURLToPath(new URL('../../scripts/map-review-page.mjs', import.meta.url));
const SUBSET = fileURLToPath(new URL('./fixtures-subset', import.meta.url));
const REAL_REJECTED = fileURLToPath(
  new URL('../../scenes/maps-seeded/rejected.json', import.meta.url),
);

const SLUGS = ['labyrinth', 'village', 'grove', 'cave', 'tavern'];
const SEED_MAX = 4294967295;
const TABLE_MESSAGE = 'rejected.json must hold a JSON object of slug to seed';

function realTreeBytes(): string {
  return existsSync(REAL_REJECTED) ? readFileSync(REAL_REJECTED, 'utf8') : 'ABSENT';
}

function cleanup(dir: string, before: string): void {
  rmSync(dir, { recursive: true, force: true });
  expect(existsSync(dir), 'fixture is removed').toBe(false);
  expect(realTreeBytes(), 'the real rejected.json bytes are unchanged').toBe(before);
}

/** A fixture repository root holding only the builder script. */
function makePageRoot(): string {
  const dir = mkdtempSync(join(tmpdir(), 'review-adv-root-'));
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  copyFileSync(PAGE_SCRIPT, join(dir, 'scripts', 'map-review-page.mjs'));
  return dir;
}

/**
 * A `--maps` input dir holding the given cards AND the three shots of every card id
 * in `imageIds`, so a build that accepts the cards finds every image it copies.
 */
function makeMapsInput(cards: unknown, imageIds: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'review-adv-maps-'));
  writeFileSync(join(dir, 'cards.json'), `${JSON.stringify(cards, null, 2)}\n`);
  for (const id of imageIds) {
    for (const view of ['3q', 'top', 'side']) {
      copyFileSync(join(SUBSET, 'seeded-cave-1-3q.png'), join(dir, `${id}-${view}.png`));
    }
  }
  return dir;
}

function buildPage(dir: string, args: string[]) {
  return spawnSync(process.execPath, [join(dir, 'scripts', 'map-review-page.mjs'), ...args], {
    cwd: dir,
    encoding: 'utf8',
  });
}

function pageHtml(dir: string): string {
  return join(dir, 'docs', 'map-review.html');
}

describe('review page adversarial pins', () => {
  it('P4-ADV-1: a cards.json slug outside the five exits 2 even when its images exist', () => {
    const before = realTreeBytes();
    const dir = makePageRoot();
    const input = makeMapsInput([{ slug: 'castle', seed: 1 }], ['seeded-castle-1']);
    try {
      const build = buildPage(dir, ['--maps', input]);
      expect(build.status, 'exit for a castle card with images').toBe(2);
      expect(build.stderr, 'stderr names the slug').toContain('castle');
      expect(existsSync(pageHtml(dir)), 'no page for a castle card').toBe(false);
    } finally {
      rmSync(input, { recursive: true, force: true });
      cleanup(dir, before);
    }
  });

  it('P4-ADV-2: a cards.json title outside the safe set exits 2 even when its images exist', () => {
    const before = realTreeBytes();
    const dir = makePageRoot();
    const input = makeMapsInput(
      [{ slug: 'cave', seed: 1, title: '<script>window.__pwned=1</script>' }],
      ['seeded-cave-1'],
    );
    try {
      const build = buildPage(dir, ['--maps', input]);
      expect(build.status, 'exit for a script title with images').toBe(2);
      expect(build.stderr.length > 0, 'stderr is non-empty').toBe(true);
      expect(existsSync(pageHtml(dir)), 'no page for a script title').toBe(false);
    } finally {
      rmSync(input, { recursive: true, force: true });
      cleanup(dir, before);
    }
  });

  it('P4-ADV-3: a cards.json card with an unknown key exits 2 even when its images exist', () => {
    const before = realTreeBytes();
    const dir = makePageRoot();
    const input = makeMapsInput([{ slug: 'cave', seed: 1, note: 'x' }], ['seeded-cave-1']);
    try {
      const build = buildPage(dir, ['--maps', input]);
      expect(build.status, 'exit for an unknown card key with images').toBe(2);
      expect(build.stderr, 'stderr names the key').toContain('note');
      expect(existsSync(pageHtml(dir)), 'no page for an unknown card key').toBe(false);
    } finally {
      rmSync(input, { recursive: true, force: true });
      cleanup(dir, before);
    }
  });

  it('P4-ADV-4: a bench-log note cannot break out of the inline JSON of the page', () => {
    const before = realTreeBytes();
    const dir = makePageRoot();
    const payload = 'x</script><script>window.__pwned=1</script>&\u2028y';
    try {
      mkdirSync(join(dir, 'docs', 'map-mockups'), { recursive: true });
      for (const file of ['evil-3q.png', 'evil-top.png', 'evil.jpg']) {
        copyFileSync(join(SUBSET, 'seeded-cave-1-3q.png'), join(dir, 'docs', 'map-mockups', file));
      }
      mkdirSync(join(dir, 'bench', 'sonnet'), { recursive: true });
      const row = ['x', 'evil', 'map-p2', '', '', '', '', '', '', '', '8', 'reserve', payload];
      writeFileSync(join(dir, 'bench', 'sonnet', 'log.tsv'), `${row.join('\t')}\n`);
      const build = buildPage(dir, []);
      expect(build.status, 'exit for the old-format build').toBe(0);
      const html = readFileSync(pageHtml(dir), 'utf8');
      expect(html.match(/<\/script>/g) ?? [], 'only the page own script closes').toHaveLength(1);
      expect(html, 'the note < is escaped in the inline JSON').toContain(
        'x\\u003c/script\\u003e',
      );
      expect(html.includes('\u2028'), 'no raw line separator in the page').toBe(false);
    } finally {
      cleanup(dir, before);
    }
  });

  it('P4-ADV-5: validateRejected throws its contract message on a non-object table', () => {
    expect(() => validateRejected(null, SLUGS), 'null table').toThrow(TABLE_MESSAGE);
    expect(() => validateRejected([], SLUGS), 'array table').toThrow(TABLE_MESSAGE);
    expect(() => validateRejected('cave', SLUGS), 'string table').toThrow(TABLE_MESSAGE);
    expect(() => validateRejected({ cave: 2, unknown: 1 }, SLUGS), 'unknown slug').toThrow(
      /unknown/,
    );
    expect(validateRejected({}, SLUGS), 'empty table').toEqual({});
    const table = { cave: 2, tavern: SEED_MAX };
    expect(validateRejected(table, SLUGS), 'valid table is returned').toBe(table);
  });
});
