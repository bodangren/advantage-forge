/**
 * Live r11 HUD trace: the HUD root rectangle and the answer card rectangle every 200 ms during
 * the play-through at 1280x720, with the scroll facts.
 *
 *   HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node measure/runs/game_magic_defense_rebuild_20261029/probe-hud-trace-r11.mjs'
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const port = 5800 + Math.floor(Math.random() * 200);
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port, strictPort: false, hmr: false, watch: null },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const THAI = 'การทำงานเป็นทีม';

const trace = () => {
  const de = document.documentElement;
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [Math.round(r.left), Math.round(r.right)];
  };
  const card = document.querySelector('.card');
  const hud = document.querySelector('.apk3d-hud');
  const app = document.querySelector('#app') ?? document.querySelector('.app');
  const gameLayer = document.querySelector('.game-layer');
  const place = document.querySelector('.md-status .place');
  const tag = document.querySelector('.md-tag');
  return {
    t: Math.round(performance.now()),
    scrollX: window.scrollX,
    appScrollLeft: document.querySelector('.app')?.scrollLeft ?? null,
    gameLayerScrollLeft: document.querySelector('.game-layer')?.scrollLeft ?? null,
    docScrollLeft: document.documentElement.scrollLeft,
    docW: `${de.scrollWidth}/${de.clientWidth}`,
    bodyW: `${document.body.scrollWidth}/${document.body.clientWidth}`,
    app: box(app),
    gameLayer: box(gameLayer),
    hud: box(hud),
    hudComputed: hud ? { left: getComputedStyle(hud).left, right: getComputedStyle(hud).right, width: getComputedStyle(hud).width, position: getComputedStyle(hud).position } : null,
    gameLayerComputed: gameLayer ? { left: getComputedStyle(gameLayer).left, right: getComputedStyle(gameLayer).right, width: getComputedStyle(gameLayer).width, position: getComputedStyle(gameLayer).position, overflow: getComputedStyle(gameLayer).overflow } : null,
    place: box(place),
    tag: box(tag),
    card: box(card),
    cardOn: card?.classList.contains('on') ?? null,
    cardTransform: card ? getComputedStyle(card).transform : null,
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
    const rows = [];
    const timer = setInterval(async () => {
      try {
        rows.push(await page.evaluate(trace));
      } catch {
        // The page is busy; the next tick records the state.
      }
    }, 50);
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
    await page.waitForTimeout(3000);
    clearInterval(timer);
    for (const row of rows) console.log(`TRACE ${JSON.stringify(row)}`);
  } finally {
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
