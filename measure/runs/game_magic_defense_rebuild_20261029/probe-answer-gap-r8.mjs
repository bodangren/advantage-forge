import { createServer } from 'vite';
import { chromium } from 'playwright';
const port = 5190 + Math.floor(Math.random() * 200);
const s = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port, strictPort: false, hmr: false, watch: null } });
await s.listen();
const url = s.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.addInitScript(() => { window.__mdDebug = true; });
page.on('console', (m) => { if (m.text().startsWith('MD2D place')) console.log(m.text()); });
await page.goto(`${url}?qc=1&renderer=phaser`, { timeout: 180000 });
await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000 });
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.waitForSelector('.briefing-screen.on [data-start]');
await page.click('[data-start]');
await page.waitForSelector('.apk2d-answer:not([disabled])', { timeout: 180000 });
await page.waitForTimeout(700);
console.log(JSON.stringify(await page.evaluate(() => ({
  scale: { w: window.__apk3dView2d?.size?.(), gameW: document.querySelector('canvas')?.width, cssW: document.querySelector('canvas')?.getBoundingClientRect().width },
  buttons: [...document.querySelectorAll('.apk2d-answer')].map((b) => ({ text: b.textContent, localY: b.dataset.localY, topStyle: b.style.top, top: b.getBoundingClientRect().top, h: b.getBoundingClientRect().height })),
})), null, 1));
await browser.close();
await s.close();
