import { chromium } from 'playwright';
import { createServer } from 'vite';

const OUT = 'measure/runs/game_magic_defense_rebuild_20261029/views';
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
});
let browser;

async function mount(page, base, game) {
  await page.goto(`${base}?qc=1&renderer=three&stories=fixtures`, { timeout: 90_000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90_000 });
  await page.click('[data-story="pip-and-the-red-car"]');
  await page.click(`[data-game="${game}"]`);
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  await page.waitForTimeout(1500);
}

const cover = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('.apk3d-turn');
    return {
      present: Boolean(el),
      shown: Boolean(el && getComputedStyle(el).display !== 'none'),
      role: el?.getAttribute('role') ?? null,
      hidden: el?.getAttribute('aria-hidden') ?? null,
      text: el?.textContent?.trim() ?? '',
    };
  });

try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
  const errors = [];

  const rune = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  rune.on('pageerror', (error) => errors.push(`rune-match: ${error.message}`));
  await mount(rune, base, 'rune-match');
  const runeSamples = [];
  for (const height of [500, 501, 320]) {
    await rune.setViewportSize({ width: 844, height });
    await rune.waitForTimeout(500);
    runeSamples.push({ height, ...(await cover(rune)) });
  }
  console.log('RUNE_MATCH', JSON.stringify(runeSamples));
  if (!runeSamples[0].shown || runeSamples[1].shown || !runeSamples[2].shown)
    throw new Error('Rune Match legacy 500px cover threshold changed');
  if (runeSamples[0].role !== null || runeSamples[0].hidden !== 'true')
    throw new Error('Rune Match legacy cover markup changed');
  await rune.screenshot({ path: `${OUT}/green-r19-compat-rune-match.png` });
  await rune.close();

  const monster = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  monster.on('pageerror', (error) => errors.push(`monster-encounters: ${error.message}`));
  await mount(monster, base, 'monster-encounters');
  await monster.setViewportSize({ width: 568, height: 320 });
  await monster.waitForTimeout(500);
  const monsterCover = await cover(monster);
  console.log('MONSTER_ENCOUNTERS', JSON.stringify(monsterCover));
  if (monsterCover.shown) throw new Error('Landscape Monster Encounters gained a turn cover');
  await monster.screenshot({ path: `${OUT}/green-r19-compat-monster-encounters.png` });
  await monster.close();

  console.log('PAGE_ERRORS', JSON.stringify(errors));
  if (errors.length > 0) throw new Error(errors.join('\n'));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
  console.log('CLOSED');
}
