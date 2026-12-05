import {createServer} from 'vite';
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
const [renderer, dim, mode='normal'] = process.argv.slice(2);
const [width,height]=dim.split('x').map(Number);
const prefix=`measure/runs/game_magic_defense_rebuild_20261029/ux/ux-0d670aad-${renderer}-${dim}-${mode}`;
const server=await createServer({configFile:'vite.demo.config.ts',cacheDir:'measure/runs/game_magic_defense_rebuild_20261029/ux/vite-cache-0d670aad',logLevel:'error',server:{port:5395,strictPort:true,hmr:false,watch:null}});
let browser,page;
const data={renderer,dim,mode,events:[]};
const log=(key,value)=>{data.events.push({key,value});console.log(key,JSON.stringify(value))};
try {
 await server.listen(); log('PROJECT_DEV_URL',server.resolvedUrls.local[0]);
 browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
 page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:width<1000,isMobile:width<1000});
 if(mode==='text150') await page.addInitScript(()=>{const s=document.createElement('style');s.textContent='html { font-size: 150% !important; }';document.addEventListener('DOMContentLoaded',()=>document.head.appendChild(s));});
 page.on('response', r=>log('network', {status:r.status(),url:r.url()})); page.on('requestfailed', r=>log('requestfailed',{url:r.url(),failure:r.failure()})); const tap=async l=> width<1000?l.tap():l.click();
 const state=()=>page.evaluate(()=>{let g=window.__apk3d.game(),s=g?.state();return s?{casts:s.casts,castles:s.castles,phase:s.phase,round:s.round,missiles:s.missiles,active:s.activeMissileId,mana:s.mana,maxMana:s.maxMana}:null});
 const shot=async n=>{await page.screenshot({path:`${prefix}-${n}.png`});writeFileSync(`${prefix}-${n}.aria.txt`,await page.locator('body').ariaSnapshot());};
 const ready=()=>page.waitForFunction(()=>{let g=window.__apk3d.game(),s=g?.state();return !!(document.querySelector('.results.on')||(s?.round&&(g.card?!g.busy()&&g.card().awaiting==='round'&&g.card().targets.length:document.querySelector('.card.on [data-choice]:not(:disabled)')&&!document.querySelector('.card.on .feedback'))))},null,{timeout:60000});
 await page.goto(server.resolvedUrls.local[0]+`?qc=1${renderer==='phaser'?'&renderer=phaser':''}`);await page.waitForFunction(()=>window.__apk3dReady,{timeout:60000});
 await page.locator('[data-helper]').uncheck();await tap(page.locator('[data-game="magic-defense"]'));await tap(page.locator('[data-read]'));await tap(page.locator('[data-next]'));await tap(page.locator('[data-start]'));
 if(mode==='cover'){await page.waitForTimeout(1500);await shot('cover');log('cover',await page.locator('body').innerText());}
 else {
 await ready();await page.waitForTimeout(500);
 const metrics=()=>page.evaluate(()=>({buttons:[...document.querySelectorAll('.md-status button,.md2d-control,.card.on [data-choice],.md2d-answers button,.apk2d-answer')].map(e=>({text:e.textContent,label:e.getAttribute('aria-label'),rect:[e.getBoundingClientRect().width,e.getBoundingClientRect().height],disabled:e.disabled})),tags:[...document.querySelectorAll('.md-tag,.md-rail-item,.md2d-rail-item')].map(e=>({text:e.textContent,size:getComputedStyle(e).fontSize})),renderer:window.__apk3d.renderer()}));
 log('ready',await metrics());await shot('ready');
 const story=renderer==='three'?page.locator('.md-status [data-story]'):page.locator('.md2d-control').filter({hasText:'📖'});await tap(story);await page.waitForSelector('.reader.on.over-game');const before=await state();await page.keyboard.press('Tab');await page.keyboard.press('Tab');const focus=await page.evaluate(()=>({inReader:!!document.activeElement?.closest('.reader.over-game'),text:document.activeElement?.textContent?.trim()}));await page.keyboard.press('Enter');await page.waitForTimeout(500);log('reader', {before,after:await state(),focus,stillOpen:await page.locator('.reader.on.over-game').count()});await shot('reader-after-key');
 if(await page.locator('.reader.on.over-game').count())await tap(page.locator('.reader.on [data-back]').last());await ready();
 if(mode==='resize'){await page.setViewportSize({width:320,height:568});await page.waitForTimeout(1000);log('resized',await metrics());await shot('resized');}
 const answer=async wrong=>{const t=await page.evaluate(w=>{let g=window.__apk3d.game(),s=g.state(),m=s.missiles.find(x=>x.id===s.activeMissileId),c=s.round.choices.find(c=>!c.blocked&&(w?c.wordId!==m.wordId:c.wordId===m.wordId));if(!g.card)return {idx:c.index,term:c.term};let t=g.card().targets.find(t=>t.kind==='option'&&t.id===String(c.index)),can=[...document.querySelectorAll('canvas')].find(e=>e.getBoundingClientRect().width&&!e.classList.contains('stage')),r=can.getBoundingClientRect(),z=g.size();return {idx:c.index,term:c.term,x:r.x+t.x*r.width/z.width,y:r.y+t.y*r.height/z.height}},wrong);let old=(await state()).casts;if(t.x!==undefined)await page.mouse.click(t.x,t.y);else await page.locator(`.card.on [data-choice="${t.idx}"]`).click();await page.waitForFunction(n=>window.__apk3d.game()?.state()?.casts>n||document.querySelector('.results.on'),old,{timeout:8000});log(wrong?'wrong':'right',{choice:t,after:await state()});};
 await answer(true);await ready();await answer(false);await ready();await shot('after-answers');
 if(width===1280){for(let i=0;i<40;i++){if(await page.locator('.results.on').count())break;await ready();if(await page.locator('.results.on').count())break;await answer(false);}log('victory',await page.locator('.results.on').count());await shot('victory');}
 }
} catch(e) {log('error',String(e));if(page)await page.screenshot({path:`${prefix}-error.png`}).catch(()=>{});process.exitCode=1;}
finally {writeFileSync(`${prefix}.json`,JSON.stringify(data,null,2));await page?.close();await browser?.close();await server.close();}
