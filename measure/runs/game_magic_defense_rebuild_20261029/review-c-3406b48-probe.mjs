import { createServer } from 'vite';
import { chromium } from 'playwright';
import { appendFileSync, readFileSync } from 'node:fs';
const dir = 'measure/runs/game_magic_defense_rebuild_20261029';
const log = (name, data) => {
  const line = `${name} ${JSON.stringify(data)}`;
  console.log(line);
  appendFileSync(`${dir}/review-c-3406b48.log`, `${line}\n`);
};
const server = await createServer({configFile:'vite.demo.config.ts',logLevel:'error',server:{port:0,hmr:false,watch:null}});
const state = () => window.__apk3d.game().state();
let browser;
const errors=[];
const problems=[];
async function open(helper,seed,stress=false) {
  const p=await browser.newPage({viewport:stress?{width:320,height:480}:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
  p.on('pageerror', e=>errors.push(e.message));
  await p.addInitScript(seed=>{
    const orig=Crypto.prototype.getRandomValues;
    let first=true;
    Crypto.prototype.getRandomValues=function(a){
      if(first&&a instanceof Uint32Array&&a.length===1){first=false;a[0]=seed;return a;}
      return orig.call(this,a);
    };
  },seed);
  if(stress){
    // A valid practice input with four long entries from existing fixtures.
    const story=id=>JSON.parse(readFileSync(`tests/fixtures/stories/${id}/story.json`,'utf8'));
    const base=story('pip-and-the-red-car');
    const entries=[
      base.vocabulary.find(v=>v.term==='Teamwork'),
      story('the-new-student').vocabulary.find(v=>v.term==='introduce'),
      story('pip-sees-colors').vocabulary.find(v=>v.term==='park'),
      story('pip-is-brave').vocabulary.find(v=>v.term==='comfort')
    ];
    await p.route('**/stories/pip-and-the-red-car/story.json',r=>r.fulfill({json:{...base,vocabulary:stress===2?entries.map(e=>({...e,translation:[e.translation,e.translation,e.translation,e.translation,e.translation,e.translation].join(" / ")})):entries}}));
  }
  await p.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=three&stories=fixtures`);
  await p.waitForFunction(()=>window.__apk3dReady===true,null,{timeout:90000});
  await p.locator('[data-helper]').setChecked(helper);
  await p.click('[data-story="pip-and-the-red-car"]');
  await p.click('[data-game="magic-defense"]');
  await p.click('[data-read]');
  await p.waitForSelector('.reader.on .para');
  await p.click('[data-next]');
  await p.click('.briefing-screen.on [data-start]');
  await p.waitForSelector('.card.on [data-choice]:not(:disabled)',{timeout:90000});
  const url=await p.evaluate(()=>performance.getEntriesByType('resource').find(r=>r.name.includes('/apk3d/stage/stage.ts'))?.name);
  await p.evaluate(async url=>{
    const {Stage3D}=await import(url);
    const old=Stage3D.prototype.screenOfPoint;
    Stage3D.prototype.screenOfPoint=function(v){window.__reviewStage=this;return old.call(this,v);};
  },url);
  await p.waitForFunction(()=>window.__reviewStage?.actors?.size>0);
  const hudURL=await p.evaluate(()=>performance.getEntriesByType('resource').find(r=>r.name.includes('/magic-defense/view/hud.ts'))?.name);
  await p.evaluate(async url=>{const {MagicHud}=await import(url);const old=MagicHud.prototype.arrange;MagicHud.prototype.arrange=function(){const result=old.call(this);window.__reviewTray=this.tray;window.__reviewWanted=[...this.wanted.values()].map(v=>[v.x,v.y]);return result;};},hudURL);
  await p.waitForFunction(()=>typeof window.__reviewTray==='boolean');
  return p;
}
async function cast(p) {
  const s=await p.evaluate(state);
  const correct=s.round.choices.find(c=>!c.blocked&&c.term===s.targets.find(t=>t.id===s.round.wordId).term);
  const prompt=await p.locator('.card.on .prompt').textContent();
  await p.click(`.card.on [data-choice="${correct.index}"]`);
  await p.waitForFunction(prev=>{
    const prompt=document.querySelector('.card.on .prompt');
    return prompt&&prompt.textContent!==prev&&document.querySelector('.card.on [data-choice]:not(:disabled)')&&!document.querySelector('.card.on .picked');
  },prompt,{timeout:60000});
  await p.waitForTimeout(350);
}
async function resize(p,w,h){
  await p.setViewportSize({width:w,height:h});
  await p.waitForTimeout(650);
}
async function font(p,percent){
  await p.evaluate(percent=>{
    document.getElementById('review-font')?.remove();
    const style=document.createElement('style');
    style.id='review-font';
    style.textContent=`.md-tag b {font-size:${18*percent/100}px !important} .md-tag small {font-size:${11*percent/100}px !important}`;
    document.head.append(style);
  },percent);
  await p.waitForTimeout(500);
}
async function sample(p,name,n=40){
  const data=await p.evaluate(async ({url,n})=>{
    const {Box3}=await import(url);
    const rect=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];};
    const hit=(a,b)=>a[0]<b[2]-.5&&a[2]>b[0]+.5&&a[1]<b[3]-.5&&a[3]>b[1]+.5;
    const contained=(a,b)=>a[0]>=b[0]-.5&&a[1]>=b[1]-.5&&a[2]<=b[2]+.5&&a[3]<=b[3]+.5;
    const samples=[];
    for(let i=0;i<n;i++){
      await new Promise(requestAnimationFrame);
      const controls=[...document.querySelectorAll('.md-status .place,.md-status .md-castles,.md-status button,.card.on button')].map(rect);
      const cardText=[...document.querySelectorAll('.card.on .prompt,.card.on .ask')].flatMap(e=>{
        const range=document.createRange();range.selectNodeContents(e);
        return [...range.getClientRects()].filter(r=>r.width&&r.height).map(r=>[r.left,r.top,r.right,r.bottom]);
      });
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
        const r=rect(e),meaning=e.querySelector('b'),walker=document.createTreeWalker(meaning,NodeFilter.SHOW_TEXT),textRects=[];
        while(walker.nextNode()){
          const range=document.createRange();range.selectNodeContents(walker.currentNode);
          for(const t of range.getClientRects())if(t.width&&t.height)textRects.push([t.left,t.top,t.right,t.bottom]);
        }
        const small=e.querySelector("small"); const scale=new DOMMatrix(getComputedStyle(e).transform).a;
        const rendered=parseFloat(getComputedStyle(meaning).fontSize)*scale;
        return {smallPx:small?parseFloat(getComputedStyle(small).fontSize)*scale:null,text:meaning.textContent,active:e.classList.contains('active'),r,scale,rendered,inside:contained(r,[0,0,innerWidth,innerHeight])&&textRects.every(t=>contained(t,[0,0,innerWidth,innerHeight])),textInside:textRects.every(t=>contained(t,r)),visible:getComputedStyle(e).visibility==='visible',control:controls.some(c=>hit(c,r)),cardText:cardText.some(c=>hit(c,r)),mage:mages.some(m=>hit(m,r)),textRects};
      });
      for(const t of tags)t.overlap=tags.filter(s=>s!==t&&hit(s.r,t.r)).map(s=>s.text);
      samples.push({tags,mageCount:mages.length,clock:stage.time,tray:window.__reviewTray,wanted:window.__reviewWanted});
    }
    return {size:[innerWidth,innerHeight],samples};
  },{url:`/@fs${process.cwd()}/node_modules/three/build/three.module.js`,n});
  const all=data.samples.flatMap(s=>s.tags);
  const byText=Object.fromEntries([...new Set(all.map(t=>t.text))].map(text=>{
    const tags=all.filter(t=>t.text===text);
    return [text,{scales:[...new Set(tags.map(t=>t.scale))],sizes:[...new Set(tags.map(t=>t.rendered))],spread:[0,1,2,3].map(i=>Math.max(...tags.map(t=>t.r[i]))-Math.min(...tags.map(t=>t.r[i]))),first:tags[0],last:tags.at(-1)}];
  }));
  const bad=all.filter(t=>!t.inside||!t.textInside||!t.visible||t.control||t.cardText||t.mage||t.overlap.length||t.rendered<11);
  const summary={name,trays:[...new Set(data.samples.map(s=>s.tray))],wanted:data.samples[0].wanted,size:data.size,frames:n,counts:[...new Set(data.samples.map(s=>s.tags.length))],mageCounts:[...new Set(data.samples.map(s=>s.mageCount))],clock:[data.samples[0].clock,data.samples.at(-1).clock],badCount:bad.length,bad:bad.slice(0,3),byText};
  if(bad.length||Object.values(byText).some(v=>v.scales.length>1||v.spread.some(x=>x>1)))problems.push(name);
  log('CASE',summary);
  if(n===40||all.some(t=>t.scale<.999)||bad.length||data.samples.some(s=>s.tray)){
    await p.screenshot({path:`${dir}/views/review-c-3406b48-${name}.png`,scale:'css'});
  }
  return summary;
}
try{
  await server.listen();
  browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
  const matrix=[[390,844],[844,390],[390,844],[360,640],[640,360],[360,640],[320,480],[480,320],[320,480],[568,320],[1280,720]];
  for(const stress of [false,true,2])for(const helper of [false,true]){
    if(stress===2&&helper)continue;
    const p=await open(helper,14,stress);
    try{
      if(!stress)for(let i=0;i<8;i++)await cast(p);
      log('HELD',{stress,helper,tags:await p.locator('.md-tag b').allTextContents()});
      for(const percent of stress===2?[150]:[100,150]){
        await font(p,percent);
        for(const [w,h] of stress===2?[[320,480],[480,320],[568,320],[390,844]]:matrix){
          await resize(p,w,h);
          const name=`${stress===2?'forced':stress?'stress':'seed7'}-${helper?'on':'off'}-${percent}-${w}x${h}-${await p.evaluate(()=>window.__reviewSeq=(window.__reviewSeq||0)+1)}`;
          const n=stress===2||percent===150&&[320,480,568,640].includes(w)||!stress&&!helper&&percent===100&&[480,568,640].includes(w)?40:8;
          await sample(p,name,n);
        }
      }
    }finally{await p.close();}
  }
}catch(e){log('ERROR',{message:String(e),stack:e.stack});process.exitCode=1;}
finally{await browser?.close();await server.close();log('CLOSED',{errors,problems});if(errors.length||problems.length)process.exitCode=1;}
function nFor(w,h){return w===480||w===568||w===320&&h===480?40:8;}
