/**
 * Live r11 scroll probe: does the Magic Defense page overflow horizontally at desktop, and what
 * moves the scroll?
 *
 *   HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node measure/runs/game_magic_defense_rebuild_20261029/probe-scroll-r11.mjs'
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const port = 5600 + Math.floor(Math.random() * 200);
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port, strictPort: false, hmr: false, watch: null },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });

/** The page width facts and the elements that stick out of the viewport. */
const widths = () => {
  const de = document.documentElement;
  const wide = [];
  for (const el of document.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right > de.clientWidth + 1 || r.left < -1) {
      wide.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className || '').toString().slice(0, 60),
        left: Math.round(r.left),
        right: Math.round(r.right),
        w: Math.round(r.width),
      });
    }
  }
  wide.sort((a, b) => b.w - a.w);
  return {
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    docScrollWidth: de.scrollWidth,
    docClientWidth: de.clientWidth,
    bodyScrollWidth: document.body.scrollWidth,
    bodyClientWidth: document.body.clientWidth,
    innerWidth: window.innerWidth,
    wide: wide.slice(0, 8),
  };
};

try {
  for (const [renderer, size] of [
    ['three', { width: 1280, height: 720 }],
    ['three', { width: 390, height: 844 }],
    ['phaser', { width: 1280, height: 720 }],
  ]) {
    const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, hasTouch: true });
    try {
      await page.goto(`${url}?qc=1&renderer=${renderer}&stories=fixtures`, { timeout: 180000 });
      await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000, polling: 500 });
      const atStart = await page.evaluate(widths);
      await page.click('[data-story="pip-and-the-red-car"]');
      await page.click('[data-game="magic-defense"]');
      await page.click('[data-read]');
      await page.waitForSelector('.reader.on .para');
      const afterRead = await page.evaluate(widths);
      await page.click('[data-next]');
      await page.waitForSelector('.briefing-screen.on [data-start]');
      const afterNext = await page.evaluate(widths);
      await page.click('[data-start]');
      await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()), undefined, { timeout: 180000 });
      await page.waitForTimeout(1200);
      const inGame = await page.evaluate(widths);
      const scrolled = await page.evaluate(() => {
        window.scrollTo(0, 0);
        return window.scrollX;
      });
      const afterReset = await page.evaluate(widths);
      console.log(`SCROLL ${renderer} ${size.width}x${size.height}`);
      console.log(`  atStart ${JSON.stringify(atStart)}`);
      console.log(`  afterRead ${JSON.stringify(afterRead)}`);
      console.log(`  afterNext ${JSON.stringify(afterNext)}`);
      console.log(`  inGame ${JSON.stringify(inGame)}`);
      console.log(`  scrollTo(0,0) -> ${scrolled}`);
      console.log(`  afterReset ${JSON.stringify(afterReset)}`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
