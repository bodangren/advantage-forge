import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const STORY_ID = 'pip-and-the-red-car';
const LONGEST = 'การทำงานเป็นทีม';
const renderer = process.env.PROBE_RENDERER ?? 'three';
const width = Number(process.env.PROBE_W ?? 320);
const height = Number(process.env.PROBE_H ?? 568);

function repeatedStory() {
  const base = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8'));
  return {
    ...base,
    vocabulary: base.vocabulary.map((w) => ({ ...w, translation: `${w.translation}/${w.translation}/${w.translation}` })),
  };
}

const server = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.addInitScript(() => {
  const orig = Crypto.prototype.getRandomValues;
  let used = false;
  Crypto.prototype.getRandomValues = function (a) {
    if (!used && a instanceof Uint32Array && a.length === 1) { used = true; a[0] = 14; return a; }
    return orig.call(this, a);
  };
});
await page.route('**/stories/pip-and-the-red-car/story.json', (r) => r.fulfill({ json: repeatedStory() }));
const base = server.resolvedUrls.local[0];
await page.goto(`${base}?qc=1&renderer=${renderer}&stories=fixtures`, { timeout: 90000 });
await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90000 });
await page.locator('[data-helper]').uncheck();
await page.click(`[data-story="${STORY_ID}"]`);
await page.click('[data-game="magic-defense"]');
await page.click('[data-read]');
await page.waitForSelector('.reader.on .para');
await page.click('[data-next]');
await page.click('.briefing-screen.on [data-start]');
if (renderer === 'three') {
  await page.waitForSelector('.card.on [data-choice]', { timeout: 90000 });
} else await page.waitForSelector('.apk2d-answer:not(:disabled)', { timeout: 120000 });
await page.waitForTimeout(1500);

const activePrompt = () => page.evaluate((which) => {
  const state = which === 'three'
    ? window.__apk3dGame?.sim.state
    : window.__apk3dView2d?.state();
  return state?.missiles?.find((m) => m.id === state.activeMissileId)?.prompt ?? null;
}, renderer);
for (let i = 0; i < 12; i += 1) {
  const p = await activePrompt();
  if (p && p.includes(LONGEST)) break;
  if (renderer === 'three') {
    const c = await page.evaluate(() => {
      const s = window.__apk3dGame.sim.state;
      const term = s.targets.find((t) => t.id === s.round.wordId)?.term;
      return s.round.choices.find((x) => !x.blocked && x.term === term)?.index;
    });
    if (c === undefined) break;
    await page.click(`.card.on [data-choice="${c}"]`);
    await page.waitForTimeout(1800);
  } else {
    const moved = await page.evaluate(() => window.__apk3dView2d?.auto());
    if (!moved) break;
    await page.waitForTimeout(2200);
  }
}
await page.evaluate(() => {
  document.getElementById('probe-font')?.remove();
  const s = document.createElement('style');
  s.id = 'probe-font';
  s.textContent = '.md-rail-item,.md-rail-item b,.md-meaning{font-size:27px!important}';
  document.head.append(s);
});
await page.waitForTimeout(1500);
await page.evaluate(() => {
  const s = document.createElement('style');
  s.id = 'probe-css';
  s.textContent = `
    .md-rail, .md-rail.compact, .md-rail.compact.many.tight { display:flex !important; flex-wrap:nowrap !important; overflow-x:auto !important; overflow-y:hidden !important; align-items:stretch !important; }
    .md-rail-item, .md-rail.compact .md-rail-item, .md-rail.compact.many.tight .md-rail-item { flex:0 0 calc(100% - 8px) !important; min-width:0 !important; max-width:none !important; width:calc(100% - 8px) !important; height:auto !important; min-height:0 !important; padding:0 1px !important; border-width:1px !important; gap:2px !important; overflow:visible !important; }
    .md-rail.compact.many.tight .md-rail-item.active { grid-column:auto !important; grid-row:auto !important; }
    .md-rail .md-meaning, .md-rail.compact.many.tight .md-meaning { max-height:none !important; overflow:visible !important; flex:1 !important; line-height:1.0 !important; height:auto !important; }
    .md-marker, .md-rail.compact.many.tight .md-marker { position:absolute !important; left:2px !important; top:2px !important; min-width:14px !important; height:14px !important; font-size:10px !important; } .md-rail-item { padding-left:18px !important; }
    .md-active-mark { display:none !important; }
  `;
  document.head.append(s);
});
await page.evaluate(() => { for (const w of document.querySelectorAll('.md-rail wbr')) w.remove(); });
await page.waitForTimeout(2000);

const facts = await page.evaluate((which) => {
  const box = (r) => ({ l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1) });
  const rail = document.querySelector('.md-rail');
  const railBox = rail ? box(rail.getBoundingClientRect()) : null;
  const top = which === 'three' ? document.querySelector('.md-status') : document.querySelector('.md2d-controls');
  const items = [...document.querySelectorAll('.md-rail-item')].map((el) => {
    const b = el.querySelector('b, .md-meaning');
    const cs = b ? getComputedStyle(b) : null;
    return {
      marker: el.getAttribute('data-marker'),
      active: el.getAttribute('data-active'),
      text: (b?.textContent ?? '').slice(0, 40),
      box: box(el.getBoundingClientRect()),
      meaningBox: b ? box(b.getBoundingClientRect()) : null,
      font: cs?.fontSize,
      lineHeight: cs?.lineHeight,
      sH: b?.scrollHeight, cH: b?.clientHeight, sW: b?.scrollWidth, cW: b?.clientWidth,
      itemSH: el.scrollHeight, itemCH: el.clientHeight,
    };
  });
  const card = which === 'three' ? document.querySelector('.card.on') : null;
  const state = which === 'three' ? window.__apk3dGame.sim.state : window.__apk3dView2d.state();
  const fb = document.querySelector('[data-choice]');
  return {
    prompt: state.missiles.find((m) => m.id === state.activeMissileId)?.prompt,
    viewport: { w: innerWidth, h: innerHeight },
    rail: railBox,
    railScroll: rail ? { sH: rail.scrollHeight, cH: rail.clientHeight, sW: rail.scrollWidth, cW: rail.clientWidth, cls: rail.className, maxH: rail.style.maxHeight, h: rail.style.height, bottom: rail.style.bottom } : null,
    top: top ? box(top.getBoundingClientRect()) : null,
    card: card ? box(card.getBoundingClientRect()) : null,
    items,
  };
}, renderer);
console.log(JSON.stringify(facts, null, 2));
await page.screenshot({ path: `measure/runs/game_magic_defense_rebuild_20261029/views/green-r23-probe-${renderer}-${width}x${height}.png` });
await page.close();
await browser.close();
await server.close();
