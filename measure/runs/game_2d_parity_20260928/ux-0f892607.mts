import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = process.cwd();
const runs = join(root, 'measure/runs/game_2d_parity_20260928');
const out = join(runs, 'ux-0f892607');
mkdirSync(out, { recursive: true });
const server = await createServer({
  configFile: join(root, 'vite.demo.config.ts'), logLevel: 'error',
  server: { port: 5584, strictPort: true, hmr: false },
  plugins: [{ name:'no-watch', config: c => { (c.server ??= {}).watch = null; } }],
});
let browser;
try {
  await server.listen();
  const base = server.resolvedUrls!.local[0]!;
  console.log('PROJECT_DEV_URL', base);
  browser = await chromium.launch();
  for (const tag of ['320x568','390x844','844x390','1280x720']) {
    const [width,height] = tag.split('x').map(Number);
    const old = JSON.parse(readFileSync(join(runs,'ux-a7ecbdee',`${tag}-interactions.json`),'utf8'));
    const report = {};
    for (const webgl of [false,true]) {
      const name = webgl?'live':'still';
      const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,deviceScaleFactor:1});
      try {
        await ctx.route('**/*',route => new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
        await ctx.addInitScript(({webgl}) => {
          localStorage.setItem('chibi-quest',JSON.stringify({level:'A0',story:'mias-balloon-animals',game:'potion-rush',helper:true,flat:false,hero:'knight',looks:{knight:'warden'},unlocked:{knight:['warden']}}));
          if(!webgl){
            const orig=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:orig.call(this,type,...args);};
          }
        },{webgl});
        const p=await ctx.newPage();
        const errors=[], responses=[];
        p.on('pageerror',e=>errors.push(String(e)));
        p.on('response',r=>{if(r.url().includes('monster-encounters.png'))responses.push([r.status(),r.url()]);});
        await p.goto(base+'?qc=1');
        await p.waitForFunction(()=>window.__apk3dReady===true,undefined,{timeout:60000});
        await p.locator('.selector.on [data-read]:enabled').waitFor({timeout:15000});
        await p.waitForTimeout(webgl?1700:700);
        const measure = () => p.evaluate(`(() => {
          const box=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
          const selectors=['.selector','.brand','.sheet','.levels','.heroes','.looks','[data-stories]','[data-games]','[data-flat]','[data-read]'];
          const row=document.querySelector('.levels'),doc=document.scrollingElement;
          return {viewport:[innerWidth,innerHeight],pageOverflow:doc.scrollWidth-doc.clientWidth,
            stage:!document.querySelector('.stage').classList.contains('off'),backdrop:getComputedStyle(document.querySelector('.app')).backgroundImage,
            items:selectors.map(s=>{const el=document.querySelector(s);return {s,...box(el),scroll:[el.scrollWidth,el.scrollHeight],client:[el.clientWidth,el.clientHeight]}}),
            chips:[...row.querySelectorAll('.lvl')].map(el=>{
              const bounds=el.getBoundingClientRect();
              const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
              const rects=[];while(walker.nextNode()){const range=document.createRange();range.selectNodeContents(walker.currentNode);rects.push(...range.getClientRects())}
              return {id:el.dataset.level,text:el.innerText,disabled:el.disabled,checked:el.getAttribute('aria-checked'),...box(el),
                textOver:[Math.max(0,...rects.map(r=>bounds.left-r.left)),Math.max(0,...rects.map(r=>r.right-bounds.right)),Math.max(0,...rects.map(r=>bounds.top-r.top)),Math.max(0,...rects.map(r=>r.bottom-bounds.bottom))]};
            }),
            selectedLook:document.querySelector('.look.on')?.innerText,selectedGame:document.querySelector('.game-card.sel')?.innerText};
        })()`);
        const before=await measure();
        const shot=label=>p.screenshot({path:join(out,`${tag}-selector-${name}${label}.png`),timeout:20000});
        await shot('');
        const client=await ctx.newCDPSession(p);
        const data=await client.send('Accessibility.getFullAXTree');
        writeFileSync(join(out,`${tag}-selector-${name}-ax.json`),JSON.stringify(data.nodes.filter(n=>!n.ignored).map(n=>({role:n.role?.value,name:n.name?.value,properties:n.properties?.map(x=>[x.name,x.value.value])})),null,2));
        await client.detach();
        await p.locator('[data-read]').scrollIntoViewIfNeeded();
        await shot('-bottom');
        const taps=[];
        for(const chip of before.chips){
          const el=p.locator(`[data-level="${chip.id}"]`);
          await el.scrollIntoViewIfNeeded();
          const oldSelected=await p.locator('.lvl.on').getAttribute('data-level');
          if(chip.disabled){
            const rect=await el.boundingBox();
            await p.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
          }else{
            await el.tap();
            await p.waitForFunction(id=>document.querySelector('.lvl.on')?.getAttribute('data-level')===id,chip.id);
            await p.waitForFunction(id=>JSON.parse(localStorage.getItem('chibi-quest')).level===id,chip.id);
          }
          await p.waitForTimeout(500);
          const current=await measure();
          taps.push({target:chip.id,disabled:chip.disabled,before:oldSelected,after:await p.locator('.lvl.on').getAttribute('data-level'),checked:await el.getAttribute('aria-checked'),stored:await p.evaluate(()=>JSON.parse(localStorage.getItem('chibi-quest')).level),pageOverflow:current.pageOverflow,selectorOverflow:current.items[0].scroll[0]-current.items[0].client[0],chips:current.chips});
        }
        const oldMeasure=old[webgl?'webgl2':'no-webgl2'];
        const shifts=before.items.map(item=>{const prev=oldMeasure.items.find(x=>x.s===item.s);return {s:item.s,dx:item.x-prev.x,dy:item.y-prev.y,dw:item.w-prev.w,dh:item.h-prev.h};});
        report[name]={before,taps,shifts,errors,responses};
        writeFileSync(join(out,`${tag}-interactions.json`),JSON.stringify(report,null,2));
        console.log(tag,name,JSON.stringify({pageOverflow:before.pageOverflow,selectorOverflow:before.items[0].scroll[0]-before.items[0].client[0],chips:before.chips,shifts,taps:taps.map(({chips,...rest})=>rest),stage:before.stage,backdrop:before.backdrop,errors}));
      }finally{await ctx.close();}
    }
  }
}finally{await browser?.close();await server.close();}
