/** Live avatar-fallback probe for ADV-V1. Run through the heavy-run wrapper. */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const port = 5190 + Math.floor(Math.random() * 200);
const s = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port, strictPort: false, hmr: false, watch: null } });
await s.listen();
const url = s.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });

async function run(name, renderer, size, block) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (block) await page.route(block, (route) => route.abort());
  try {
    await page.goto(`${url}?qc=1&renderer=${renderer}`, { timeout: 180000 });
    await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000, polling: 500 });
    await page.click('[data-game="magic-defense"]');
    await page.click('[data-read]');
    await page.waitForSelector('.reader.on .para');
    await page.click('[data-next]');
    await page.waitForSelector('.briefing-screen.on [data-start]');
    await page.click('[data-start]');
    await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()), undefined, { timeout: 180000 });
    await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()?.state?.()?.round), undefined, { timeout: 180000, polling: 250 });
    await page.waitForTimeout(1200);
    const state = await page.evaluate(() => {
      const g = window.__apk3d.game();
      return { round: Boolean(g.state().round), castles: g.state().castles?.length, diagnostics: (window.__apk3d.diagnostics ?? []).map((d) => d.code) };
    });
    const file = `measure/runs/game_magic_defense_rebuild_20261029/views/green-r7-${name}.png`;
    await page.screenshot({ path: file });
    console.log(`${name} ${JSON.stringify(state)} errors=${errors.length ? errors.join(' | ') : 'none'} frame=${file}`);
  } finally {
    await page.close();
  }
}
try {
  await run('avatar-fallback-3d-390x844', 'three', { width: 390, height: 844 }, '**/packs/missile-defense/1.0.0/avatar-base.glb');
  await run('avatar-fallback-3d-1280x720', 'three', { width: 1280, height: 720 }, '**/packs/missile-defense/1.0.0/avatar-base.glb');
  await run('avatar-fallback-2d-390x844', 'phaser', { width: 390, height: 844 }, '**/sprites/avatar-base/*.png');
  await run('avatar-fallback-2d-1280x720', 'phaser', { width: 1280, height: 720 }, '**/sprites/avatar-base/*.png');
} finally {
  await browser.close();
  await s.close();
}
