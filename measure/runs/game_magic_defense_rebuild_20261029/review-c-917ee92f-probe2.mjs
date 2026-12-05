import { appendFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

// Review C r25 probe 2: diagnose the 320x568 @150 chip/button divergence.
// Compares a fresh mount at 320x568 with the rotation path down to 320x568,
// dumps raw chip/button/layout boxes over repeated frames.

const dir = 'measure/runs/game_magic_defense_rebuild_20261029';
const PROBE_LOG = `${dir}/review-c-917ee92f-probe2.log`;
const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const CARD2D_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/view2d/card2d.ts')}`;

const log = (name, data) => {
  const line = `${name} ${JSON.stringify(data)}`;
  console.log(line);
  appendFileSync(PROBE_LOG, `${line}\n`);
};

function crowdedStory() {
  const base = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8'));
  return {
    ...base,
    vocabulary: base.vocabulary.map((w) => ({ ...w, translation: `${w.translation}/${w.translation}/${w.translation}` })),
  };
}

const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
  optimizeDeps: { include: ['phaser'] },
});
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const errors = [];
let page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 1 });
page.on('pageerror', (e) => errors.push(e.message));
let cleaned = false;
const cleanup = async () => {
  if (cleaned) return;
  cleaned = true;
  await page?.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
};
process.on('uncaughtException', async (e) => {
  console.log('FATAL', String(e && e.message));
  await cleanup();
  process.exit(1);
});

async function mount(width, height) {
  if (page) await page.close().catch(() => undefined);
  page = await browser.newPage({ viewport: { width, height }, hasTouch: true, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const original = Crypto.prototype.getRandomValues;
    let used = false;
    Crypto.prototype.getRandomValues = function (a) {
      if (!used && a instanceof Uint32Array && a.length === 1) {
        used = true;
        a[0] = 14;
        return a;
      }
      return original.call(this, a);
    };
  });
  await page.route('**/stories/pip-and-the-red-car/story.json', (r) => r.fulfill({ json: crowdedStory() }));
  const base = server.resolvedUrls.local[0];
  await page.goto(`${base}?qc=1&renderer=phaser&stories=fixtures`, { timeout: 90_000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90_000 });
  await page.evaluate(async ({ cardUrl }) => {
    const card = await import(cardUrl);
    const proto = card.Card2D.prototype;
    if (!proto.__reviewPatched) {
      proto.__reviewPatched = true;
      const begin = proto.begin;
      proto.begin = function (...args) {
        window.__reviewCard = this;
        return begin.apply(this, args);
      };
      const choose = proto.choose;
      proto.choose = function (...args) {
        window.__reviewCard = this;
        return choose.apply(this, args);
      };
    }
    return true;
  }, { cardUrl: CARD2D_URL });
  await page.locator('[data-helper]').uncheck();
  await page.click(`[data-story="${STORY_ID}"]`);
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  await page.waitForSelector('.apk2d-answer:not(:disabled)', { timeout: 120_000 });
  await page.waitForTimeout(1200);
}

async function settledRound(previousWordId) {
  for (let attempt = 0; attempt < 48; attempt += 1) {
    const ok = await page
      .evaluate((prev) => {
        const hook = window.__apk3dView2d;
        if (!hook || hook.busy()) return false;
        const state = hook.state();
        return (
          state.phase === 'playing' &&
          !!state.round &&
          state.round.wordId !== prev &&
          state.missiles.length > 0 &&
          document.querySelectorAll('.md-rail-item').length === state.missiles.length &&
          !!document.querySelector('.apk2d-answer:not(:disabled)')
        );
      }, previousWordId)
      .catch(() => false);
    if (ok) {
      await page.waitForTimeout(400);
      return true;
    }
    await page.waitForTimeout(250);
  }
  return false;
}

async function playUntilLongest() {
  for (let cast = 0; cast < 12; cast += 1) {
    const round = await page.evaluate(() => {
      const hook = window.__apk3dView2d;
      const state = hook?.state();
      if (!hook || hook.busy() || state?.phase !== 'playing' || !state.round) return null;
      return {
        wordId: state.round.wordId,
        prompt: state.round.prompt,
        correct: state.round.choices.find((c) => c.wordId === state.round.wordId && !c.blocked)?.index,
      };
    });
    if (!round) return false;
    if (round.prompt.includes(LONGEST_LABEL)) return true;
    if (round.correct === undefined) return false;
    await page.locator(`.apk2d-answer[data-id="${round.correct}"]`).click({ timeout: 10_000 });
    if (!(await settledRound(round.wordId))) return false;
  }
  return false;
}

async function fontScale(percent) {
  await page.evaluate((p) => {
    document.getElementById('review-font')?.remove();
    const s = document.createElement('style');
    s.id = 'review-font';
    s.textContent =
      `.md-rail-item,.md-rail-item b,.md-meaning{font-size:${(18 * p) / 100}px!important}` +
      `.md-tag b{font-size:${(18 * p) / 100}px!important}` +
      `.md-tag small{font-size:${(11 * p) / 100}px!important}`;
    document.head.append(s);
  }, percent);
  await page.waitForTimeout(600);
}

async function resize(w, h) {
  await page.setViewportSize({ width: w, height: h });
  for (let attempt = 0; attempt < 48; attempt += 1) {
    const ok = await page
      .evaluate((want) => {
        const hook = window.__apk3dView2d;
        const canvas = window.__reviewCard?.scene?.game?.canvas;
        const rect = canvas?.getBoundingClientRect();
        const state = hook?.state();
        return (
          innerWidth === want.width &&
          innerHeight === want.height &&
          !!hook &&
          !hook.busy() &&
          state?.phase === 'playing' &&
          !!rect &&
          rect.width > 0 &&
          !!document.querySelector('.apk2d-answer:not(:disabled)')
        );
      }, { width: w, height: h })
      .catch(() => false);
    if (ok) {
      await page.waitForTimeout(700);
      return true;
    }
    await page.waitForTimeout(250);
  }
  return false;
}

const DUMP = `(() => {
  const card = window.__reviewCard;
  const game = card?.scene?.game ?? null;
  const canvas = game?.canvas ?? null;
  const cr = canvas ? canvas.getBoundingClientRect() : null;
  const rw = game?.scale?.width ?? 0;
  const rh = game?.scale?.height ?? 0;
  const sx = cr && rw > 0 ? cr.width / rw : 0;
  const sy = cr && rh > 0 ? cr.height / rh : 0;
  const bp = card?.box ?? { x: 0, y: 0 };
  const chips = (card?.answerChips ?? []).map((c, i) => {
    const gx = bp.x + c.x;
    const gy = bp.y + c.y;
    return {
      id: card?.answerIds?.[i] ?? String(i),
      raw: { x: c.x, y: c.y, w: c.width, h: c.height },
      css: {
        left: +( (cr?.left ?? 0) + (gx - c.width / 2) * sx).toFixed(1),
        top: +( (cr?.top ?? 0) + (gy - c.height / 2) * sy).toFixed(1),
        right: +( (cr?.left ?? 0) + (gx + c.width / 2) * sx).toFixed(1),
        bottom: +( (cr?.top ?? 0) + (gy + c.height / 2) * sy).toFixed(1),
      },
    };
  });
  const buttons = [...document.querySelectorAll('.apk2d-answer')].map((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      id: el.dataset.id ?? '',
      disabled: el.disabled === true,
      display: cs.display,
      rect: { left: +r.left.toFixed(1), top: +r.top.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) },
      offset: { l: el.offsetLeft, t: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight },
      parent: el.parentElement ? { cls: el.parentElement.className, l: el.offsetLeft + (el.offsetParent?.offsetLeft ?? 0), t: el.offsetTop + (el.offsetParent?.offsetTop ?? 0) } : null,
      transition: cs.transition,
      transform: cs.transform,
      text: (el.textContent ?? '').slice(0, 24),
    };
  });
  const area = card && typeof card.area === 'function' ? card.area() : null;
  return {
    viewport: { w: innerWidth, h: innerHeight },
    canvas: cr ? { left: cr.left, top: cr.top, right: cr.right, bottom: cr.bottom } : null,
    rendering: { rw, rh, bw: canvas ? canvas.width : 0, bh: canvas ? canvas.height : 0 },
    sx: +sx.toFixed(3),
    sy: +sy.toFixed(3),
    box: { x: bp.x, y: bp.y },
    cardY: typeof card?.y === 'number' ? card.y : null,
    area,
    chips,
    buttons,
    answerParent: (() => {
      const el = document.querySelector('.apk2d-answer');
      const p = el?.parentElement;
      if (!p) return null;
      const r = p.getBoundingClientRect();
      const cs = getComputedStyle(p);
      return { cls: p.className, rect: { left: +r.left.toFixed(1), top: +r.top.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) }, position: cs.position, transform: cs.transform, display: cs.display };
    })(),
  };
})()`;

function areaOf(b) {
  return Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);
}
function overlapArea(a, b) {
  return (
    Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  );
}

async function dump(label, frames = 3, gapMs = 700) {
  for (let i = 0; i < frames; i += 1) {
    if (i > 0) await page.waitForTimeout(gapMs);
    const d = await page.evaluate(DUMP);
    const pairs = d.chips.map((chip) => {
      const ranked = d.buttons
        .map((btn) => ({ btn, ov: overlapArea(chip.css, btn.rect) }))
        .sort((a, b) => b.ov - a.ov);
      const best = ranked[0];
      const ratio = best && areaOf(best.btn.rect) > 0 ? best.ov / Math.min(areaOf(chip.css), areaOf(best.btn.rect)) : 0;
      const cc = { x: (chip.css.left + chip.css.right) / 2, y: (chip.css.top + chip.css.bottom) / 2 };
      const bc = best ? { x: (best.btn.rect.left + best.btn.rect.right) / 2, y: (best.btn.rect.top + best.btn.rect.bottom) / 2 } : { x: NaN, y: NaN };
      return {
        chip: chip.id,
        chipCss: chip.css,
        bestButton: best ? best.btn.id : null,
        overlapPct: +(ratio * 100).toFixed(1),
        centerDist: +Math.hypot(cc.x - bc.x, cc.y - bc.y).toFixed(1),
        match: best ? best.btn.id === chip.id : false,
      };
    });
    const btnOverlaps = [];
    for (let a = 0; a < d.buttons.length; a += 1) {
      for (let b = a + 1; b < d.buttons.length; b += 1) {
        const ov = overlapArea(d.buttons[a].rect, d.buttons[b].rect);
        if (ov > 0.5) btnOverlaps.push({ a: d.buttons[a].id, b: d.buttons[b].id, ov: +ov.toFixed(1) });
      }
    }
    log('DUMP', {
      label,
      frame: i,
      viewport: d.viewport,
      rendering: d.rendering,
      sx: d.sx,
      sy: d.sy,
      box: d.box,
      cardY: d.cardY,
      area: d.area,
      canvas: d.canvas,
      answerParent: d.answerParent,
      chips: d.chips,
      buttons: d.buttons,
      pairs,
      btnOverlaps,
    });
  }
}

const problems = [];
try {
  // Case A: fresh mount straight at 320x568 with 150% rail text.
  await mount(320, 568);
  log('MOUNT', { mode: 'fresh-320x568', longest: await playUntilLongest() });
  await fontScale(150);
  await page.waitForTimeout(900);
  await dump('fresh-320x568-150', 3);

  // Case B: rotation path down to 320x568 (the probe-1 path).
  await resize(390, 844);
  await resize(844, 390);
  await resize(1280, 720);
  await resize(390, 844);
  await resize(320, 568);
  await dump('rotated-down-320x568-150', 3);

  // Case C: after one more correct cast (a fresh round at 320x568).
  const moved = await page.evaluate(() => window.__apk3dView2d?.auto() ?? false);
  await settledRound(null).catch(() => false);
  await page.waitForTimeout(1200);
  log('AUTO', { moved });
  await dump('after-cast-320x568-150', 3);
  await page.screenshot({ path: `${dir}/views/review-c-917ee92f-diag-320x568.png`, scale: 'css' });
} catch (e) {
  problems.push(String(e && e.message));
  log('ERROR', { message: String(e && e.message), stack: e.stack });
  process.exitCode = 1;
} finally {
  await cleanup();
  log('CLOSED', { errors, problems });
  if (errors.length || problems.length) process.exitCode = 1;
}
