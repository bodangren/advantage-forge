/**
 * Live r11 HUD offset probe: what moved the HUD elements at 1280x720 during the play-through?
 *
 *   HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node measure/runs/game_magic_defense_rebuild_20261029/probe-hud-offset-r11.mjs'
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const port = 5700 + Math.floor(Math.random() * 200);
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port, strictPort: false, hmr: false, watch: null },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const THAI = 'การทำงานเป็นทีม';

const facts = () => {
  const de = document.documentElement;
  const body = document.body;
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), w: Math.round(r.width) };
  };
  const card = document.querySelector('.card');
  const app = document.querySelector('#app') ?? document.querySelector('.app');
  const screen = [...document.querySelectorAll('.screen')].find((s) => getComputedStyle(s).display !== 'none');
  const hud = document.querySelector('.apk3d-hud');
  const status = document.querySelector('.md-status');
  const place = document.querySelector('.md-status .place');
  const tag = document.querySelector('.md-tag');
  return {
    winScroll: { x: window.scrollX, y: window.scrollY },
    docScroll: { x: de.scrollLeft, y: de.scrollTop, scrollWidth: de.scrollWidth, clientWidth: de.clientWidth },
    bodyScroll: { x: body.scrollLeft, y: body.scrollTop, scrollWidth: body.scrollWidth, clientWidth: body.clientWidth },
    cardScroll: card ? { x: card.scrollLeft, y: card.scrollTop, scrollWidth: card.scrollWidth, clientWidth: card.clientWidth } : null,
    bodyOverflow: getComputedStyle(body).overflow,
    htmlOverflow: getComputedStyle(de).overflow,
    rects: {
      app: box(app),
      screen: box(screen),
      hud: box(hud),
      status: box(status),
      place: box(place),
      card: box(card),
      tag: box(tag),
    },
    transforms: {
      app: app ? getComputedStyle(app).transform : null,
      screen: screen ? getComputedStyle(screen).transform : null,
      hud: hud ? getComputedStyle(hud).transform : null,
      status: status ? getComputedStyle(status).transform : null,
      card: card ? getComputedStyle(card).transform : null,
    },
  };
};

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: true });
  try {
    await page.goto(`${url}?qc=1&renderer=three&stories=fixtures`, { timeout: 180000 });
    await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000, polling: 500 });
    await page.click('[data-story="pip-and-the-red-car"]');
    await page.click('[data-game="magic-defense"]');
    await page.click('[data-read]');
    await page.waitForSelector('.reader.on .para');
    await page.click('[data-next]');
    await page.waitForSelector('.briefing-screen.on [data-start]');
    await page.click('[data-start]');
    await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()), undefined, { timeout: 180000 });
    await page.waitForSelector('.md-tag', { timeout: 180000 });
    await page.waitForTimeout(1000);
    console.log(`BEFORE ${JSON.stringify(await page.evaluate(facts), null, 1)}`);
    await page.evaluate(
      async ([label, max]) => {
        const game = window.__apk3d.game();
        const has = () => [...document.querySelectorAll('.md-tag')].some((el) => el.textContent.includes(label));
        for (let i = 0; i < max && !has(); i++) {
          game.auto?.();
          await new Promise((r) => setTimeout(r, 140));
        }
      },
      [THAI, 260],
    );
    await page.waitForTimeout(1200);
    console.log(`AFTER ${JSON.stringify(await page.evaluate(facts), null, 1)}`);
    await page.evaluate(() => window.scrollTo(0, 0));
    console.log(`RESET ${JSON.stringify(await page.evaluate(facts), null, 1)}`);
    await page.screenshot({ path: 'measure/runs/game_magic_defense_rebuild_20261029/views/green-r11-3d-hud-offset-1280x720.png' });
  } finally {
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
