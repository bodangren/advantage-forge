/**
 * Review A independent layout probe (audit-only, HEAD 45ad06a7).
 *
 * Own oracle, not the tests' oracle:
 * - the 3D card box is the rendered `.card.on` DOM box.
 * - the 2D paper box is read from the rendered canvas pixels (the paper fill),
 *   never from Card2D internals or the nominal area.
 * - every rail item is scrolled into the rail visible box with a plain
 *   `scrollTop` write (not scrollIntoView) and then measured.
 * - the scene share is (rail top - HUD bottom) / (card top - HUD bottom) from
 *   DOM boxes only.
 * Prints one JSON line per renderer and size.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const STORY_ID = 'pip-and-the-red-car';
const LONGEST = 'การทำงานเป็นทีม';
const STAGE_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/stage/stage.ts')}`;
const THREE_URL = `/@fs${resolve(process.cwd(), 'node_modules/three/build/three.module.js')}`;
const SCENE_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view/scene.ts')}`;
const SCENE2D_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view2d/scene2d.ts')}`;
const SIZES = [
  { w: 320, h: 480, scale: 100, kind: 'portrait' },
  { w: 320, h: 568, scale: 150, kind: 'portrait' },
  { w: 360, h: 640, scale: 150, kind: 'portrait' },
  { w: 390, h: 844, scale: 150, kind: 'portrait' },
  { w: 844, h: 390, scale: 100, kind: 'wide' },
  { w: 1280, h: 720, scale: 100, kind: 'wide' },
];
const errors = [];

function story() {
  const base = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8'));
  return {
    ...base,
    vocabulary: base.vocabulary.map((word) => ({
      ...word,
      translation: `${word.translation}/${word.translation}/${word.translation}`,
    })),
  };
}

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

async function patchStages(page) {
  await page.evaluate(
    async ({ stageUrl, scene2dUrl }) => {
      const stageModule = await import(stageUrl);
      const proto = stageModule.Stage3D.prototype;
      if (!proto.__raPatched3) {
        proto.__raPatched3 = true;
        const original = proto.screenOfPoint;
        proto.screenOfPoint = function (point) {
          window.__raStage = this;
          return original.call(this, point);
        };
      }
      const scene2dModule = await import(scene2dUrl);
      const proto2d = scene2dModule.MissileStage2D.prototype;
      if (!proto2d.__raPatched2) {
        proto2d.__raPatched2 = true;
        const original = proto2d.missilePoint;
        proto2d.missilePoint = function (id) {
          window.__raStage2d = this;
          return original.call(this, id);
        };
      }
    },
    { stageUrl: STAGE_URL, scene2dUrl: SCENE2D_URL },
  );
}

async function mount(page, base, renderer) {
  await page.route('**/stories/pip-and-the-red-car/story.json', (route) =>
    route.fulfill({ json: story() }),
  );
  await page.goto(`${base}?qc=1&renderer=${renderer}&stories=fixtures`, { timeout: 90_000 });
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 90_000 });
  await patchStages(page);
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
  } else {
    await page.waitForSelector('.apk2d-answer:not(:disabled)', { timeout: 120_000 });
  }
}

async function textScale(page, percent) {
  await page.evaluate((scale) => {
    document.getElementById('ra-font')?.remove();
    if (scale !== 100) {
      const style = document.createElement('style');
      style.id = 'ra-font';
      style.textContent =
        `.md-rail-item,.md-rail-item b,.md-rail-item .md-meaning{font-size:${(18 * scale) / 100}px!important}`;
      document.head.append(style);
    }
  }, percent);
  await page.waitForTimeout(700);
}

async function activePrompt(page, renderer) {
  return page.evaluate((which) => {
    if (which === 'three') {
      const game = window.__apk3dGame;
      const state = game && game.sim ? game.sim.state : null;
      if (!state) return null;
      const active = state.missiles.find((m) => m.id === state.activeMissileId);
      return active ? active.prompt : null;
    }
    const hook = window.__apk3dView2d;
    const state = hook && typeof hook.state === 'function' ? hook.state() : null;
    if (!state) return null;
    const active = state.missiles.find((m) => m.id === state.activeMissileId);
    return active ? active.prompt : null;
  }, renderer);
}

async function settled(page, renderer) {
  for (let i = 0; i < 40; i += 1) {
    const ok = await page
      .evaluate((which) => {
        if (which === 'three') {
          const card = document.querySelector('.card.on');
          return !!card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
        }
        const hook = window.__apk3dView2d;
        if (!hook || hook.busy()) return false;
        const state = hook.state();
        if (state.phase !== 'playing') return false;
        return (
          document.querySelectorAll('.md-rail-item').length === state.missiles.length &&
          state.missiles.length > 0
        );
      }, renderer)
      .catch(() => false);
    if (ok) {
      await page.waitForTimeout(700);
      return true;
    }
    await page.waitForTimeout(250);
  }
  return false;
}

async function playToLongest(page, renderer, limit = 12) {
  for (let step = 0; step < limit; step += 1) {
    const prompt = await activePrompt(page, renderer);
    if (prompt && prompt.includes(LONGEST)) return true;
    if (renderer === 'three') {
      const correct = await page.evaluate(() => {
        const state = window.__apk3dGame.sim.state;
        if (!state.round) return null;
        const term = state.targets.find((target) => target.id === state.round.wordId)?.term;
        const choice = state.round.choices.find((c) => !c.blocked && c.term === term);
        return choice ? choice.index : null;
      });
      if (correct === null) return false;
      const before = await page.locator('.card.on .prompt').textContent();
      await page.click(`.card.on [data-choice="${correct}"]`);
      await page
        .waitForFunction(
          (previous) => {
            const promptEl = document.querySelector('.card.on .prompt');
            return (
              promptEl &&
              promptEl.textContent !== previous &&
              !document.querySelector('.card.on .picked') &&
              document.querySelector('.card.on [data-choice]:not([disabled])')
            );
          },
          before,
          { timeout: 60_000 },
        )
        .catch(() => undefined);
    } else {
      const moved = await page.evaluate(() => {
        const hook = window.__apk3dView2d;
        return hook && typeof hook.auto === 'function' ? hook.auto() : false;
      });
      if (!moved) return false;
      await settled(page, renderer);
    }
  }
  const prompt = await activePrompt(page, renderer);
  return !!prompt && prompt.includes(LONGEST);
}

/**
 * One frame read: DOM boxes, the paper pixels of the 2D canvas, and a plain
 * scrollTop reveal of every rail item inside the rail visible box.
 */
async function sample(page, renderer) {
  return page.evaluate(
    async ({ renderer, threeUrl, sceneUrl }) => {
      const boxOf = (rect) => ({
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      });
      const canvasEl = document.querySelector('canvas');
      const canvasRect = canvasEl ? canvasEl.getBoundingClientRect() : null;
      // Own 2D paper oracle: read the rendered page pixels (a page screenshot
      // drawn back into a 2D canvas) and find the top row of the near-white
      // paper fill. No Card2D field and no nominal area is read.
      let paper = null;
      if (renderer === 'phaser' && window.__raShot) {
        try {
          const image = new Image();
          await new Promise((done, fail) => {
            image.onload = done;
            image.onerror = fail;
            image.src = window.__raShot;
          });
          const off = document.createElement('canvas');
          off.width = image.naturalWidth;
          off.height = image.naturalHeight;
          const context = off.getContext('2d');
          context.drawImage(image, 0, 0);
          const data = context.getImageData(0, 0, off.width, off.height).data;
          const columns = [];
          for (let f = 0.1; f <= 0.9; f += 0.1) columns.push(Math.floor(off.width * f));
          const near = (index) => {
            const r = data[index];
            const g = data[index + 1];
            const b = data[index + 2];
            return r > 243 && g > 238 && b > 228 && r - b < 26;
          };
          let top = null;
          let bottom = null;
          let left = null;
          let right = null;
          for (const x of columns) {
            let run = 0;
            for (let y = 0; y < off.height; y += 1) {
              if (near((y * off.width + x) * 4)) {
                run += 1;
                if (run >= 10) {
                  if (top === null || y - 9 < top) top = y - 9;
                  if (bottom === null || y > bottom) bottom = y;
                  break;
                }
              } else run = 0;
            }
          }
          // The paper's horizontal extent: the widest near-white row.
          for (let y = top === null ? 0 : top; y < off.height; y += 1) {
            let first = null;
            let last = null;
            for (let x = 0; x < off.width; x += 1) {
              if (near((y * off.width + x) * 4)) {
                if (first === null) first = x;
                last = x;
              }
            }
            if (first !== null && last - first > 60 && (left === null || first < left)) left = first;
            if (first !== null && last - first > 60 && (right === null || last > right)) right = last;
          }
          if (top !== null) {
            // A viewport screenshot at deviceScaleFactor 1 maps 1 image px to
            // 1 CSS px, so the row index is the CSS px top of the paper.
            paper = {
              top,
              bottom,
              left,
              right,
              shot: { width: off.width, height: off.height },
            };
          }
        } catch (error) {
          paper = { error: String(error && error.message ? error.message : error) };
        }
      }
      const rail = document.querySelector('.md-rail');
      const railBox = rail ? boxOf(rail.getBoundingClientRect()) : null;
      const railStyle = rail ? getComputedStyle(rail) : null;
      const clip =
        rail && railStyle
          ? {
              left: rail.getBoundingClientRect().left + rail.clientLeft,
              top: rail.getBoundingClientRect().top + rail.clientTop,
              right: rail.getBoundingClientRect().left + rail.clientLeft + rail.clientWidth,
              bottom: rail.getBoundingClientRect().top + rail.clientTop + rail.clientHeight,
              overflowY: railStyle.overflowY,
            }
          : null;
      const hud =
        renderer === 'three'
          ? document.querySelector('.md-status')
          : document.querySelector('.md2d-controls');
      const hudBox = hud ? boxOf(hud.getBoundingClientRect()) : null;
      const card3d = document.querySelector('.card.on');
      const cardBox = card3d ? boxOf(card3d.getBoundingClientRect()) : null;
      const answers = [...document.querySelectorAll('.apk2d-answer')]
        .filter((element) => element.getBoundingClientRect().width > 0)
        .map((element) => boxOf(element.getBoundingClientRect()));
      const controls =
        renderer === 'three'
          ? [...document.querySelectorAll('.md-status .place, .md-status button')].map((element) =>
              boxOf(element.getBoundingClientRect()),
            )
          : [...document.querySelectorAll('.md2d-controls button')].map((element) =>
              boxOf(element.getBoundingClientRect()),
            );
      const badges = [...document.querySelectorAll('.md-badge')].map((element) => ({
        marker: element.getAttribute('data-marker'),
        missile: element.getAttribute('data-missile'),
        box: boxOf(element.getBoundingClientRect()),
      }));
      const mages = [];
      const missiles = [];
      if (renderer === 'three' && window.__raStage) {
        const stage = window.__raStage;
        const three = await import(threeUrl);
        const scene = await import(sceneUrl);
        const state = window.__apk3dGame.sim.state;
        for (const actor of stage.actors ?? []) {
          if (actor.kind !== 'skeleton-mage') continue;
          const bounds = new three.Box3().setFromObject(actor.root, true);
          const xs = [];
          const ys = [];
          for (const x of [bounds.min.x, bounds.max.x])
            for (const y of [bounds.min.y, bounds.max.y])
              for (const z of [bounds.min.z, bounds.max.z]) {
                const at = stage.screenOfPoint(new three.Vector3(x, y, z));
                xs.push(at.x + canvasRect.left);
                ys.push(at.y + canvasRect.top);
              }
          mages.push({ left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) });
        }
        const places = scene.placesOf(state.castles.length);
        for (const missile of state.missiles) {
          const place = places.castles[missile.castle];
          const at = stage.screenOfPoint(
            new three.Vector3(place[0], scene.SCENE_LAYOUT.missileHeight + 0.55, place[2]),
          );
          missiles.push({ id: missile.id, x: at.x + canvasRect.left, y: at.y + canvasRect.top });
        }
      }
      if (renderer === 'phaser' && window.__raStage2d) {
        const stage = window.__raStage2d;
        const hook = window.__apk3dView2d;
        const size = hook.size();
        const sx = canvasRect.width / Math.max(1, size.width);
        const sy = canvasRect.height / Math.max(1, size.height);
        for (const rect of stage.mageRects())
          mages.push({
            left: canvasRect.left + rect.x * sx,
            top: canvasRect.top + rect.y * sy,
            right: canvasRect.left + (rect.x + rect.width) * sx,
            bottom: canvasRect.top + (rect.y + rect.height) * sy,
          });
        for (const missile of hook.state().missiles) {
          const at = stage.missilePoint(missile.enemyId);
          missiles.push({ id: missile.id, x: canvasRect.left + at.x * sx, y: canvasRect.top + at.y * sy });
        }
      }
      const items = [...document.querySelectorAll('.md-rail-item')].map((element) => {
        const meaning = element.querySelector('b, .md-meaning');
        return {
          marker: element.getAttribute('data-marker'),
          missile: element.getAttribute('data-missile'),
          active: element.getAttribute('data-active') === 'true',
          box: boxOf(element.getBoundingClientRect()),
          font: meaning ? Number.parseFloat(getComputedStyle(meaning).fontSize) : 0,
          scrollHeight: meaning ? meaning.scrollHeight : 0,
          clientHeight: meaning ? meaning.clientHeight : 0,
          scrollWidth: meaning ? meaning.scrollWidth : 0,
          clientWidth: meaning ? meaning.clientWidth : 0,
        };
      });
      // Plain scrollTop reveal of every item inside the rail visible box.
      const revealed = [];
      if (rail && clip) {
        for (const element of [...document.querySelectorAll('.md-rail-item')]) {
          const marker = element.getAttribute('data-marker');
          const rect = element.getBoundingClientRect();
          // Absolute target: current offset plus the distance from the clip
          // top, then clamped to the maximum the rail can scroll.
          rail.scrollTop = rail.scrollTop + (rect.top - clip.top);
          const max = rail.scrollHeight - rail.clientHeight;
          if (rail.scrollTop > max) rail.scrollTop = max;
          if (rail.scrollTop < 0) rail.scrollTop = 0;
          const after = element.getBoundingClientRect();
          revealed.push({
            marker,
            before: { top: rect.top, bottom: rect.bottom, height: rect.bottom - rect.top },
            after: { top: after.top, bottom: after.bottom, left: after.left, right: after.right },
            clip: { top: clip.top, bottom: clip.bottom, left: clip.left, right: clip.right },
            clipHeight: clip.bottom - clip.top,
            clipWidth: clip.right - clip.left,
            inside:
              after.top >= clip.top - 1 &&
              after.bottom <= clip.bottom + 1 &&
              after.left >= clip.left - 1 &&
              after.right <= clip.right + 1,
            scrolledTo: rail.scrollTop,
            scrollHeight: rail.scrollHeight,
            clientHeight: rail.clientHeight,
            maxScroll: max,
          });
        }
      }
      const state3 = renderer === 'three' ? window.__apk3dGame.sim.state : window.__apk3dView2d.state();
      return {
        canvas: canvasRect ? boxOf(canvasRect) : null,
        rail: railBox,
        clip,
        hud: hudBox,
        card3d: cardBox,
        paper,
        answers,
        controls,
        badges,
        items,
        revealed,
        mages,
        missiles,
        held: state3.missiles.length,
        floatingTags: document.querySelectorAll('.md-tag').length,
        cover: !!document.querySelector('.apk3d-turn')
          ? getComputedStyle(document.querySelector('.apk3d-turn')).display !== 'none'
          : false,
      };
    },
    { renderer, threeUrl: THREE_URL, sceneUrl: SCENE_URL },
  );
}

function verdict(name, frame, size) {
  const out = [];
  for (const item of frame.revealed) {
    if (!item.inside)
      out.push(
        `UNREVEALED ${item.marker} before=${item.before.top.toFixed(1)}..${item.before.bottom.toFixed(1)}` +
          ` after=${item.after.top.toFixed(1)}..${item.after.bottom.toFixed(1)}` +
          ` l/r=${item.after.left.toFixed(1)}..${item.after.right.toFixed(1)}` +
          ` clip=${item.clip.top.toFixed(1)}..${item.clip.bottom.toFixed(1)}` +
          ` l/r=${item.clip.left.toFixed(1)}..${item.clip.right.toFixed(1)}` +
          ` scroll=${item.scrolledTo.toFixed(1)}/${item.maxScroll.toFixed(1)}` +
          ` sh=${item.scrollHeight} ch=${item.clientHeight}`,
      );
  }
  const hudBottom = frame.hud ? frame.hud.bottom : 0;
  const cardTop = size.kind === 'portrait'
    ? frame.card3d
      ? frame.card3d.top
      : frame.paper && frame.paper.top
    : frame.card3d
      ? frame.card3d.top
      : frame.paper && frame.paper.top;
  const rail = frame.rail;
  if (rail && cardTop !== null && cardTop !== undefined) {
    const freeHeight = cardTop - hudBottom;
    const sceneHeight = rail.top - hudBottom;
    out.push(`sceneShare=${((sceneHeight / freeHeight) * 100).toFixed(1)}%`);
    out.push(`free=${freeHeight.toFixed(1)}`);
    if (frame.paper && frame.paper.top !== undefined) {
      out.push(`paperTop=${frame.paper.top.toFixed(1)} paperL=${frame.paper.left} paperR=${frame.paper.right}`);
      out.push(`railBottom=${rail.bottom.toFixed(1)}`);
      const gap = frame.paper.top - rail.bottom;
      out.push(`paperGap=${gap.toFixed(1)}`);
      if (gap < -0.5) out.push(`RAIL-OVER-PAPER ${(-gap).toFixed(1)}px`);
    }
    if (size.kind === 'portrait') out.push(`railBottom=${rail.bottom.toFixed(1)} cardTop=${cardTop.toFixed(1)}`);
    else {
      out.push(`railLeft=${rail.left.toFixed(1)} col=${(size.w * 0.56).toFixed(1)}`);
      out.push(`railHeight=${(rail.bottom - rail.top).toFixed(1)}`);
    }
  }
  for (const item of frame.items) {
    if (item.scrollHeight > item.clientHeight + 1)
      out.push(`ITEM-CLIP ${item.marker} ${item.scrollHeight}/${item.clientHeight}`);
    if (item.font < 11) out.push(`FONT ${item.marker} ${item.font}`);
  }
  for (const mage of frame.mages) {
    const height = mage.bottom - mage.top;
    if (height < 24) out.push(`MAGE-SMALL ${height.toFixed(1)}`);
  }
  if (frame.floatingTags > 0) out.push(`FLOATING ${frame.floatingTags}`);
  return `${name} ${size.w}x${size.h}@${size.scale} ${out.join(' ')}`;
}

const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
  for (const renderer of process.argv.slice(2).length ? process.argv.slice(2) : ['three', 'phaser']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    page.on('pageerror', (error) => errors.push(`${renderer} ${error.message}`));
    await seedPage(page);
    await mount(page, base, renderer);
    if (!(await settled(page, renderer))) throw new Error(`${renderer}: opening round never settles`);
    const longest = await playToLongest(page, renderer);
    for (const size of SIZES) {
      await page.setViewportSize({ width: size.w, height: size.h });
      const ok = await settled(page, renderer);
      if (!ok) {
        console.log(`RA ${renderer} ${size.w}x${size.h}@${size.scale} NEVER-SETTLES`);
        continue;
      }
      await textScale(page, size.scale);
      const ok2 = await settled(page, renderer);
      if (!ok2) {
        console.log(`RA ${renderer} ${size.w}x${size.h}@${size.scale} NEVER-SETTLES-SCALE`);
        continue;
      }
      const prompt = await activePrompt(page, renderer);
      if (renderer === 'phaser') {
        // The rail and the badges are DOM layers over the canvas. Hide them for
        // the paper scan so the paper's own pixels are read, then restore them.
        await page.evaluate(() => {
          for (const selector of ['.md-rail', '.md-badge', '.md-leader']) {
            for (const element of [...document.querySelectorAll(selector)]) {
              element.dataset.raHidden = '1';
              element.style.display = 'none';
            }
          }
        });
        const shot = await page.screenshot({ type: 'png' });
        await page.evaluate(() => {
          for (const element of [...document.querySelectorAll('[data-ra-hidden]')]) {
            element.style.display = '';
            delete element.dataset.raHidden;
          }
        });
        await page.evaluate((data) => {
          window.__raShot = `data:image/png;base64,${data}`;
        }, shot.toString('base64'));
      }
      const frame = await sample(page, renderer);
      console.log(
        `RA ${verdict(`longest=${longest} prompt=${prompt && prompt.includes(LONGEST)}`, frame, size)}`,
      );
      if (size.kind === 'portrait') {
        console.log(
          `RA DETAIL ${renderer} ${size.w}x${size.h}@${size.scale} ${JSON.stringify({
            rail: frame.rail,
            clip: frame.clip,
            card3d: frame.card3d,
            paper: frame.paper,
            answers: frame.answers,
            controls: frame.controls,
            items: frame.items.map((item) => ({
              marker: item.marker,
              h: Number((item.box.bottom - item.box.top).toFixed(1)),
              font: item.font,
              sh: item.scrollHeight,
              ch: item.clientHeight,
            })),
            revealed: frame.revealed,
          })}`,
        );
      }
      if (size.kind === 'wide') {
        // Print the full frame for the wide sizes (the retained landscape defect).
        console.log(
          `RA FULL ${renderer} ${size.w}x${size.h} ${JSON.stringify({
            rail: frame.rail,
            clip: frame.clip,
            card3d: frame.card3d,
            paperTop: frame.paper ? frame.paper.top : null,
            paperError: frame.paper && frame.paper.error ? frame.paper.error : null,
            answers: frame.answers.map((box) => Math.round(box.top)),
            mages: frame.mages.map((box) => Math.round(box.bottom - box.top)),
          })}`,
        );
      }
    }
    await page.close();
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
  console.log(`RA CLOSED errors=${JSON.stringify(errors)}`);
  if (errors.length > 0) process.exitCode = 1;
}