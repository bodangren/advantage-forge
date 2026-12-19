// Shared helpers of the UX browser review (run 12376, HEAD 78152386). Audit-only driver; no product file is touched.
// Screenshots and snapshots go to /home/daniebo/.cache/opencode-scratch/ux-p4/ (never committed).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const require = createRequire('/home/daniebo/Desktop/advantage-forge/package.json');
export const { chromium } = require('playwright');

export const BASE = 'http://127.0.0.1:5190/';
export const OUT = '/home/daniebo/.cache/opencode-scratch/ux-p4';
mkdirSync(OUT, { recursive: true });

export const DEVICES = {
  P: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  L: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
};

export const savedState = (story, level, game = 'monster-encounters') => ({ level, story, game, helper: true, flat: false, hero: 'knight', looks: {}, unlocked: {} });

export async function launch() {
  // UX_HEADED=1 (with XAUTHORITY set) runs a headed Chromium for WebGL2 when the headless GPU process fails.
  return chromium.launch({ headless: process.env.UX_HEADED !== '1', args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
}

/** rewrites: array of 'index-unreviewed:<story|*>' or 'pack-unapproved:<story|*>' (metadata only, as the test rig does). */
export async function open(browser, device, { saved, query = '?qc=1', rewrites = [], seed } = {}) {
  const spec = DEVICES[device];
  const ctx = await browser.newContext({ viewport: spec.viewport, deviceScaleFactor: spec.deviceScaleFactor, isMobile: spec.isMobile, hasTouch: spec.hasTouch });
  if (seed !== undefined) {
    await ctx.addInitScript(`{
      const real = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (a) => { if (a instanceof Uint32Array && a.length === 1) { a[0] = ${seed} >>> 0; return a; } return real(a); };
    }`);
  }
  if (saved) await ctx.addInitScript(`localStorage.setItem('chibi-quest', '${JSON.stringify(saved)}');`);
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  const errors = [];
  const consoleErrors = [];
  const aborted = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    const host = new URL(url).hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') { aborted.push(url); return route.abort(); }
    const path = new URL(url).pathname;
    const idx = rewrites.filter((r) => r.startsWith('index-unreviewed:')).map((r) => r.split(':')[1]);
    const pk = rewrites.filter((r) => r.startsWith('pack-unapproved:')).map((r) => r.split(':')[1]);
    if (idx.length && /\/stories\/index\.json$/.test(path)) {
      const response = await route.fetch();
      let rows = await response.json();
      rows = rows.map((row) => (idx.includes('*') || idx.includes(row.id) ? { ...row, reviewed: false } : row));
      return route.fulfill({ response, json: rows });
    }
    const m = path.match(/\/stories\/([^/]+)\/story\.json$/);
    if (m && (pk.includes('*') || pk.includes(m[1]))) {
      const response = await route.fetch();
      const pack = await response.json();
      return route.fulfill({ response, json: { ...pack, source: { ...(pack.source || {}), review: { approved: false } } } });
    }
    return route.continue();
  });
  await page.goto(`${BASE}${query}`);
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90000, polling: 250 });
  return { device, ctx, page, errors, consoleErrors, aborted };
}

export async function settle(page) {
  await page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await document.fonts.ready;
  });
  await page.waitForTimeout(350);
}

export async function shot(page, name, opts = {}) {
  const path = `${OUT}/${name}.png`;
  await page.screenshot({ path, ...opts });
  return path;
}

export async function aria(page, name, selector = 'body') {
  const text = await page.locator(selector).first().ariaSnapshot();
  const path = `${OUT}/${name}.aria.txt`;
  writeFileSync(path, text);
  return { path, text };
}

export const log = (...a) => console.log(...a);
export const save = (name, obj) => writeFileSync(`${OUT}/${name}.json`, JSON.stringify(obj, null, 2));
