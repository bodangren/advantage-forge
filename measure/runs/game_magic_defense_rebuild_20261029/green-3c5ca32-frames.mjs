import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const OUT = 'measure/runs/game_magic_defense_rebuild_20261029/views';
const STORY_ID = 'pip-and-the-red-car';
const STAGE_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/stage/stage.ts')}`;
const THREE_URL = `/@fs${resolve(process.cwd(), 'node_modules/three/build/three.module.js')}`;
const SCENE_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view/scene.ts')}`;
const SCENE2D_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view2d/scene2d.ts')}`;
const errors = [];

const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
});
let browser;

function seedPage(page) {
  return page.addInitScript(() => {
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

function repeatedStory() {
  const base = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8'));
  return {
    ...base,
    vocabulary: base.vocabulary.map((word) => ({
      ...word,
      translation: `${word.translation}/${word.translation}/${word.translation}`,
    })),
  };
}

async function captureStages(page) {
  await page.evaluate(
    async ({ stageUrl, scene2dUrl }) => {
      const stageModule = await import(stageUrl);
      const proto = stageModule.Stage3D.prototype;
      if (!proto.__green3cPatched) {
        proto.__green3cPatched = true;
        const original = proto.screenOfPoint;
        proto.screenOfPoint = function (point) {
          window.__green3cStage = this;
          return original.call(this, point);
        };
      }
      const scene2dModule = await import(scene2dUrl);
      const proto2d = scene2dModule.MissileStage2D.prototype;
      if (!proto2d.__green3cPatched) {
        proto2d.__green3cPatched = true;
        const original = proto2d.missilePoint;
        proto2d.missilePoint = function (id) {
          window.__green3cStage2d = this;
          return original.call(this, id);
        };
      }
    },
    { stageUrl: STAGE_URL, scene2dUrl: SCENE2D_URL },
  );
}

async function mount(page, base, renderer, crowded) {
  if (crowded) {
    await page.route('**/stories/pip-and-the-red-car/story.json', (route) =>
      route.fulfill({ json: repeatedStory() }),
    );
  }
  await page.goto(`${base}?qc=1&renderer=${renderer}&stories=fixtures`, { timeout: 90_000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90_000 });
  await captureStages(page);
  await page.locator('[data-helper]').uncheck();
  await page.click(`[data-story="${STORY_ID}"]`);
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  if (renderer === 'three') {
    await page.waitForSelector('.card.on [data-choice]', { timeout: 90_000 });
    await page.waitForFunction(() => {
      const card = document.querySelector('.card.on');
      return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
    });
  } else await page.waitForSelector('.apk2d-answer:not(:disabled)', { timeout: 120_000 });
}

async function textScale(page, percent) {
  await page.evaluate((scale) => {
    document.getElementById('green-3c5ca32-font')?.remove();
    const style = document.createElement('style');
    style.id = 'green-3c5ca32-font';
    style.textContent = `.md-rail-item,.md-rail-item b,.md-rail-item .md-meaning{font-size:${(18 * scale) / 100}px!important}`;
    document.head.append(style);
  }, percent);
  await page.waitForTimeout(800);
}

async function play3D(page, count) {
  for (let step = 0; step < count; step += 1) {
    const correct = await page.evaluate(() => {
      const state = window.__apk3dGame.sim.state;
      const term = state.targets.find((target) => target.id === state.round.wordId)?.term;
      return state.round.choices.find((choice) => !choice.blocked && choice.term === term)?.index;
    });
    if (correct === undefined) break;
    const before = await page.locator('.card.on .prompt').textContent();
    await page.click(`.card.on [data-choice="${correct}"]`);
    await page.waitForFunction(
      (previous) => {
        const prompt = document.querySelector('.card.on .prompt');
        return (
          prompt &&
          prompt.textContent !== previous &&
          !document.querySelector('.card.on .picked') &&
          document.querySelector('.card.on [data-choice]:not([disabled])')
        );
      },
      before,
      { timeout: 60_000 },
    );
  }
}

async function facts(page, renderer) {
  return page.evaluate(
    async ({ renderer, threeUrl, sceneUrl }) => {
      const box = (rect) => ({
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      });
      const rail = document.querySelector('.md-rail');
      const topHud = document.querySelector(renderer === 'three' ? '.md-status' : '.md2d-controls');
      const bottom = document.querySelector(renderer === 'three' ? '.card.on' : '.apk2d-answer');
      const railBox = rail ? box(rail.getBoundingClientRect()) : null;
      const topBox = topHud ? box(topHud.getBoundingClientRect()) : null;
      const bottomBox = bottom ? box(bottom.getBoundingClientRect()) : null;
      const badges = [...document.querySelectorAll('.md-badge')].map((element) => ({
        marker: element.getAttribute('data-marker'),
        missile: element.getAttribute('data-missile'),
        box: box(element.getBoundingClientRect()),
      }));
      const items = [...document.querySelectorAll('.md-rail-item')].map((element) => ({
        marker: element.getAttribute('data-marker'),
        missile: element.getAttribute('data-missile'),
        active: element.getAttribute('data-active') === 'true',
        font: Number.parseFloat(getComputedStyle(element.querySelector('.md-meaning')).fontSize),
      }));
      const mages = [];
      const missiles = [];
      if (renderer === 'three' && window.__green3cStage) {
        const stage = window.__green3cStage;
        const three = await import(threeUrl);
        const scene = await import(sceneUrl);
        const canvas = document.querySelector('canvas').getBoundingClientRect();
        for (const actor of stage.actors) {
          if (actor.kind !== 'skeleton-mage') continue;
          const bounds = new three.Box3().setFromObject(actor.root, true);
          const xs = [];
          const ys = [];
          for (const x of [bounds.min.x, bounds.max.x])
            for (const y of [bounds.min.y, bounds.max.y])
              for (const z of [bounds.min.z, bounds.max.z]) {
                const point = stage.screenOfPoint(new three.Vector3(x, y, z));
                xs.push(point.x + canvas.left);
                ys.push(point.y + canvas.top);
              }
          mages.push({
            left: Math.min(...xs),
            top: Math.min(...ys),
            right: Math.max(...xs),
            bottom: Math.max(...ys),
          });
        }
        const places = scene.placesOf(window.__apk3dGame.sim.state.castles.length);
        for (const missile of window.__apk3dGame.sim.state.missiles) {
          const place = places.castles[missile.castle];
          const point = stage.screenOfPoint(
            new three.Vector3(place[0], scene.SCENE_LAYOUT.missileHeight + 0.55, place[2]),
          );
          missiles.push({ id: missile.id, x: point.x + canvas.left, y: point.y + canvas.top });
        }
      }
      if (renderer === 'phaser' && window.__green3cStage2d) {
        const stage = window.__green3cStage2d;
        const canvas = document.querySelector('canvas').getBoundingClientRect();
        const hook = window.__apk3dView2d;
        const size = hook.size();
        const sx = canvas.width / size.width;
        const sy = canvas.height / size.height;
        for (const rect of stage.mageRects())
          mages.push({
            left: canvas.left + rect.x * sx,
            top: canvas.top + rect.y * sy,
            right: canvas.left + (rect.x + rect.width) * sx,
            bottom: canvas.top + (rect.y + rect.height) * sy,
          });
        for (const missile of hook.state().missiles) {
          const point = stage.missilePoint(missile.enemyId);
          missiles.push({ id: missile.id, x: canvas.left + point.x * sx, y: canvas.top + point.y * sy });
        }
      }
      const freeHeight = topBox && bottomBox ? bottomBox.top - topBox.bottom : 0;
      const sceneHeight = railBox && topBox ? railBox.top - topBox.bottom : 0;
      const cover = document.querySelector('.apk3d-turn');
      return {
        rail: railBox,
        sceneShare: freeHeight > 0 ? sceneHeight / freeHeight : 0,
        mageHeights: mages.map((rect) => rect.bottom - rect.top),
        badges,
        items,
        missiles,
        cover: cover ? getComputedStyle(cover).display !== 'none' : false,
      };
    },
    { renderer, threeUrl: THREE_URL, sceneUrl: SCENE_URL },
  );
}

async function shot(page, renderer, name) {
  const sample = await facts(page, renderer);
  console.log(`FRAME ${name} ${JSON.stringify(sample)}`);
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });

  const crowded3d = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true });
  crowded3d.on('pageerror', (error) => errors.push(`crowded3d ${error.message}`));
  await seedPage(crowded3d);
  await mount(crowded3d, base, 'three', true);
  await textScale(crowded3d, 150);
  await crowded3d.waitForTimeout(1200);
  await shot(crowded3d, 'three', 'green-3c5ca32-3d-320x568-150-crowded');
  await crowded3d.setViewportSize({ width: 360, height: 640 });
  await crowded3d.waitForTimeout(1200);
  await shot(crowded3d, 'three', 'green-3c5ca32-3d-360x640-150-crowded');
  await crowded3d.close();

  const crowded2d = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true });
  crowded2d.on('pageerror', (error) => errors.push(`crowded2d ${error.message}`));
  await seedPage(crowded2d);
  await mount(crowded2d, base, 'phaser', true);
  await textScale(crowded2d, 150);
  await crowded2d.waitForTimeout(1200);
  await shot(crowded2d, 'phaser', 'green-3c5ca32-2d-320x568-150-crowded');
  await crowded2d.close();

  const standard = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  standard.on('pageerror', (error) => errors.push(`standard ${error.message}`));
  await seedPage(standard);
  await mount(standard, base, 'three', false);
  await play3D(standard, 8);
  await standard.waitForTimeout(1200);
  await shot(standard, 'three', 'green-3c5ca32-3d-390x844');
  await standard.setViewportSize({ width: 844, height: 390 });
  await standard.waitForTimeout(1200);
  await shot(standard, 'three', 'green-3c5ca32-3d-844x390');
  await textScale(standard, 100);
  await standard.setViewportSize({ width: 568, height: 320 });
  await standard.waitForFunction(() => {
    const cover = document.querySelector('.apk3d-turn');
    return cover && getComputedStyle(cover).display !== 'none';
  });
  await standard.waitForTimeout(800);
  await shot(standard, 'three', 'green-3c5ca32-3d-568x320-cover');
  await standard.close();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
  console.log(`CLOSED errors=${JSON.stringify(errors)}`);
  if (errors.length > 0) process.exitCode = 1;
}
