import {createServer} from 'vite';
import {chromium} from 'playwright';
import {writeFileSync,appendFileSync} from 'node:fs';
import {resolve} from 'node:path';
const dir=resolve('measure/runs/game_magic_defense_rebuild_20261029/ux');
const s=await createServer({configFile:'vite.demo.config.ts',cacheDir:dir+'/vite-cache',logLevel:'error',server:{port:5394,strictPort:false,hmr:false},plugins:[{name:'ux-no-watch',config:c=>{(c.server??={}).watch=null}}]});
let browser;
try {
 await s.listen(); const url=s.resolvedUrls.local[0]; console.log('PROJECT_DEV_URL',url);
 browser=await chromium.launch({args:['--use-angle=gl','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 for(const renderer of ['three','phaser']) for(const [width,height] of [[1280,720],[390,844],[844,390]]) for(const helper of [false]) {
  const name=`${renderer}-${width}x${height}-${helper?'helper':'normal'}`;
  const touch=width!==1280;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:touch,hasTouch:touch});
  page.setDefaultTimeout(45000);
  const errors=[]; page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const log=(...a)=>{console.log(name,...a);appendFileSync(dir+'/normal-interactions.log',[name,...a].join(' ')+'\n')};
  const tap=async locator=>touch?locator.tap():locator.click();
  const shot=async state=>{await page.screenshot({path:`${dir}/${name}-${state}.png`});log('shot',state)};
  const snapshot=async state=>writeFileSync(`${dir}/${name}-${state}.aria.txt`,await page.locator('body').ariaSnapshot());
  const state=()=>page.evaluate(()=>{const g=window.__apk3d.game();const st=g?.state();return st?{castles:st.castles,helper:st.helper,casts:st.casts,phase:st.phase,missiles:st.missiles,round:st.round,active:st.activeMissileId,mana:st.mana,maxMana:st.maxMana}:null});
  const ready=()=>page.waitForFunction(()=>{const g=window.__apk3d.game(),st=g?.state();return Boolean(document.querySelector('.results.on')||(st?.round&&(g.card? !g.busy()&&g.card().awaiting==='round'&&g.card().targets.length : document.querySelector('.card.on [data-choice]:not(:disabled)')&&!document.querySelector('.card.on .feedback'))))},undefined,{timeout:60000,polling:200});
  const metrics=()=>page.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10)};const g=window.__apk3d.game();const canvas=g?.card?[...document.querySelectorAll('canvas')].find(e=>e.getBoundingClientRect().width&& !e.classList.contains('stage')):null;return {vw:innerWidth,vh:innerHeight,touch:navigator.maxTouchPoints,buttons:[...document.querySelectorAll('.md-status button,.md2d-control,.card.on [data-choice]')].map(e=>({text:e.textContent,label:e.getAttribute('aria-label'),disabled:e.disabled,rect:rect(e),hit:document.elementFromPoint(e.getBoundingClientRect().x+e.offsetWidth/2,e.getBoundingClientRect().y+e.offsetHeight/2)?.closest('button')===e})),tags:[...document.querySelectorAll('.md-tag')].map(e=>({text:e.textContent,rect:rect(e)})),card:document.querySelector('.card.on')?rect(document.querySelector('.card.on')):null,inert:document.querySelector('.md2d-controls')?.inert,canvas:canvas?{rect:rect(canvas),size:g.size(),targets:g.card().targets}:null}});
  const answer=async (wrong=false)=>{const target=await page.evaluate(w=>{const g=window.__apk3d.game(),st=g.state(),m=st.missiles.find(m=>m.id===st.activeMissileId);const c=st.round.choices.find(c=>!c.blocked&&(w?c.wordId!==m.wordId:c.wordId===m.wordId));if(!c)return null;if(!g.card)return {idx:c.index,term:c.term};const t=g.card().targets.find(t=>t.kind==='option'&&t.id===String(c.index)),can=[...document.querySelectorAll('canvas')].find(e=>e.getBoundingClientRect().width&&!e.classList.contains('stage'));const r=can.getBoundingClientRect(),sz=g.size();return {idx:c.index,term:c.term,x:r.x+t.x*r.width/sz.width,y:r.y+t.y*r.height/sz.height};},wrong);if(!target)throw Error('no answer'); const before=(await state()).casts;if(target.x!==undefined){if(touch)await page.touchscreen.tap(target.x,target.y);else await page.mouse.click(target.x,target.y)}else await tap(page.locator(`.card.on [data-choice="${target.idx}"]`));await page.waitForFunction(n=>window.__apk3d.game()?.state()?.casts>n||document.querySelector('.results.on'),before,{timeout:5000});log('answer',wrong?'wrong':'right',JSON.stringify(target),'casts',before+1);};
  try {
   await page.goto(`${url}?qc=1${renderer==='phaser'?'&renderer=phaser':''}`,{timeout:90000});await page.waitForFunction(()=>window.__apk3dReady===true,undefined,{timeout:90000});
   const chk=page.locator('[data-helper]');if(await chk.isChecked()!==helper)await tap(chk);await tap(page.locator('[data-game="magic-defense"]'));await tap(page.locator('[data-read]'));await page.waitForSelector('.reader.on .para');await tap(page.locator('[data-next]'));await page.waitForSelector('.briefing-screen.on [data-start]');await tap(page.locator('[data-start]'));
   await ready();await page.waitForTimeout(600);log('renderer',await page.evaluate(()=>window.__apk3d.renderer()),'state',JSON.stringify(await state()),'metrics',JSON.stringify(await metrics()));await shot('ready');await snapshot('ready');
   const held=JSON.stringify(await state());await page.waitForTimeout(850);log('held stable',held===JSON.stringify(await state()));await shot('held');
   if(!helper){
    const story=renderer==='three'?page.locator('.md-status [data-story]'):page.locator('.md2d-control').filter({hasText:'📖'});
    await tap(story);await page.waitForSelector('.reader.on.over-game');await shot('reader');await snapshot('reader');log('reader',JSON.stringify(await metrics()));const before=JSON.stringify(await state());await page.waitForTimeout(700);log('reader pause stable',before===JSON.stringify(await state()));
    const focus=[];for(let i=0;i<5;i++){await page.keyboard.press('Tab');focus.push(await page.evaluate(()=>({text:document.activeElement?.textContent?.trim().slice(0,60),inReader:!!document.activeElement?.closest('.reader.over-game'),inGame:!!document.activeElement?.closest('.md-status,.md2d-controls,.card.on')})))}log('reader tab sequence',JSON.stringify(focus));
    await tap(page.locator('.reader.on [data-back]').last());await page.waitForFunction(()=>!document.querySelector('.reader.over-game'));await ready();log('closed reader',JSON.stringify(await metrics()));
    const mute=renderer==='three'?page.locator('.md-status [data-mute]'):page.locator('.md2d-control').first();await mute.focus();await page.keyboard.press('Enter');log('keyboard mute',await mute.getAttribute('aria-pressed'));await tap(mute);
   }
   await answer(true);await page.waitForTimeout(850);await shot('hit');await ready();await page.waitForTimeout(250);log('post hit',JSON.stringify(await state()));await answer(false);await ready();await page.waitForTimeout(250);await shot('right');
   if(!helper&&width===1280){for(let i=0;i<35;i++){if(await page.locator('.results.on').count())break;await ready();if(await page.locator('.results.on').count())break;const st=await state();if(st?.mana>=st?.maxMana){const storm=renderer==='three'?page.locator('[data-storm]'):page.locator('.md2d-control').filter({hasText:'⚡'});if(await storm.isEnabled()){await tap(storm);await page.waitForTimeout(2200);await ready();log('storm clicked')}}await answer(false);await ready();await page.waitForTimeout(150);}if(await page.locator('.results.on').count()){await shot('win');await snapshot('win');log('win reached')}else log('win not reached');}
   log('diagnostics',JSON.stringify(await page.evaluate(()=>window.__apk3d.diagnostics)),'errors',JSON.stringify(errors));
  } catch(e){log('FAIL',String(e),JSON.stringify(errors));await shot('failure').catch(()=>{});await snapshot('failure').catch(()=>{});} finally {await page.close();}
 }
} finally {await browser?.close();await s.close();}
