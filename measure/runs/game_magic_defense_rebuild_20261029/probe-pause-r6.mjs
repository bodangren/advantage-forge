/** Live game-pause probe for Review C F15. Run through the heavy-run wrapper. */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const port = 5190 + Math.floor(Math.random() * 200);
const s = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port, strictPort: false, hmr: false, watch: null } });
await s.listen();
const url = s.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const snap = () => page.evaluate(() => {
  const layer = document.querySelector('.md2d-controls');
  const buttons = [...layer.querySelectorAll('button')];
  return {
    gamePaused: Boolean(window.__capturedGame?.isPaused),
    readerOpen: Boolean(document.querySelector('.reader.over-game')),
    controlsZ: Number(getComputedStyle(layer).zIndex),
    inert: layer.inert,
    buttons: buttons.map((b) => {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { label: b.getAttribute('aria-label'), disabled: b.disabled, ariaDisabled: b.getAttribute('aria-disabled'), pressed: b.getAttribute('aria-pressed'), w: Math.round(r.width), h: Math.round(r.height), hitControl: Boolean(hit?.closest?.('.md2d-control')), hitReader: Boolean(hit?.closest?.('.reader.over-game')) };
    }),
    focus: document.activeElement?.getAttribute('aria-label') ?? null,
  };
});
const enterMute = async () => {
  await page.evaluate(() => document.querySelector('.md2d-control')?.focus());
  await page.keyboard.press('Enter');
};
const clickMute = async () => {
  const box = await page.locator('.md2d-control').first().boundingBox();
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};
const pressed = (state) => state.buttons[0]?.pressed;
try {
  await page.goto(`${url}?qc=1&renderer=phaser`, { timeout: 180000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000, polling: 500 });
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.waitForSelector('.briefing-screen.on [data-start]');
  await page.click('[data-start]');
  await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()), undefined, { timeout: 180000 });
  await page.waitForTimeout(1500);
  console.log(`BEFORE ${JSON.stringify(await snap())}`);

  // Capture the real Phaser Game through the production pause call made by the host reader.
  await page.evaluate(async () => {
    const src = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/deps/phaser.js'));
    if (!src) throw new Error('phaser module not loaded');
    const mod = await import(/* @vite-ignore */ src);
    const Game = mod.Game ?? mod.default?.Game;
    if (!Game) throw new Error('Phaser Game class not found');
    const original = Game.prototype.pause;
    Game.prototype.pause = function (...args) {
      if (!window.__capturedGame) window.__capturedGame = this;
      Game.prototype.pause = original;
      return original.apply(this, args);
    };
  });
  await page.evaluate(() => [...document.querySelectorAll('.md2d-control')].find((b) => b.textContent.includes('📖'))?.click());
  await page.waitForSelector('.reader.on.over-game');
  await page.waitForTimeout(400);
  console.log(`READER_OPEN ${JSON.stringify(await snap())}`);
  await page.click('.reader.on [data-back]');
  await page.waitForFunction(() => !document.querySelector('.reader.over-game'));
  await page.waitForTimeout(500);
  const captured = await page.evaluate(() => Boolean(window.__capturedGame));
  console.log(`READER_CLOSED capturedGame=${captured} ${JSON.stringify(await snap())}`);
  if (!captured) throw new Error('no Phaser Game captured');

  // Pause the game itself, with no reader open. The factory pauses the game before the scene event.
  await page.evaluate(() => window.__capturedGame.pause());
  await page.waitForTimeout(500);
  const paused = await snap();
  console.log(`GAME_PAUSED ${JSON.stringify(paused)}`);
  await page.screenshot({ path: 'measure/runs/game_magic_defense_rebuild_20261029/views/green-r6-game-paused-390x844.png' });
  await enterMute();
  await page.waitForTimeout(200);
  const afterPausedEnter = await snap();
  console.log(`PAUSED_ENTER pressedBefore=${pressed(paused)} pressedAfter=${pressed(afterPausedEnter)} focus=${afterPausedEnter.focus}`);
  await clickMute();
  await page.waitForTimeout(200);
  const afterPausedClick = await snap();
  console.log(`PAUSED_CLICK pressedBefore=${pressed(afterPausedEnter)} pressedAfter=${pressed(afterPausedClick)}`);

  await page.evaluate(() => window.__capturedGame.resume());
  await page.waitForTimeout(700);
  const resumed = await snap();
  console.log(`GAME_RESUMED ${JSON.stringify(resumed)}`);
  await page.screenshot({ path: 'measure/runs/game_magic_defense_rebuild_20261029/views/green-r6-game-resumed-390x844.png' });
  await enterMute();
  await page.waitForTimeout(250);
  const afterResumeEnter = await snap();
  console.log(`RESUMED_ENTER pressedBefore=${pressed(resumed)} pressedAfter=${pressed(afterResumeEnter)} focus=${afterResumeEnter.focus}`);
  await clickMute();
  await page.waitForTimeout(250);
  const afterResumeClick = await snap();
  console.log(`RESUMED_CLICK pressedBefore=${pressed(afterResumeEnter)} pressedAfter=${pressed(afterResumeClick)}`);
  console.log(`ERRORS ${errors.length ? errors.join(' | ') : 'none'}`);
} finally {
  await browser.close();
  await s.close();
}
