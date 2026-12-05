/**
 * Red (Phase 4 fix round 1): review-page contract for `scripts/map-review-page.mjs`.
 *
 * Fix-round pins on top of the 4.2 rows (B0-B3, passing at HEAD 166a8924; guards B4,
 * B6, B7, H1, passing). Each pin fails at HEAD for the product reason unless marked
 * as a passing test fix:
 * - A-F2 = C-F2: the seeded card's third image is `seeded-<slug>-<seed>-side.png`
 *   (not `.jpg`) with a side-view label; old cards keep `.jpg`. The fixture
 *   placeholders are renamed to match D18.
 * - A-F3: `--maps <dir>` supplies `cards.json` AND the images. The test passes a
 *   fixture input dir directly (no copying into the repo `docs/map-mockups`), and the
 *   images resolve from it. A distinct two-card subset proves the card and image
 *   paths; a missing or malformed `cards.json` is rejected (node cases in
 *   `review-reject.test.ts`).
 * - A-F4 = B-F2 = C-F3 (browser half): covered in `review-reject.test.ts` for the
 *   CLI, the page build, and the checker; the browser flow below (C-F1) runs against
 *   a valid table.
 * - B-F1 browser: an injection `cards.json` entry is rejected (exit 2, no page) or
 *   rendered inert (no dialog, no injected element, the payload appears as text).
 * - C-F1: after a persisted rejection hides seed A and a later rejection of seed B of
 *   the same type, seed A shows again with no stale local reject mark and its Reject
 *   seed control works again (same browser context across rebuilds).
 * - A-F5 browser half (test fix, passes at HEAD): the real `rejected.json` bytes
 *   (or absence) are recorded before and asserted after the rejection flows.
 * Rows: B0, A-F2, A-F3 subset, B1, B2, B3 (fail first at HEAD); C-F1, B-F1 browser
 * (fail first); B4, B6, B7, H1, A-F5 bytes (guards, pass).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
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
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

const ROOT = process.cwd();
const PAGE_SCRIPT = fileURLToPath(new URL('../../scripts/map-review-page.mjs', import.meta.url));
const FIXTURES = fileURLToPath(new URL('./fixtures', import.meta.url));
const SUBSET = fileURLToPath(new URL('./fixtures-subset', import.meta.url));
const SUBSET_CARDS: { slug: string; seed: number }[] = JSON.parse(
  readFileSync(join(SUBSET, 'cards.json'), 'utf8'),
);
const CARDS: { slug: string; seed: number }[] = JSON.parse(
  readFileSync(join(FIXTURES, 'cards.json'), 'utf8'),
);

const SLUGS = ['labyrinth', 'village', 'grove', 'cave', 'tavern'];
const EXPECTED_CARDS = 15;
const SEEDS_PER_SLUG = 3;
const IMAGES_PER_CARD = 3;
const STORAGE_KEY = 'map-review-v1';
const cardId = (slug: string, seed: number): string => `seeded-${slug}-${seed}`;

let browser: Browser | null = null;
const pages: Page[] = [];
const contexts: BrowserContext[] = [];
const tempDirs: string[] = [];

function trackTemp(dir: string): string {
  tempDirs.push(dir);
  return dir;
}

function logRow(name: string): string {
  return ['x', name, 'map-p2', '', '', '', '', '', '', '', '8', 'reserve', 'seed review']
    .join('\t');
}

/** A temp repository root holding only the builder script. */
function makeRoot(): string {
  const dir = trackTemp(mkdtempSync(join(tmpdir(), 'map-review-')));
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  copyFileSync(PAGE_SCRIPT, join(dir, 'scripts', 'map-review-page.mjs'));
  return dir;
}

function buildWith(dir: string, inputDir: string, rejected?: unknown) {
  const file = join(dir, 'scenes', 'maps-seeded', 'rejected.json');
  if (rejected === undefined) {
    if (existsSync(file)) rmSync(file);
  } else {
    mkdirSync(join(dir, 'scenes', 'maps-seeded'), { recursive: true });
    writeFileSync(file, `${JSON.stringify(rejected)}\n`);
  }
  return spawnSync(
    process.execPath,
    [join(dir, 'scripts', 'map-review-page.mjs'), '--maps', inputDir],
    { cwd: dir, encoding: 'utf8' },
  );
}

/** Build a seeded-only page straight from a fixture input dir (no docs staging). */
function buildSeeded(inputDir: string, rejected?: unknown): string {
  const dir = makeRoot();
  const build = buildWith(dir, inputDir, rejected);
  expect(build.status, `page build exit for ${inputDir}`).toBe(0);
  expect(existsSync(htmlPath(dir)), 'map-review.html is built').toBe(true);
  return dir;
}

/** Build an old-format page: old cards still come from docs/map-mockups. */
function buildOld(names: string[]): string {
  const dir = makeRoot();
  mkdirSync(join(dir, 'docs', 'map-mockups'), { recursive: true });
  for (const name of names) {
    for (const file of [`${name}-3q.png`, `${name}-top.png`, `${name}.jpg`]) {
      copyFileSync(join(FIXTURES, file), join(dir, 'docs', 'map-mockups', file));
    }
  }
  mkdirSync(join(dir, 'bench', 'sonnet'), { recursive: true });
  writeFileSync(join(dir, 'bench', 'sonnet', 'log.tsv'), `${names.map(logRow).join('\n')}\n`);
  const build = buildWith(dir, FIXTURES);
  expect(build.status, `old-format build exit for [${names.join(',')}]`).toBe(0);
  expect(existsSync(htmlPath(dir)), 'map-review.html is built').toBe(true);
  return dir;
}

function htmlPath(dir: string): string {
  return join(dir, 'docs', 'map-review.html');
}

function htmlUrl(dir: string): string {
  return pathToFileURL(htmlPath(dir)).toString();
}

/** Find the card node for a map id. */
function cardLocator(page: Page, id: string) {
  return page.locator('.card', { has: page.locator('h2', { hasText: id }) });
}

function trackRequests(page: Page): void {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  (page as Page & { __requests?: string[] }).__requests = requests;
}

async function openPage(dir: string): Promise<Page> {
  const context = await browser!.newContext();
  contexts.push(context);
  const page = await context.newPage();
  pages.push(page);
  trackRequests(page);
  await page.goto(htmlUrl(dir));
  await page.locator('.card').first().waitFor({ timeout: 10000 });
  return page;
}

function pageRequests(page: Page): string[] {
  return (page as Page & { __requests?: string[] }).__requests ?? [];
}

async function clickReject(page: Page, id: string): Promise<void> {
  await cardLocator(page, id).getByRole('button', { name: /reject/i }).click();
}

async function waitDownload(page: Page, timeout: number) {
  const wait = page.waitForEvent('download', { timeout }).catch(() => null);
  return wait;
}

async function readDownload(download: NonNullable<Awaited<ReturnType<typeof waitDownload>>>): Promise<unknown> {
  const path = await download.path();
  expect(path, 'download has a path').not.toBe(null);
  return JSON.parse(readFileSync(path as string, 'utf8'));
}

async function cardImageWidths(page: Page, id: string): Promise<number[]> {
  const images = cardLocator(page, id).locator('img');
  expect(await images.count(), `card ${id} image count`).toBe(IMAGES_PER_CARD);
  const widths: number[] = [];
  for (let i = 0; i < IMAGES_PER_CARD; i += 1) {
    widths.push(
      await images.nth(i).evaluate((el) => (el as HTMLImageElement).naturalWidth),
    );
  }
  return widths;
}

function realRejectedBytes(): string {
  const file = join(process.cwd(), 'scenes', 'maps-seeded', 'rejected.json');
  return existsSync(file) ? readFileSync(file, 'utf8') : 'ABSENT';
}

let realBefore = 'ABSENT';

beforeAll(async () => {
  browser = await chromium.launch({ args: ['--no-sandbox'] });
  realBefore = realRejectedBytes();
});

afterEach(async () => {
  for (const page of pages.splice(0)) {
    try {
      await page.close();
    } catch {
      /* already closed */
    }
  }
  for (const context of contexts.splice(0)) {
    try {
      await context.close();
    } catch {
      /* already closed */
    }
  }
});

afterAll(async () => {
  expect(realRejectedBytes(), 'the real rejected.json bytes are unchanged').toBe(realBefore);
  for (const page of pages.splice(0)) {
    try {
      await page.close();
    } catch {
      /* already closed */
    }
  }
  for (const context of contexts.splice(0)) {
    try {
      await context.close();
    } catch {
      /* already closed */
    }
  }
  if (browser) {
    await browser.close();
    browser = null;
  }
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('review page contract', () => {
  it('B0+A-F2: 15 seeded cards, each showing its seed and 3 loaded images from -side.png', async () => {
    const dir = buildSeeded(FIXTURES);
    const page = await openPage(dir);
    const cards = page.locator('.card');
    expect(await cards.count(), 'seeded card count').toBe(EXPECTED_CARDS);
    for (const card of CARDS) {
      const id = cardId(card.slug, card.seed);
      const node = cardLocator(page, id);
      expect(await node.count(), `card ${id} exists`).toBe(1);
      expect(await node.innerText(), `card ${id} shows its seed`).toContain(`Seed ${card.seed}`);
      const widths = await cardImageWidths(page, id);
      for (const [i, width] of widths.entries()) {
        expect(width, `card ${id} image ${i} loads`).toBeGreaterThan(0);
      }
      const sideSrc = await node.locator('img').nth(2).getAttribute('src');
      expect(sideSrc, `card ${id} side image path`).toContain(`${id}-side.png`);
      const sideAlt = await node.locator('img').nth(2).getAttribute('alt');
      expect(sideAlt ?? '', `card ${id} side image label`).toMatch(/side/i);
    }
    for (const slug of SLUGS) {
      const perSlug = await page
        .locator('.card', { has: page.locator('h2', { hasText: `seeded-${slug}-` }) })
        .count();
      expect(perSlug, `cards of slug ${slug}`).toBe(SEEDS_PER_SLUG);
    }
  });

  it('A-F3: the two-card subset builds from the input dir with loaded images', async () => {
    const dir = buildSeeded(SUBSET);
    const page = await openPage(dir);
    expect(await page.locator('.card').count(), 'subset card count').toBe(SUBSET_CARDS.length);
    for (const card of SUBSET_CARDS) {
      const id = cardId(card.slug, card.seed);
      expect(await cardLocator(page, id).count(), `card ${id} exists`).toBe(1);
      const widths = await cardImageWidths(page, id);
      for (const [i, width] of widths.entries()) {
        expect(width, `card ${id} image ${i} loads from the input dir`).toBeGreaterThan(0);
      }
    }
  });

  it('B1: Reject seed downloads {slug, seed} with a number seed', async () => {
    const dir = buildSeeded(FIXTURES);
    const page = await openPage(dir);
    for (const [slug, seed] of [['labyrinth', 2], ['tavern', 3]] as const) {
      const id = cardId(slug, seed);
      const wait = page.waitForEvent('download', { timeout: 2000 }).catch(() => null);
      await clickReject(page, id);
      const download = await wait;
      expect(download, `reject on ${id} downloads JSON`).not.toBe(null);
      const payload = (await readDownload(download!)) as Record<string, unknown>;
      expect(payload, `reject payload on ${id}`).toEqual({ slug, seed });
      expect(typeof payload.seed, `seed type on ${id}`).toBe('number');
    }
  });

  it('B2: a repeated rejection is a no-op in the page state', async () => {
    const dir = buildSeeded(FIXTURES);
    const page = await openPage(dir);
    const id = cardId('labyrinth', 2);
    const first = page.waitForEvent('download', { timeout: 2000 }).catch(() => null);
    await clickReject(page, id);
    const download = await first;
    expect(download, `first reject on ${id} downloads`).not.toBe(null);
    const state = await cardLocator(page, id).evaluate((el) => el.outerHTML);
    const second = page.waitForEvent('download', { timeout: 1000 }).catch(() => null);
    await clickReject(page, id);
    expect(await second, 'no second download within 1 s').toBe(null);
    expect(await cardLocator(page, id).evaluate((el) => el.outerHTML), 'page state is equal').toBe(
      state,
    );
  });

  it('B3: a rejected seed leaves 14 cards and no card for it', async () => {
    const dir = buildSeeded(FIXTURES, { labyrinth: 2 });
    const page = await openPage(dir);
    expect(await page.locator('.card').count(), 'card count with one rejection').toBe(
      EXPECTED_CARDS - 1,
    );
    expect(await cardLocator(page, cardId('labyrinth', 2)).count(), 'rejected card is gone').toBe(
      0,
    );
    expect(await cardLocator(page, cardId('labyrinth', 1)).count(), 'sibling seed stays').toBe(1);
    expect(realRejectedBytes(), 'the real rejected.json bytes are unchanged').toBe(realBefore);
  });

  it('C-F1: a returned seed shows again with no stale mark and a working Reject control', async () => {
    const dir = makeRoot();
    const context = await browser!.newContext();
    contexts.push(context);
    const page = await context.newPage();
    pages.push(page);
    trackRequests(page);
    const load = async () => {
      await page.goto(htmlUrl(dir));
      await page.locator('.card').first().waitFor({ timeout: 10000 });
    };
    let build = buildWith(dir, FIXTURES);
    expect(build.status, 'initial build exits 0').toBe(0);
    await load();
    let wait = page.waitForEvent('download', { timeout: 2000 }).catch(() => null);
    await clickReject(page, cardId('cave', 1));
    expect(await wait, 'first reject on seeded-cave-1 downloads').not.toBe(null);
    build = buildWith(dir, FIXTURES, { cave: 1 });
    expect(build.status, 'rebuild with cave-1 exits 0').toBe(0);
    await load();
    expect(await cardLocator(page, cardId('cave', 1)).count(), 'cave-1 is hidden').toBe(0);
    wait = page.waitForEvent('download', { timeout: 2000 }).catch(() => null);
    await clickReject(page, cardId('cave', 2));
    expect(await wait, 'reject on seeded-cave-2 downloads').not.toBe(null);
    build = buildWith(dir, FIXTURES, { cave: 2 });
    expect(build.status, 'rebuild with cave-2 exits 0').toBe(0);
    await load();
    const returned = cardLocator(page, cardId('cave', 1));
    expect(await returned.count(), 'cave-1 shows again').toBe(1);
    expect(await returned.evaluate((el) => el.className), 'no stale reject mark').not.toContain(
      'reject',
    );
    wait = page.waitForEvent('download', { timeout: 2000 }).catch(() => null);
    await clickReject(page, cardId('cave', 1));
    const download = await wait;
    expect(download, 'Reject seed on the returned card downloads').not.toBe(null);
    expect(await readDownload(download!), 'returned card payload').toEqual({
      slug: 'cave',
      seed: 1,
    });
    expect(realRejectedBytes(), 'the real rejected.json bytes are unchanged').toBe(realBefore);
  });

  it('B-F1 browser: an injection cards.json is rejected or rendered inert', async () => {
    const payload = '<img src="x" onerror="window.__pwned=1">';
    const input = trackTemp(mkdtempSync(join(tmpdir(), 'review-maps-evil-')));
    writeFileSync(
      join(input, 'cards.json'),
      `${JSON.stringify([{ slug: 'cave', seed: 1, title: payload }], null, 2)}\n`,
    );
    const dir = makeRoot();
    const build = buildWith(dir, input);
    if (build.status === 2) {
      expect(existsSync(htmlPath(dir)), 'rejected input writes no page').toBe(false);
    } else {
      expect(build.status, 'inert input builds').toBe(0);
      const context = await browser!.newContext();
      contexts.push(context);
      const page = await context.newPage();
      pages.push(page);
      trackRequests(page);
      let dialog = false;
      page.on('dialog', () => {
        dialog = true;
      });
      await page.goto(htmlUrl(dir));
      await page.locator('.card').first().waitFor({ timeout: 10000 });
      expect(dialog, 'no dialog fires').toBe(false);
      expect(await page.evaluate(() => (window as unknown as Record<string, unknown>).__pwned)).toBe(
        undefined,
      );
      expect(await page.locator('img[src="x"]').count(), 'no injected element').toBe(0);
      expect(await page.evaluate(() => document.body.innerText)).toContain(payload);
    }
  });

  it('B6 guard: every request is file, data, or blob; no download without a click', async () => {
    const dir = buildSeeded(FIXTURES);
    const page = await openPage(dir);
    const quiet = await waitDownload(page, 1000);
    expect(quiet, 'no download without a click').toBe(null);
    const schemes = pageRequests(page).map((url) => new URL(url).protocol);
    expect(schemes.length > 0, 'the page makes requests').toBe(true);
    for (const scheme of schemes) {
      expect(['file:', 'data:', 'blob:'], `request scheme ${scheme}`).toContain(scheme);
    }
    expect(schemes.some((scheme) => scheme === 'http:' || scheme === 'https:'), 'zero http').toBe(
      false,
    );
  });

  it('B7 guard: storage keys stay the page key; no new storage', async () => {
    const dir = buildSeeded(FIXTURES);
    const page = await openPage(dir);
    await cardLocator(page, cardId('cave', 1)).getByRole('button', { name: /accept/i }).click();
    await clickReject(page, cardId('grove', 3));
    const after = await page.evaluate(() => ({
      local: Object.keys(window.localStorage),
      session: window.sessionStorage.length,
    }));
    expect(after.local, 'localStorage holds only the page key').toEqual([STORAGE_KEY]);
    for (const key of after.local) {
      expect(key, 'localStorage key is the page key').toBe(STORAGE_KEY);
    }
    expect(after.session, 'sessionStorage stays empty').toBe(0);
    expect(await page.context().cookies(), 'cookies stay empty').toEqual([]);
  });

  it('B4 guard: an old-format card keeps its images, marks, and export keys', async () => {
    const dir = buildOld(['castle']);
    const page = await openPage(dir);
    const card = cardLocator(page, 'castle');
    expect(await card.count(), 'old-format card exists').toBe(1);
    expect(await card.locator('img').count(), 'old-format card image count').toBe(IMAGES_PER_CARD);
    for (let i = 0; i < IMAGES_PER_CARD; i += 1) {
      const width = await card
        .locator('img')
        .nth(i)
        .evaluate((el) => (el as HTMLImageElement).naturalWidth);
      expect(width, `old-format image ${i} loads`).toBeGreaterThan(0);
    }
    await card.getByRole('button', { name: /accept/i }).click();
    expect(await card.evaluate((el) => el.className), 'accept mark').toContain('accept');
    await card.getByRole('button', { name: /reject/i }).click();
    expect(await card.evaluate((el) => el.className), 'reject mark').toContain('reject');
    const wait = page.waitForEvent('download', { timeout: 2000 }).catch(() => null);
    await page.getByRole('button', { name: /export/i }).click();
    const download = await wait;
    expect(download, 'export downloads JSON').not.toBe(null);
    const rows = (await readDownload(download!)) as Record<string, unknown>[];
    const row = rows.find((entry) => entry.map === 'castle');
    expect(row, 'export has the castle row').not.toBe(undefined);
    expect(Object.keys(row!).sort(), 'export row keys').toEqual(
      ['agentRating', 'decision', 'map', 'note'],
    );
  });

  it('H1 guard: unit config excludes the browser file; browser config lists it', () => {
    const unit = spawnSync(
      'node_modules/.bin/vitest',
      ['list', '--config', 'vitest.config.ts', '--filesOnly'],
      { cwd: ROOT, encoding: 'utf8', timeout: 180000 },
    );
    expect(unit.status, 'unit list exits 0').toBe(0);
    expect(unit.stdout, 'unit config lists review-reject').toContain(
      'tests/maps/review-reject.test.ts',
    );
    expect(unit.stdout, 'unit config skips the browser file').not.toContain(
      'map-review.browser.test.ts',
    );
    const browserList = spawnSync(
      'node_modules/.bin/vitest',
      ['list', '--config', 'vitest.browser.config.ts', '--filesOnly'],
      { cwd: ROOT, encoding: 'utf8', timeout: 180000 },
    );
    expect(browserList.status, 'browser list exits 0').toBe(0);
    expect(browserList.stdout, 'browser config lists the new file').toContain(
      'tests/maps/map-review.browser.test.ts',
    );
    expect(browserList.stdout, 'browser config lists the host file').toContain(
      'tests/host/selector-2d.browser.test.ts',
    );
  });
});
