import { createServer } from 'vite';
import { chromium } from 'playwright';
const port = 5190 + Math.floor(Math.random() * 200);
const s = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port, strictPort: false, hmr: false, watch: null } });
await s.listen();
const url = s.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
await page.goto(`${url}?qc=1&renderer=phaser`, { timeout: 180000 });
await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000 });
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.waitForSelector('.briefing-screen.on [data-start]');
await page.click('[data-start]');
await page.waitForSelector('.apk2d-answer', { timeout: 180000 });
await page.waitForTimeout(1000);
console.log(JSON.stringify(await page.evaluate(() => {
  const buttons = [...document.querySelectorAll('.apk2d-answer')];
  const canvas = document.querySelector('canvas');
  const parent = canvas?.parentElement;
  return {
    buttons: buttons.map((b) => ({ inlineLeft: b.style.left, inlineTop: b.style.top, inlinePos: b.style.position, computedPos: getComputedStyle(b).position, rect: b.getBoundingClientRect().toJSON(), cls: b.className })),
    canvas: canvas ? canvas.getBoundingClientRect().toJSON() : null,
    parent: parent ? parent.getBoundingClientRect().toJSON() : null,
    layer: document.querySelector('.apk2d-answers')?.getAttribute('style'),
  };
}), null, 1));
await browser.close();
await s.close();
