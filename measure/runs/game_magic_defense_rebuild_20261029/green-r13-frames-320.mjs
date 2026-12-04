import { chromium } from 'playwright';
import { createServer } from 'vite';
const out = 'measure/runs/game_magic_defense_rebuild_20261029/views';
const server = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
  for (const renderer of ['three', 'phaser']) {
    const page = await browser.newPage({ viewport: { width: 320, height: 480 }, hasTouch: true });
    await page.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=${renderer}&stories=fixtures`);
    await page.waitForFunction('window.__apk3dReady === true');
    await page.locator('[data-helper]').uncheck();
    await page.click('[data-story="pip-and-the-red-car"]');
    await page.click('[data-game="magic-defense"]');
    await page.click('[data-read]');
    await page.waitForSelector('.reader.on .para');
    await page.click('[data-next]');
    await page.click('.briefing-screen.on [data-start]');
    if (renderer === 'three') {
      await page.waitForSelector('.card.on [data-choice]');
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${out}/green-r13-320x480-3d-before-tab.png` });
      await page.locator('.md-status [data-story]').focus();
      await page.keyboard.press('Tab');
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${out}/green-r13-320x480-3d-after-tab.png` });
    } else {
      await page.waitForTimeout(4000);
      await page.screenshot({ path: `${out}/green-r13-320x480-2d.png` });
    }
    console.log(renderer, 'docScrollWidth', await page.evaluate(() => document.documentElement.scrollWidth));
    await page.close();
  }
} finally { await browser?.close(); await server.close(); }
