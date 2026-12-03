/** UX1 frames: the still selector (no WebGL2) at 320x568 and 390x844. */
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';

const ROOT = process.cwd();
const OUT = join(ROOT, 'measure', 'runs', 'game_2d_parity_20260928', 'frames-ux1');
const noWebGL2 = `{ const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === 'webgl2' ? null : o.call(this, t, ...a); }; }`;
const seed = JSON.stringify({ level: 'A0', story: 'mias-balloon-animals', game: 'potion-rush', helper: true, flat: false, hero: 'knight', looks: {}, unlocked: {} });
let server: ViteDevServer | undefined;
let browser: Browser | undefined;
try {
  const port = 5500 + Math.floor(Math.random() * 200);
  server = await createServer({ configFile: join(ROOT, 'vite.demo.config.ts'), logLevel: 'error', server: { port, strictPort: false, hmr: false }, plugins: [{ name: 'no-watch', config: (c: { server?: { watch?: unknown } }) => void ((c.server ??= {}).watch = null) }] });
  await server.listen();
  const base = server.resolvedUrls!.local[0]!;
  browser = await chromium.launch();
  for (const vp of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp });
    await ctx.addInitScript(`localStorage.setItem('chibi-quest', '${seed}');`);
    await ctx.addInitScript(noWebGL2);
    const page = await ctx.newPage();
    await page.goto(`${base}?qc=1`);
    await page.waitForFunction(() => (window as unknown as { __apk3dReady?: boolean }).__apk3dReady === true, undefined, { timeout: 120000, polling: 250 });
    await page.waitForSelector('.levels .lvl:visible');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(OUT, `selector-still-${vp.width}x${vp.height}.png`) });
    await ctx.close();
  }
} finally {
  await browser?.close();
  await server?.close();
}
