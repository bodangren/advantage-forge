import { appendFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

// Review C r25 independent 2D probe (audited head 917ee92f).
// Checks, in a real browser: drawn chips vs native buttons, rail vs answers,
// non-uniform stretch, and the plan.md layout-spec rows at the five viewports
// of the brief. Writes one JSON line per sample to its own probe log.

const dir = 'measure/runs/game_magic_defense_rebuild_20261029';
const PROBE_LOG = `${dir}/review-c-917ee92f-probe.log`;
const STORY_ID = 'pip-and-the-red-car';
const LONGEST_LABEL = 'การทำงานเป็นทีม';
const CARD2D_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/view2d/card2d.ts')}`;
const SCENE2D_URL = `/@fs${resolve(process.cwd(), 'src/games/magic-defense/view2d/scene2d.ts')}`;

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
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 1 });
page.on('pageerror', (e) => errors.push(e.message));

// Never leak the browser or the vite server on a crash outside the try block.
let cleaned = false;
const cleanup = async () => {
  if (cleaned) return;
  cleaned = true;
  await page.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
};
process.on('uncaughtException', async (e) => {
  console.log('FATAL', String(e && e.message));
  await cleanup();
  process.exit(1);
});
process.on('SIGTERM', async () => {
  await cleanup();
  process.exit(143);
});

await page.addInitScript(() => {
  const original = Crypto.prototype.getRandomValues;
  let used = false;
  Crypto.prototype.getRandomValues = function (a) {
    if (!used && a instanceof Uint32Array && a.length === 1) {
      used = true;
      a[0] = 14; // host shifts right one bit -> seed 7
      return a;
    }
    return original.call(this, a);
  };
});
await page.route('**/stories/pip-and-the-red-car/story.json', (r) => r.fulfill({ json: crowdedStory() }));

const base = server.resolvedUrls.local[0];
await page.goto(`${base}?qc=1&renderer=phaser&stories=fixtures`, { timeout: 90_000 });
await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90_000 });

// Capture the live Card2D and the live 2D stage before the game mounts.
await page.evaluate(async ({ cardUrl, sceneUrl }) => {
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
  const stage = await import(sceneUrl);
  const sp = stage.MissileStage2D.prototype;
  if (!sp.__reviewPatched) {
    sp.__reviewPatched = true;
    const mp = sp.missilePoint;
    sp.missilePoint = function (id) {
      window.__reviewStage = this;
      return mp.call(this, id);
    };
  }
  return true;
}, { cardUrl: CARD2D_URL, sceneUrl: SCENE2D_URL });

await page.locator('[data-helper]').uncheck();
await page.click(`[data-story="${STORY_ID}"]`);
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.click('.briefing-screen.on [data-start]');
await page.waitForSelector('.apk2d-answer:not(:disabled)', { timeout: 120_000 });
await page.waitForTimeout(1500);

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
  const prompt = await page.evaluate(() => {
    const state = window.__apk3dView2d?.state();
    return state?.missiles.find((m) => m.id === state.activeMissileId)?.prompt ?? null;
  });
  return !!prompt && prompt.includes(LONGEST_LABEL);
}

const reached = await playUntilLongest();
log('LONGEST', { reached });
if (!reached) process.exitCode = 1;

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
        const card = window.__reviewCard;
        const canvas = card?.scene?.game?.canvas;
        const rect = canvas?.getBoundingClientRect();
        const state = hook?.state();
        return (
          innerWidth === want.width &&
          innerHeight === want.height &&
          !!hook &&
          !hook.busy() &&
          state?.phase === 'playing' &&
          state.missiles.length > 0 &&
          !!rect &&
          rect.width > 0 &&
          rect.height > 0 &&
          document.querySelectorAll('.md-rail-item').length === state.missiles.length &&
          !!document.querySelector('.apk2d-answer:not(:disabled)')
        );
      }, { width: w, height: h })
      .catch(() => false);
    if (ok) {
      await page.waitForTimeout(700);
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      );
      return true;
    }
    await page.waitForTimeout(250);
  }
  return false;
}

/** Waits only for the viewport to match; the cover may disable the answers. */
async function resizeRaw(w, h) {
  await page.setViewportSize({ width: w, height: h });
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const ok = await page.evaluate((want) => innerWidth === want.width && innerHeight === want.height, {
      width: w,
      height: h,
    });
    if (ok) {
      await page.waitForTimeout(900);
      return true;
    }
    await page.waitForTimeout(250);
  }
  return false;
}

const SAMPLE = `(() => {
  const boxOf = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  const visible = (el) => { const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden'; };
  const card = window.__reviewCard;
  const game = card?.scene?.game ?? null;
  const canvas = game?.canvas ?? null;
  const canvasRect = canvas ? canvas.getBoundingClientRect() : null;
  const rw = game?.scale?.width ?? 0;
  const rh = game?.scale?.height ?? 0;
  const sx = canvasRect && rw > 0 ? canvasRect.width / rw : 0;
  const sy = canvasRect && rh > 0 ? canvasRect.height / rh : 0;
  const aspectDrift = canvasRect && rw > 0 && rh > 0 && canvasRect.height > 0
    ? Math.abs(canvasRect.width / canvasRect.height - rw / rh) / (rw / rh) : null;
  const boxPos = card?.box ?? { x: 0, y: 0 };
  const chips = (card?.answerChips ?? []).map((chip, i) => {
    const gx = boxPos.x + chip.x;
    const gy = boxPos.y + chip.y;
    return { id: card?.answerIds?.[i] ?? String(i), box: {
      left: (canvasRect?.left ?? 0) + (gx - chip.width / 2) * sx,
      top: (canvasRect?.top ?? 0) + (gy - chip.height / 2) * sy,
      right: (canvasRect?.left ?? 0) + (gx + chip.width / 2) * sx,
      bottom: (canvasRect?.top ?? 0) + (gy + chip.height / 2) * sy } };
  });
  const buttons = [...document.querySelectorAll('.apk2d-answer')].filter(visible).map((el) => ({
    id: el.dataset.id ?? '', box: boxOf(el.getBoundingClientRect()), disabled: el.disabled === true }));
  const rail = document.querySelector('.md-rail');
  const railBox = rail ? boxOf(rail.getBoundingClientRect()) : null;
  const railStyle = rail ? getComputedStyle(rail) : null;
  const clip = rail && railStyle ? {
    left: railBox.left + rail.clientLeft, top: railBox.top + rail.clientTop,
    right: railBox.left + rail.clientLeft + rail.clientWidth,
    bottom: railBox.top + rail.clientTop + rail.clientHeight,
    overflowY: railStyle.overflowY, scrollHeight: rail.scrollHeight, clientHeight: rail.clientHeight } : null;
  const items = [...document.querySelectorAll('.md-rail-item')].map((el) => {
    const r = boxOf(el.getBoundingClientRect());
    const b = el.querySelector('b, .md-meaning');
    const fontPx = b ? parseFloat(getComputedStyle(b).fontSize) || 0 : parseFloat(getComputedStyle(el).fontSize) || 0;
    const vis = clip ? {
      left: Math.max(r.left, clip.left), top: Math.max(r.top, clip.top),
      right: Math.min(r.right, clip.right), bottom: Math.min(r.bottom, clip.bottom) } : r;
    return { key: el.dataset.missile ?? '', active: el.classList.contains('active'),
      box: r, visible: vis, fontPx, scrollHeight: b ? b.scrollHeight : 0, clientHeight: b ? b.clientHeight : 0,
      sW: b ? b.scrollWidth : 0, cW: b ? b.clientWidth : 0,
      meaning: (b ? b.textContent : el.textContent).slice(0, 40) };
  });
  // Rendered paper box (drawn), mapped through the live canvas geometry.
  const area = card && typeof card.area === 'function' ? card.area() : null;
  let paper = null;
  if (area && canvasRect && rw > 0 && rh > 0) {
    const renderedH = typeof card.y === 'number' ? card.y : area.height;
    paper = { left: canvasRect.left + boxPos.x * sx, top: canvasRect.top + boxPos.y * sy,
      right: canvasRect.left + (boxPos.x + area.width) * sx,
      bottom: canvasRect.top + (boxPos.y + renderedH) * sy };
  }
  const hudEl = document.querySelector('.md2d-controls');
  const hud = hudEl ? boxOf(hudEl.getBoundingClientRect()) : null;
  const mages = [];
  const stage = window.__reviewStage;
  if (stage && canvasRect && game && game.scale) {
    const world = stage.world; const ws = stage.scale;
    for (const entry of stage.mages ? stage.mages.values() : []) {
      const s = entry.sprite; if (!s) continue;
      const dw = s.displayWidth; const dh = s.displayHeight; if (!(dw > 0 && dh > 0)) continue;
      const l = world.x + (s.x - dw * (s.originX ?? 0.5)) * ws;
      const t = world.y + (s.y - dh * (s.originY ?? 0.5)) * ws;
      const gw = dw * ws; const gh = dh * ws;
      mages.push({ left: canvasRect.left + l * sx, top: canvasRect.top + t * sy,
        right: canvasRect.left + (l + gw) * sx, bottom: canvasRect.top + (t + gh) * sy });
    }
  }
  const coverEl = document.querySelector('.apk3d-turn');
  const cover = coverEl && getComputedStyle(coverEl).display !== 'none' ? boxOf(coverEl.getBoundingClientRect()) : null;
  const state = window.__apk3dView2d?.state();
  return { viewport: { w: innerWidth, h: innerHeight },
    canvas: canvasRect ? boxOf(canvasRect) : null,
    rendering: { rw, rh, bw: canvas ? canvas.width : 0, bh: canvas ? canvas.height : 0 },
    sx, sy, aspectDrift,
    chips, buttons, rail: railBox, clip, items, paper, hud, mages, cover,
    held: state?.missiles.length ?? 0,
    active: state?.missiles.find((m) => m.id === state?.activeMissileId)?.prompt?.slice(0, 40) ?? null };
})()`;

function overlapArea(a, b) {
  return (
    Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  );
}
function areaOf(b) {
  return Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);
}
function hits(a, b, tol = 0.5) {
  return a.left < b.right - tol && a.right > b.left + tol && a.top < b.bottom - tol && a.bottom > b.top + tol;
}
function center(b) {
  return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
}

function evaluateSample(label, pin, problems, info) {
  const fail = (m) => problems.push(`${label}: ${m}`);
  const out = { label, viewport: pin.viewport, held: pin.held, active: pin.active };

  // 1. No non-uniform stretch: the CSS canvas box must match the rendering box.
  const cssAspect = pin.canvas ? (pin.canvas.right - pin.canvas.left) / (pin.canvas.bottom - pin.canvas.top) : 0;
  const rendAspect = pin.rendering.rh > 0 ? pin.rendering.rw / pin.rendering.rh : 0;
  out.stretch = {
    sx: +pin.sx.toFixed(4),
    sy: +pin.sy.toFixed(4),
    drift: pin.aspectDrift === null ? null : +(pin.aspectDrift * 100).toFixed(3),
    cssAspect: +cssAspect.toFixed(4),
    renderingAspect: +rendAspect.toFixed(4),
  };
  if (pin.canvas && (pin.aspectDrift === null || pin.aspectDrift > 0.01)) {
    fail(`canvas aspect drift ${(pin.aspectDrift * 100).toFixed(2)}% (non-uniform stretch)`);
  }
  if (pin.canvas && Math.abs(pin.sx - pin.sy) > 0.005) {
    fail(`scaleX ${pin.sx.toFixed(4)} != scaleY ${pin.sy.toFixed(4)} (non-uniform stretch)`);
  }

  // 2. Drawn chips and native buttons share one coordinate space.
  out.chipButton = [];
  if (pin.chips.length === 0) fail('no drawn answer chips are sampled (vacuous geometry check)');
  for (const chip of pin.chips) {
    const ranked = pin.buttons
      .map((btn) => ({ btn, ov: overlapArea(chip.box, btn.box) }))
      .sort((a, b) => b.ov - a.ov);
    const best = ranked[0];
    const c1 = center(chip.box);
    const c2 = best ? center(best.btn.box) : { x: NaN, y: NaN };
    const ratio = best && areaOf(best.btn.box) > 0 ? best.ov / Math.min(areaOf(chip.box), areaOf(best.btn.box)) : 0;
    const dist = best ? Math.hypot(c1.x - c2.x, c1.y - c2.y) : Infinity;
    const row = { chip: chip.id, overlapPct: +(ratio * 100).toFixed(1), centerDist: +dist.toFixed(1) };
    out.chipButton.push(row);
    if (!(ratio >= 0.7)) fail(`chip ${chip.id} overlaps its best button ${(ratio * 100).toFixed(1)}% (< 70%)`);
    if (!(dist <= 6)) fail(`chip ${chip.id} centre is ${dist.toFixed(1)} px from its button centre`);
    if (best && best.btn.id !== chip.id) fail(`chip ${chip.id} matches button ${best.btn.id} (id mismatch)`);
  }
  // buttons must be centred on chips too (each button matches a chip)
  for (const btn of pin.buttons) {
    const best = pin.chips.map((c) => ({ c, ov: overlapArea(c.box, btn.box) })).sort((a, b) => b.ov - a.ov)[0];
    const ratio = best && areaOf(btn.box) > 0 ? best.ov / Math.min(areaOf(best.c.box), areaOf(btn.box)) : 0;
    if (!(ratio >= 0.7)) fail(`button ${btn.id} sits ${(ratio * 100).toFixed(1)}% on its best chip (< 70%)`);
    if (areaOf(btn.box) > 0 && (btn.box.right - btn.box.left < 44 || btn.box.bottom - btn.box.top < 44)) {
      fail(`button ${btn.id} target ${ (btn.box.right - btn.box.left).toFixed(0)}x${(btn.box.bottom - btn.box.top).toFixed(0)} px (< 44)`);
    }
  }
  for (let i = 0; i < pin.buttons.length; i += 1) {
    for (let j = i + 1; j < pin.buttons.length; j += 1) {
      const ov = overlapArea(pin.buttons[i].box, pin.buttons[j].box);
      if (ov > 0.5) fail(`buttons ${pin.buttons[i].id} and ${pin.buttons[j].id} overlap by ${ov.toFixed(1)} px^2`);
    }
  }

  // 3. The rail covers no answer: rail box and each visible item vs chips and buttons.
  out.railAnswer = [];
  if (!pin.rail) fail('no meaning rail box');
  else {
    const answers = [...pin.chips.map((c) => ({ k: `chip ${c.id}`, b: c.box })), ...pin.buttons.map((b) => ({ k: `button ${b.id}`, b: b.box }))];
    for (const a of answers) {
      const ov = overlapArea(pin.rail, a.b);
      out.railAnswer.push({ answer: a.k, railOverlapPx2: +ov.toFixed(1) });
      if (ov > 0.5) fail(`rail box covers ${a.k} by ${ov.toFixed(1)} CSS px^2`);
      for (const item of pin.items) {
        const ov2 = overlapArea(item.visible, a.b);
        if (ov2 > 0.5) fail(`rail item "${item.meaning.slice(0, 18)}" covers ${a.k} by ${ov2.toFixed(1)} CSS px^2`);
      }
    }
    // answers must be fully inside the viewport
    for (const a of answers) {
      if (a.b.left < -0.5 || a.b.top < -0.5 || a.b.right > pin.viewport.w + 0.5 || a.b.bottom > pin.viewport.h + 0.5) {
        fail(`${a.k} leaves the viewport: ${JSON.stringify(a.b)}`);
      }
    }
  }

  // 4. Layout-spec rows.
  out.layout = {};
  if (pin.paper) {
    out.layout.paper = pin.paper;
    if (pin.rail) {
      const ov = overlapArea(pin.rail, pin.paper);
      if (ov > 0.5) fail(`rail box overlaps the rendered paper by ${ov.toFixed(1)} px^2 (0 px keep-out)`);
      for (const item of pin.items) {
        const ov2 = overlapArea(item.visible, pin.paper);
        if (ov2 > 0.5) fail(`rail item overlaps the rendered paper by ${ov2.toFixed(1)} px^2`);
      }
    }
    for (const [i, m] of pin.mages.entries()) {
      const ov = overlapArea(m, pin.paper);
      if (ov > 0.5) fail(`mage ${i} overlaps the rendered paper by ${ov.toFixed(1)} px^2`);
    }
  } else fail('rendered paper box not sampled (vacuous card keep-out)');
  const portrait = pin.hud && pin.rail && pin.paper && pin.viewport.h >= pin.viewport.w;
  if (portrait) {
    const freeTop = pin.hud.bottom;
    const cardTop = pin.paper.top;
    const freeHeight = cardTop - freeTop;
    const sceneHeight = pin.rail.top - freeTop;
    const share = freeHeight > 0 ? sceneHeight / freeHeight : 0;
    out.layout.sceneSharePct = +(share * 100).toFixed(1);
    if (!(share >= 0.55)) fail(`scene keeps ${(share * 100).toFixed(1)}% of free height (< 55%)`);
    if (pin.rail.bottom > cardTop + 0.5) fail(`rail bottom ${pin.rail.bottom.toFixed(1)} passes paper top ${cardTop.toFixed(1)}`);
  } else if (pin.rail) {
    const railLeftFrac = pin.rail.left / pin.viewport.w;
    const railHeight = pin.rail.bottom - pin.rail.top;
    out.layout.railLeftPct = +(railLeftFrac * 100).toFixed(1);
    out.layout.railHeight = +railHeight.toFixed(1);
    if (railLeftFrac < 0.5 - 0.001) fail(`wide rail left edge at ${(railLeftFrac * 100).toFixed(1)}% (< 50% of width)`);
    if (!(railHeight >= 40)) fail(`wide rail draws ${railHeight.toFixed(1)} px tall (< 40; the scene collapses)`);
    if (pin.hud && pin.rail.top > pin.hud.bottom + 8) {
      fail(`wide rail top ${pin.rail.top.toFixed(1)} starts below the free top ${pin.hud.bottom.toFixed(1)} (the column must fill the free height)`);
    }
    for (const [i, m] of pin.mages.entries()) {
      if (m.right > pin.rail.left + 0.5) fail(`mage ${i} right edge ${m.right.toFixed(1)} enters the rail column (${pin.rail.left.toFixed(1)})`);
    }
  }
  out.layout.mages = pin.mages.map((m) => +(m.bottom - m.top).toFixed(1));
  if (pin.mages.length === 0) fail('no mage boxes sampled (vacuous mage floor)');
  for (const [i, m] of pin.mages.entries()) {
    const h = m.bottom - m.top;
    if (!(h >= 24)) fail(`mage ${i} is ${h.toFixed(1)} CSS px (< 24)`);
    if (pin.hud && m.top < pin.hud.bottom - 0.5) fail(`mage ${i} starts ${m.top.toFixed(1)} above the HUD bottom ${pin.hud.bottom.toFixed(1)}`);
    if (portrait && pin.rail && m.bottom > pin.rail.top + 0.5) fail(`mage ${i} ends ${m.bottom.toFixed(1)} below the rail top ${pin.rail.top.toFixed(1)}`);
  }
  const fonts = pin.items.map((i) => i.fontPx);
  out.layout.thaiMinPx = fonts.length ? Math.min(...fonts) : 0;
  for (const item of pin.items) {
    if (item.fontPx < 11) fail(`rail meaning "${item.meaning.slice(0, 18)}" renders ${item.fontPx.toFixed(1)} px (< 11)`);
    if (item.scrollHeight > item.clientHeight + 1) fail(`rail meaning "${item.meaning.slice(0, 18)}" is clipped inside its item`);
    if (item.sW > item.cW + 1) fail(`rail meaning "${item.meaning.slice(0, 18)}" overflows horizontally`);
  }
  if (pin.clip) {
    out.layout.railScroll = {
      overflowY: pin.clip.overflowY,
      scrollHeight: pin.clip.scrollHeight,
      clientHeight: pin.clip.clientHeight,
    };
    if (pin.clip.overflowY === 'visible') fail('rail does not scroll vertically (overflow-y: visible)');
  }
  if (pin.cover) fail('the turn cover shows on a playable size');
  info.push(out);
  return out;
}

const info = [];
const problems = [];
const frames = [];

async function sample(label) {
  const pin = await page.evaluate(SAMPLE);
  const out = evaluateSample(label, pin, problems, info);
  log('SAMPLE', { label, viewport: out.viewport, stretch: out.stretch, chipButton: out.chipButton, layout: out.layout, held: out.held, active: out.active, problems: problems.filter((p) => p.startsWith(`${label}:`)) });
  frames.push(out);
  return pin;
}

try {
  const steps = [
    ['390x844-initial', 390, 844, 100],
    ['844x390-rotated', 844, 390, 100],
    ['1280x720', 1280, 720, 100],
    ['390x844-back', 390, 844, 100],
    ['320x568-150', 320, 568, 150],
  ];
  for (const [label, w, h, pct] of steps) {
    if (pct === 150) await fontScale(150);
    const ok = await resize(w, h);
    if (!ok) problems.push(`${label}: the view never settled at ${w}x${h}`);
    await sample(label);
    await page.screenshot({ path: `${dir}/views/review-c-917ee92f-${label}.png`, scale: 'css' });
  }
  // The kit turn cover at 568x320, then resume.
  const coverSized = await resizeRaw(568, 320);
  const cover = await page.evaluate(() => {
    const el = document.querySelector('.apk3d-turn');
    if (!el || getComputedStyle(el).display === 'none') return null;
    const r = el.getBoundingClientRect();
    const label = (el.textContent || '').trim().slice(0, 80);
    const style = getComputedStyle(el);
    const sample = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return {
      box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
      fills: r.width >= innerWidth - 1 && r.height >= innerHeight - 1,
      label,
      position: style.position,
      centreIsCover: !!sample && (el === sample || el.contains(sample)),
    };
  });
  log('COVER', { viewport: { w: 568, h: 320 }, coverSized, cover });
  if (!coverSized) problems.push('cover-568x320: the viewport never reached 568x320');
  if (!cover) problems.push('cover-568x320: the kit turn cover does not show below 380 px height');
  else {
    if (!cover.fills) problems.push(`cover-568x320: the cover box ${JSON.stringify(cover.box)} does not fill 568x320`);
    if (!cover.centreIsCover) problems.push('cover-568x320: the viewport centre does not hit the cover (controls stay interactive)');
    if (!cover.label) problems.push('cover-568x320: the cover exposes no instruction text');
  }
  await page.screenshot({ path: `${dir}/views/review-c-917ee92f-cover-568x320.png`, scale: 'css' });
  const resumed = await resize(390, 844);
  const after = await page.evaluate(() => {
    const el = document.querySelector('.apk3d-turn');
    return { coverShown: !!el && getComputedStyle(el).display !== 'none' };
  });
  log('RESUME', { resumed, after });
  if (!resumed) problems.push('resume: the view never settled after rotating back from the cover');
  if (after.coverShown) problems.push('resume: the turn cover stays after rotating back to 390x844');
  await sample('390x844-resumed-150');
  await page.screenshot({ path: `${dir}/views/review-c-917ee92f-resume.png`, scale: 'css' });
} catch (e) {
  problems.push(`probe error: ${e.message}`);
  log('ERROR', { message: String(e.message), stack: e.stack });
  process.exitCode = 1;
} finally {
  await cleanup();
  log('CLOSED', { errors, problemCount: problems.length, problems });
  if (errors.length || problems.length) process.exitCode = 1;
}
