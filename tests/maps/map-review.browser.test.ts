/**
 * Red (Phase 4, task 4.2): review-page contract for `scripts/map-review-page.mjs`.
 *
 * The builder takes `--maps <dir>` (fixtures in `tests/maps/fixtures/`: `cards.json`
 * plus 3 placeholder images per card) and writes `docs/map-review.html` in the build
 * cwd. The page shows 15 cards `seeded-<slug>-<seed>` for the five seeded slugs
 * (labyrinth, village, grove, cave, tavern) and seeds 1, 2, 3; each card shows its
 * seed and 3 shots. The "Reject seed" control downloads `{slug, seed}` (seed as a
 * number); a repeated rejection is a no-op in the page state. A fixture
 * `scenes/maps-seeded/rejected.json` removes that card. At HEAD the builder takes no
 * `--maps` flag, shows no seed, and the reject control downloads nothing, so B0 to B3
 * fail for the product reason while the guards B4, B6, B7 and H1 pass and prove the
 * harness is healthy. Each case builds in an isolated temp copy (cwd set there), opens
 * the page over `file://` (no server), and tears down every page and the browser.
 * Rows: B0, B1, B2, B3 (fail first); B4, B6, B7, H1 (guards).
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

function logRow(name: string): string {
  return ['x', name, 'map-p2', '', '', '', '', '', '', '', '8', 'reserve', 'seed review']
    .join('\t');
}

/** Stage a temp repo copy: the builder, map images, and the bench log. */
function stageTemp(names: string[], rejected?: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), 'map-review-'));
  tempDirs.push(dir);
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  copyFileSync(PAGE_SCRIPT, join(dir, 'scripts', 'map-review-page.mjs'));
  mkdirSync(join(dir, 'docs', 'map-mockups'), { recursive: true });
  for (const name of names) {
    for (const file of [`${name}-3q.png`, `${name}-top.png`, `${name}.jpg`]) {
      copyFileSync(join(FIXTURES, file), join(dir, 'docs', 'map-mockups', file));
    }
  }
  mkdirSync(join(dir, 'bench', 'sonnet'), { recursive: true });
  writeFileSync(join(dir, 'bench', 'sonnet', 'log.tsv'), `${names.map(logRow).join('\n')}\n`);
  if (rejected !== undefined) {
    mkdirSync(join(dir, 'scenes', 'maps-seeded'), { recursive: true });
    writeFileSync(
      join(dir, 'scenes', 'maps-seeded', 'rejected.json'),
      `${JSON.stringify(rejected)}\n`,
    );
  }
  const build = spawnSync(
    process.execPath,
    [join(dir, 'scripts', 'map-review-page.mjs'), '--maps', FIXTURES],
    { cwd: dir, encoding: 'utf8' },
  );
  expect(build.status, `page build exit for [${names.join(',')}]`).toBe(0);
  expect(existsSync(join(dir, 'docs', 'map-review.html')), 'map-review.html is built').toBe(true);
  return dir;
}

/** Find the card node for a map id. */
function cardLocator(page: Page, id: string) {
  return page.locator('.card', { has: page.locator('h2', { hasText: id }) });
}

async function openPage(dir: string): Promise<Page> {
  const context = await browser!.newContext();
  contexts.push(context);
  const page = await context.newPage();
  pages.push(page);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  (page as Page & { __requests?: string[] }).__requests = requests;
  await page.goto(pathToFileURL(join(dir, 'docs', 'map-review.html')).toString());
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

beforeAll(async () => {
  browser = await chromium.launch({ args: ['--no-sandbox'] });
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
  it('B0: 15 seeded cards, each showing its seed and 3 loaded images', async () => {
    const dir = stageTemp(CARDS.map((card) => cardId(card.slug, card.seed)));
    const page = await openPage(dir);
    const cards = page.locator('.card');
    expect(await cards.count(), 'seeded card count').toBe(EXPECTED_CARDS);
    for (const card of CARDS) {
      const id = cardId(card.slug, card.seed);
      const node = cardLocator(page, id);
      expect(await node.count(), `card ${id} exists`).toBe(1);
      expect(await node.innerText(), `card ${id} shows its seed`).toContain(`Seed ${card.seed}`);
      const images = node.locator('img');
      expect(await images.count(), `card ${id} image count`).toBe(IMAGES_PER_CARD);
      for (let i = 0; i < IMAGES_PER_CARD; i += 1) {
        const width = await images.nth(i).evaluate((el) => (el as HTMLImageElement).naturalWidth);
        expect(width, `card ${id} image ${i} loads`).toBeGreaterThan(0);
      }
    }
    for (const slug of SLUGS) {
      const perSlug = await page
        .locator('.card', { has: page.locator('h2', { hasText: `seeded-${slug}-` }) })
        .count();
      expect(perSlug, `cards of slug ${slug}`).toBe(SEEDS_PER_SLUG);
    }
  });

  it('B1: Reject seed downloads {slug, seed} with a number seed', async () => {
    const dir = stageTemp(CARDS.map((card) => cardId(card.slug, card.seed)));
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
    const dir = stageTemp(CARDS.map((card) => cardId(card.slug, card.seed)));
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
    const dir = stageTemp(
      CARDS.map((card) => cardId(card.slug, card.seed)),
      { labyrinth: 2 },
    );
    const page = await openPage(dir);
    expect(await page.locator('.card').count(), 'card count with one rejection').toBe(
      EXPECTED_CARDS - 1,
    );
    expect(await cardLocator(page, cardId('labyrinth', 2)).count(), 'rejected card is gone').toBe(
      0,
    );
    expect(await cardLocator(page, cardId('labyrinth', 1)).count(), 'sibling seed stays').toBe(1);
  });

  it('B6 guard: every request is file, data, or blob; no download without a click', async () => {
    const dir = stageTemp(CARDS.map((card) => cardId(card.slug, card.seed)));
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
    const dir = stageTemp(CARDS.map((card) => cardId(card.slug, card.seed)));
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
    const dir = stageTemp(['castle']);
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
