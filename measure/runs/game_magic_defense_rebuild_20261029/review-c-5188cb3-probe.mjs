import { createServer } from 'vite';
import { chromium } from 'playwright';
import { appendFileSync } from 'node:fs';
const dir = 'measure/runs/game_magic_defense_rebuild_20261029';
const log = (...xs) => {
  const line = xs.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ');
  console.log(line);
  appendFileSync(`${dir}/review-c-5188cb3.log`, line + '\n');
};
const server = await createServer({configFile:'vite.demo.config.ts',logLevel:'error',server:{port:0,hmr:false,watch:null}});
let browser;
const errors = [];
const failures = [];
const check = (ok, name, data) => { if (!ok) failures.push(name); log(name, ok ? 'PASS' : 'FAIL', data); };
const story = 'pip-and-the-red-car';
const frame = (p, name) => p.screenshot({path:`${dir}/views/review-c-5188cb3-${name}.png`,scale:'css'});
const state = () => window.__apk3d.game().state();
const selectors = {three:'.card.on [data-choice]',phaser:'.apk2d-answer'};
const ready = async (p, r) => {
  await p.waitForSelector(`${selectors[r]}:not(:disabled)`,{timeout:90000});
  await p.waitForTimeout(800);
};
async function open(renderer, width, height, block, game='magic-defense') {
  const p = await browser.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1,isMobile:true});
  p.on('pageerror',e => errors.push(e.message));
  if (block) await p.route(block,r=>r.abort());
  await p.addInitScript(() => {
    const original = Crypto.prototype.getRandomValues;
    let first = true;
    Crypto.prototype.getRandomValues = function(a) {
      if (first && a instanceof Uint32Array && a.length === 1) { first=false; a[0]=14; return a; }
      return original.call(this,a);
    };
  });
  await p.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=${renderer}&stories=fixtures`);
  await p.waitForFunction(()=>window.__apk3dReady===true,{},{timeout:90000});
  await p.locator('[data-helper]').uncheck();
  await p.click(`[data-story="${story}"]`);
  await p.click(`[data-game="${game}"]`);
  await p.click('[data-read]');
  await p.waitForSelector('.reader.on .para');
  await p.click('[data-next]');
  await p.click('.briefing-screen.on [data-start]');
  if(game==='magic-defense') await ready(p,renderer);
  else await p.waitForFunction(()=>Boolean(window.__apk3d.game()),{},{timeout:90000});
  return p;
}
async function stageCapture(p) {
  const url = await p.evaluate(()=>performance.getEntriesByType('resource').find(r=>r.name.includes('/apk3d/stage/stage.ts'))?.name);
  if(!url) throw Error('Stage module URL absent');
  await p.evaluate(async url=>{
    const {Stage3D} = await import(url);
    const old = Stage3D.prototype.screenOfPoint;
    Stage3D.prototype.screenOfPoint = function(v) { window.__reviewStage=this; return old.call(this,v); };
  },url);
  await p.waitForFunction(()=>window.__reviewStage?.actors?.size>0);
}
async function sample(p,w,h,name) {
  // Independent observation: text ranges, all HUD controls, projected model bounds,
  // and several consecutive animation frames of the actual mounted game.
  const data = await p.evaluate(async threeUrl=>{
    const {Box3} = await import(threeUrl);
    const rect = e => {const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];};
    const hit=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
    const inside=b=>b[0]>=-0.01&&b[1]>=-0.01&&b[2]<=innerWidth+0.01&&b[3]<=innerHeight+0.01;
    const samples=[];
    for(let i=0;i<20;i++){
      await new Promise(requestAnimationFrame);
      const controls=[...document.querySelectorAll('.md-status .place,.md-status .md-castles,.md-status button,.card.on button')].map(rect);
      const card=rect(document.querySelector('.card.on'));
      const stage=window.__reviewStage;
      const canvas=rect(document.querySelector('canvas'));
      const mages=[...stage.actors].filter(a=>a.kind==='skeleton-mage').map(a=>{
        const box=new Box3().setFromObject(a.root,true);
        const points=[];
        for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
          const point=stage.screenOfPoint(new a.root.position.constructor(x,y,z));
          points.push([point.x+canvas[0],point.y+canvas[1]]);
        }
        return [Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
      });
      const tags=[...document.querySelectorAll('.md-tag')].map(e=>{
        const r=rect(e), walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),textRects=[];
        while(walker.nextNode()) {
          const range=document.createRange();range.selectNodeContents(walker.currentNode);
          for(const t of range.getClientRects())if(t.width&&t.height)textRects.push([t.left,t.top,t.right,t.bottom]);
        }
        return {text:e.textContent,r,visible:getComputedStyle(e).visibility==='visible',inside:inside(r)&&textRects.length>0&&textRects.every(inside),control:controls.some(c=>hit(r,c)),panel:hit(r,card),mage:mages.some(m=>hit(r,m)),textRects};
      });
      samples.push({tags,mages,controls,clock:stage.time});
    }
    return {size:[innerWidth,innerHeight],samples};
  }, `/@fs${process.cwd()}/node_modules/three/build/three.module.js`);
  const all=data.samples.flatMap(s=>s.tags);
  const bad=all.filter(t=>!t.inside||!t.visible||t.control||t.mage);
  const variation={};
  for(const t of all)(variation[t.text]??=new Set()).add(t.r.map(n=>Math.round(n*10)/10).join(','));
  const spread=Object.fromEntries(Object.entries(variation).map(([t,set])=>[t,[...set]]));
  const stable=Object.keys(variation).every(text=>[0,1,2,3].every(i=>{
    const v=all.filter(t=>t.text===text).map(t=>t.r[i]);
    return Math.max(...v)-Math.min(...v)<=1;
  }));
  check(data.size[0]===w&&data.size[1]===h&&data.samples.every(s=>s.mages.length===3&&s.tags.length===3)&&bad.length===0&&stable,`TAGS ${name}`,{size:data.size,frames:data.samples.length,clock:[data.samples[0].clock,data.samples.at(-1).clock],spread,bad:bad.slice(0,3),badCount:bad.length,panelOverlaps:all.filter(t=>t.panel).length,mages:data.samples.at(-1).mages});
  await frame(p,name);
}
async function resize(p,w,h) {
  await p.setViewportSize({width:w,height:h});
  await p.waitForTimeout(1500);
}
async function tabs(p,r,w,h) {
  const sel=r==='three'?'.md-status button,.card.on [data-choice]':'.md2d-controls button,.apk2d-answer';
  const info=await p.evaluate(sel=>{
    const nodes=[...document.querySelectorAll(sel)].filter(e=>e.getBoundingClientRect().width>0);
    return nodes.map(e=>{const q=e.getBoundingClientRect();return {name:e.getAttribute('aria-label')||e.textContent,box:[q.left,q.top,q.right,q.bottom,q.width,q.height],disabled:e.disabled};});
  },sel);
  const visited=new Set(),scroll=[];
  for(let i=0;i<info.length+3;i++){
    await p.keyboard.press('Tab');
    const x=await p.evaluate(sel=>{
      const e=document.activeElement,l=document.querySelector('.apk3d-layer,.apk2d-layer');
      return {name:e.matches(sel)?e.getAttribute('aria-label')||e.textContent:null,scroll:[scrollX,scrollY,l?.scrollLeft||0,l?.scrollTop||0]};
    },sel);
    if(x.name)visited.add(x.name);
    scroll.push(...x.scroll);
  }
  check(info.length>=6&&info.every(x=>{const [l,t,r,b,ww,hh]=x.box;return l>=0&&t>=0&&r<=w+0.1&&b<=h+0.1&&ww>=44&&hh>=44&&(x.disabled||visited.has(x.name));})&&scroll.every(x=>x===0),`CONTROLS ${r} ${w}x${h}`,{info,visited:[...visited],scroll:[...new Set(scroll)]});
}
async function keys(p,r) {
  const before=(await p.evaluate(state)).casts;
  const storyButton=r==='three'?'.md-status [data-story]':'.md2d-controls button[aria-label*="Story"]';
  await p.locator(storyButton).click();
  await p.waitForSelector('.reader.on.over-game');
  await p.locator('.reader.on .para').first().click();
  await p.keyboard.press('Enter');
  await p.keyboard.press('Space');
  const during=(await p.evaluate(state)).casts;
  const disabled=await p.locator(`${selectors[r]}:not(:disabled)`).count();
  const open=await p.locator('.reader.on.over-game').count();
  await p.click('.reader.on [data-back]');
  await ready(p,r);
  await p.locator(`${selectors[r]}:not(:disabled)`).first().focus();
  await p.keyboard.press('Enter');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(600);
  const after=(await p.evaluate(state)).casts;
  check(before===during&&disabled===0&&open===1&&after===before+1,`KEYS ${r}`,{before,during,disabled,open,after});
}
try {
  await server.listen();
  browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
  if(!process.env.REVIEW_C_ROUTE_ONLY){
  const p=await open('three',320,480);
  await stageCapture(p);
  for(let i=0;i<8;i++){
    const s=await p.evaluate(state);
    const correct=s.round.choices.find(c=>!c.blocked&&c.term===s.targets.find(t=>t.id===s.round.wordId).term);
    const prompt=await p.locator('.card.on .prompt').textContent();
    log('CAST',i,{casts:s.casts,enemy:s.round.enemyId,prompt,correct:correct.index});
    await p.click(`.card.on [data-choice="${correct.index}"]`);
    await p.waitForFunction(prev=>{const prompt=document.querySelector('.card.on .prompt');return prompt && prompt.textContent!==prev && document.querySelector('.card.on [data-choice]:not(:disabled)');},prompt,{timeout:60000});
    await ready(p,'three');
  }
  const s=await p.evaluate(state);
  log('SEED PLAY', {casts:s.casts,round:s.round,missiles:s.missiles});
  check(s.casts===8&&(await p.locator('.md-tag').allTextContents()).includes('การทำงานเป็นทีม'),'SEED 7 nonactive teamwork',await p.locator('.md-tag').allTextContents());
  for(const [w,h,name] of [[360,640,'360-first'],[390,844,'390-first'],[844,390,'844-rotate'],[390,844,'390-back'],[360,640,'360-before-rotation'],[640,360,'640-rotate'],[360,640,'360-back'],[1280,720,'1280']]){
    await resize(p,w,h);
    await sample(p,w,h,name);
  }
  for(const w of [320,360,374,375,390]){await resize(p,w,640);await tabs(p,'three',w,640);}
  for(const [w,h] of [[844,390],[1280,720]]){await resize(p,w,h);await tabs(p,'three',w,h);}
  await p.evaluate(async()=>window.__apk3d.go({name:'play',game:'monster-encounters',story:'pip-and-the-red-car'}));
  await p.click('.briefing-screen.on [data-start]');
  await p.waitForFunction(()=>Boolean(document.querySelector('.apk3d-layer:not(.md-game)')),{},{timeout:90000});
  await p.waitForTimeout(1200);
  const foreign=await p.evaluate(()=>({layer:document.querySelector('.apk3d-layer').className,overflow:getComputedStyle(document.querySelector('.apk3d-layer')).overflow,css:[...document.querySelectorAll('style')].some(s=>s.textContent.includes('.apk3d-layer.md-game'))}));
  check(!foreign.layer.includes('md-game')&&foreign.overflow==='visible'&&foreign.css,'FOREIGN3',foreign);
  await frame(p,'foreign3');
  await p.close();
  }
  for(const r of ['three','phaser']){
    const fallback=await open(r,390,844,r==='three'?'**/avatar-base.glb':'**/sprites/avatar-base/*.png');
    check((await fallback.locator(selectors[r]).count())>=3,`FALLBACK ${r}`,await fallback.locator(selectors[r]).count());
    await frame(fallback,`${r}-fallback`);
    await keys(fallback,r);
    await fallback.close();
  }
  const other=await open('phaser',390,844,null,'monster-encounters');
  await other.waitForTimeout(1200);
  check(await other.locator('.apk2d-answer').count()===0,'FOREIGN2',await other.locator('.apk2d-answer').count());
  await frame(other,'foreign2');
  await other.close();
} catch(e) {
  log('PROBE ERROR',String(e),e.stack);
  failures.push('probe interrupted');
} finally {
  await browser?.close();
  await server.close();
  log('FAILURES',failures,'PAGE_ERRORS',errors,'CLOSED browser and server');
}
process.exitCode=failures.length||errors.length?1:0;
