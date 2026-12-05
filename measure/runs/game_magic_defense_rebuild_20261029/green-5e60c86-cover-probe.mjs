import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
});
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
await page.addInitScript(() => {
  const original = Crypto.prototype.getRandomValues;
  let used = false;
  Crypto.prototype.getRandomValues = function (array) {
    if (!used && array instanceof Uint32Array && array.length === 1) {
      used = true;
      array[0] = 14;
      return array;
    }
    return original.call(this, array);
  };
});
const base = server.resolvedUrls.local[0];
await page.goto(`${base}?qc=1&renderer=three&stories=fixtures`);
await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90000 });
await page.locator('[data-helper]').uncheck();
await page.click('[data-story="pip-and-the-red-car"]');
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.click('.briefing-screen.on [data-start]');
await page.waitForSelector('.card.on [data-choice]');

async function snap(label) {
  const data = await page.evaluate(() => {
    const items = [...document.querySelectorAll('.md-rail-item')].map((el) => {
      const r = el.getBoundingClientRect();
      return [Math.round(r.left * 100) / 100, Math.round(r.top * 100) / 100];
    });
    const rail = document.querySelector('.md-rail');
    const rr = rail?.getBoundingClientRect();
    const card = document.querySelector('.card.on');
    const cr = card?.getBoundingClientRect();
    return {
      items,
      railTop: rr ? Math.round(rr.top * 100) / 100 : null,
      railDisplay: rail ? getComputedStyle(rail).display : null,
      railScrollTop: rail?.scrollTop ?? null,
      cardTop: cr ? Math.round(cr.top * 100) / 100 : null,
      cardBottom: cr ? Math.round(cr.bottom * 100) / 100 : null,
      scrollY: window.scrollY,
      docScroll: document.scrollingElement?.scrollTop ?? null,
      rootScroll: document.querySelector('.apk3d-layer')?.scrollTop ?? null,
      innerHeight: window.innerHeight,
    };
  });
  console.log(label, JSON.stringify(data));
}

// a few correct casts to hold meanings
for (let step = 0; step < 3; step += 1) {
  const round = await page.evaluate(() => {
    const s = window.__apk3dGame?.sim.state;
    if (!s || s.phase !== 'playing' || !s.round) return null;
    const term = s.targets.find((t) => t.id === s.round.wordId)?.term;
    return { correct: s.round.choices.find((c) => !c.blocked && c.term === term)?.index ?? null };
  });
  if (!round || round.correct === null) break;
  await page.click(`.card.on [data-choice="${round.correct}"]`);
  await page.waitForTimeout(2500);
}
await page.waitForTimeout(1500);
await snap('BEFORE reader open');
await page.click('.md-status [data-story]');
await page.waitForSelector('.reader.over-game.on');
await snap('AFTER reader open');
await page.setViewportSize({ width: 568, height: 320 });
await page.waitForTimeout(1500);
await snap('COVER');
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(1500);
await snap('BACK portrait');
await page.waitForTimeout(1000);
await snap('AFTER +1s');

await browser.close();
await server.close();
