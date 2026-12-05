import {createServer} from 'vite';
import {chromium} from 'playwright';
import {readFileSync, appendFileSync} from 'node:fs';
const dir='measure/runs/game_magic_defense_rebuild_20261029';
const log=(name,x)=>{const s=name+' '+JSON.stringify(x);console.log(s);appendFileSync(`${dir}/review-c-353b2f0.log`,s+'\n');};
const server=await createServer({configFile:'vite.demo.config.ts',logLevel:'error',server:{port:0,hmr:false,watch:null}});
const errors=[],failures=[];
const state=()=>window.__apk3d.game().state();
let browser;
process.once('SIGTERM',async()=>{await browser?.close();await server.close();log('TERMINATED',{errors,failures});process.exit(143);});
const snap=(p,n)=>p.screenshot({path:`${dir}/views/review-c-353b2f0-${n}.png`,scale:'css'});
async function open(helper=false,stress=false,renderer='three',game='magic-defense'){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{let first=true;const old=Crypto.prototype.getRandomValues;Crypto.prototype.getRandomValues=function(a){if(first&&a instanceof Uint32Array&&a.length===1){first=false;a[0]=14;return a;}return old.call(this,a);};});
  if(stress){
    const story=id=>JSON.parse(readFileSync(`tests/fixtures/stories/${id}/story.json`,'utf8'));
    const base=story('pip-and-the-red-car');
    const entries=[base.vocabulary.find(v=>v.term==='Teamwork'),story('the-new-student').vocabulary.find(v=>v.term==='introduce'),story('pip-sees-colors').vocabulary.find(v=>v.term==='park'),story('pip-is-brave').vocabulary.find(v=>v.term==='comfort')];
    await p.route('**/stories/pip-and-the-red-car/story.json',r=>r.fulfill({json:{...base,vocabulary:stress===2?entries.map(e=>({...e,translation:Array(6).fill(e.translation).join(' / ')})):entries}}));
  }
  await p.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=${renderer}&stories=fixtures`);
  await p.waitForFunction(()=>window.__apk3dReady===true,null,{timeout:90000});
  await p.locator('[data-helper]').setChecked(helper);
  await p.click('[data-story="pip-and-the-red-car"]');await p.click(`[data-game="${game}"]`);await p.click('[data-read]');
  await p.waitForSelector('.reader.on .para');await p.click('[data-next]');await p.click('.briefing-screen.on [data-start]');
  if(game!=='magic-defense'){await p.waitForFunction(()=>Boolean(window.__apk3d.game()),null,{timeout:90000});return p;}
  await p.waitForSelector(renderer==='three'?'.card.on [data-choice]:not(:disabled)':'.apk2d-answer:not(:disabled)',{timeout:90000});
  if(renderer==='three'){
    const urls=await p.evaluate(()=>[performance.getEntriesByType('resource').find(r=>r.name.includes('/apk3d/stage/stage.ts')).name,performance.getEntriesByType('resource').find(r=>r.name.includes('/magic-defense/view/hud.ts')).name]);
    await p.evaluate(async ([s,h])=>{const {Stage3D}=await import(s);const old=Stage3D.prototype.screenOfPoint;Stage3D.prototype.screenOfPoint=function(v){window.__reviewStage=this;return old.call(this,v);};const {MagicHud}=await import(h);const org=MagicHud.prototype.arrange;MagicHud.prototype.arrange=function(){const r=org.call(this);window.__reviewHud=this;return r;};},urls);
    await p.waitForFunction(()=>window.__reviewStage?.actors?.size>0&&window.__reviewHud);
  }
  return p;
}
async function cast(p){
  const s=await p.evaluate(state);
  const ans=s.round.choices.find(c=>!c.blocked&&c.term===s.targets.find(t=>t.id===s.round.wordId).term);
  const prompt=await p.locator('.card.on .prompt').textContent();
  await p.click(`.card.on [data-choice="${ans.index}"]`);
  await p.waitForFunction(prev=>document.querySelector('.card.on .prompt')?.textContent!==prev&&document.querySelector('.card.on [data-choice]:not(:disabled)')&&!document.querySelector('.card.on .picked'),prompt,{timeout:60000});
  await p.waitForTimeout(350);
}
async function resize(p,w,h){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(900);}
async function cover(p,w,h,renderer){
  await resize(p,w,h);
  const data=await p.evaluate(()=>{const el=document.querySelector('.apk3d-turn');return {visible:!!el&&getComputedStyle(el).display!=='none',text:el?.textContent,ariaHidden:el?.getAttribute('aria-hidden'),clock:window.__reviewStage?.time,casts:window.__apk3d.game().state().casts,tags:[...document.querySelectorAll('.md-tag')].filter(e=>e.getClientRects().length).length,enabled:[...document.querySelectorAll('.md-game button,.md2d-controls button,.apk2d-answer')].filter(e=>!e.disabled&&e.getClientRects().length).map(e=>e.getAttribute('aria-label')||e.textContent),hit:document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('.apk3d-turn')!==null};});
  const cdp=await p.context().newCDPSession(p);
  const ax=await cdp.send('Accessibility.getFullAXTree');await cdp.detach();
  data.ax=ax.nodes.filter(n=>!n.ignored&&(/rotate|turn|portrait|📱|↻/i.test(n.name?.value||''))).map(n=>[n.role?.value,n.name?.value]);
  data.tab=[];
  for(let k=0;k<10;k++){await p.keyboard.press('Tab');data.tab.push(await p.evaluate(()=>({text:document.activeElement?.getAttribute('aria-label')||document.activeElement?.textContent?.slice(0,60),game:!!document.activeElement?.closest('.apk3d-layer,.apk2d-layer')})));}
  await p.mouse.click(w/2,h/2);await p.waitForTimeout(500);
  data.after=await p.evaluate(()=>({clock:window.__reviewStage?.time,casts:window.__apk3d.game().state().casts}));
  log('COVER',{renderer,w,h,...data});await snap(p,`cover-${renderer}-${w}x${h}`);
  if(!data.visible||!data.hit||data.tags||data.clock!==data.after.clock||data.casts!==data.after.casts||data.tab.some(t=>t.game)||!data.ax.length)failures.push(`cover ${renderer} ${w}x${h}`);
}
async function font(p,percent){await p.evaluate(percent=>{document.getElementById('review-font')?.remove();const s=document.createElement('style');s.id='review-font';s.textContent=`.md-tag b{font-size:${18*percent/100}px!important}.md-tag small{font-size:${11*percent/100}px!important}`;document.head.append(s);},percent);await p.waitForTimeout(500);}
async function sample(p,name,n=40){
  const results=await p.evaluate(async ({url,n})=>{
    const {Box3}=await import(url);const rect=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];};
    const hit=(a,b)=>a[0]<b[2]-.5&&a[2]>b[0]+.5&&a[1]<b[3]-.5&&a[3]>b[1]+.5;
    const inside=(a,b)=>a[0]>=b[0]-.5&&a[1]>=b[1]-.5&&a[2]<=b[2]+.5&&a[3]<=b[3]+.5;
    const samples=[];
    for(let i=0;i<n;i++){
      await new Promise(requestAnimationFrame);
      const stage=window.__reviewStage,hud=window.__reviewHud,canvas=rect(document.querySelector('canvas'));
      const controls=[...document.querySelectorAll('.md-status .place,.md-status .md-castles,.md-status button,.card.on button')].map(rect);
      const cardText=[...document.querySelectorAll('.card.on .prompt,.card.on .ask')].flatMap(e=>{const r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()].filter(x=>x.width&&x.height).map(x=>[x.left,x.top,x.right,x.bottom]);});
      const mages=[...stage.actors].filter(a=>a.kind==='skeleton-mage').map(a=>{const b=new Box3().setFromObject(a.root,true),pts=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const q=stage.screenOfPoint(new a.root.position.constructor(x,y,z));pts.push([q.x+canvas[0],q.y+canvas[1]]);}return [Math.min(...pts.map(q=>q[0])),Math.min(...pts.map(q=>q[1])),Math.max(...pts.map(q=>q[0])),Math.max(...pts.map(q=>q[1]))];});
      const tags=[...hud.tags].map(([key,e])=>{
        const r=rect(e),b=e.querySelector('b'),walker=document.createTreeWalker(b,NodeFilter.SHOW_TEXT),ranges=[];
        while(walker.nextNode()){const t=document.createRange();t.selectNodeContents(walker.currentNode);for(const q of t.getClientRects())if(q.width&&q.height)ranges.push([q.left,q.top,q.right,q.bottom]);}
        const scale=new DOMMatrix(getComputedStyle(e).transform).a,pt=hud.wanted.get(key),cx=(r[0]+r[2])/2,cy=(r[1]+r[3])/2;
        const near=[...hud.wanted].every(([k,p])=>k===key||Math.hypot(cx-p.x,cy-p.y)>=Math.hypot(cx-pt.x,cy-pt.y)-.5);
        const line=e.querySelector('.md-leader');
        let leader=null;
        if(line){const m=new DOMMatrix(getComputedStyle(line).transform),len=parseFloat(line.style.width)*scale;leader={end:[cx+m.a*len,r[3]+m.b*len],error:Math.hypot(cx+m.a*len-pt.x,r[3]+m.b*len-pt.y)};}
        return {key,text:b.textContent,r,pt:[pt.x,pt.y],font:parseFloat(getComputedStyle(b).fontSize)*scale,near,leader,visible:getComputedStyle(e).visibility==='visible'&&e.getClientRects().length>0,inside:inside(r,[0,0,innerWidth,innerHeight])&&ranges.length>0&&ranges.every(t=>inside(t,r)),control:controls.some(c=>hit(c,r)),instruction:cardText.some(c=>hit(c,r)),mage:mages.some(m=>hit(m,r))};
      });
      for(const t of tags)t.overlap=tags.some(s=>s!==t&&hit(s.r,t.r));
      samples.push({tags,mages,tray:hud.tray,clock:stage.time});
    }
    return samples;
  },{url:`/@fs${process.cwd()}/node_modules/three/build/three.module.js`,n});
  const tags=results.flatMap(s=>s.tags);
  const bad=tags.filter(t=>!t.visible||!t.inside||t.font<11||t.control||t.instruction||t.mage||t.overlap||(!t.near&&(!t.leader||t.leader.error>2)));
  const spread=Object.fromEntries([...new Set(tags.map(t=>t.key))].map(k=>[k,[0,1,2,3].map(i=>Math.max(...tags.filter(t=>t.key===k).map(t=>t.r[i]))-Math.min(...tags.filter(t=>t.key===k).map(t=>t.r[i])))]));
  const d={name,n,counts:[...new Set(results.map(s=>s.tags.length))],tray:[...new Set(results.map(s=>s.tray))],clock:[results[0].clock,results.at(-1).clock],bad:bad.length,firstBad:bad[0],spread,last:results.at(-1)};
  log('SAMPLE',d);
  if(!tags.length||bad.length||Object.values(spread).some(v=>v.some(x=>x>1)))failures.push(name);
  await snap(p,name);
}
try{
  await server.listen();
  browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
  if(!process.env.REVIEW_REMAINING){
  const p=await open();await cast(p);await cast(p);
  for(const [w,h] of [[480,320],[568,320],[640,360],[667,375]]){await cover(p,w,h,'three');await resize(p,390,844);log('RESUME',await p.evaluate(()=>({clock:window.__reviewStage.time,enabled:document.querySelectorAll('.card.on [data-choice]:not(:disabled)').length,tags:[...document.querySelectorAll('.md-tag')].filter(e=>e.getClientRects().length).length})));}
  await p.close();
  const p2=await open(false,false,'phaser');await cover(p2,568,320,'phaser');await resize(p2,390,844);log('RESUME2',await p2.locator('.apk2d-answer:not(:disabled)').count());await p2.close();
  }
  for(const stress of process.env.REVIEW_REMAINING?[2,true]:[false,true,2])for(const helper of [false,true]){
    if(stress===2&&helper)continue;
    const page=await open(helper,stress);
    if(!stress)for(let i=0;i<8;i++)await cast(page);
    for(const percent of stress===2||process.env.REVIEW_REMAINING&&!helper?[150]:[100,150]){
      await font(page,percent);
      for(const [i,[w,h]] of [[320,480],[360,640],[390,844],[844,390],[390,844],[360,640],[640,360],[360,640],[1280,720]].entries()){
        await resize(page,w,h);
        const name=`${stress===2?'forced':stress?'crowded':'seed7'}-${helper?'on':'off'}-${percent}-${w}x${h}-${i}`;
        if(w===640){log('ROTATE-COVER',{name,visible:await page.locator('.apk3d-turn').isVisible()});continue;}
        await sample(page,name,40);
      }
    }
    await page.close();
  }
  for(const g of ['rune-match','monster-encounters']){
    const p=await open(false,false,'three',g);await resize(p,568,320);
    log('OTHER',{game:g,cover:await p.locator('.apk3d-turn').isVisible()});await snap(p,`other-${g}`);await p.close();
  }
}catch(e){log('ERROR',{message:String(e),stack:e.stack});failures.push('interrupted');}
finally{await browser?.close();await server.close();log('CLOSED',{errors,failures});if(errors.length||failures.length)process.exitCode=1;}
