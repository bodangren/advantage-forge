/**
 * Live r14 frame probe: the Magic Defense 3D status bar at every compact width around the new
 * breakpoint, so the two-row layout and the one-row layout both appear in the evidence.
 *
 *   HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node measure/runs/game_magic_defense_rebuild_20261029/green-r14-frames.mjs'
 */
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const THAI = 'การทำงานเป็นทีม';
const SIZES = [
  { name: '320x480', width: 320, height: 480 },
  { name: '359x480', width: 359, height: 480 },
  { name: '360x480', width: 360, height: 480 },
  { name: '361x480', width: 361, height: 480 },
  { name: '374x640', width: 374, height: 640 },
  { name: '375x640', width: 375, height: 640 },
  { name: '390x640', width: 390, height: 640 },
];
const DIR = 'measure/runs/game_magic_defense_rebuild_20261029/views';

const port = 6350 + Math.floor(Math.random() * 40);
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
page.on('pageerror', (error) => errors.push(String(error.message ?? error)));
await page.goto(`${url}?qc=1&renderer=three&stories=fixtures`, { timeout: 180_000 });
await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 300_000, polling: 500 });
await page.locator('[data-helper]').uncheck();
await page.click('[data-story="pip-and-the-red-car"]');
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.click('.briefing-screen.on [data-start]');
await page.waitForSelector('.card.on [data-choice]');

// Play right casts until the longest Thai label is held above a castle.
for (let step = 0; step < 15; step++) {
  const tags = await page.locator('.md-tag b').allInnerTexts();
  if (tags.some((text) => text.includes(THAI))) break;
  const round = await page.evaluate(() => {
    const state = window.__apk3dGame?.sim.state;
    if (!state || state.phase !== 'playing' || !state.round) return null;
    const current = state.round;
    const term = state.targets.find((target) => target.id === current.wordId)?.term;
    const correct = current.choices.find((choice) => !choice.blocked && choice.term === term)?.index ?? null;
    return { correct };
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

for (const size of SIZES) {
  await page.setViewportSize({ width: size.width, height: size.height });
  await page.waitForTimeout(600);
  const facts = await page.evaluate(() => {
    const bar = document.querySelector('.apk3d-layer.md-game .md-status');
    const sound = document.querySelector('.apk3d-layer.md-game .md-status [data-mute]');
    const barBox = bar.getBoundingClientRect();
    const soundBox = sound.getBoundingClientRect();
    return {
      layout: getComputedStyle(bar).display,
      barRight: +barBox.right.toFixed(2),
      soundLeft: +soundBox.left.toFixed(2),
      soundRight: +soundBox.right.toFixed(2),
      inside: soundBox.right <= innerWidth && soundBox.right <= barBox.right,
    };
  });
  const file = join(DIR, `green-r14-status-${size.name}.png`);
  await page.screenshot({ path: file });
  console.log(`FRAME ${size.name} ${JSON.stringify(facts)} ${file}`);
}

console.log(`PAGE_ERRORS ${JSON.stringify(errors)}`);
await page.close();
await browser.close();
await server.close();
