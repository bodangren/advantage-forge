import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({configFile:'vite.demo.config.ts',logLevel:'error',server:{port:0,hmr:false,watch:null}});
let browser;
const errors=[];
const selectors='.card.on [data-choice]';
// The two failing device-floor cases of ADV-V11 (568x320 is the device floor, 480x320 the pinned test size).
const cases=[[568,320,150],[480,320,150]];
const log=(name, data)=>console.log(name,JSON.stringify(data));
try {
 await server.listen();
 browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const original=Crypto.prototype.getRandomValues;let first=true;Crypto.prototype.getRandomValues=function(a){if(first&&a instanceof Uint32Array&&a.length===1){first=false;a[0]=14;return a}return original.call(this,a)}});
 await page.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=three&stories=fixtures`,{timeout:90000});
 await page.waitForFunction(()=>window.__apk3dReady===true,undefined,{timeout:90000});
 await page.locator('[data-helper]').uncheck();
 await page.click('[data-story="pip-and-the-red-car"]');await page.click('[data-game="magic-defense"]');await page.click('[data-read]');await page.waitForSelector('.reader.on .para');await page.click('[data-next]');await page.click('.briefing-screen.on [data-start]');await page.waitForSelector(selectors,{timeout:90000});
 for(let i=0;i<8;i++){
  const s=await page.evaluate(()=>window.__apk3d.game().state());
  if(s.casts!==i)throw Error(`expected casts ${i}, got ${s.casts}`);
  const answer=s.round.choices.find(c=>!c.blocked&&c.term===s.targets.find(t=>t.id===s.round.wordId)?.term);
  if(!answer)throw Error('missing correct choice');
  await page.click(`${selectors}[data-choice="${answer.index}"]`);
  await page.waitForFunction(prev=>{const el=document.querySelector('.card.on .prompt');return el&&el.textContent!==prev&&!document.querySelector('.card.on .picked')},s.round.prompt,{timeout:60000});
  await page.waitForSelector(selectors);
 }
 const held=await page.evaluate(()=>{const s=window.__apk3d.game().state();return {casts:s.casts,helper:s.helper,missiles:s.missiles.map(m=>m.prompt),active:s.round.prompt,tags:[...document.querySelectorAll('.md-tag b')].map(t=>t.textContent)}});
 if(held.casts!==8||held.helper!==false||held.active!=='เศร้า'||JSON.stringify(held.tags)!==JSON.stringify(['การทำงานเป็นทีม','เศร้า','เล็ก']))throw Error(`incorrect seed state ${JSON.stringify(held)}`);
 log('HELD',held);
 let overlaps=0;
 for(const [width,height,scale] of cases){
  const el=await page.addStyleTag({content:`.md-tag b{font-size:${18*scale/100}px!important}.md-tag small{font-size:${11*scale/100}px!important}`});
  await page.setViewportSize({width:height,height:width});await page.waitForTimeout(700);
  await page.setViewportSize({width,height});await page.waitForTimeout(1200);
  const sample=await page.evaluate(async()=>{
   const intersection=(a,b)=>{const w=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left));const h=Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));return w>0&&h>0?{w,h,area:w*h}:{w:0,h:0,area:0}};
   const box=r=>[r.left,r.top,r.right,r.bottom];
   const textRects=e=>{const out=[];const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const range=document.createRange();range.selectNodeContents(walker.currentNode);for(const r of range.getClientRects())if(r.width>0&&r.height>0)out.push(r)}return out};
   const samples=[];
   for(let n=0;n<8;n++){
    await new Promise(requestAnimationFrame);
    const tags=[...document.querySelectorAll('.md-tag')];const active=tags.find(t=>t.classList.contains('active'));
    if(tags.length!==3||!active)throw Error('missing three held tags or active tag');
    const ai=tags.indexOf(active), ar=active.getBoundingClientRect();
    const others=tags.filter(t=>t!==active).map(other=>{
      const r=other.getBoundingClientRect(),oi=tags.indexOf(other);
      const activeOntoOtherText=textRects(other.querySelector('b')).map(t=>intersection(ar,t)).sort((a,b)=>b.area-a.area)[0]??{w:0,h:0,area:0};
      const otherOntoActiveText=textRects(active.querySelector('b')).map(t=>intersection(r,t)).sort((a,b)=>b.area-a.area)[0]??{w:0,h:0,area:0};
      return {text:other.querySelector('b').textContent,box:box(r),boxOverlap:intersection(ar,r),activeOntoOtherText,otherOntoActiveText,paintedTextOverlap:ai>oi?activeOntoOtherText:otherOntoActiveText,transform:other===active?active.style.transform:''};
    });
    samples.push({active:active.querySelector('b').textContent,activeBox:box(ar),fontSize:getComputedStyle(active.querySelector('b')).fontSize,activeTransform:active.style.transform,others});
   }
   return {size:[innerWidth,innerHeight],casts:window.__apk3d.game().state().casts,samples};
  });
  if(sample.casts!==8||sample.size[0]!==width||sample.size[1]!==height)throw Error('state or viewport changed unexpectedly');
  const pairs=sample.samples.flatMap(s=>s.others);
  for(const p of pairs){
   if((p.boxOverlap.area??0)>0||p.activeOntoOtherText.area>0||p.otherOntoActiveText.area>0){overlaps++;log('OVERLAP',{width,height,scale,meaning:p.text,...p});}
  }
  const largest=k=>pairs.map(p=>({...p[k],meaning:p.text})).sort((a,b)=>b.area-a.area)[0];
  log('CASE',{width,height,scale,frames:sample.samples.length,boxOverlap:largest('boxOverlap'),activeOntoOtherText:largest('activeOntoOtherText'),otherOntoActiveText:largest('otherOntoActiveText'),paintedTextOverlap:largest('paintedTextOverlap'),samples:sample.samples});
  await el.evaluate(e=>e.remove());
 }
 log('OVERLAP_FRAMES',overlaps);
 if(overlaps>0)throw Error(`${overlaps} overlapping tag pairs`);
 await page.close();
} catch(e){console.error('PROBE ERROR',e);process.exitCode=1;} finally {await browser?.close();await server.close();log('PAGE_ERRORS',errors);console.log('CLOSED');if(errors.length)process.exitCode=1;}
