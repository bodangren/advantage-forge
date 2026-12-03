import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = process.cwd();
const out = join(root, 'measure/runs/game_2d_parity_20260928/ux-a7ecbdee');
mkdirSync(out, { recursive: true });
const story = 'mias-balloon-animals', hero = 'knight', look = 'warden';
const pack = JSON.parse(readFileSync(join(root, 'demo/public/assets/apk/primary-chibi-2d/v1/pack.json'), 'utf8'));
if (!pack.files[`${hero}@${look}.idle`]) throw Error('Missing look');
const server = await createServer({
  configFile: join(root, 'vite.demo.config.ts'), logLevel: 'error',
  server: { port: 5584, strictPort: true, hmr: false },
  plugins: [{ name: 'no-watch', config: (c) => { (c.server ??= {}).watch = null; } }],
});
let browser;
try {
  await server.listen();
  const base = server.resolvedUrls!.local[0]!;
  console.log('PROJECT_DEV_URL', base);
  browser = await chromium.launch();
  const sizes = (process.argv.slice(2).length ? process.argv.slice(2) : ['390x844','320x568','844x390','1280x720']);
  for (const tag of sizes) {
    const [width, height] = tag.split('x').map(Number);
    const report = {};
    const record = (key, data) => {
      report[key] = data;
      writeFileSync(join(out, `${tag}-interactions.json`), JSON.stringify(report, null, 2));
      console.log(tag, key, JSON.stringify(data));
    };
    const context = async (webgl, preset, game = 'potion-rush') => {
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, deviceScaleFactor: 1 });
      await ctx.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
      await ctx.addInitScript(({ webgl, seed }) => {
        if (!sessionStorage.getItem('ux-seeded')) {
          localStorage.setItem('chibi-quest', JSON.stringify(seed));
          sessionStorage.setItem('ux-seeded','1');
        }
        if (!webgl) {
          const orig = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(type, ...args) {
            return type === 'webgl2' ? null : orig.call(this, type, ...args);
          };
        }
        const origRandom = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = function(a) {
          if (a instanceof Uint32Array && a.length === 1) { a[0] = 12345; return a; }
          return origRandom(a);
        };
      }, { webgl, seed: { level:'A0', story, game, helper:true, flat:false, hero, looks:{[hero]:preset}, unlocked:{[hero]:[look]} } });
      return ctx;
    };
    const ready = async (p, query='?qc=1') => {
      await p.goto(base + query);
      await p.waitForFunction(() => window.__apk3dReady === true, undefined, {timeout:60000});
      await p.locator('.selector.on [data-read]:enabled').waitFor({timeout:15000});
      await p.waitForTimeout(700);
    };
    const shot = (p, name) => p.screenshot({path: join(out, `${tag}-${name}.png`), timeout:20000});
    const ax = async (p, name) => {
      const client = await p.context().newCDPSession(p);
      const data = await client.send('Accessibility.getFullAXTree');
      writeFileSync(join(out,`${tag}-${name}-ax.json`), JSON.stringify(data.nodes.filter(n => !n.ignored).map(n => ({role:n.role?.value,name:n.name?.value,properties:n.properties?.map(x=>[x.name,x.value.value])})),null,2));
      await client.detach();
    };
    const state = p => p.evaluate(() => ({
      backdrop:getComputedStyle(document.querySelector('.app')).backgroundImage,
      flat:JSON.parse(localStorage.getItem('chibi-quest')).flat,
      choice: JSON.parse(localStorage.getItem('chibi-quest')).looks,
      stage: !document.querySelector('.stage').classList.contains('off'),
      renderer:window.__apk3d.renderer(),
      route:window.__apk3d.route(),
    }));
    const measure = p => p.evaluate(`(() => {
      const box = el => {const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
      const selectors=['.selector','.brand','.sheet','.levels','.heroes','.looks','[data-stories]','[data-games]','[data-flat]','[data-read]'];
      return {viewport:[innerWidth,innerHeight],items:selectors.map(s=>{const el=document.querySelector(s);return {s,...box(el),scroll:[el.scrollWidth,el.scrollHeight],client:[el.clientWidth,el.clientHeight],overflow:getComputedStyle(el).overflowX};}),
        levelChips:[...document.querySelectorAll('.lvl')].map(el=>({text:el.innerText,...box(el)})),
        selectedLook:document.querySelector('.look.on')?.innerText,
        selectedGame:document.querySelector('.game-card.sel')?.innerText};
    })()`);
    const start = async (p, game, label) => {
      const card = p.locator(`[data-game="${game}"]`);
      if (await card.count()) {
        await card.tap();
        await p.locator('[data-read]').tap();
      } else {
        record(`${label}-route-note`,'Game not offered for this story; use the QC read route.');
        await p.evaluate(({story,game})=>void window.__apk3d.go({name:'read',story,game}),{story,game});
      }
      await p.locator('.reader.on [data-next]').tap();
      await p.locator('.briefing-screen.on [data-start]').waitFor();
      await p.waitForTimeout(700);
      record(`${label}-briefing`,await state(p));
      await shot(p,`${label}-briefing`);
      await p.locator('.briefing-screen.on [data-start]').tap();
      if (tag === '844x390' && game === 'potion-rush') {
        await p.waitForTimeout(1200);
        await shot(p,`${label}-orientation`);
        await ax(p,`${label}-orientation`);
        record(`${label}-orientation`,{...await state(p),text:await p.locator('body').innerText()});
        await p.setViewportSize({width:390,height:844});
      }
      try {
        await p.waitForFunction(()=>window.__apk3d.renderer()==='phaser' && !!window.__apk3dView2d,undefined,{timeout:15000});
      } catch (e) {
        await shot(p,`${label}-start-failed`);
        await ax(p,`${label}-start-failed`);
        record(`${label}-start-failed`,{...await state(p),details:await p.evaluate(()=>({text:document.body.innerText,diagnostics:window.__apk3d.diagnostics}))});
        return;
      }
      await p.locator('.game-layer.on canvas').waitFor();
      await p.waitForTimeout(1500);
      await shot(p,label);
      await ax(p,label);
      record(label,await state(p));
    };
    {
      const ctx=await context(false,look);
      try {
        const p=await ctx.newPage();
        const errors=[], requests=[];
        p.on('pageerror', e=>errors.push(String(e)));
        p.on('response',r=>{if(r.url().includes('monster-encounters.png')||r.url().includes('/presets/')) requests.push([r.status(),r.url()]);});
        await ready(p);
        record('no-webgl2', {...await state(p),...await measure(p)});
        await shot(p,'selector-still');
        await ax(p,'selector-still');
        await p.locator('[data-read]').scrollIntoViewIfNeeded();
        await shot(p,'selector-still-bottom');
        const flat=p.locator('[data-flat]');
        await flat.focus();
        await p.keyboard.press('Space');
        record('keyboard-toggle', {...await state(p),checked:await flat.isChecked()});
        await p.reload(); await p.waitForFunction(()=>window.__apk3dReady===true);
        record('reload-after-toggle',{...await state(p),checked:await flat.isChecked()});
        await flat.tap();
        record('touch-toggle',{...await state(p),checked:await flat.isChecked()});
        await ready(p,'?qc=1&renderer=phaser');
        record('forced-selector',{...await state(p),checked:await flat.isChecked()});
        await start(p,'potion-rush','potion-warden');
        record('no-webgl2-requests-errors',{requests,errors});
      } finally {await ctx.close();}
    }
    {
      const ctx=await context(true,look);
      try {
        const p=await ctx.newPage();
        await ready(p);
        await p.waitForTimeout(1000);
        record('webgl2',{...await state(p),...await measure(p)});
        await shot(p,'selector-live'); await ax(p,'selector-live');
        await p.locator('[data-read]').scrollIntoViewIfNeeded();
        await shot(p,'selector-live-bottom');
        const flat=p.locator('[data-flat]');
        await flat.tap();
        record('live-touch-toggle',{...await state(p),checked:await flat.isChecked()});
        await ready(p,'?qc=1&renderer=phaser');
        record('live-forced-selector',{...await state(p),checked:await flat.isChecked()});
        await flat.tap();
        await ready(p,'?qc=1');
        record('live-restored-selector',{...await state(p),checked:await flat.isChecked()});
      } finally {await ctx.close();}
    }
    for (const [game,preset,label] of [['potion-rush','default','potion-default'],['gryphon-patrol',look,'gryphon-warden'],['gryphon-patrol','default','gryphon-default']]) {
      const ctx=await context(false,preset,game);
      try {
        const p=await ctx.newPage();
        const errors=[],requests=[];
        p.on('pageerror',e=>errors.push(String(e)));
        p.on('response',r=>{if(r.url().includes('/presets/'))requests.push([r.status(),r.url()]);});
        await ready(p,'?qc=1&renderer=phaser');
        await start(p,game,label);
        record(`${label}-requests-errors`,{requests,errors});
      } finally {await ctx.close();}
    }
    if (tag === '390x844') {
      const ctx=await context(false,look);
      try {
        await ctx.route(/backgrounds\/monster-encounters\.png$|\/pack\.json$/,route=>route.abort());
        const p=await ctx.newPage();
        const errors=[]; p.on('pageerror',e=>errors.push(String(e)));
        await ready(p);
        await shot(p,'selector-image-unavailable'); await ax(p,'selector-image-unavailable');
        await p.locator('[data-game="potion-rush"]').tap();
        await p.locator('[data-read]').tap();
        await p.locator('.reader.on [data-next]').tap();
        await p.locator('.briefing-screen.on [data-start]').tap();
        await p.locator('.gate-screen.on').waitFor();
        await p.waitForTimeout(700);
        await shot(p,'pack-unavailable'); await ax(p,'pack-unavailable');
        record('missing-assets',{...await state(p),text:await p.locator('.gate-screen').innerText(),errors});
      } finally {await ctx.close();}
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
