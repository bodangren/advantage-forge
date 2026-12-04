/**
 * Live probe for DEBT-R10-THAI-RESIZE (FR-10): why is the Thai tag box stale after a resize?
 *
 *   HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node measure/runs/game_magic_defense_rebuild_20261029/probe-thai-resize-r15.mjs'
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const THAI = 'การทำงานเป็นทีม';
const STORY_ID = 'pip-and-the-red-car';

const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, strictPort: false, hmr: false, watch: null },
});
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });

async function seedPage(page) {
  await page.addInitScript(() => {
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

async function mountGame(page) {
  await page.goto(`${base}?qc=1&renderer=three&stories=fixtures`, { timeout: 180000 });
  await page.waitForFunction('window.__apk3dReady === true', undefined, { timeout: 300000, polling: 500 });
  await page.locator('[data-helper]').uncheck();
  await page.click(`[data-story="${STORY_ID}"]`);
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  await page.waitForSelector('.card.on [data-choice]');
  await page.waitForFunction(() => {
    const card = document.querySelector('.card.on');
    return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
  });
}

async function playCorrectCasts(page, count) {
  for (let step = 0; step < count; step += 1) {
    const round = await page.evaluate(() => {
      const state = window.__apk3dGame?.sim?.state;
      if (!state || state.phase !== 'playing' || !state.round) return null;
      const current = state.round;
      const term = state.targets.find((target) => target.id === current.wordId)?.term;
      const correct = current.choices.find((choice) => !choice.blocked && choice.term === term)?.index ?? null;
      return { correct };
    });
    if (!round || round.correct === null) break;
    const before = (await page.locator('.card.on .prompt').textContent()) ?? '';
    await page.click(`.card.on [data-choice="${round.correct}"]`);
    await page.waitForFunction(
      (prev) => {
        const prompt = document.querySelector('.card.on .prompt');
        return !!prompt && (prompt.textContent ?? '') !== prev;
      },
      before,
      { timeout: 20000 },
    );
    await page.waitForSelector('.card.on [data-choice]');
    await page.waitForFunction(() => {
      const card = document.querySelector('.card.on');
      return card && card.getBoundingClientRect().bottom <= window.innerHeight + 0.5;
    });
  }
}

const facts = () => {
  const root = document.querySelector('.apk3d-hud');
  const rootRect = root ? root.getBoundingClientRect() : null;
  const stage = window.__mdStage;
  const tags = [...document.querySelectorAll('.md-tag')].map((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      text: (el.textContent ?? '').slice(0, 24),
      left: Number(r.left.toFixed(2)),
      right: Number(r.right.toFixed(2)),
      top: Number(r.top.toFixed(2)),
      bottom: Number(r.bottom.toFixed(2)),
      w: el.offsetWidth,
      h: el.offsetHeight,
      inlineMaxWidth: el.style.maxWidth,
      cssMaxWidth: cs.maxWidth,
      cssMinWidth: cs.minWidth,
      whiteSpace: cs.whiteSpace,
      styleLeft: el.style.left,
      styleTop: el.style.top,
      classes: el.className,
    };
  });
  const canvas = document.querySelector('canvas');
  return {
    inner: [window.innerWidth, window.innerHeight],
    root: rootRect
      ? {
          left: Number(rootRect.left.toFixed(2)),
          top: Number(rootRect.top.toFixed(2)),
          width: Number(rootRect.width.toFixed(2)),
          height: Number(rootRect.height.toFixed(2)),
          clientWidth: root.clientWidth,
          clientHeight: root.clientHeight,
        }
      : null,
    canvas: canvas ? { clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight } : null,
    layer: (() => {
      const l = document.querySelector('.apk3d-layer');
      if (!l) return null;
      const r = l.getBoundingClientRect();
      return { width: Number(r.width.toFixed(2)), height: Number(r.height.toFixed(2)), clientWidth: l.clientWidth };
    })(),
    status: (() => {
      const s = document.querySelector('.md-status');
      if (!s) return null;
      const r = s.getBoundingClientRect();
      return { left: Number(r.left.toFixed(2)), top: Number(r.top.toFixed(2)), width: Number(r.width.toFixed(2)) };
    })(),
    tags,
    stageTime: stage ? stage.time : null,
    stagePaused: stage ? stage.paused : null,
    debug: window.__mdHudDebug ?? null,
  };
};

try {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await seedPage(page);
  await mountGame(page);
  await playCorrectCasts(page, 8);
  await page.waitForTimeout(1500);
  // Reach the live stage instance so the probe can read the frame clock.
  await page.evaluate(
    '(async () => { const url = "/@fs" + ' +
      JSON.stringify('/home/daniebo/Desktop/forge-worktrees/md-views/src/apk3d/stage/stage.ts') +
      '; const mod = await import(url); const proto = mod.Stage3D.prototype;' +
      ' if (!proto.__probePatched) { proto.__probePatched = true;' +
      ' const original = proto.screenOfPoint;' +
      ' proto.screenOfPoint = function (point) { window.__mdStage = this; return original.call(this, point); }; } return true; })()',
  );
  console.log('=== AT 360x640 ===');
  console.log(JSON.stringify(await page.evaluate(facts), null, 1));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1500);
  console.log('=== AFTER RESIZE TO 390x844 ===');
  const after = await page.evaluate(facts);
  console.log(JSON.stringify({ inner: after.inner, stageTime: after.stageTime, stagePaused: after.stagePaused, tags: after.tags.map((t) => ({ text: t.text, left: t.left, styleLeft: t.styleLeft })) }, null, 1));
  await page.waitForTimeout(700);
  const later = await page.evaluate(facts);
  console.log('=== 700 MS LATER (is the frame loop alive?) ===');
  console.log(JSON.stringify({ stageTime: later.stageTime, stagePaused: later.stagePaused, tags: later.tags.map((t) => ({ text: t.text, left: t.left, styleLeft: t.styleLeft })) }, null, 1));
  console.log('=== DEBUG after resize (short) ===');
  const dbg = after.debug ?? {};
  for (const [k, v] of Object.entries(dbg)) {
    if (k === '__history' || !v) continue;
    console.log(
      `${k} box=${v.box.width}x${v.box.height} free=${JSON.stringify(v.free)} half=${v.halfWidth} offsetW=${v.offsetWidth} minX=${v.minX} maxX=${v.maxX} tagX=${v.tagX} styleLeft=${v.styleLeft} p.x=${v.p.x}`,
    );
  }
  for (const [k, v] of Object.entries(dbg)) {
    if (k === '__history') continue;
    console.log(
      `${k} box=${v.box.width}x${v.box.height} free=${JSON.stringify(v.free)} half=${v.halfWidth} offsetW=${v.offsetWidth} minX=${v.minX} maxX=${v.maxX} tagX=${v.tagX} styleLeft=${v.styleLeft} p.x=${v.p.x} hard=${v.hard} soft=${v.soft} keepOut=${v.keepOut}`,
    );
  }

  console.log('=== FRESH MOUNT AT 390x844 ===');
  const fresh = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await seedPage(fresh);
  await mountGame(fresh);
  await playCorrectCasts(fresh, 8);
  await fresh.waitForTimeout(1500);
  const freshFacts = await fresh.evaluate(facts);
  console.log(JSON.stringify(freshFacts.tags.map((t) => ({ text: t.text, left: t.left, right: t.right, w: t.w, styleLeft: t.styleLeft })), null, 1));
  await fresh.close();
  await page.close();
} finally {
  await browser.close();
  await server.close();
}
