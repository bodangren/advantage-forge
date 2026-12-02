/**
 * Live r14 QC probe: the Magic Defense QC bot at the two compact sizes the QC script does not
 * carry (360x640 and 320x480), in the 3D view and in the 2D view.
 *
 * The probe follows `scripts/apk3d-shot.ts`: it starts the game, casts one wrong spell on
 * purpose, calls the storm, and lets the bot play to the results. It reports the page errors and
 * the diagnostics of every run, and saves one frame per size and renderer.
 *
 *   HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node measure/runs/game_magic_defense_rebuild_20261029/green-r14-qc-probe.mjs'
 */
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const SIZES = [
  { name: '360x640', width: 360, height: 640 },
  { name: '320x480', width: 320, height: 480 },
];
const RENDERERS = [
  { name: '3d', query: 'renderer=three' },
  { name: '2d', query: 'renderer=phaser' },
];
const DIR = 'measure/runs/game_magic_defense_rebuild_20261029/views';

const port = 6250 + Math.floor(Math.random() * 40);
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port, strictPort: false, hmr: false, watch: null },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });

for (const renderer of RENDERERS) {
  for (const size of SIZES) {
    const errors = [];
    const page = await browser.newPage({
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: 1,
      hasTouch: true,
    });
    page.setDefaultTimeout(180_000);
    page.on('pageerror', (error) => errors.push(String(error.message ?? error)));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    const file = join(DIR, `green-r14-qc-${renderer.name}-${size.name}.png`);
    try {
      await page.goto(`${url}?qc=1&${renderer.query}`, { timeout: 180_000 });
      await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 300_000, polling: 500 });
      await page.waitForSelector('[data-game="magic-defense"]');
      await page.click('[data-game="magic-defense"]');
      await page.click('[data-read]');
      await page.waitForSelector('.reader.on .para');
      await page.click('[data-next]');
      await page.waitForSelector('.briefing-screen.on [data-start]');
      await page.click('[data-start]');
      await page.waitForFunction(
        () => {
          const state = window.__apk3d.game()?.state();
          return Boolean(state?.round) && state.missiles.length >= 2;
        },
        undefined,
        { timeout: 180_000, polling: 250 },
      );
      await page.waitForTimeout(2500);

      let wrongDone = false;
      let stormDone = false;
      let wave = 1;
      const started = Date.now();
      for (;;) {
        const state = await page.evaluate(() => {
          if (document.querySelector('.results.on')) return null;
          const current = window.__apk3d.game()?.state();
          return current
            ? {
                casts: current.casts,
                mana: current.mana,
                max: current.maxMana,
                wave: current.wave,
                phase: current.phase,
              }
            : null;
        });
        if (!state) break;
        wave = state.wave;
        if (!wrongDone && state.casts >= 2) {
          const done = await page.evaluate(() => {
            const game = window.__apk3d.game();
            const current = game.state();
            const missile = current.missiles.find((missile) => missile.id === current.activeMissileId);
            const wrong = current.round?.choices.find((choice) => choice.wordId !== missile?.wordId && !choice.blocked);
            if (!wrong) return false;
            const before = current.casts;
            game.dispatch({ type: 'cast', choice: wrong.index });
            return game.state().casts > before;
          });
          if (done) {
            wrongDone = true;
            await page.waitForTimeout(900);
          }
        } else if (!stormDone && state.mana >= state.max) {
          const done = await page.evaluate(() => {
            const game = window.__apk3d.game();
            game.dispatch({ type: 'storm' });
            return game.state().mana === 0;
          });
          if (done) {
            stormDone = true;
            await page.waitForTimeout(900);
          }
        } else {
          await page.evaluate(() => window.__apk3d.game()?.auto());
        }
        if (Date.now() - started > 6 * 60_000) throw new Error('Magic Defense did not end in 6 minutes');
        await page.waitForTimeout(300);
      }
      const diagnostics = await page.evaluate(() => window.__apk3d.diagnostics);
      await page.screenshot({ path: file });
      console.log(
        `QC ${renderer.name} ${size.name} wrong=${wrongDone} storm=${stormDone} diagnostics=${
          diagnostics.length ? JSON.stringify(diagnostics) : 'none'
        } errors=${errors.length ? errors.join(' | ') : 'none'} frame=${file}`,
      );
      if (!wrongDone || !stormDone) throw new Error(`Magic Defense QC ${renderer.name} ${size.name}: missing actions`);
      if (errors.length) throw new Error(`Magic Defense QC ${renderer.name} ${size.name}: ${errors.join(' | ')}`);
      if (diagnostics.length) throw new Error(`Magic Defense QC ${renderer.name} ${size.name}: ${JSON.stringify(diagnostics)}`);
    } finally {
      await page.close();
    }
  }
}

await browser.close();
await server.close();
