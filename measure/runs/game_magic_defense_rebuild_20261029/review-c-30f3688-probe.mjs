import {createServer} from 'vite';
import {chromium} from 'playwright';
import {readFileSync,appendFileSync} from 'node:fs';
const dir='measure/runs/game_magic_defense_rebuild_20261029',prefix='review-c-30f3688';
const log=(name,data)=>{const s=name+' '+JSON.stringify(data);console.log(s);appendFileSync(`${dir}/${prefix}.log`,s+'\n');};
const server=await createServer({configFile:'vite.demo.config.ts',logLevel:'error',server:{port:0,hmr:false,watch:null}});
let browser;
const errors=[];
const snap=(p,n)=>p.screenshot({path:`${dir}/views/${prefix}-${n}.png`,scale:'css'});
process.once('SIGTERM',async()=>{await browser?.close();await server.close();log('TERMINATED',errors);process.exit(143);});
const select={three:'.card.on [data-choice]',phaser:'.apk2d-answer'};
async function open(helper,stress,r){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{let first=true;const old=Crypto.prototype.getRandomValues;Crypto.prototype.getRandomValues=function(a){if(first&&a instanceof Uint32Array&&a.length===1){first=false;a[0]=14;return a;}return old.call(this,a);};});
  if(stress){
    const story=id=>JSON.parse(readFileSync(`tests/fixtures/stories/${id}/story.json`,'utf8'));
    const base=story('pip-and-the-red-car');
    const entries=[base.vocabulary.find(v=>v.term==='Teamwork'),story('the-new-student').vocabulary.find(v=>v.term==='introduce'),story('pip-sees-colors').vocabulary.find(v=>v.term==='park'),story('pip-is-brave').vocabulary.find(v=>v.term==='comfort')];
    await p.route('**/stories/pip-and-the-red-car/story.json',route=>route.fulfill({json:{...base,vocabulary:entries.map(e=>({...e,translation:Array(6).fill(e.translation).join(' / ')}))}}));
  }
  await p.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=${r}&stories=fixtures`);
  await p.waitForFunction(()=>window.__apk3dReady===true,null,{timeout:90000});
  await p.locator('[data-helper]').setChecked(helper);
  await p.click('[data-story="pip-and-the-red-car"]');await p.click('[data-game="magic-defense"]');await p.click('[data-read]');
  await p.waitForSelector('.reader.on .para');await p.click('[data-next]');await p.click('.briefing-screen.on [data-start]');
  await p.waitForSelector(select[r]+':not(:disabled)',{timeout:90000});
  const needle=r==='three'?'/apk3d/stage/stage.ts':'/magic-defense/view2d/scene2d.ts';
  const url=await p.evaluate(needle=>performance.getEntriesByType('resource').find(e=>e.name.includes(needle))?.name,needle);
  await p.evaluate(async ([url,r])=>{
    const mod=await import(url),K=r==='three'?mod.Stage3D:mod.MissileStage2D,k=r==='three'?'screenOfPoint':'update',old=K.prototype[k];
    K.prototype[k]=function(...args){window.__reviewStage=this;return old.apply(this,args);};
  },[url,r]);
  await p.waitForFunction(()=>!!window.__reviewStage);
  return p;
}
const state=()=>window.__apk3d.game().state();
async function cast(p,r){
  const s=await p.evaluate(state);
  const ans=s.round.choices.find(c=>!c.blocked&&c.term===s.targets.find(t=>t.id===s.round.wordId).term);
  await p.click(r==='three'?`.card.on [data-choice="${ans.index}"]`:`.apk2d-answer[data-id="${ans.index}"]`);
  await p.waitForFunction(([prev,r])=>{const g=window.__apk3d.game(),s=g.state();return s.casts>prev&&document.querySelector(r==='three'?'.card.on [data-choice]:not(:disabled)':' .apk2d-answer:not(:disabled)')&&(r==='three'?!document.querySelector('.card.on .picked'):!window.__apk3dView2d.busy());},[s.casts,r],{timeout:60000});
}
async function sample(p,r,name){
  const result=await p.evaluate(async ([r,url])=>{
    const {Box3}=await import(url);
    const rect=e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(x=>+x.toFixed(1));};
    const hit=(a,b)=>a[0]<b[2]-.5&&a[2]>b[0]+.5&&a[1]<b[3]-.5&&a[3]>b[1]+.5;
    const inside=(a,b)=>a[0]>=b[0]-.5&&a[1]>=b[1]-.5&&a[2]<=b[2]+.5&&a[3]<=b[3]+.5;
    const intersect=(a,b)=>[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
    const stage=window.__reviewStage,canvas=rect(document.querySelector('canvas')),rail=document.querySelector('.md-rail'),rb=rect(rail);
    const controls=[...document.querySelectorAll('.md-status .place,.md-status .md-castles,.md-status button,.card.on button,.card.on .prompt,.card.on .ask,.md2d-controls button,.apk2d-answer')].filter(e=>e.getBoundingClientRect().width).map(rect);
    const items=[...rail.querySelectorAll('.md-rail-item')].map(e=>{
      const m=e.querySelector('.md-meaning'),b=rect(m),visible=intersect(intersect(b,rb),rect(e)),ranges=[],walker=document.createTreeWalker(m,NodeFilter.SHOW_TEXT);
      while(walker.nextNode()){const t=document.createRange();t.selectNodeContents(walker.currentNode);ranges.push(...[...t.getClientRects()].filter(q=>q.width&&q.height).map(q=>[q.left,q.top,q.right,q.bottom]));}
      return {id:e.dataset.missile,num:e.dataset.marker,active:e.getAttribute('aria-current'),text:m.textContent.slice(0,80),box:rect(e),meaning:b,font:parseFloat(getComputedStyle(m).fontSize),scroll:[m.scrollHeight,m.clientHeight,m.scrollTop],full:ranges.filter(t=>inside(t,visible)).length,partial:ranges.filter(t=>hit(t,visible)&&!inside(t,visible)).length};
    });
    const badges=[...document.querySelectorAll('.md-badge')].map(e=>({id:e.dataset.missile,num:e.dataset.marker,box:rect(e),visible:getComputedStyle(e).visibility,number:e.querySelector('.md-badge-number').textContent}));
    let mages=[],missiles=[];
    if(r==='three'){
      const actorBox=a=>{const b=new Box3().setFromObject(a.root,true),pts=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const q=stage.screenOfPoint(new a.root.position.constructor(x,y,z));pts.push([q.x+canvas[0],q.y+canvas[1]]);}return [Math.min(...pts.map(q=>q[0])),Math.min(...pts.map(q=>q[1])),Math.max(...pts.map(q=>q[0])),Math.max(...pts.map(q=>q[1]))].map(x=>+x.toFixed(1));};
      mages=[...stage.actors].filter(a=>a.kind==='skeleton-mage').map(actorBox);
      missiles=[...stage.actors].filter(a=>a.kind==='fireball').map(actorBox);
    }
    const held=window.__apk3d.game().state().missiles.map(m=>m.id);
    return {rail:rb,railScroll:[rail.scrollLeft,rail.scrollTop,rail.scrollWidth,rail.clientWidth],items,badges,mages,missiles,held,overlap:badges.some((b,i)=>badges.slice(i+1).some(c=>hit(b.box,c.box))),railControl:controls.some(c=>hit(c,rb)),railMage:mages.some(m=>hit(m,rb)),railInside:inside(rb,[0,0,innerWidth,innerHeight]),parity:held.every(id=>items.filter(i=>i.id===id).length===1&&badges.filter(b=>b.id===id&&b.num===items.find(i=>i.id===id)?.num&&b.number===b.num&&b.visible==='visible'&&inside(b.box,[0,0,innerWidth,innerHeight])).length===1)};
  },[r,`/@fs${process.cwd()}/node_modules/three/build/three.module.js`]);
  await snap(p,name);
  log('SAMPLE',{name,...result});
  const scroll=await p.evaluate(()=>{const e=document.querySelector('.md-rail');return {left:e.scrollLeft,range:e.scrollWidth-e.clientWidth,box:e.getBoundingClientRect().toJSON()};});
  if(scroll.range>4){
    await p.mouse.move(scroll.box.x+scroll.box.width/2,scroll.box.y+scroll.box.height/2);
    await p.mouse.wheel(scroll.left>scroll.range/2?-500:500,0);
    await p.waitForTimeout(300);
    const a=await p.locator('.md-rail').evaluate(e=>e.scrollLeft);
    await p.waitForTimeout(500);
    const b=await p.locator('.md-rail').evaluate(e=>e.scrollLeft);
    log('SCROLL',{name,before:scroll.left,a,b,range:scroll.range});
  }
}
try{
  await server.listen();browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
  for(const r of (process.env.REVIEW_RENDERER?[process.env.REVIEW_RENDERER]:['three','phaser']))for(const stress of [false,true])for(const helper of [false,true]){
    const p=await open(helper,stress,r);
    if(!stress)for(let i=0;i<8;i++)await cast(p,r);
    for(const percent of [100,150]){
      await p.evaluate(percent=>{document.getElementById('review-font')?.remove();const s=document.createElement('style');s.id='review-font';s.textContent=`.md-rail-item,.md-rail-item b,.md-rail-item .md-meaning{font-size:${18*percent/100}px!important}`;document.head.append(s);},percent);
      for(const [w,h] of [[320,480],[360,640],[390,844],[844,390],[1280,720]]){
        await p.setViewportSize({width:w,height:h});await p.waitForTimeout(500);
        await sample(p,r,`${r}-${stress?'crowded':'seed7'}-${helper?'on':'off'}-${percent}-${w}x${h}`);
      }
    }
    await p.close();
  }
}catch(e){log('ERROR',{message:String(e),stack:e.stack});process.exitCode=1;}
finally{await browser?.close();await server.close();log('CLOSED',{errors});if(errors.length)process.exitCode=1;}
