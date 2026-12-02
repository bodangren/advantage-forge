/**
 * Live r14 status probe: the width the one-row Magic Defense status bar needs, and the
 * breakpoint that keeps every control inside the viewport at every compact width.
 *
 * The probe measures the status bar twice: at the start of a round (the wave meter holds every
 * castle) and after the right casts that hold the longest Thai label (the settled play state).
 * It reports the layout the stylesheet picked, the row's min-content width, the bar insets,
 * and the box of every control.
 *
 *   HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node measure/runs/game_magic_defense_rebuild_20261029/green-r14-status-probe.mjs'
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const THAI = 'การทำงานเป็นทีม';
const WIDTHS = [320, 336, 344, 352, 359, 360, 361, 374, 375, 376, 380, 389, 390, 400];
const MAX_CASTS = 15;

const port = 6150 + Math.floor(Math.random() * 40);
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port, strictPort: false, hmr: false, watch: null },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const errors = [];

const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true });
page.on('pageerror', (error) => errors.push(String(error)));
await page.goto(`${url}?qc=1&renderer=three&stories=fixtures`, { timeout: 180_000 });
await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 300_000 });
await page.locator('[data-helper]').uncheck();
await page.click('[data-story="pip-and-the-red-car"]');
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.click('.briefing-screen.on [data-start]');
await page.waitForSelector('.card.on [data-choice]');

/** The status bar, its layout, its insets, its min-content width, and every control box. */
const measure = () =>
  page.evaluate(() => {
    const layer = document.querySelector('.apk3d-layer.md-game');
    const bar = document.querySelector('.apk3d-layer.md-game .md-status');
    if (!layer || !bar) throw new Error('missing the Magic Defense status bar');
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return {
        left: +r.left.toFixed(2),
        right: +r.right.toFixed(2),
        width: +r.width.toFixed(2),
        height: +r.height.toFixed(2),
      };
    };
    const controls = {};
    for (const [name, selector] of [
      ['place', '.md-status .place'],
      ['castles', '.md-status .md-castles'],
      ['storm', '.md-status [data-storm]'],
      ['story', '.md-status [data-story]'],
      ['sound', '.md-status [data-mute]'],
    ]) {
      const el = document.querySelector(`.apk3d-layer.md-game ${selector}`);
      controls[name] = el ? box(el) : null;
    }
    // The width the one-row bar needs: the row at its min-content size.
    const previous = bar.getAttribute('style') ?? '';
    bar.style.right = 'auto';
    bar.style.width = 'min-content';
    const minContent = +bar.getBoundingClientRect().width.toFixed(2);
    bar.setAttribute('style', previous);
    const barBox = box(bar);
    const values = Object.values(controls).filter(Boolean);
    return {
      layout: getComputedStyle(bar).display,
      bar: barBox,
      layer: box(layer),
      minContent,
      controls,
      lastRight: Math.max(...values.map((value) => value.right)),
      insideViewport: values.every((value) => value.left >= 0 && value.right <= innerWidth),
      insideBar: values.every((value) => value.left >= barBox.left && value.right <= barBox.right),
      scrollLeft: layer.scrollLeft,
      scrollTop: layer.scrollTop,
    };
  });

/** The status bar at every candidate width. */
async function sweep(state) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: width <= 361 ? 480 : 640 });
    await page.waitForTimeout(400);
    const facts = await measure();
    console.log(`WIDTH ${state} ${width} ${JSON.stringify(facts)}`);
  }
}

await sweep('start');

// Play right casts until the longest Thai label is held above a castle.
for (let step = 0; step < MAX_CASTS; step++) {
  const tags = await page.locator('.md-tag b').allInnerTexts();
  if (tags.some((text) => text.includes(THAI))) break;
  const round = await page.evaluate(() => {
    const state = window.__apk3dGame?.sim.state;
    if (!state || state.phase !== 'playing' || !state.round) return null;
    const current = state.round;
    const term = state.targets.find((target) => target.id === current.wordId)?.term;
    const correct = current.choices.find((choice) => !choice.blocked && choice.term === term)?.index ?? null;
    return { wordId: current.wordId, correct };
  });
  if (!round || round.correct === null) break;
  const before = (await page.locator('.card.on .prompt').textContent()) ?? '';
  await page.click(`.card.on [data-choice="${round.correct}"]`);
  await page.waitForFunction(
    (prev) => {
      const prompt = document.querySelector('.card.on .prompt');
      return !!prompt && (prompt.textContent ?? '') !== prev;
    },
    before,
    { timeout: 20_000 },
  );
  await page.waitForSelector('.card.on [data-choice]');
  await page.waitForFunction(() => {
    const card = document.querySelector('.card.on');
    return card && card.getBoundingClientRect().bottom <= innerHeight + 0.5;
  });
}
const label = (await page.locator('.md-tag b').allInnerTexts()).find((text) => text.includes(THAI)) ?? '';
console.log(`LABEL "${label}"`);

await sweep('settled');

console.log(`PAGE_ERRORS ${JSON.stringify(errors)}`);
await page.close();
await browser.close();
await server.close();
