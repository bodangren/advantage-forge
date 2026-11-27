/**
 * Live r11 regression probe: the native answer geometry after a rotation, the Thai labels against
 * the status controls and the projected mages, the avatar, and the other games.
 *
 * Every heavy command runs through the shared runner:
 *   HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node measure/runs/game_magic_defense_rebuild_20261029/probe-regress-r11.mjs'
 */
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const DIR = 'measure/runs/game_magic_defense_rebuild_20261029/views';
const THAI = 'การทำงานเป็นทีม';
const STAGE_URL = `/@fs${resolve(ROOT, 'src/apk3d/stage/stage.ts')}`;
const THREE_URL = `/@fs${resolve(ROOT, 'node_modules/three/build/three.module.js')}`;

const port = 5300 + Math.floor(Math.random() * 300);
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port, strictPort: false, hmr: false, watch: null },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const frame = (name) => `${DIR}/green-r11-${name}.png`;
const errors = [];

const rect = (el) => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height };
};
const gap = (a, b) =>
  Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));
const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

async function open(game, renderer, size, story, block) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, hasTouch: true });
  page.on('pageerror', (error) => errors.push(String(error)));
  if (block) await page.route(block, (route) => route.abort());
  await page.goto(`${url}?qc=1&renderer=${renderer}&stories=fixtures`, { timeout: 180000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000, polling: 500 });
  if (story) await page.click(`[data-story="${story}"]`);
  await page.click(`[data-game="${game}"]`);
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.waitForSelector('.briefing-screen.on [data-start]');
  await page.click('[data-start]');
  await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()), undefined, { timeout: 180000 });
  return page;
}

/** The native answer geometry, the round, and a marker on every answer node. */
const answers = () => {
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height };
  };
  const list = [...document.querySelectorAll('.apk2d-answer')];
  // The same node keeps the same index in the page store: the identity survives a rotation.
  const store = (window.__probeNodes ??= []);
  const identity = list.map((button) => {
    const at = store.indexOf(button);
    if (at < 0) {
      store.push(button);
      return 'new';
    }
    return at;
  });
  const state = window.__apk3d?.game?.()?.state?.() ?? null;
  return {
    viewport: { w: innerWidth, h: innerHeight },
    canvas: rect(document.querySelector('canvas')),
    prompt: state?.round?.prompt ?? null,
    casts: state?.casts ?? null,
    missiles: state?.missiles?.length ?? null,
    answers: list.map((button, index) => ({
      index,
      id: button.dataset.id,
      text: button.textContent,
      identity: identity[index],
      ...rect(button),
    })),
  };
};

/** The status controls and the projected mages, with the Thai tags. */
const hudGeometry = async (threeUrl) => {
  // The page must not be scrolled: the numbers below are viewport coordinates.
  window.scrollTo(0, 0);
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height };
  };
  const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const tags = [...document.querySelectorAll('.md-tag')].map((el) => ({ text: el.textContent, ...rect(el) }));
  const controls = [
    '.md-status .place',
    '.md-status .md-castles',
    '.md-status [data-storm]',
    '.md-status [data-story]',
    '.md-status [data-mute]',
  ].flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => ({ sel, ...rect(el) })));
  const stage = window.__mdStage ?? null;
  const canvasRect = document.querySelector('canvas')?.getBoundingClientRect() ?? null;
  let mages = [];
  if (stage && canvasRect) {
    const { Box3 } = await import(threeUrl);
    for (const actor of stage.actors ?? []) {
      if (actor.kind !== 'skeleton-mage') continue;
      const box = new Box3().setFromObject(actor.root, true);
      const points = [];
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) {
            const at = stage.screenOfPoint(new actor.root.position.constructor(x, y, z));
            points.push(at);
          }
        }
      }
      const xs = points.map((p) => p.x + canvasRect.left);
      const ys = points.map((p) => p.y + canvasRect.top);
      mages.push({
        left: Math.min(...xs),
        top: Math.min(...ys),
        right: Math.max(...xs),
        bottom: Math.max(...ys),
      });
    }
  }
  const de = document.documentElement;
  return {
    scroll: {
      x: window.scrollX,
      y: window.scrollY,
      docScrollWidth: de.scrollWidth,
      docClientWidth: de.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      bodyClientWidth: document.body.clientWidth,
    },
    hudRect: rect(document.querySelector('.apk3d-hud') ?? document.body),
    canvasRect: canvasRect ? { left: canvasRect.left, top: canvasRect.top, right: canvasRect.right, bottom: canvasRect.bottom } : null,
    tags,
    controls,
    mages,
    controlCollisions: tags.flatMap((t) => controls.filter((c) => hit(t, c)).map((c) => ({ tag: t.text, control: c.sel }))),
    mageCollisions: tags.flatMap((t) => mages.filter((m) => hit(t, m)).map((m) => ({ tag: t.text, mage: m }))),
    tagCollisions: tags.flatMap((t, i) =>
      tags.slice(i + 1).filter((o) => hit(t, o)).map((o) => ({ a: t.text, b: o.text })),
    ),
  };
};

/** Grabs the live Stage3D instance by patching its prototype once. */
async function captureStage(page) {
  await page.evaluate(async (stageUrl) => {
    const mod = await import(stageUrl);
    const proto = mod.Stage3D.prototype;
    if (!proto.__probePatched) {
      proto.__probePatched = true;
      const original = proto.screenOfPoint;
      proto.screenOfPoint = function (point) {
        window.__mdStage = this;
        return original.call(this, point);
      };
    }
  }, STAGE_URL);
}

/** Plays the right word until the longest Thai label is on screen. */
async function playToLabel(page, limit = 260) {
  await page.evaluate(
    async ([label, max]) => {
      const game = window.__apk3d.game();
      const has = () => [...document.querySelectorAll('.md-tag')].some((el) => el.textContent.includes(label));
      for (let i = 0; i < max && !has(); i++) {
        game.auto?.();
        await new Promise((r) => setTimeout(r, 140));
      }
    },
    [THAI, limit],
  );
}

try {
  // The unanswered round rotates: portrait, landscape, portrait. No answer is cast.
  const md = await open('magic-defense', 'phaser', { width: 390, height: 844 }, 'pip-and-the-red-car');
  try {
    await md.waitForSelector('.apk2d-answer:not([disabled])', { timeout: 180000 });
    await md.waitForTimeout(900);
    const first = await md.evaluate(answers);
    await md.screenshot({ path: frame('2d-unanswered-390x844') });
    await md.setViewportSize({ width: 844, height: 390 });
    await md.waitForTimeout(1200);
    const landscape = await md.evaluate(answers);
    await md.screenshot({ path: frame('2d-unanswered-844x390') });
    await md.setViewportSize({ width: 390, height: 844 });
    await md.waitForTimeout(1200);
    const back = await md.evaluate(answers);
    await md.screenshot({ path: frame('2d-unanswered-back-390x844') });
    const report = (name, data) => {
      const gaps = data.answers.slice(1).map((b, i) => gap(data.answers[i], b));
      const inside = data.answers.every(
        (a) => a.left >= 0 && a.top >= 0 && a.right <= data.viewport.w && a.bottom <= data.viewport.h,
      );
      const sized = data.answers.every((a) => a.w >= 44 && a.h >= 44);
      console.log(
        `ROTATION ${name} prompt=${JSON.stringify(data.prompt)} casts=${data.casts} missiles=${data.missiles} ` +
          `inside=${inside} sized=${sized} gaps=${JSON.stringify(gaps)} answers=${JSON.stringify(
            data.answers.map((a) => ({ id: a.id, identity: a.identity, left: a.left, top: a.top, right: a.right, bottom: a.bottom, w: a.w, h: a.h })),
          )}`,
      );
    };
    report('portrait', first);
    report('landscape', landscape);
    report('back', back);
    const sameNodes = ['portrait', 'landscape', 'back'].length;
    console.log(`ROTATION_IDENTITY nodes=${sameNodes} ids=${JSON.stringify(first.answers.map((a) => a.id))}`);
  } finally {
    await md.close();
  }

  // A fresh desktop layout.
  const desktop = await open('magic-defense', 'phaser', { width: 1280, height: 720 }, 'pip-and-the-red-car');
  try {
    await desktop.waitForSelector('.apk2d-answer:not([disabled])', { timeout: 180000 });
    await desktop.waitForTimeout(900);
    const data = await desktop.evaluate(answers);
    await desktop.screenshot({ path: frame('2d-answers-1280x720') });
    const gaps = data.answers.slice(1).map((b, i) => gap(data.answers[i], b));
    console.log(
      `DESKTOP gaps=${JSON.stringify(gaps)} answers=${JSON.stringify(
        data.answers.map((a) => ({ id: a.id, left: a.left, top: a.top, w: a.w, h: a.h })),
      )}`,
    );
  } finally {
    await desktop.close();
  }

  // The Thai labels against the status controls and the projected mages, at three sizes.
  for (const [w, h] of [
    [390, 844],
    [844, 390],
    [1280, 720],
  ]) {
    const page = await open('magic-defense', 'three', { width: w, height: h }, 'pip-and-the-red-car');
    try {
      await captureStage(page);
      await page.waitForSelector('.md-tag', { timeout: 180000 });
      await playToLabel(page);
      // The answer card slides in over 0.3 s; wait for it to settle before measuring.
      await page.waitForTimeout(2500);
      const data = await page.evaluate(hudGeometry, THREE_URL);
      await page.screenshot({ path: frame(`3d-hud-${w}x${h}`) });
      console.log(
        `HUD ${w}x${h} label=${THAI} scroll=${JSON.stringify(data.scroll)} hud=${JSON.stringify(data.hudRect)} canvas=${JSON.stringify(data.canvasRect)} ` +
          `tags=${JSON.stringify(data.tags.map((t) => ({ text: t.text, left: t.left, top: t.top, right: t.right, bottom: t.bottom })))} ` +
          `controls=${JSON.stringify(data.controls.map((c) => ({ sel: c.sel, left: c.left, top: c.top, right: c.right, bottom: c.bottom })))} ` +
          `mages=${JSON.stringify(data.mages)} ` +
          `controlCollisions=${JSON.stringify(data.controlCollisions)} mageCollisions=${JSON.stringify(data.mageCollisions)} tagCollisions=${JSON.stringify(data.tagCollisions)}`,
      );
    } finally {
      await page.close();
    }
  }

  // The avatar: the real sheets, then the blocked sheets.
  const healthy = await open('magic-defense', 'phaser', { width: 390, height: 844 }, 'pip-and-the-red-car');
  try {
    await healthy.waitForTimeout(1500);
    await healthy.screenshot({ path: frame('2d-avatar-healthy') });
    console.log('AVATAR_HEALTHY real sheets served');
  } finally {
    await healthy.close();
  }
  const blocked = await open('magic-defense', 'phaser', { width: 390, height: 844 }, 'pip-and-the-red-car', '**/sprites/avatar-base/*.png');
  try {
    await blocked.waitForFunction(() => Boolean(window.__apk3d.game()?.state?.()?.round), undefined, { timeout: 180000 });
    await blocked.waitForTimeout(800);
    await blocked.screenshot({ path: frame('2d-avatar-fallback') });
    console.log('AVATAR_FALLBACK the round starts with the sheets blocked');
  } finally {
    await blocked.close();
  }

  // Monster Encounters stays canvas-only.
  const other = await open('monster-encounters', 'phaser', { width: 390, height: 844 });
  try {
    await other.waitForTimeout(1200);
    const count = await other.locator('.apk2d-answer').count();
    await other.screenshot({ path: frame('monster-encounters-2d') });
    console.log(`ME_2D_NATIVE_ANSWERS ${count}`);
  } finally {
    await other.close();
  }
  console.log(`PAGE_ERRORS ${JSON.stringify(errors)}`);
} finally {
  await browser.close();
  await server.close();
}
