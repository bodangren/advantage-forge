import { createServer } from 'vite';
import { chromium } from 'playwright';
const port = 5190 + Math.floor(Math.random() * 200);
const s = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port, strictPort: false, hmr: false, watch: null } });
await s.listen();
const url = s.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`${url}?qc=1&renderer=phaser`, { timeout: 180000 });
await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000 });
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.waitForSelector('.briefing-screen.on [data-start]');
await page.click('[data-start]');
await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()), undefined, { timeout: 180000 });
await page.waitForTimeout(1000);
const info = await page.evaluate(async () => {
  const urls = performance.getEntriesByType('resource').map((e) => e.name);
  const out = [];
  for (const u of urls) {
    try {
      const m = await import(/* @vite-ignore */ u);
      out.push({ url: u, keys: Object.keys(m).slice(0, 12), defaultKeys: m.default ? Object.keys(m.default).slice(0, 12) : null, hasGame: Boolean(m.Game || m.default?.Game) });
    } catch (e) { out.push({ url: u, error: String(e) }); }
  }
  return out;
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
await s.close();
