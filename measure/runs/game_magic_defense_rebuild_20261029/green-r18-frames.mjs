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
const play = async (page) => {
  for (let i = 0; i < 8; i++) {
    const s = await page.evaluate(() => window.__apk3d.game().state());
    const ans = s.round.choices.find((c) => !c.blocked && c.term === s.targets.find((t) => t.id === s.round.wordId)?.term);
    await page.click(`${sel}[data-choice="${ans.index}"]`);
    await page.waitForFunction((prev) => { const el = document.querySelector('.card.on .prompt'); return el && el.textContent !== prev && !document.querySelector('.card.on .picked'); }, s.round.prompt, { timeout: 60000 });
    await page.waitForSelector(sel);
  }
};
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
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(1500);
  await font(page, 150); await page.waitForTimeout(1500);
  console.log('390x844@150', JSON.stringify(await info(page)));
  await page.screenshot({ path: `${OUT}/green-r18-390x844-150.png` });
  await font(page, 100);
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(1800);
  console.log('844x390', JSON.stringify(await info(page)));
  await page.screenshot({ path: `${OUT}/green-r18-844x390.png` });
  await page.setViewportSize({ width: 568, height: 320 }); await page.waitForTimeout(1500);
  console.log('568x320 cover', JSON.stringify(await page.evaluate(() => { const c = document.querySelector('.apk3d-turn'); const r = c?.getBoundingClientRect(); return { display: c ? getComputedStyle(c).display : 'none', box: r ? [r.left, r.top, r.right, r.bottom] : null, tags: [...document.querySelectorAll('.md-tag')].map((e) => getComputedStyle(e).display) }; })));
  await page.screenshot({ path: `${OUT}/green-r18-568x320-cover.png` });
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(2000);
  console.log('resumed 390x844', JSON.stringify(await info(page)));
  await page.screenshot({ path: `${OUT}/green-r18-resumed-390x844.png` });
  await page.close();
  // crowded stress: every translation three times, the tray holds them
  const p2 = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true });
  await seed(p2);
  const baseStory = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8'));
  const crowded = { ...baseStory, vocabulary: baseStory.vocabulary.map((w) => ({ ...w, translation: `${w.translation}/${w.translation}/${w.translation}` })) };
  await p2.route('**/stories/pip-and-the-red-car/story.json', (route) => route.fulfill({ json: crowded }));
  await mount(p2, base); await play(p2); await font(p2, 150); await p2.waitForTimeout(2000);
  console.log('360x640@150 crowded', JSON.stringify(await info(p2)));
  await p2.screenshot({ path: `${OUT}/green-r18-360x640-150-crowded.png` });
  await p2.close();
} catch (e) { console.error('ERR', e); process.exitCode = 1; } finally { await browser?.close(); await server.close(); console.log('CLOSED'); }
