/**
 * Live r12 isolation probe: after the Magic Defense cartridge loads its stylesheet, the scroll-clip
 * rule reaches the Magic Defense layer only. A foreign 3D layer keeps the shared overflow.
 *
 *   HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node measure/runs/game_magic_defense_rebuild_20261029/probe-isolation-r12.mjs'
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const port = 5950 + Math.floor(Math.random() * 40);
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port, strictPort: false, hmr: false, watch: null },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const errors = [];

/** The live layer, a probe layer without the marker, and the rules that name the layer class. */
const layerFacts = () => {
  const probe = (className) => {
    const el = document.createElement('div');
    el.className = className;
    document.body.append(el);
    const overflow = getComputedStyle(el).overflow;
    el.remove();
    return overflow;
  };
  const layer = document.querySelector('.apk3d-layer');
  const rules = [];
  for (const sheet of document.styleSheets) {
    let list;
    try {
      list = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of list) {
      const text = rule.selectorText ?? '';
      if (text.includes('apk3d-layer') && rule.style?.overflow) rules.push(`${text} { overflow: ${rule.style.overflow} }`);
    }
  }
  return {
    liveLayerClass: layer?.className ?? null,
    liveLayerOverflow: layer ? getComputedStyle(layer).overflow : null,
    liveLayerHasMarker: layer?.classList.contains('md-game') ?? null,
    probeForeignOverflow: probe('apk3d-layer'),
    probeMarkedOverflow: probe('apk3d-layer md-game'),
    rules,
  };
};

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: true });
  page.on('pageerror', (error) => errors.push(String(error)));
  try {
    await page.goto(`${url}?qc=1&renderer=three&stories=fixtures`, { timeout: 180000 });
    await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000, polling: 500 });
    const games = await page.evaluate(() => [...document.querySelectorAll('[data-game]')].map((el) => el.dataset.game));
    console.log(`GAMES ${JSON.stringify(games)}`);
    const other = games.find((id) => id && id !== 'magic-defense');
    await page.click('[data-story="pip-and-the-red-car"]');
    await page.click('[data-game="magic-defense"]');
    await page.click('[data-read]');
    await page.waitForSelector('.reader.on .para');
    await page.click('[data-next]');
    await page.waitForSelector('.briefing-screen.on [data-start]');
    await page.click('[data-start]');
    await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()), undefined, { timeout: 180000 });
    await page.waitForTimeout(1500);
    console.log(`ISO_MAGIC ${JSON.stringify(await page.evaluate(layerFacts))}`);

    // The Magic Defense stylesheet stays in the document. Another 3D game mounts in the same page.
    if (other) {
      await page.evaluate(
        async ([game, story]) => {
          await window.__apk3d.go({ name: 'play', game, story });
        },
        [other, 'pip-and-the-red-car'],
      );
      await page.waitForSelector('.briefing-screen.on [data-start]', { timeout: 180000 });
      await page.click('[data-start]');
      await page.waitForTimeout(3000);
      const facts = await page.evaluate(layerFacts);
      console.log(`ISO_OTHER ${other} ${JSON.stringify(facts)}`);
    }
  } finally {
    await page.close();
  }
  console.log(`PAGE_ERRORS ${JSON.stringify(errors)}`);
} finally {
  await browser.close();
  await server.close();
}
