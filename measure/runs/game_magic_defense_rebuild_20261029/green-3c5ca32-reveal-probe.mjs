import { chromium } from 'playwright';
import { createServer } from 'vite';
import { resolve } from 'node:path';

const STORY_ID = 'pip-and-the-red-car';
const CORRECT_CASTS = 8;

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
await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
await page.locator('[data-helper]').uncheck();
await page.click(`[data-story="${STORY_ID}"]`);
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.click('.briefing-screen.on [data-start]');
await page.waitForSelector('.card.on [data-choice]');
const settle = async () => {
  await page.waitForFunction(() => {
    const card = document.querySelector('.card.on');
    return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
  });
  await page.waitForTimeout(800);
};
await settle();
for (let step = 0; step < CORRECT_CASTS; step += 1) {
  const round = await page.evaluate(() => {
    const state = window.__apk3dGame?.sim?.state;
    if (!state || state.phase !== 'playing' || !state.round) return null;
    const current = state.round;
    const term = state.targets.find((target) => target.id === current.wordId)?.term;
    const correct = current.choices.find((c) => !c.blocked && c.term === term)?.index ?? null;
    return { correct };
  });
  if (!round || round.correct === null) break;
  const before = (await page.locator('.card.on .prompt').textContent()) ?? '';
  await page.click(`.card.on [data-choice="${round.correct}"]`);
  await page.waitForFunction(
    (prev) => {
      const prompt = document.querySelector('.card.on .prompt');
      return (
        !!prompt &&
        (prompt.textContent ?? '') !== prev &&
        !document.querySelector('.card.on .picked') &&
        !!document.querySelector('.card.on [data-choice]:not([disabled])')
      );
    },
    before,
    { timeout: 60_000 },
  );
  await settle();
}

const r = (el) => {
  const b = el.getBoundingClientRect();
  return [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v * 10) / 10);
};
const sample = () =>
  page.evaluate(() => {
    const box = (el) => {
      const b = el.getBoundingClientRect();
      return [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v * 10) / 10);
    };
    const rail = document.querySelector('.md-rail');
    const items = [...document.querySelectorAll('.md-rail-item')];
    return {
      viewport: [window.innerWidth, window.innerHeight],
      rail: box(rail),
      railStyle: {
        classes: rail.className,
        maxHeight: rail.style.maxHeight,
        height: rail.style.height,
        left: rail.style.left,
        bottom: rail.style.bottom,
        width: rail.style.width,
      },
      scroll: {
        left: rail.scrollLeft,
        top: rail.scrollTop,
        width: rail.scrollWidth,
        height: rail.scrollHeight,
        clientWidth: rail.clientWidth,
        clientHeight: rail.clientHeight,
      },
      items: items.map((el) => {
        const meaning = el.querySelector('.md-meaning');
        return {
          marker: el.getAttribute('data-marker'),
          active: el.getAttribute('data-active'),
          box: box(el),
          offsetHeight: el.offsetHeight,
          minHeight: meaning.style.minHeight,
          meaningScrollHeight: meaning.scrollHeight,
          meaningClientHeight: meaning.clientHeight,
          meaningFont: getComputedStyle(meaning).fontSize,
        };
      }),
    };
  });

for (const [w, h, pct] of [
  [320, 480, 100],
  [320, 568, 100],
  [320, 568, 150],
]) {
  await page.setViewportSize({ width: w, height: h });
  await settle();
  await page.evaluate((scale) => {
    document.getElementById('rail-contract-font')?.remove();
    const style = document.createElement('style');
    style.id = 'rail-contract-font';
    style.textContent =
      `.md-rail-item, .md-rail-item b, .md-rail-item .md-meaning { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag b { font-size: ${(18 * scale) / 100}px !important; }` +
      ` .md-tag small { font-size: ${(11 * scale) / 100}px !important; }`;
    document.head.append(style);
  }, pct);
  await settle();
  const before = await sample();
  console.log(`\n=== ${w}x${h} @ ${pct}% BEFORE ===`);
  console.log(JSON.stringify(before, null, 2));
  for (const item of before.items) {
    const inside =
      item.box[0] >= before.rail[0] - 0.5 &&
      item.box[1] >= before.rail[1] - 0.5 &&
      item.box[2] <= before.rail[2] + 0.5 &&
      item.box[3] <= before.rail[3] + 0.5;
    if (inside) continue;
    const after = await page.evaluate((marker) => {
      const el = [...document.querySelectorAll('.md-rail-item')].find(
        (x) => x.getAttribute('data-marker') === marker,
      );
      const railEl = document.querySelector('.md-rail');
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const b = el.getBoundingClientRect();
      return {
        box: [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v * 10) / 10),
        rail: (() => {
          const rb = railEl.getBoundingClientRect();
          return [rb.left, rb.top, rb.right, rb.bottom].map((v) => Math.round(v * 10) / 10);
        })(),
        scroll: {
          left: railEl.scrollLeft,
          top: railEl.scrollTop,
          width: railEl.scrollWidth,
          height: railEl.scrollHeight,
          clientWidth: railEl.clientWidth,
          clientHeight: railEl.clientHeight,
        },
      };
    }, item.marker);
    console.log(`--- reveal marker ${item.marker} (was outside): ${JSON.stringify(after)}`);
  }
}
await browser.close();
await server.close();
