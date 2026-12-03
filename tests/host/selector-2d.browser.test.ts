/**
 * The 2D presentation in Chromium (track game_2d_parity_20260928, rows BR1-BR6, node
 * environment: vite serves the demo, playwright drives real input, an init script removes
 * WebGL2 where the row needs it).
 *
 * Guard rows (BR1, BR3) pass at Red and prove the harness is healthy. The other rows fail
 * first: BR6a and BR6b see zero preset requests, BR2 and BR4 see no still backdrop, and BR5
 * sees no backdrop request to abort.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { assetPackSchema, createTextureKey } from '../../src/apk3d/contracts/index.js';
import { SPRITE_PACK_ID, spriteSheetId } from '../../src/apk3d/contracts/model-pack.js';
import type { Cartridge, Game2DContext } from '../../src/apk3d/factory/types.js';
import type * as Phaser from 'phaser';
import { spritePackRoot } from '../../src/apk3d/contracts/sprite-asset.js';
import { stripComments } from '../apk3d/audio-wiring-parser.js';
import { HERO_CLIPS_2D as GRYPHON_CLIPS } from '../../src/games/gryphon-patrol/manifest.js';
import { HERO_CLIPS_2D as POTION_CLIPS } from '../../src/games/potion-rush/manifest.js';

const ROOT = process.cwd();
const STORY = 'mias-balloon-animals';
const HERO = 'knight';
const PACK = assetPackSchema.parse(
  JSON.parse(
    readFileSync(join(ROOT, 'demo', 'public', spritePackRoot(SPRITE_PACK_ID).slice(1), 'pack.json'), 'utf8'),
  ),
);
const BACKDROP = 'backgrounds/monster-encounters.png';

/** One look of the hero, taken from the pack (never hard-coded). */
function lookOf(hero: string): string {
  const key = Object.keys(PACK.files).find((id) => id.startsWith(`${hero}@`) && id.endsWith('.idle'));
  if (!key) throw new Error(`pack has no preset sheet for ${hero}`);
  return key.slice(hero.length + 1, -'.idle'.length);
}

const LOOK = lookOf(HERO);
/** The requested URL pathnames of the chosen preset clips of a game. */
function presetPathnames(clips: readonly string[]): string[] {
  return [...clips].map((clip) => `${PACK.root}/${PACK.files[`${HERO}@${LOOK}.${clip}`]!.path}`).sort();
}

/** The URL pathnames of requests that load a color-preset sheet. */
function presetRequests(urls: string[]): string[] {
  return urls
    .map((url) => new URL(url).pathname)
    .filter((path) => path.includes('/presets/'))
    .sort();
}

let server: ViteDevServer | undefined;
let base = '';
let browser: Browser | null = null;
const pages: Page[] = [];
/** Abort rules the catch-all route checks before it continues a local request. */
const aborts: { pattern: RegExp; seen: number }[] = [];

function seedScript(saved: Record<string, unknown>): string {
  return `localStorage.setItem('chibi-quest', '${JSON.stringify(saved)}');`;
}

const noWebGL2Script = `{
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    if (type === 'webgl2') return null;
    return orig.call(this, type, ...args);
  };
}`;

async function context(
  saved: Record<string, unknown>,
  webgl2: boolean,
  viewport?: { width: number; height: number },
): Promise<BrowserContext> {
  const ctx = await browser!.newContext(viewport ? { viewport } : {});
  await ctx.addInitScript(seedScript(saved));
  if (!webgl2) await ctx.addInitScript(noWebGL2Script);
  return ctx;
}

/** Live level-row geometry of the selector: page and selector overflow plus each chip box. */
async function levelRow(page: Page): Promise<{
  pageOver: number;
  selectorOver: number;
  rowLeft: number;
  rowRight: number;
  viewWidth: number;
  chips: { label: string; overLeft: number; overRight: number }[];
}> {
  return page.evaluate(() => {
    const doc = document.scrollingElement!;
    const selector = document.querySelector('.selector')!;
    const row = document.querySelector('.levels')!;
    const rowBox = row.getBoundingClientRect();
    const chips = [...row.querySelectorAll('.lvl')].map((el) => {
      const box = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = [...range.getClientRects()];
      const left = Math.min(...rects.map((r) => r.left));
      const right = Math.max(...rects.map((r) => r.right));
      return {
        label: (el.textContent ?? '').trim().slice(0, 24),
        overLeft: box.left - left,
        overRight: right - box.right,
      };
    });
    return {
      pageOver: doc.scrollWidth - doc.clientWidth,
      selectorOver: selector.scrollWidth - selector.clientWidth,
      rowLeft: rowBox.left,
      rowRight: rowBox.right,
      viewWidth: window.innerWidth,
      chips,
    };
  });
}

async function open(
  ctx: BrowserContext,
  query: string,
  onResponse?: (response: {
    url: () => string;
    status: () => number;
    headerValue: (name: string) => Promise<string | null>;
  }) => void,
): Promise<{ page: Page; urls: string[]; errors: string[] }> {
  const page = await ctx.newPage();
  pages.push(page);
  const urls: string[] = [];
  const errors: string[] = [];
  if (onResponse) page.on('response', onResponse);
  page.on('request', (request) => urls.push(request.url()));
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route('**/*', (route) => {
    const url = route.request().url();
    const host = new URL(url).hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') return route.abort();
    const hit = aborts.find(({ pattern }) => pattern.test(url));
    if (hit) {
      hit.seen += 1;
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(`${base}${query}`);
  await page.waitForFunction(
    () => (window as unknown as { __apk3dReady?: boolean }).__apk3dReady === true,
    undefined,
    {
      timeout: 120000,
      polling: 250,
    },
  );
  return { page, urls, errors };
}

/** Real input from the selector to a mounted 2D game: read, next, start. */
async function start2DGame(page: Page, story: string, game: string): Promise<void> {
  await page.evaluate(
    ([storyId, gameId]: string[]) => {
      const host = (window as unknown as { __apk3d: { go: (route: unknown) => void } }).__apk3d;
      void host.go({ name: 'read', story: storyId, game: gameId });
    },
    [story, game],
  );
  await page.click('.reader [data-next]');
  await page.click('[data-start]');
  await page.waitForFunction(
    () => (window as unknown as { __apk3d: { renderer: () => string } }).__apk3d.renderer() === 'phaser',
    undefined,
    {
      timeout: 120000,
      polling: 250,
    },
  );
  await page.waitForSelector('.game-layer.on canvas');
  await page.waitForTimeout(6000);
}

/** From the read screen to the gate screen when the sprite pack cannot load. */
async function startGatedGame(page: Page, story: string): Promise<void> {
  await page.evaluate(
    ([storyId]: string[]) => {
      void (window as unknown as { __apk3d: { go: (route: unknown) => void } }).__apk3d.go({
        name: 'read',
        story: storyId,
      });
    },
    [story],
  );
  await page.click('.reader [data-next]');
  await page.click('[data-start]');
  await page.waitForSelector('.gate-screen.on');
}

function savedSeed(look: string | null, flat: boolean): Record<string, unknown> {
  return {
    level: 'A0',
    story: STORY,
    game: 'potion-rush',
    helper: true,
    flat,
    hero: HERO,
    looks: look ? { [HERO]: look } : {},
    unlocked: {},
  };
}

async function backdropOf(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.querySelector('.app')!).backgroundImage);
}

beforeAll(async () => {
  const port = 5290 + Math.floor(Math.random() * 200);
  const noWatch = {
    name: 'browse-no-watch',
    config: (c: { server?: { watch?: unknown } }) => void ((c.server ??= {}).watch = null),
  };
  server = await createServer({
    configFile: join(ROOT, 'vite.demo.config.ts'),
    logLevel: 'error',
    server: { port, strictPort: false, hmr: false },
    plugins: [noWatch],
  });
  await server.listen();
  base = server.resolvedUrls!.local[0]!;
  browser = await chromium.launch();
}, 120000);

afterEach(async () => {
  for (const page of pages.splice(0)) await page.close().catch(() => {});
});

afterAll(async () => {
  for (const page of pages.splice(0)) await page.close().catch(() => {});
  await browser?.close();
  browser = null;
  await server?.close();
});

describe('2D presentation in Chromium (BR1-BR6)', () => {
  it('guard BR1: forced ?renderer=phaser plays 2D with no preset request', async () => {
    const ctx = await context(savedSeed(null, false), true);
    try {
      const { page, urls } = await open(ctx, '?qc=1&renderer=phaser');
      await start2DGame(page, STORY, 'potion-rush');
      const renderer = await page.evaluate(() =>
        (window as unknown as { __apk3d: { renderer: () => string } }).__apk3d.renderer(),
      );
      expect(renderer).toBe('phaser');
      expect(presetRequests(urls)).toEqual([]);
    } finally {
      await ctx.close();
    }
  });

  it('BR6a: the requested preset files are exactly the chosen preset clips of potion-rush', async () => {
    const ctx = await context({ ...savedSeed(LOOK, false), game: 'potion-rush' }, true);
    try {
      const { page, urls } = await open(ctx, '?qc=1&renderer=phaser');
      // Observe the real cartridge call and scene. Forward the original context and
      // scene create call. A preload request alone does not prove the hero wears the look.
      await page.evaluate(async (path) => {
        // Evaluate the import in Chromium, not in the Vitest SSR module runner.
        const load = new Function('path', 'return import(path)') as
          (path: string) => Promise<{ cartridge: Cartridge }>;
        const { cartridge } = await load(path);
        const original = cartridge.createGameConfig!;
        cartridge.createGameConfig = (context: Game2DContext) => {
          const config = original(context);
          const scene = config.scene as { create: (this: Phaser.Scene) => void };
          return {
            ...config,
            scene: {
              ...scene,
              create(this: Phaser.Scene) {
                scene.create.call(this);
                const textures: string[] = [];
                const visit = (object: Phaser.GameObjects.GameObject) => {
                  if (object.type === 'Sprite') {
                    textures.push((object as Phaser.GameObjects.Sprite).texture.key);
                  }
                  if (object.type === 'Container') {
                    (object as Phaser.GameObjects.Container).list.forEach(visit);
                  }
                };
                this.children.list.forEach(visit);
                Object.assign(window, {
                  __presetProbe: {
                    edition: context.edition.id,
                    bindings: Object.keys(context.edition.bindings).filter((key) => key.includes('@')).sort(),
                    textures,
                  },
                });
              },
            },
          };
        };
      }, `/@fs${ROOT}/src/games/potion-rush/index.ts`);
      await start2DGame(page, STORY, 'potion-rush');
      expect(presetRequests(urls)).toEqual(presetPathnames(POTION_CLIPS));
      const probe = await page.evaluate(() =>
        (window as unknown as {
          __presetProbe?: { edition: string; bindings: string[]; textures: string[] };
        }).__presetProbe,
      );
      expect(probe, 'the host calls the real cartridge and Phaser creates its scene').toBeDefined();
      expect(probe!.bindings, 'only the chosen preset is bound').toEqual(
        POTION_CLIPS.map((clip) => spriteSheetId(HERO, clip, LOOK)).sort(),
      );
      const heroTextures = probe!.textures.filter((key) =>
        key.startsWith(createTextureKey(probe!.edition, `${HERO}.`)) ||
        key.startsWith(createTextureKey(probe!.edition, `${HERO}@`)),
      );
      expect(heroTextures, 'the player sprite uses the chosen preset, not the default sheet').toEqual([
        createTextureKey(probe!.edition, spriteSheetId(HERO, 'idle', LOOK)),
      ]);
    } finally {
      await ctx.close();
    }
  });

  it('BR6b: the requested preset files are exactly the chosen preset clips of gryphon-patrol', async () => {
    // The rendered rider must come from the `heroSheet` call path, not only the preload
    // requests: under the M10 regression (heroSheet returns the default sheet) the preset
    // requests still load while the rider shows the default look.
    const src = stripComments(
      readFileSync(join(ROOT, 'src', 'games', 'gryphon-patrol', 'view2d', 'game.ts'), 'utf8'),
    );
    const start = src.indexOf('const heroSheet');
    expect(start, 'gryphon-patrol heroSheet').toBeGreaterThanOrEqual(0);
    const arrow = src.indexOf('=>', start);
    const after = src.slice(arrow + 2);
    const body = after.trimStart().startsWith('{')
      ? src.slice(start, src.indexOf('\n  };', start))
      : src.slice(start, src.indexOf(';', arrow));
    expect(body, 'heroSheet builds the preset sheet').toMatch(
      /spriteSheetId\(\s*heroId\s*,[^,]+,\s*look\s*\)/,
    );
    expect(body, 'heroSheet checks the host bindings').toContain('bindings');
    expect(src, 'rider renders the hero sheet texture').toMatch(/heroSheet\(\s*['"]idle['"]\)/);
    expect(src, 'rider plays the hero sheet animation').toMatch(
      /animationKeyOf\(edition,\s*heroSheet\(name\)/,
    );
    const ctx = await context({ ...savedSeed(LOOK, false), game: 'gryphon-patrol' }, true);
    try {
      const { page, urls } = await open(ctx, '?qc=1&renderer=phaser');
      await start2DGame(page, STORY, 'gryphon-patrol');
      expect(presetRequests(urls)).toEqual(presetPathnames(GRYPHON_CLIPS));
    } finally {
      await ctx.close();
    }
  });

  it('BR2: without WebGL2 the selector keeps its full DOM over the still backdrop', async () => {
    const ctx = await context(savedSeed(null, false), false);
    const seen: { status: number; type: string }[] = [];
    try {
      const { page } = await open(ctx, '?qc=1', (response) => {
        if (response.url().endsWith(BACKDROP)) {
          void response
            .headerValue('content-type')
            .then((type) => seen.push({ status: response.status(), type: type ?? '' }));
        }
      });
      await page.waitForSelector('.selector .brand');
      for (const selector of [
        '.selector .brand',
        '.selector .sheet',
        '.selector [data-flat]',
        '.selector [data-read]',
      ]) {
        await page.waitForSelector(`${selector}:visible`);
      }
      const flat = await page.$eval('.selector [data-flat]', (el) => ({
        visible: getComputedStyle(el).display !== 'none',
        enabled: !(el as HTMLInputElement).disabled,
      }));
      expect(flat).toEqual({ visible: true, enabled: true });
      expect(await backdropOf(page)).toContain(BACKDROP);
      expect(seen.length).toBeGreaterThan(0);
      expect(seen[0]).toEqual({ status: 200, type: 'image/png' });
      const ctx2 = await context(savedSeed(null, false), true);
      try {
        const second = await open(ctx2, '?qc=1');
        await second.page.waitForSelector('.selector .brand');
        expect(await backdropOf(second.page)).toBe('none');
      } finally {
        await ctx2.close();
      }
    } finally {
      await ctx.close();
    }
  });

  it('BR4: the backdrop shows behind the selector only, and the gate shows it never', async () => {
    const ctx = await context({ ...savedSeed(null, false), game: 'potion-rush' }, false);
    try {
      const { page } = await open(ctx, '?qc=1');
      await page.waitForSelector('.selector .brand');
      expect(await backdropOf(page)).toContain(BACKDROP);
      await page.evaluate(
        ([storyId]: string[]) => {
          void (window as unknown as { __apk3d: { go: (route: unknown) => void } }).__apk3d.go({
            name: 'read',
            story: storyId,
          });
        },
        [STORY],
      );
      await page.waitForSelector('.reader.on');
      expect(await backdropOf(page)).toBe('none');
      await page.evaluate(() => {
        void (window as unknown as { __apk3d: { go: (route: unknown) => void } }).__apk3d.go({
          name: 'select',
        });
      });
      await page.waitForSelector('.selector.on');
      expect(await backdropOf(page)).toContain(BACKDROP);
      await start2DGame(page, STORY, 'potion-rush');
      expect(await page.$('.game-layer.on')).not.toBeNull();
      expect(await backdropOf(page)).toBe('none');
      const packAbort = { pattern: /pack\.json$/, seen: 0 };
      aborts.push(packAbort);
      try {
        const blocked = await context({ ...savedSeed(null, false), game: 'potion-rush' }, false);
        try {
          const gate = await open(blocked, '?qc=1');
          await startGatedGame(gate.page, STORY);
          expect(packAbort.seen).toBeGreaterThan(0);
          expect(await backdropOf(gate.page)).toBe('none');
        } finally {
          await blocked.close();
        }
      } finally {
        aborts.splice(aborts.indexOf(packAbort), 1);
      }
    } finally {
      await ctx.close();
    }
  });

  it('guard BR3: the saved flat setting stays stable in both presentations', async () => {
    const on = await context(savedSeed(null, true), false);
    try {
      const first = await open(on, '?qc=1');
      const checked = await first.page.$eval('.selector [data-flat]', (el) => ({
        visible: getComputedStyle(el).display !== 'none',
        enabled: !(el as HTMLInputElement).disabled,
        checked: (el as HTMLInputElement).checked,
      }));
      expect(checked).toEqual({ visible: true, enabled: true, checked: true });
      const before = await first.page.evaluate(() => localStorage.getItem('chibi-quest'));
      await first.page.reload();
      await first.page.waitForFunction(
        () => (window as unknown as { __apk3dReady?: boolean }).__apk3dReady === true,
        undefined,
        { timeout: 120000, polling: 250 },
      );
      const after = await first.page.evaluate(() => localStorage.getItem('chibi-quest'));
      expect(after).toBe(before);
      expect(JSON.parse(after!)?.flat).toBe(true);
    } finally {
      await on.close();
    }
    const off = await context(savedSeed(null, false), false);
    try {
      const second = await open(off, '?qc=1');
      const checked = await second.page.$eval(
        '.selector [data-flat]',
        (el) => (el as HTMLInputElement).checked,
      );
      expect(checked).toBe(false);
      const plain = await second.page.evaluate(() => localStorage.getItem('chibi-quest'));
      const forced = await open(off, '?qc=1&renderer=phaser');
      const stored = await forced.page.evaluate(() => localStorage.getItem('chibi-quest'));
      expect(JSON.parse(stored!)?.flat).toBe(JSON.parse(plain!)?.flat);
    } finally {
      await off.close();
    }
  });

  it('BR5: aborting the backdrop request keeps the selector complete with no page error', async () => {
    const backdropAbort = { pattern: /backgrounds\/monster-encounters\.png$/, seen: 0 };
    aborts.push(backdropAbort);
    const ctx = await context(savedSeed(null, false), false);
    try {
      const { page, errors } = await open(ctx, '?qc=1');
      await page.waitForSelector('.selector .brand');
      expect(backdropAbort.seen).toBeGreaterThan(0);
      for (const selector of [
        '.selector .brand',
        '.selector .sheet',
        '.selector [data-flat]',
        '.selector [data-read]',
      ]) {
        await page.waitForSelector(`${selector}:visible`);
      }
      expect(errors).toEqual([]);
    } finally {
      await ctx.close();
      aborts.splice(aborts.indexOf(backdropAbort), 1);
    }
  });

  it.each([
    { name: 'still', webgl2: false },
    { name: 'live', webgl2: true },
  ])('UX1: at 320x568 the $name selector keeps the level row inside the viewport', async ({ webgl2 }) => {
    const ctx = await context(savedSeed(null, false), webgl2, { width: 320, height: 568 });
    try {
      const { page } = await open(ctx, '?qc=1');
      await page.waitForSelector('.selector .brand');
      await page.waitForSelector('.levels .lvl');
      const row = await levelRow(page);
      expect(row.pageOver, `page sideways overflow ${row.pageOver}px at 320x568`).toBeLessThanOrEqual(1);
      expect(row.selectorOver, `selector sideways overflow ${row.selectorOver}px at 320x568`).toBeLessThanOrEqual(1);
      expect(row.rowLeft, `level row left ${row.rowLeft}px at 320x568`).toBeGreaterThanOrEqual(-1);
      expect(
        row.rowRight,
        `level row right ${row.rowRight}px of ${row.viewWidth}px at 320x568`,
      ).toBeLessThanOrEqual(row.viewWidth + 1);
      for (const chip of row.chips) {
        expect(chip.overLeft, `'${chip.label}' spills ${chip.overLeft}px left at 320x568`).toBeLessThanOrEqual(1);
        expect(chip.overRight, `'${chip.label}' spills ${chip.overRight}px right at 320x568`).toBeLessThanOrEqual(1);
      }
    } finally {
      await ctx.close();
    }
  });

  it.each([
    { name: 'still', webgl2: false },
    { name: 'live', webgl2: true },
  ])(
    'guard UX1: at 390x844 the $name selector keeps the level row inside the viewport',
    async ({ webgl2 }) => {
      const ctx = await context(savedSeed(null, false), webgl2, { width: 390, height: 844 });
      try {
        const { page } = await open(ctx, '?qc=1');
        await page.waitForSelector('.selector .brand');
        await page.waitForSelector('.levels .lvl');
        const row = await levelRow(page);
        expect(row.pageOver, `page sideways overflow ${row.pageOver}px at 390x844`).toBeLessThanOrEqual(1);
        expect(row.selectorOver, `selector sideways overflow ${row.selectorOver}px at 390x844`).toBeLessThanOrEqual(1);
        expect(row.rowLeft, `level row left ${row.rowLeft}px at 390x844`).toBeGreaterThanOrEqual(-1);
        expect(
          row.rowRight,
          `level row right ${row.rowRight}px of ${row.viewWidth}px at 390x844`,
        ).toBeLessThanOrEqual(row.viewWidth + 1);
        for (const chip of row.chips) {
          expect(chip.overLeft, `'${chip.label}' spills ${chip.overLeft}px left at 390x844`).toBeLessThanOrEqual(1);
          expect(chip.overRight, `'${chip.label}' spills ${chip.overRight}px right at 390x844`).toBeLessThanOrEqual(1);
        }
      } finally {
        await ctx.close();
      }
    },
  );
});
