import { createServer } from 'vite';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/* Frames after the last source change, one page at a time, with explicit cleanup. */
const RUN = 'measure/runs/game_magic_defense_rebuild_20261029';
const OUT = `${RUN}/views`;
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
  optimizeDeps: { include: ['phaser'] },
  cacheDir: `${RUN}/.green-r24-final-frames-${process.pid}`,
});
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle-gl', '--enable-unsafe-swiftshader'] });
const base = server.resolvedUrls.local[0];
const story = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8'));
const crowded = {
  ...story,
  vocabulary: story.vocabulary.map((w) => ({
    ...w,
    translation: `${w.translation}/${w.translation}/${w.translation}`,
  })),
};

async function seed(page) {
  await page.addInitScript(() => {
    let first = true;
    const old = Crypto.prototype.getRandomValues;
    Crypto.prototype.getRandomValues = function (a) {
      if (first && a instanceof Uint32Array && a.length === 1) {
        first = false;
        a[0] = 14;
        return a;
      }
      return old.call(this, a);
    };
  });
}
async function mount(page, renderer) {
  await page.route('**/stories/pip-and-the-red-car/story.json', (r) => r.fulfill({ json: crowded }));
  await page.goto(`${base}?qc=1&renderer=${renderer}&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90000 });
  await page.locator('[data-helper]').uncheck();
  await page.click('[data-story="pip-and-the-red-car"]');
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
}
async function scale150(page) {
  await page.evaluate(() => {
    const s = document.createElement('style');
    s.textContent =
      '.md-rail-item, .md-rail-item b, .md-meaning { font-size: 27px !important; }' +
      ' .md-tag b { font-size: 27px !important; }' +
      ' .md-tag small { font-size: 16.5px !important; }';
    document.head.append(s);
  });
  await page.waitForTimeout(700);
}
async function settle2d(page, w, h) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForFunction(
    ([wantW, wantH]) => {
      const hook = window.__apk3dView2d;
      if (!hook || hook.busy()) return false;
      const st = hook.state();
      return (
        window.innerWidth === wantW &&
        window.innerHeight === wantH &&
        st.phase === 'playing' &&
        st.missiles.length > 0 &&
        document.querySelectorAll('.md-badge').length === st.missiles.length
      );
    },
    [w, h],
    { timeout: 30000 },
  );
  await page.waitForTimeout(700);
}
async function settle3d(page, w, h) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForFunction(
    ([wantW, wantH]) => {
      const g = window.__apk3dGame;
      const st = g?.sim?.state;
      return (
        window.innerWidth === wantW &&
        window.innerHeight === wantH &&
        !!st &&
        !!document.querySelector('.card.on [data-choice]')
      );
    },
    [w, h],
    { timeout: 30000 },
  );
  await page.waitForTimeout(700);
}
async function cast2dToLongest(page) {
  for (let i = 0; i < 12; i += 1) {
    const prompt = await page.evaluate(() => {
      const s = window.__apk3dView2d.state();
      return s.missiles.find((m) => m.id === s.activeMissileId)?.prompt ?? s.round?.prompt ?? '';
    });
    if (prompt.includes('การทำงานเป็นทีม')) return true;
    const moved = await page.evaluate(() => {
      const h = window.__apk3dView2d;
      return h && !h.busy() ? h.auto() : false;
    });
    if (!moved) break;
    await page.waitForTimeout(1200);
  }
  return false;
}

const pages = [];
try {
  // 2D: crowded longest prompt at 320x568@150, rotate to 844x390, then 1280x720, then cover.
  const p2 = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true });
  pages.push(p2);
  p2.on('pageerror', (e) => console.log('PAGEERROR 2D', String(e).slice(0, 200)));
  await seed(p2);
  await mount(p2, 'phaser');
  await scale150(p2);
  await settle2d(p2, 320, 568);
  console.log('LONGEST', await cast2dToLongest(p2));
  await settle2d(p2, 320, 568);
  await p2.screenshot({ path: `${OUT}/green-r24-final-2d-320x568-150.png` });
  console.log(
    'FRAME 2D 320x568@150',
    JSON.stringify(
      await p2.evaluate(() => {
        const c = document.querySelector('.game-layer canvas');
        return {
          viewport: [innerWidth, innerHeight],
          canvas: c ? [c.getBoundingClientRect().left, c.getBoundingClientRect().width] : null,
          rendering: c ? [c.width, c.height] : null,
        };
      }),
    ),
  );
  await settle2d(p2, 844, 390);
  await p2.screenshot({ path: `${OUT}/green-r24-final-2d-844x390-rotated.png` });
  console.log(
    'FRAME 2D 844x390 rotated',
    JSON.stringify(
      await p2.evaluate(() => {
        const c = document.querySelector('.game-layer canvas');
        return {
          viewport: [innerWidth, innerHeight],
          canvas: c ? [c.getBoundingClientRect().left, c.getBoundingClientRect().width] : null,
          rendering: c ? [c.width, c.height] : null,
        };
      }),
    ),
  );
  await settle2d(p2, 1280, 720);
  await p2.screenshot({ path: `${OUT}/green-r24-final-2d-1280x720.png` });
  console.log('FRAME 2D 1280x720', JSON.stringify(await p2.evaluate(() => [innerWidth, innerHeight])));
  await p2.setViewportSize({ width: 568, height: 320 });
  await p2.waitForTimeout(900);
  await p2.screenshot({ path: `${OUT}/green-r24-final-cover-568x320-2d.png` });
  console.log(
    'FRAME COVER 568x320 2D',
    JSON.stringify(
      await p2.evaluate(() => {
        const c = document.querySelector('.apk3d-turn');
        return { shown: !!c && getComputedStyle(c).display !== 'none' };
      }),
    ),
  );

  // 3D: 320x568@150 and 844x390.
  const p3 = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true });
  pages.push(p3);
  p3.on('pageerror', (e) => console.log('PAGEERROR 3D', String(e).slice(0, 200)));
  await seed(p3);
  await mount(p3, 'three');
  await scale150(p3);
  await settle3d(p3, 320, 568);
  await p3.screenshot({ path: `${OUT}/green-r24-final-3d-320x568-150.png` });
  console.log('FRAME 3D 320x568@150', JSON.stringify(await p3.evaluate(() => [innerWidth, innerHeight])));
  await settle3d(p3, 844, 390);
  await p3.screenshot({ path: `${OUT}/green-r24-final-3d-844x390.png` });
  console.log('FRAME 3D 844x390', JSON.stringify(await p3.evaluate(() => [innerWidth, innerHeight])));
} finally {
  for (const page of pages) await page.close().catch(() => undefined);
  await browser.close();
  await server.close();
}
