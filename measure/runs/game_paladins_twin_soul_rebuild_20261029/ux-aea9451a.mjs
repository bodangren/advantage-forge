import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const renderer = process.argv[2];
const delta = process.argv[3] === 'delta';
const dir = resolve(`measure/runs/game_paladins_twin_soul_rebuild_20261029/ux-${delta ? 'db1574dd' : 'aea9451a'}`);
mkdirSync(dir, { recursive: true });
const server = await createServer({
  configFile: 'vite.demo.config.ts', logLevel: 'error',
  server: { port: 0, hmr: false, watch: null }, optimizeDeps: { include: ['phaser'] },
});
let browser, page;
const log = (label, value) => console.log(renderer, label, JSON.stringify(value));
const errors = [];
const portrait = { width: 390, height: 844 };
const cover = { width: 844, height: 390 };
const wide = { width: 1280, height: 720 };
const state = () => page.evaluate(() => {
  const g = window.__apk3d.game();
  return g ? { state: g.state(), busy: g.busy(), scene: g.scene() } : null;
});
const ready = () => page.waitForFunction(() => {
  const g = window.__apk3d.game();
  return g && !g.busy() && g.state().target;
}, null, { timeout: 15000, polling: 150 });
const shot = async (label, ax = true) => {
  const name = `${renderer}-${label}`;
  await page.screenshot({ path: `${dir}/${name}.png`, timeout: 15000 });
  if (ax) writeFileSync(`${dir}/${name}.ax.txt`, await page.locator('body').ariaSnapshot({ timeout: 15000 }));
  log('capture', name);
};
const dom = () => page.evaluate(() => {
  const box = (e) => {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    return { text: e.innerText, name: e.getAttribute('aria-label'), x: r.x, y: r.y,
      w: r.width, h: r.height, font: s.fontSize, scroll: e.scrollHeight, client: e.clientHeight,
      disabled: e.disabled ?? false };
  };
  return { viewport: [innerWidth, innerHeight], hud: box(document.querySelector('.pts-hud')),
    prompt: box(document.querySelector('[data-prompt]')), thai: box(document.querySelector('.pts-meaning')),
    targets: [...document.querySelectorAll('button[data-shade-id],button[data-control]')].map(box),
    tags: [...document.querySelectorAll('.pts-shade span')].map(box) };
});
async function mount(qc) {
  page = await browser.newPage({ viewport: portrait, hasTouch: true, deviceScaleFactor: 1 });
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    const orig = Crypto.prototype.getRandomValues;
    let used = false;
    Crypto.prototype.getRandomValues = function (a) {
      if (!used && a instanceof Uint32Array && a.length === 1) { used = true; a[0] = 14; return a; }
      return orig.call(this, a);
    };
  });
  await page.goto(`${server.resolvedUrls.local[0]}?renderer=${renderer}&avatar=wizard${qc ? '&qc=1&stories=fixtures' : ''}`);
  await page.waitForFunction(() => window.__apk3dReady === true, null, { timeout: 15000 });
  await page.evaluate(async (url) => {
    const { Stage3D } = await import(url);
    const old = Stage3D.prototype.frame;
    Stage3D.prototype.frame = function (...args) { window.__uxStage = this; return old.apply(this, args); };
  }, `/@fs${resolve('src/apk3d/stage/stage.ts')}`);
  const helper = page.locator('[data-helper]');
  if (await helper.count() && await helper.isChecked()) await helper.uncheck();
  if (qc) await page.locator('[data-story="pip-is-brave"]').tap();
  await page.locator('[data-game="paladins-twin-soul"]').tap();
  if (await page.locator('[data-read]').count()) {
    await page.locator('[data-read]').tap();
    await page.locator('.reader.on .para').first().waitFor();
    await page.locator('[data-next]').tap();
  }
  await page.locator('.briefing-screen.on [data-start]').tap();
  if (!delta) await shot(qc ? 'start' : 'no-qc-start');
  await page.locator('button[data-shade-id]').first().waitFor();
  if (qc) await ready();
  log('mount', await page.evaluate(() => ({ renderer: window.__apk3d.renderer(), qc3d: !!window.__apk3dGame, qc2d: !!window.__apk3dView2d })));
}
async function teardown() {
  if (!page || page.isClosed()) return;
  try {
    log('teardown', await page.evaluate(async () => {
      await window.__apk3d.go({ name: 'select' });
      window.__uxStage?.pause();
      return { renderer: window.__apk3d.renderer(), game: !!document.querySelector('.game-layer.on'),
        phaserCanvas: !!document.querySelector('.game-layer canvas'), paused: window.__uxStage?.paused };
    }));
  } finally { await page.close(); }
}
try {
  await server.listen();
  log('PROJECT_DEV_URL', server.resolvedUrls.local[0]);
  browser = await chromium.launch({ args: ['--use-angle-gl', '--enable-unsafe-swiftshader'] });
  if (delta) {
    await mount(true);
    const initial = await state();
    const wrong = initial.state.shades.find(x => x.wordId !== initial.state.target.itemId && !x.fallen);
    const labels = () => page.evaluate(() => ({
      chips: [...document.querySelectorAll('.pts-chip')].map(e => ({ text: e.innerText, name: e.getAttribute('aria-label') })),
      controls: [...document.querySelectorAll('[data-control]')].map(e => ({ control: e.getAttribute('data-control'), name: e.getAttribute('aria-label') })),
      find: document.querySelector('.pts-find')?.innerText,
      again: document.querySelector('.pts-again')?.innerText,
      againVisible: getComputedStyle(document.querySelector('.pts-again')).visibility,
      meaning: document.querySelector('.pts-meaning')?.innerText,
    }));
    log('initial-labels', await labels());
    await page.locator(`button[data-shade-id="${wrong.id}"]`).tap();
    await ready();
    const after = await state();
    log('wrong', { word: wrong.term, before: initial.state.courage, after: after.state.courage, fallen: after.state.shades.filter(x => x.fallen).map(x => x.term) });
    log('after-labels', await labels());
    await shot('wrong');
    log('diagnostics', await page.evaluate(() => window.__apk3d.diagnostics));
    await teardown();
  } else if (process.argv[3] === 'keyboard') {
    await mount(false);
    await page.waitForTimeout(1500);
    await shot('no-qc-settled');
    const prior = await page.locator('.pts-hud').innerText();
    const trace = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const target = await page.evaluate(() => ({
        tag: document.activeElement?.tagName,
        word: document.activeElement?.getAttribute('aria-label'),
        shade: document.activeElement?.getAttribute('data-shade-id'),
        focusVisible: document.activeElement?.matches(':focus-visible'),
      }));
      trace.push(target);
      if (target.shade) break;
    }
    log('keyboard-trace', trace);
    if (!trace.at(-1)?.shade) throw Error('Keyboard did not reach a shade');
    await shot('keyboard-focus');
    await page.keyboard.press('Enter');
    await page.waitForFunction((prior) => document.querySelector('.pts-hud')?.innerText !== prior, prior, { timeout: 15000 });
    await shot('keyboard-strike');
    log('keyboard-activation', { before: prior, after: await page.locator('.pts-hud').innerText() });
    await teardown();
  } else {
  await mount(true);
  await shot('390x844');
  log('portrait', await dom());
  const first = await state();
  log('avatar', first.scene.paladin);
  await page.keyboard.press('Tab');
  log('keyboard', await page.evaluate(() => ({ active: document.activeElement?.outerHTML.slice(0, 400) })));
  await page.setViewportSize(cover);
  await page.locator('.apk3d-turn').waitFor();
  await shot('844x390-cover');
  await page.touchscreen.tap(422, 195);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  log('cover-input', { unchanged: JSON.stringify((await state()).state) === JSON.stringify(first.state),
    active: await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200)) });
  await page.setViewportSize(wide);
  await page.locator('.apk3d-turn').waitFor({ state: 'hidden' });
  await page.waitForTimeout(400);
  await shot('1280x720');
  log('wide', await dom());
  await page.setViewportSize(portrait);
  await page.waitForTimeout(400);
  let s = await state();
  const wrong = s.state.shades.find(x => x.wordId !== s.state.target.itemId && !x.fallen);
  await page.locator(`button[data-shade-id="${wrong.id}"]`).tap();
  await ready();
  s = await state();
  log('wrong', { word: wrong.term, courageBefore: first.state.courage, courageAfter: s.state.courage, fallen: s.state.shades.filter(x => x.fallen).map(x => x.term) });
  await shot('wrong');
  const captor = s.state.shades.find(x => x.wordId === s.state.target.itemId && !x.fallen);
  // Sample positions on each render frame while the real touch strike plays.
  await page.evaluate(() => {
    window.__uxFlight = [];
    const tick = () => {
      const g = window.__apk3d.game();
      if (!g) return;
      const souls = g.scene()?.souls;
      if (souls?.length) window.__uxFlight.push({ t: performance.now(), box: souls[0].box });
      if (window.__uxFlight.length < 220) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.locator(`button[data-shade-id="${captor.id}"]`).tap();
  await page.waitForFunction(() => (window.__apk3d.game()?.scene()?.souls.length ?? 0) > 0, null, { timeout: 15000, polling: 50 });
  await shot('soul-release', false);
  await ready();
  s = await state();
  const flight = await page.evaluate(() => window.__uxFlight);
  writeFileSync(`${dir}/${renderer}-flight.json`, JSON.stringify({ captor, samples: flight, landed: s.scene.souls }, null, 2));
  log('right', { word: captor.term, twins: s.state.twins, flightSamples: flight.length, first: flight[0], last: flight.at(-1), landed: s.scene.souls });
  await shot('soul-landed');
  for (let i = 0; i < 30; i++) {
    if (await page.locator('.results.on').count()) break;
    const g = await state();
    if (!g || g.state.phase === 'victory') { await page.locator('.results.on').waitFor(); break; }
    const hit = g.state.shades.find(x => x.wordId === g.state.target?.itemId && !x.fallen);
    if (!hit) throw Error('No live captor');
    await page.locator(`button[data-shade-id="${hit.id}"]`).tap();
    await page.waitForFunction(() => {
      const g = window.__apk3d.game();
      return document.querySelector('.results.on') || !g || g.state().phase === 'victory' || (!g.busy() && g.state().target);
    }, null, { timeout: 15000, polling: 150 });
    const next = await state();
    log('wave', { word: hit.term, twins: next?.state.twins, phase: next?.state.phase });
    if (next?.state.twins === 3) await shot('three-souls');
  }
  await page.locator('.results.on').waitFor();
  await shot('results');
  log('diagnostics', await page.evaluate(() => window.__apk3d.diagnostics));
  await teardown();
  if (renderer === 'phaser') {
    await mount(false);
    await shot('no-qc-390x844');
    await teardown();
  }
  }
} finally {
  try { await teardown(); } finally {
    await browser?.close();
    await server.close();
    log('closed', { errors });
  }
}
