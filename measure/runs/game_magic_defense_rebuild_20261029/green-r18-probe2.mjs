import { createServer } from 'vite';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const OUT = 'measure/runs/game_magic_defense_rebuild_20261029/views';
const server = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
let browser;
const seed = (page) => page.addInitScript(() => { const o = Crypto.prototype.getRandomValues; let first = true; Crypto.prototype.getRandomValues = function (a) { if (first && a instanceof Uint32Array && a.length === 1) { first = false; a[0] = 14; return a; } return o.call(this, a); }; });
const sel = '.card.on [data-choice]';
const mount = async (page, base) => {
  await page.goto(`${base}?qc=1&renderer=three&stories=fixtures`, { timeout: 90000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90000 });
  await page.locator('[data-helper]').uncheck();
  await page.click('[data-story="pip-and-the-red-car"]'); await page.click('[data-game="magic-defense"]'); await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para'); await page.click('[data-next]'); await page.click('.briefing-screen.on [data-start]');
  await page.waitForSelector(sel, { timeout: 90000 });
};
const STAGE_URL = '/@fs' + process.cwd() + '/src/apk3d/stage/stage.ts';
const THREE_URL = '/@fs' + process.cwd() + '/node_modules/three/build/three.module.js';
const capture = (page) => page.evaluate(`(async () => { const mod = await import(${JSON.stringify(STAGE_URL)}); const proto = mod.Stage3D.prototype; if (!proto.__p) { proto.__p = true; const o = proto.screenOfPoint; proto.screenOfPoint = function (pt) { window.__mdStage = this; return o.call(this, pt); }; } return true; })()`);
const mages = (page) => page.evaluate(`(async () => { const three = await import(${JSON.stringify(THREE_URL)}); const stage = window.__mdStage; const cr = document.querySelector('canvas').getBoundingClientRect(); const out = []; for (let f = 0; f < 40; f++) { await new Promise(requestAnimationFrame); let i = 0; for (const a of stage.actors) { if (a.kind !== 'skeleton-mage') continue; const b = new three.Box3().setFromObject(a.root, true); const xs = [], ys = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const p = stage.screenOfPoint(new three.Vector3(x, y, z)); xs.push(p.x + cr.left); ys.push(p.y + cr.top); } const r = { l: Math.min(...xs), t: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) }; const o = out[i] ?? (out[i] = { ...r }); o.l = Math.min(o.l, r.l); o.t = Math.min(o.t, r.t); o.r = Math.max(o.r, r.r); o.b = Math.max(o.b, r.b); i++; } } return out.map((o) => [o.l, o.t, o.r, o.b].map((v) => +v.toFixed(1))); })()`);
const info = (page) => page.evaluate(() => [...document.querySelectorAll('.md-tag')].map((el) => { const r = el.getBoundingClientRect(); const b = el.querySelector('b'); return { text: b.textContent, box: [r.left, r.top, r.right, r.bottom].map((v) => +v.toFixed(1)), renderedPx: +(parseFloat(getComputedStyle(b).fontSize) * (new DOMMatrix(getComputedStyle(el).transform).a || 1)).toFixed(2) }; }));
const font = (page, p) => page.evaluate((s) => { document.getElementById('f')?.remove(); const st = document.createElement('style'); st.id = 'f'; st.textContent = `.md-tag b{font-size:${18 * s / 100}px!important}.md-tag small{font-size:${11 * s / 100}px!important}`; document.head.append(st); }, p);
try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
  const play = async (page) => {
    for (let i = 0; i < 8; i++) {
      const s = await page.evaluate(() => window.__apk3d.game().state());
      const ans = s.round.choices.find((c) => !c.blocked && c.term === s.targets.find((t) => t.id === s.round.wordId)?.term);
      await page.click(`${sel}[data-choice="${ans.index}"]`);
      await page.waitForFunction((prev) => { const el = document.querySelector('.card.on .prompt'); return el && el.textContent !== prev && !document.querySelector('.card.on .picked'); }, s.round.prompt, { timeout: 60000 });
      await page.waitForSelector(sel);
    }
    await page.waitForTimeout(1500);
  };
  const a = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true });
  await seed(a); await mount(a, base); await play(a); await capture(a);
  await a.setViewportSize({ width: 390, height: 844 }); await a.waitForTimeout(3000);
  console.log('RESIZED tags', JSON.stringify(await info(a)));
  const cam = (page) => page.evaluate(() => { const s = window.__mdStage; return JSON.stringify({ region: s.region, pos: s.camera.position.toArray().map((v) => +v.toFixed(3)), fov: s.camera.fov, aspect: s.camera.aspect, size: [s.canvas.clientWidth, s.canvas.clientHeight], held: window.__apk3dGame.sim.state.missiles.length, tags: [...document.querySelectorAll('.md-tag')].map((e) => [e.offsetWidth, e.offsetHeight, e.style.maxWidth, e.style.transform, e.className, getComputedStyle(e.querySelector('b')).fontSize]), root: [document.querySelector('.md-game').clientWidth, document.querySelector('.md-game').clientHeight] }); });
  console.log('RESIZED cam', await cam(a));
  console.log('RESIZED mages', JSON.stringify(await mages(a)));
  const b = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await seed(b); await mount(b, base); await play(b); await capture(b); await b.waitForTimeout(3000);
  console.log('FRESH tags', JSON.stringify(await info(b)));
  console.log('FRESH cam', await cam(b));
  console.log('FRESH mages', JSON.stringify(await mages(b)));
} catch (e) { console.error('ERR', e); process.exitCode = 1; } finally { await browser?.close(); await server.close(); console.log('CLOSED'); }
