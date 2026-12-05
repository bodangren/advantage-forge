import { chromium } from 'playwright';
import { createServer } from 'vite';
const STORY_ID = 'pip-and-the-red-car';
const width = Number(process.env.PROBE_W ?? 320);
const height = Number(process.env.PROBE_H ?? 480);
const scale = Number(process.env.PROBE_SCALE ?? 100);
const renderer = process.env.PROBE_RENDERER ?? 'three';
const server = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
const base = server.resolvedUrls.local[0];
await page.goto(`${base}?qc=1&renderer=${renderer}&stories=fixtures`, { timeout: 90000 });
await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90000 });
await page.locator('[data-helper]').uncheck();
await page.click(`[data-story="${STORY_ID}"]`);
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.click('.briefing-screen.on [data-start]');
if (renderer === 'three') await page.waitForSelector('.card.on [data-choice]', { timeout: 90000 });
else await page.waitForSelector('.apk2d-answer:not(:disabled)', { timeout: 120000 });
await page.waitForTimeout(1500);
if (scale !== 100) {
  await page.evaluate((s) => {
    const st = document.createElement('style');
    st.textContent = `.md-rail-item,.md-rail-item b,.md-meaning{font-size:${(18 * s) / 100}px!important}`;
    document.head.append(st);
  }, scale);
  await page.waitForTimeout(1800);
}
const facts = await page.evaluate(() => {
  const box = (r) => ({ l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1) });
  const rail = document.querySelector('.md-rail');
  const items = [...document.querySelectorAll('.md-rail-item')].map((e) => {
    const b = e.querySelector('b, .md-meaning');
    return { m: e.getAttribute('data-marker'), box: box(e.getBoundingClientRect()), h: e.offsetHeight, minH: b?.style.minHeight, font: b ? getComputedStyle(b).fontSize : '' };
  });
  const hud = document.querySelector('.md-status, .md2d-controls');
  const card = document.querySelector('.card.on');
  const doc = { clientWidth: document.documentElement.clientWidth, innerWidth };
  return { doc, rail: rail ? { class: rail.className, box: box(rail.getBoundingClientRect()), sW: rail.scrollWidth, cW: rail.clientWidth, sH: rail.scrollHeight, cH: rail.clientHeight, height: rail.style.height, maxHeight: rail.style.maxHeight } : null, hud: hud ? box(hud.getBoundingClientRect()) : null, card: card ? box(card.getBoundingClientRect()) : null, items };
});
console.log(JSON.stringify(facts, null, 2));
await page.screenshot({ path: `measure/runs/game_magic_defense_rebuild_20261029/views/green-r23-layout-${renderer}-${width}x${height}-${scale}.png` });
await page.close();
await browser.close();
await server.close();
