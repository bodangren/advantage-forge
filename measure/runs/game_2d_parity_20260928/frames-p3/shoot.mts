/** Phase 3 frames: the selector without WebGL2 and potion-rush in 2D with a non-default and the default look. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';

const ROOT = process.cwd();
const OUT = join(ROOT, 'measure', 'runs', 'game_2d_parity_20260928', 'frames-p3');
const STORY = 'mias-balloon-animals';
const HERO = 'knight';
const pack = JSON.parse(readFileSync(join(ROOT, 'demo', 'public', 'assets', 'apk', 'primary-chibi-2d', 'v1', 'pack.json'), 'utf8')) as { files: Record<string, unknown> };
const key = Object.keys(pack.files).find((id) => id.startsWith(`${HERO}@`) && id.endsWith('.idle'))!;
const LOOK = key.slice(HERO.length + 1, -'.idle'.length);
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1280, height: 720 },
];
const noWebGL2 = `{ const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === 'webgl2' ? null : o.call(this, t, ...a); }; }`;
const seed = (look: string | null) => JSON.stringify({ level: 'A0', story: STORY, game: 'potion-rush', helper: true, flat: false, hero: HERO, looks: look ? { [HERO]: look } : {}, unlocked: {} });

let server: ViteDevServer | undefined;
let browser: Browser | undefined;
try {
  const port = 5500 + Math.floor(Math.random() * 200);
  server = await createServer({ configFile: join(ROOT, 'vite.demo.config.ts'), logLevel: 'error', server: { port, strictPort: false, hmr: false }, plugins: [{ name: 'no-watch', config: (c: { server?: { watch?: unknown } }) => void ((c.server ??= {}).watch = null) }] });
  await server.listen();
  const base = server.resolvedUrls!.local[0]!;
  browser = await chromium.launch();
  const ready = (page: import('playwright').Page) => page.waitForFunction(() => (window as unknown as { __apk3dReady?: boolean }).__apk3dReady === true, undefined, { timeout: 120000, polling: 250 });
  for (const vp of VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    {
      const ctx = await browser.newContext({ viewport: vp });
      await ctx.addInitScript(`localStorage.setItem('chibi-quest', '${seed(null)}');`);
      await ctx.addInitScript(noWebGL2);
      const page = await ctx.newPage();
      await page.goto(`${base}?qc=1`);
      await ready(page);
      await page.waitForSelector('.selector .brand:visible');
      await page.waitForTimeout(1500);
      await page.screenshot({ path: join(OUT, `selector-nowebgl2-${tag}.png`) });
      await ctx.close();
    }
    for (const [name, look] of [['look', LOOK], ['default', null]] as const) {
      const ctx = await browser.newContext({ viewport: vp });
      await ctx.addInitScript(`localStorage.setItem('chibi-quest', '${seed(look)}');`);
      const page = await ctx.newPage();
      await page.goto(`${base}?qc=1&renderer=phaser`);
      await ready(page);
      await page.evaluate(([s, g]: string[]) => void (window as unknown as { __apk3d: { go: (r: unknown) => void } }).__apk3d.go({ name: 'read', story: s, game: g }), [STORY, 'potion-rush']);
      await page.click('.reader [data-next]');
      await page.click('[data-start]');
      await page.waitForFunction(() => (window as unknown as { __apk3d: { renderer: () => string } }).__apk3d.renderer() === 'phaser', undefined, { timeout: 120000, polling: 250 });
      await page.waitForSelector('.game-layer.on canvas');
      await page.waitForTimeout(6000);
      await page.screenshot({ path: join(OUT, `potion-rush-${name}-${tag}.png`) });
      await ctx.close();
    }
  }
  console.log('look', LOOK, 'done');
} finally {
  await browser?.close();
  await server?.close();
}
