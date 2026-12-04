import { createServer } from 'vite';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const OUT = 'measure/runs/game_magic_defense_rebuild_20261029/views';
const server = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
let browser;
const seed = (page) => page.addInitScript(() => { const o = Crypto.prototype.getRandomValues; let first = true; Crypto.prototype.getRandomValues = function (a) { if (first && a instanceof Uint32Array && a.length === 1) { first = false; a[0] = 14; return a; } return o.call(this, a); }; });
const sel = '.card.on [data-choice]';
const mount = async (page, base) => {
  await page.goto(`${base}?qc=1&renderer=three&stories=fixtures`, { timeout: 90000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90000 });
  await page.locator('[data-helper]').uncheck();
  await page.click('[data-story="pip-and-the-red-car"]'); await page.click('[data-game="magic-defense"]'); await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para'); await page.click('[data-next]'); await page.click('.briefing-screen.on [data-start]');
  await page.waitForSelector(sel, { timeout: 90000 });
};
const info = (page) => page.evaluate(() => [...document.querySelectorAll('.md-tag')].map((el) => { const r = el.getBoundingClientRect(); const b = el.querySelector('b'); return { text: b.textContent, box: [r.left, r.top, r.right, r.bottom].map((v) => +v.toFixed(1)), renderedPx: +(parseFloat(getComputedStyle(b).fontSize) * (new DOMMatrix(getComputedStyle(el).transform).a || 1)).toFixed(2) }; }));
const font = (page, p) => page.evaluate((s) => { document.getElementById('f')?.remove(); const st = document.createElement('style'); st.id = 'f'; st.textContent = `.md-tag b{font-size:${18 * s / 100}px!important}.md-tag small{font-size:${11 * s / 100}px!important}`; document.head.append(st); }, p);
try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await seed(page); await mount(page, base);
  for (let i = 0; i < 8; i++) {
    const s = await page.evaluate(() => window.__apk3d.game().state());
    const ans = s.round.choices.find((c) => !c.blocked && c.term === s.targets.find((t) => t.id === s.round.wordId)?.term);
    await page.click(`${sel}[data-choice="${ans.index}"]`);
    await page.waitForFunction((prev) => { const el = document.querySelector('.card.on .prompt'); return el && el.textContent !== prev && !document.querySelector('.card.on .picked'); }, s.round.prompt, { timeout: 60000 });
    await page.waitForSelector(sel);
  }
  await page.waitForTimeout(1500);
  console.log('390x844', JSON.stringify(await info(page)));
  for (const [w, h] of [[480, 320], [568, 320]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const ms of [100, 400, 1500]) {
      await page.waitForTimeout(ms);
      console.log(`${w}x${h} +${ms}`, JSON.stringify(await info(page)), JSON.stringify(await page.evaluate(() => { const c = document.querySelector('.apk3d-turn'); return c ? getComputedStyle(c).display : 'none-el'; })));
    }
  }
  await page.close();
} catch (e) { console.error('ERR', e); process.exitCode = 1; } finally { await browser?.close(); await server.close(); console.log('CLOSED'); }
