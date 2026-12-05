import {createServer} from 'vite';
import {chromium} from 'playwright';
import {readFileSync,appendFileSync} from 'node:fs';
const dir='measure/runs/game_magic_defense_rebuild_20261029';
const log=(name,data)=>{const s=name+' '+JSON.stringify(data);console.log(s);appendFileSync(`${dir}/review-c-38976fd.log`,s+'\n');};
const server=await createServer({configFile:'vite.demo.config.ts',logLevel:'error',server:{port:0,hmr:false,watch:null}});
let browser;
const errors=[];
const snap=(p,n)=>p.screenshot({path:`${dir}/views/review-c-38976fd-${n}.png`,scale:'css'});
process.once('SIGTERM',async()=>{await browser?.close();await server.close();log('TERMINATED',errors);process.exit(143);});
async function open(helper=false,stress=false,renderer='three'){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{let first=true;const old=Crypto.prototype.getRandomValues;Crypto.prototype.getRandomValues=function(a){if(first&&a instanceof Uint32Array&&a.length===1){first=false;a[0]=14;return a;}return old.call(this,a);};});
  if(stress){
    const story=id=>JSON.parse(readFileSync(`tests/fixtures/stories/${id}/story.json`,'utf8'));
    const base=story('pip-and-the-red-car');
    const entries=[base.vocabulary.find(v=>v.term==='Teamwork'),story('the-new-student').vocabulary.find(v=>v.term==='introduce'),story('pip-sees-colors').vocabulary.find(v=>v.term==='park'),story('pip-is-brave').vocabulary.find(v=>v.term==='comfort')];
    await p.route('**/stories/pip-and-the-red-car/story.json',r=>r.fulfill({json:{...base,vocabulary:entries.map(e=>({...e,translation:Array(6).fill(e.translation).join(' / ')}))}}));
  }
  await p.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=${renderer}&stories=fixtures`);
  await p.waitForFunction(()=>window.__apk3dReady===true,null,{timeout:90000});
  await p.locator('[data-helper]').setChecked(helper);
  await p.click('[data-story="pip-and-the-red-car"]');await p.click('[data-game="magic-defense"]');await p.click('[data-read]');
  await p.waitForSelector('.reader.on .para');await p.click('[data-next]');await p.click('.briefing-screen.on [data-start]');
  await p.waitForSelector(renderer==='three'?'.card.on [data-choice]:not(:disabled)':'.apk2d-answer:not(:disabled)',{timeout:90000});
  if(renderer==='three'){
    const urls=await p.evaluate(()=>[performance.getEntriesByType('resource').find(r=>r.name.includes('/apk3d/stage/stage.ts')).name,performance.getEntriesByType('resource').find(r=>r.name.includes('/magic-defense/view/hud.ts')).name]);
    await p.evaluate(async ([s,h])=>{const {Stage3D}=await import(s);const old=Stage3D.prototype.screenOfPoint;Stage3D.prototype.screenOfPoint=function(v){window.__reviewStage=this;return old.call(this,v);};const {MagicHud}=await import(h);const org=MagicHud.prototype.arrange;MagicHud.prototype.arrange=function(){const r=org.call(this);window.__reviewHud=this;return r;};},urls);
    await p.waitForFunction(()=>window.__reviewStage?.actors?.size>0&&window.__reviewHud);
  }
  return p;
}
const state=()=>window.__apk3d.game().state();
async function cast(p){
  const s=await p.evaluate(state);
  const ans=s.round.choices.find(c=>!c.blocked&&c.term===s.targets.find(t=>t.id===s.round.wordId).term);
  const prompt=await p.locator('.card.on .prompt').textContent();
  await p.click(`.card.on [data-choice="${ans.index}"]`);
  await p.waitForFunction(prev=>document.querySelector('.card.on .prompt')?.textContent!==prev&&document.querySelector('.card.on [data-choice]:not(:disabled)')&&!document.querySelector('.card.on .picked'),prompt,{timeout:60000});
}
async function resize(p,w,h){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(750);}
async function font(p,percent){await p.evaluate(percent=>{document.getElementById('review-font')?.remove();const s=document.createElement('style');s.id='review-font';s.textContent=`.md-rail-item,.md-rail-item b,.md-rail-item .md-meaning{font-size:${18*percent/100}px!important}`;document.head.append(s);},percent);}
async function sample(p,name){
  const result=await p.evaluate(async url=>{
    const {Box3}=await import(url);
    const rect=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(x=>+x.toFixed(2));};
    const hit=(a,b)=>a[0]<b[2]-.5&&a[2]>b[0]+.5&&a[1]<b[3]-.5&&a[3]>b[1]+.5;
    const inside=(a,b)=>a[0]>=b[0]-.5&&a[1]>=b[1]-.5&&a[2]<=b[2]+.5&&a[3]<=b[3]+.5;
    const samples=[];
    for(let i=0;i<8;i++){
      await new Promise(requestAnimationFrame);
      const stage=window.__reviewStage,hud=window.__reviewHud,canvas=rect(document.querySelector('canvas'));
      const controls=[...document.querySelectorAll('.md-status .place,.md-status .md-castles,.md-status button,.card.on button,.card.on .prompt,.card.on .ask')].map(rect);
      const mages=[...stage.actors].filter(a=>a.kind==='skeleton-mage').map(a=>{const b=new Box3().setFromObject(a.root,true),pts=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const q=stage.screenOfPoint(new a.root.position.constructor(x,y,z));pts.push([q.x+canvas[0],q.y+canvas[1]]);}return [Math.min(...pts.map(q=>q[0])),Math.min(...pts.map(q=>q[1])),Math.max(...pts.map(q=>q[0])),Math.max(...pts.map(q=>q[1]))];});
      const rail=document.querySelector('.md-rail'),r=rect(rail);
      const items=[...rail.querySelectorAll('.md-rail-item')].map(e=>{
        const m=e.querySelector('.md-meaning'),b=rect(m),ranges=[],walker=document.createTreeWalker(m,NodeFilter.SHOW_TEXT);
        while(walker.nextNode()){const t=document.createRange();t.selectNodeContents(walker.currentNode);ranges.push(...[...t.getClientRects()].filter(q=>q.width&&q.height).map(q=>[q.left,q.top,q.right,q.bottom]));}
        return {id:e.dataset.missile,num:e.dataset.marker,active:e.getAttribute('aria-current'),star:e.querySelector('.md-active-mark').textContent,text:m.textContent,box:rect(e),meaning:b,font:parseFloat(getComputedStyle(m).fontSize),scroll:[m.scrollHeight,m.clientHeight,m.scrollWidth,m.clientWidth,m.scrollTop],fullLines:ranges.filter(t=>inside(t,b)).length,partialLines:ranges.filter(t=>hit(t,b)&&!inside(t,b)).length};
      });
      const badges=[...hud.badges].map(([key,e])=>{const b=rect(e),q=hud.wanted.get(key),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;return {id:e.dataset.missile,num:e.dataset.marker,text:e.textContent,box:b,anchor:[q.x,q.y],distance:Math.round(Math.hypot(x-q.x,y-q.y)),nearest:[...hud.wanted].every(([k,p])=>k===key||Math.hypot(x-p.x,y-p.y)>=Math.hypot(x-q.x,y-q.y)-1),visible:getComputedStyle(e).visibility};});
      samples.push({r,railScroll:[rail.scrollWidth,rail.clientWidth,rail.scrollHeight,rail.clientHeight,rail.scrollLeft,rail.scrollTop],items,badges,mages,inside:inside(r,[0,0,innerWidth,innerHeight]),control:controls.some(c=>hit(c,r)),mage:mages.some(m=>hit(m,r)),leader:document.querySelectorAll('.md-leader,.md-tag').length,clock:stage.time});
    }
    const last=samples.at(-1);
    return {last,geometryBad:samples.filter(s=>!s.inside||s.control||s.mage||s.leader).length,unstable:samples.some(s=>JSON.stringify(s.items.map(t=>[t.id,t.num]))!==JSON.stringify(last.items.map(t=>[t.id,t.num]))),wrongBadge:samples.some(s=>s.badges.some(b=>!b.nearest||!s.items.some(t=>t.id===b.id&&t.num===b.num)||s.badges.some(c=>c!==b&&hit(c.box,b.box)))),maxDistance:Math.max(...samples.flatMap(s=>s.badges.map(b=>b.distance)))};
  },`/@fs${process.cwd()}/node_modules/three/build/three.module.js`);
  log('SAMPLE',{name,...result});await snap(p,name);
  // Actual wheel scroll, not only a computed overflowing box.
  const active=p.locator('.md-rail-item.active .md-meaning');
  const box=await active.boundingBox();
  if(box&&box.width&&box.height){
    await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.wheel(0,200);await p.waitForTimeout(200);
    log('SCROLL',{name,...await active.evaluate(e=>({top:e.scrollTop,height:e.clientHeight,total:e.scrollHeight,layer:document.querySelector('.apk3d-layer').scrollTop}))});
    await p.mouse.wheel(0,-1000);
  }
}
async function cover(p,r){
  const story=r==='three'?'.md-status [data-story]':'.md2d-controls button[aria-label*="Story"]';
  await p.locator(story).click();await p.waitForSelector('.reader.on.over-game');
  const before=await p.evaluate(state);
  await resize(p,568,320);
  const ax=await p.context().newCDPSession(p);const tree=await ax.send('Accessibility.getFullAXTree');await ax.detach();
  const tabs=[];for(let n=0;n<8;n++){await p.keyboard.press('Tab');tabs.push(await p.evaluate(()=>({name:document.activeElement?.className,game:!!document.activeElement?.closest('.apk3d-layer,.apk2d-layer')})));}
  const facts=await p.evaluate(()=>({visible:getComputedStyle(document.querySelector('.apk3d-turn')).display,hit:document.elementFromPoint(innerWidth/2,innerHeight/2)?.className,reader:!!document.querySelector('.reader.on.over-game')}));
  await p.mouse.click(284,160);await snap(p,`cover-${r}`);
  await resize(p,390,844);
  const during=await p.evaluate(state);
  const disabled=await p.locator(r==='three'?'.card.on [data-choice]:not(:disabled)':'.apk2d-answer:not(:disabled)').count();
  log('COVER',{r,facts,ax:tree.nodes.filter(n=>!n.ignored&&/rotate your device/i.test(n.name?.value||'')).map(n=>[n.role?.value,n.name?.value]),tabs,before:before.casts,during:during.casts,disabled,reader:await p.locator('.reader.on.over-game').count()});
  await p.click('.reader.on [data-back]');
}
try{
  await server.listen();browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
  for(const stress of [false,true])for(const helper of [false,true]){
    if(process.env.REVIEW_REMAINING==='1'&&!stress&&!helper)continue;
    const p=await open(helper,stress);if(!stress)for(let i=0;i<8;i++)await cast(p);
    for(const percent of [100,150]){
      await font(p,percent);
      for(const [w,h] of [[320,480],[360,640],[390,844],[844,390],[1280,720]]){
        await resize(p,w,h);await sample(p,`${stress?'crowded':'seed7'}-${helper?'on':'off'}-${percent}-${w}x${h}`);
      }
    }
    if(!stress&&!helper){await font(p,100);await resize(p,390,844);await cover(p,'three');}
    await p.close();
  }
  const p=await open(false,false,'phaser');await cover(p,'phaser');await p.close();
}catch(e){log('ERROR',{message:String(e),stack:e.stack});process.exitCode=1;}
finally{await browser?.close();await server.close();log('CLOSED',{errors});if(errors.length)process.exitCode=1;}
