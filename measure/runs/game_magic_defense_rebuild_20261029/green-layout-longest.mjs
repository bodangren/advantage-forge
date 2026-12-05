import { createServer } from 'vite';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
  cacheDir: `measure/runs/game_magic_defense_rebuild_20261029/.green-longest-${process.pid}`,
});
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle-gl', '--enable-unsafe-swiftshader'] });
const renderer = process.env.PROBE_RENDERER || 'three';
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300)));
await page.addInitScript(() => {
  let first = true;
  const old = Crypto.prototype.getRandomValues;
  Crypto.prototype.getRandomValues = function (a) {
    if (first && a instanceof Uint32Array && a.length === 1) { first = false; a[0] = 14; return a; }
    return old.call(this, a);
  };
});
const base = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8'));
await page.route('**/stories/pip-and-the-red-car/story.json', (route) =>
  route.fulfill({ json: { ...base, vocabulary: base.vocabulary.map((w) => ({ ...w, translation: `${w.translation}/${w.translation}/${w.translation}` })) } }),
);
await page.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=${renderer}&stories=fixtures`);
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

async function cast() {
  const prev = (await page.locator('.card.on .prompt').textContent().catch(() => '')) || '';
  const index = await page.evaluate(() => {
    const s = window.__apk3d.game().state();
    const ans = s.round.choices.find(c => !c.blocked && c.term === s.targets.find(t => t.id === s.round.wordId).term);
    return ans ? ans.index : null;
  });
  if (index === null) return false;
  await page.click(`.card.on [data-choice="${index}"]`);
  try {
    await page.waitForFunction((p) => {
      const e = document.querySelector('.card.on .prompt');
      return !!e && (e.textContent || '') !== p && !document.querySelector('.card.on .picked');
    }, prev, { timeout: 60000 });
  } catch { return false; }
  await page.waitForTimeout(400);
  return true;
}
for (let i = 0; i < 12; i += 1) {
  const prompt = await page.evaluate(() => {
    const s = window.__apk3d.game().state();
    const m = s.missiles.find((x) => x.id === s.activeMissileId);
    return m?.prompt || s.round?.prompt || '';
  });
  console.log('CAST', i, prompt.slice(0, 40));
  if (prompt.includes('การทำงานเป็นทีม')) break;
  if (!(await cast())) break;
}
await page.waitForTimeout(1200);

for (const [w, h] of [[320, 480], [320, 568]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate((pct) => {
    document.getElementById('probe-font')?.remove();
    const s = document.createElement('style'); s.id = 'probe-font';
    s.textContent = `.md-rail-item, .md-rail-item b, .md-meaning{font-size:${18 * pct / 100}px!important}`;
    document.head.append(s);
  }, h === 568 ? 150 : 100);
  await page.waitForTimeout(1200);
  const out = await page.evaluate(() => {
    const r = document.querySelector('.md-rail');
    const card = document.querySelector('.card.on');
    const items = [...r.querySelectorAll('.md-rail-item')].map(e => {
      const b = e.getBoundingClientRect();
      return { h: +(b.bottom - b.top).toFixed(1), top: +b.top.toFixed(1) };
    });
    const s = document.querySelector('.md-status')?.getBoundingClientRect();
    const c = card?.getBoundingClientRect();
    return {
      debug: window.__mdHudDebug || window.__mdLayoutDebug || null,
      hudBottom: s ? +s.bottom.toFixed(1) : null,
      cardTop: c ? +c.top.toFixed(1) : null,
      railRect: { top: +r.getBoundingClientRect().top.toFixed(1), bottom: +r.getBoundingClientRect().bottom.toFixed(1), clientHeight: r.clientHeight },
      items,
    };
  });
  console.log('SAMPLE', w, h, renderer, JSON.stringify(out));
}
await page.close();
await browser.close();
await server.close();
