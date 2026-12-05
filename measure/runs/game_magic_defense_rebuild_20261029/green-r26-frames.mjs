import { createServer } from 'vite';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/* Final 2D frames after the last source change. One page is live at a time. */
const RUN = 'measure/runs/game_magic_defense_rebuild_20261029';
const OUT = `${RUN}/views`;
const LONGEST = 'การทำงานเป็นทีม';
const CARD_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/view2d/card2d.ts')}`;
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
  optimizeDeps: { include: ['phaser'] },
  cacheDir: `${RUN}/.green-r26-frames-${process.pid}`,
});
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle-gl', '--enable-unsafe-swiftshader'] });
const base = server.resolvedUrls.local[0];
const story = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8'));
const crowded = {
  ...story,
  vocabulary: story.vocabulary.map((word) => ({
    ...word,
    translation: `${word.translation}/${word.translation}/${word.translation}`,
  })),
};
let page;

async function seed(target) {
  await target.addInitScript(() => {
    const original = Crypto.prototype.getRandomValues;
    let used = false;
    Crypto.prototype.getRandomValues = function (array) {
      if (!used && array instanceof Uint32Array && array.length === 1) {
        used = true;
        array[0] = 14;
        return array;
      }
      return original.call(this, array);
    };
  });
}

async function captureCard(target) {
  await target.evaluate((cardUrl) => import(cardUrl).then((module) => {
    const prototype = module.Card2D.prototype;
    if (!prototype.__greenR26FramePatched) {
      prototype.__greenR26FramePatched = true;
      const original = prototype.choose;
      prototype.choose = function (...args) {
        window.__greenR26Card = this;
        return original.apply(this, args);
      };
    }
  }), CARD_URL);
}

async function mount(target) {
  await target.route('**/stories/pip-and-the-red-car/story.json', (route) => route.fulfill({ json: crowded }));
  await target.goto(`${base}?qc=1&renderer=phaser&stories=fixtures`);
  await target.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90000 });
  await captureCard(target);
  await target.locator('[data-helper]').uncheck();
  await target.click('[data-story="pip-and-the-red-car"]');
  await target.click('[data-game="magic-defense"]');
  await target.click('[data-read]');
  await target.waitForSelector('.reader.on .para');
  await target.click('[data-next]');
  await target.click('.briefing-screen.on [data-start]');
}

async function settled(target, width, height) {
  await target.setViewportSize({ width, height });
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const ok = await target.evaluate(([w, h]) => {
      const hook = window.__apk3dView2d;
      if (!hook || hook.busy()) return false;
      const state = hook.state();
      return window.innerWidth === w && window.innerHeight === h && state.phase === 'playing' &&
        state.missiles.length > 0 && document.querySelectorAll('.md-rail-item').length === state.missiles.length &&
        document.querySelectorAll('.md-badge').length === state.missiles.length &&
        !!document.querySelector('.apk2d-answer:not(:disabled)');
    }, [width, height]).catch(() => false);
    if (ok) {
      await target.waitForTimeout(700);
      return true;
    }
    await target.waitForTimeout(250);
  }
  return false;
}

async function textScale(target, percent) {
  await target.evaluate((scale) => {
    document.getElementById('green-r26-font')?.remove();
    if (scale === 100) return;
    const style = document.createElement('style');
    style.id = 'green-r26-font';
    style.textContent = `.md-rail-item, .md-rail-item b, .md-meaning { font-size: ${18 * scale / 100}px !important; }`;
    document.head.append(style);
  }, percent);
  await target.waitForTimeout(700);
}

async function longestActive(target) {
  for (let cast = 0; cast < 12; cast += 1) {
    const round = await target.evaluate(() => {
      const hook = window.__apk3dView2d;
      const state = hook?.state();
      if (!hook || hook.busy() || state?.phase !== 'playing' || !state.round) return null;
      return {
        wordId: state.round.wordId,
        prompt: state.round.prompt,
        correct: state.round.choices.find((choice) => choice.wordId === state.round.wordId && !choice.blocked)?.index,
      };
    });
    if (!round) return false;
    if (round.prompt.includes(LONGEST)) return true;
    if (round.correct === undefined) return false;
    await target.locator(`.apk2d-answer[data-id="${round.correct}"]`).click({ timeout: 10000 });
    await target.waitForFunction((previous) => {
      const hook = window.__apk3dView2d;
      return hook && !hook.busy() && hook.state().round?.wordId !== previous;
    }, round.wordId, { timeout: 30000 });
  }
  return false;
}

async function frame(target, label, file, width, height) {
  if (!(await settled(target, width, height))) throw new Error(`${label}: settled frame not reached`);
  await target.screenshot({ path: `${OUT}/${file}` });
  const geometry = await target.evaluate(() => {
    const card = window.__greenR26Card;
    const game = card?.scene?.game;
    const canvas = game?.canvas;
    const rect = canvas?.getBoundingClientRect();
    const rendering = game?.scale ? { width: game.scale.width, height: game.scale.height } : null;
    const drift = rect && rendering?.height ? Math.abs(rect.width / rect.height - rendering.width / rendering.height) /
      (rendering.width / rendering.height) : null;
    return {
      viewport: [innerWidth, innerHeight],
      canvas: rect ? [rect.left, rect.top, rect.width, rect.height] : null,
      rendering,
      aspectDrift: drift,
      railItems: document.querySelectorAll('.md-rail-item').length,
      badges: document.querySelectorAll('.md-badge').length,
      nativeAnswers: document.querySelectorAll('.apk2d-answer').length,
      coverShown: !!document.querySelector('.apk3d-turn') && getComputedStyle(document.querySelector('.apk3d-turn')).display !== 'none',
    };
  });
  console.log('FRAME', label, JSON.stringify(geometry));
}

try {
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.on('pageerror', (error) => console.log('PAGEERROR', String(error).slice(0, 300)));
  await seed(page);
  await mount(page);
  if (!(await settled(page, 390, 844))) throw new Error('opening 2D round did not settle');
  if (!(await longestActive(page))) throw new Error('crowded longest prompt did not become active');
  await frame(page, '2D 390x844 portrait crowded longest', 'green-r26-2d-390x844.png', 390, 844);
  await frame(page, '2D 320x568 after resize from 390x844', 'green-r26-2d-320x568-resized.png', 320, 568);
  for (const [w, h, file] of [[844, 390, 'green-r26-2d-844x390-cover.png'], [932, 430, 'green-r26-2d-932x430-cover.png']]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/${file}` });
    console.log('FRAME 2D cover', w, h, JSON.stringify(await page.evaluate(() => ({
      viewport: [innerWidth, innerHeight],
      coverShown: !!document.querySelector('.apk3d-turn') && getComputedStyle(document.querySelector('.apk3d-turn')).display !== 'none',
      enabledAnswers: document.querySelectorAll('.apk2d-answer:not(:disabled)').length,
    }))));
  }
  await frame(page, '2D 1024x768 after cover', 'green-r26-2d-1024x768.png', 1024, 768);
  await frame(page, '2D 1280x720', 'green-r26-2d-1280x720.png', 1280, 720);
  await page.evaluate(() => window.__apk3d?.go?.({ name: 'select' })).catch(() => undefined);
  await page.waitForTimeout(500);
} finally {
  await page?.close().catch(() => undefined);
  await browser.close();
  await server.close();
}
