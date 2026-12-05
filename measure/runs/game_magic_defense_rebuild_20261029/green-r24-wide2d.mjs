import { createServer } from 'vite';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
  cacheDir: `measure/runs/game_magic_defense_rebuild_20261029/.green-r24-wide2d-${process.pid}`,
});
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle-gl', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300)));
await page.addInitScript(() => {
  let first = true;
  const old = Crypto.prototype.getRandomValues;
  Crypto.prototype.getRandomValues = function (a) {
    if (first && a instanceof Uint32Array && a.length === 1) { first = false; a[0] = 14; return a; }
    return old.call(this, a);
  };
});
const base = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8'));
await page.route('**/stories/pip-and-the-red-car/story.json', (route) =>
  route.fulfill({ json: { ...base, vocabulary: base.vocabulary.map((w) => ({ ...w, translation: `${w.translation}/${w.translation}/${w.translation}` })) } }),
);
await page.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=phaser&stories=fixtures`);
await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90000 });
await page.evaluate(`(async () => {
  const mod = await import('/@fs' + ${JSON.stringify(resolve(process.cwd(), 'src/apk3d/view2d/card2d.ts'))});
  const proto = mod.Card2D.prototype;
  if (!proto.__probePatched) { proto.__probePatched = true; const orig = proto.begin;
    proto.begin = function (...a) { window.__probeCard = this; return orig.apply(this, a); }; }
  return true;
})()`);
await page.locator('[data-helper]').uncheck();
await page.click('[data-story="pip-and-the-red-car"]');
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.click('.briefing-screen.on [data-start]');
await page.waitForSelector('.apk2d-answer:not(:disabled)', { timeout: 120000 });

async function cast() {
  const moved = await page.evaluate(() => {
    const hook = window.__apk3dView2d;
    return hook ? hook.auto() : false;
  });
  await page.waitForTimeout(1200);
  return moved;
}
for (let i = 0; i < 12; i += 1) {
  const prompt = await page.evaluate(() => {
    const s = window.__apk3dView2d.state();
    const m = s.missiles.find((x) => x.id === s.activeMissileId);
    return m?.prompt || s.round?.prompt || '';
  });
  if (prompt.includes('การทำงานเป็นทีม')) break;
  if (!(await cast())) break;
}
await page.waitForTimeout(1200);

for (const [w, h] of [[844, 390], [1280, 720]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(1400);
  const out = await page.evaluate(() => {
    const b = (r) => ({ left: +r.left.toFixed(1), top: +r.top.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) });
    const rail = document.querySelector('.md-rail');
    const canvas = document.querySelector('canvas');
    const card2d = window.__probeCard;
    const hook = window.__apk3dView2d;
    const nominal = card2d && typeof card2d.area === 'function' ? card2d.area() : null;
    let cardBox = null;
    if (nominal && card2d && card2d.box && canvas && hook && typeof hook.size === 'function') {
      const cr = canvas.getBoundingClientRect(); const sz = hook.size();
      const sx = cr.width / Math.max(1, sz.width); const sy = cr.height / Math.max(1, sz.height);
      const rh = typeof card2d.y === 'number' ? card2d.y : nominal.height;
      const bx = card2d.box.x; const by = card2d.box.y;
      cardBox = { left: +(cr.left + bx * sx).toFixed(1), top: +(cr.top + by * sy).toFixed(1),
        right: +(cr.left + (bx + nominal.width) * sx).toFixed(1), bottom: +(cr.top + (by + rh) * sy).toFixed(1) };
    }
    const answers = [...document.querySelectorAll('.apk2d-answer')].filter(e => {
      const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0;
    }).map(e => b(e.getBoundingClientRect()));
    const controls = [...document.querySelectorAll('.md2d-controls')].filter(e => {
      const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0;
    }).map(e => b(e.getBoundingClientRect()));
    return {
      rail: rail ? b(rail.getBoundingClientRect()) : null,
      railStyle: rail ? { left: rail.style.left, top: rail.style.top, width: rail.style.width, height: rail.style.height, overflowX: getComputedStyle(rail).overflowX, overflowY: getComputedStyle(rail).overflowY } : null,
      canvas: canvas ? b(canvas.getBoundingClientRect()) : null,
      hookSize: hook ? hook.size() : null,
      nominal, cardBox, answers, controls,
      canvases: [...document.querySelectorAll('canvas')].map((c) => {
        const r = c.getBoundingClientRect();
        return { cls: c.className, id: c.id, w: +r.width.toFixed(1), h: +r.height.toFixed(1),
          parent: c.parentElement?.className ?? '' };
      }),
      cardSceneCanvas: (() => {
        const sc = card2d?.scene;
        const c = sc?.game?.canvas;
        if (!c) return null;
        const r = c.getBoundingClientRect();
        return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), cls: c.className,
          displayW: sc.scale?.displaySize?.width, scaleW: sc.scale?.width, scaleH: sc.scale?.height };
      })(),
    };
  });
  console.log('SAMPLE', w, h, 'phaser', JSON.stringify(out));
}
await page.close();
await browser.close();
await server.close();
