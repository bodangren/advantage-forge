import { createServer } from 'vite';
import { chromium } from 'playwright';
import { resolve } from 'node:path';

const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
  cacheDir: `measure/runs/game_magic_defense_rebuild_20261029/.green-layout-probe-${process.pid}`,
});
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle-gl', '--enable-unsafe-swiftshader'] });
const renderer = process.env.PROBE_RENDERER || 'phaser';
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 200)));
const base = server.resolvedUrls.local[0];
await page.goto(`${base}?qc=1&renderer=${renderer}&stories=fixtures`);
await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90000 });
await page.locator('[data-helper]').uncheck();
await page.click('[data-story="pip-and-the-red-car"]');
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.click('.briefing-screen.on [data-start]');
if (renderer === 'three') await page.waitForSelector('.card.on [data-choice]', { timeout: 60000 });
else await page.waitForSelector('.apk2d-answer:not(:disabled)', { timeout: 120000 });

for (const [w, h] of [[390, 844], [844, 390], [1280, 720]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(1200);
  const sample = await page.evaluate((which) => {
    const b = (e) => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return [r.left, r.top, r.right, r.bottom].map((x) => +x.toFixed(1));
    };
    const canvas = document.querySelector('canvas');
    const rail = document.querySelector('.md-rail');
    const hud = document.querySelector(which === 'three' ? '.md-status' : '.md2d-controls');
    const layer = document.querySelector('.apk3d-layer.md-game') || document.querySelector('.apk3d-layer');
    return {
      inner: [innerWidth, innerHeight],
      canvas: b(canvas),
      canvasClient: canvas ? [canvas.clientWidth, canvas.clientHeight] : null,
      rail: b(rail),
      railStyle: rail ? { left: rail.style.left, top: rail.style.top, width: rail.style.width, height: rail.style.height } : null,
      hud: b(hud),
      layer: layer ? [layer.clientWidth, layer.clientHeight] : null,
      hookSize: window.__apk3dView2d ? window.__apk3dView2d.size() : null,
      debug: window.__mdLayoutDebug || null,
    };
  }, renderer);
  console.log('SAMPLE', w, h, renderer, JSON.stringify(sample));
}
await page.close();
await browser.close();
await server.close();
