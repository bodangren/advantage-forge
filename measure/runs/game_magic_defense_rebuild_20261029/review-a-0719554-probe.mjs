import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import sharp from 'sharp';

const dir = 'measure/runs/game_magic_defense_rebuild_20261029/views';
const url = p => `/@fs${resolve(p)}`;
const story = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json','utf8'));
for (const w of story.vocabulary) w.translation = `${w.translation}/${w.translation}/${w.translation}`;
const longest = 'การทำงานเป็นทีม';
const errors = [], failures = [];
const server = await createServer({configFile:'vite.demo.config.ts',logLevel:'error',server:{port:0,hmr:false,watch:null}});
let browser, page;
function bounded(p,ms,label) {
  let timer;
  return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label)),ms);})]).finally(()=>clearTimeout(timer));
}
async function frame() {
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
}
async function settle(previous) {
  await page.waitForFunction(prev=>{
    const h=window.__apk3dView2d,s=h?.state();
    return s?.phase==='playing' && !h.busy() && s.round && s.round.wordId!==prev && s.missiles.length>=1 &&
      document.querySelectorAll('.md-rail-item').length===s.missiles.length &&
      !!document.querySelector('.apk2d-answer:not(:disabled)') && !!window.__raPaper;
  },previous,{timeout:35000});
  await frame();
}
async function snapshot(label,width,height) {
  const geometry=await page.evaluate(()=>{
    const {g,rect}=window.__raPaper;
    const game=g.scene.game,camera=g.scene.cameras.main;
    if(!g.visible||!g.parentContainer?.visible||g.alpha!==1||camera.zoom!==1||camera.scrollX!==0||camera.scrollY!==0||camera.rotation!==0)
      throw Error('unexpected graphics/camera transform');
    const m=g.getWorldTransformMatrix(),c=game.canvas.getBoundingClientRect();
    const pt=(x,y)=>{
      const p=m.transformPoint(x,y);
      return {x:c.left+p.x*c.width/game.scale.width,y:c.top+p.y*c.height/game.scale.height};
    };
    const a=pt(rect[0],rect[1]),b=pt(rect[0]+rect[2],rect[1]+rect[3]);
    const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};};
    const state=window.__apk3dView2d.state();
    return {paper:{left:a.x,top:a.y,right:b.x,bottom:b.y},
      rail:box(document.querySelector('.md-rail')),hud:box(document.querySelector('.md2d-controls')),
      answers:[...document.querySelectorAll('.apk2d-answer')].map(box),
      badges:[...document.querySelectorAll('.md-badge')].map(box),
      prompt:state.round.prompt,held:state.missiles.length,drawArgs:rect,canvas:box(game.canvas),
      font:getComputedStyle(document.querySelector('.md-meaning')).fontSize};
  });
  const shot=await page.screenshot({path:`${dir}/review-a-0719554-${label}.png`,timeout:10000});
  // The paper has an off-white fill, not the yellow sky or white text.
  // Require a long contiguous run of these pixels at the actual draw edge.
  const {data,info}=await sharp(shot).removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,width);assert.equal(info.height,height);
  const {paper,rail,answers,hud}=geometry;
  const x0=Math.max(0,Math.ceil(paper.left)),x1=Math.min(width,Math.floor(paper.right));
  const longestRun=y=>{
    let best=0,run=0;
    for(let x=x0;x<x1;x++){
      const i=(y*width+x)*3,[r,g,b]=data.subarray(i,i+3);
      if(r>=248&&g>=245&&b>=238&&r-b<=15)best=Math.max(best,++run);else run=0;
    }
    return best;
  };
  const rows=[];
  for(let y=Math.max(0,Math.floor(paper.top)-6);y<Math.min(height,Math.ceil(paper.top)+9);y++)rows.push([y,longestRun(y)]);
  const first=rows.find(([y,n])=>n>=0.45*(x1-x0));
  const overlap=(a,b)=>({x:Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left)),
    y:Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))});
  const intersections=[paper,...answers].map(b=>overlap(rail,b));
  const sceneShare=(rail.top-hud.bottom)/(paper.top-hud.bottom);
  console.log('FRAME',label,JSON.stringify({...geometry,rows,first,intersections,sceneShare}));
  if(!first||Math.abs(first[0]-paper.top)>2)failures.push(`${label}: visible pixel oracle does not confirm drawn top`);
  if(intersections.some(r=>r.x>0.5&&r.y>0.5))failures.push(`${label}: actual rail/card or answer overlap`);
  if(width<height&&sceneShare<0.55)failures.push(`${label}: scene share below 55%`);
  if(width>height&&(rail.left<width*.56||rail.bottom-rail.top<(height-hud.bottom)*.55))failures.push(`${label}: landscape column collapsed`);
}
try {
  await server.listen();
  browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
  page=await browser.newPage({viewport:{width:320,height:568},deviceScaleFactor:1,hasTouch:true});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const orig=Crypto.prototype.getRandomValues;let used=false;
    Crypto.prototype.getRandomValues=function(a){
      if(!used&&a instanceof Uint32Array&&a.length===1){used=true;a[0]=14;return a;}
      return orig.call(this,a);
    };
  });
  await page.route('**/stories/pip-and-the-red-car/story.json',r=>r.fulfill({json:story}));
  await page.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=phaser&stories=fixtures`,{timeout:35000});
  await page.waitForFunction(()=>window.__apk3dReady===true,undefined,{timeout:35000});
  await page.evaluate(async({stageUrl,cardUrl})=>{
    const {Stage3D}=await import(stageUrl),frame=Stage3D.prototype.frame;
    Stage3D.prototype.frame=function(...args){window.__raStage=this;return frame.apply(this,args);};
    const {Card2D}=await import(cardUrl),fit=Card2D.prototype.fit;
    window.__raGames=[];
    Card2D.prototype.fit=function(...args){
      // Use bg only to identify the drawn object. Read actual graphics calls,
      // not Card2D's nominal card area, container fields, or content height.
      const g=this.bg;if(!g)return fit.apply(this,args);
      const game=g.scene.game;
      if(!window.__raGames.some(x=>x.game===game)){
        const record={game,destroyed:false,canvas:game.canvas};
        window.__raGames.push(record);
        game.events.once('destroy',()=>record.destroyed=true);
      }
      const style=g.fillStyle,rounded=g.fillRoundedRect;let color,alpha;
      g.fillStyle=function(c,a){color=c;alpha=a;return style.call(this,c,a);};
      g.fillRoundedRect=function(...r){
        if(color===0xfffdf7&&alpha===0.98)window.__raPaper={g,rect:r.slice(0,4)};
        return rounded.apply(this,r);
      };
      try{return fit.apply(this,args);}finally{g.fillStyle=style;g.fillRoundedRect=rounded;}
    };
  },{stageUrl:url('src/apk3d/stage/stage.ts'),cardUrl:url('src/apk3d/view2d/card2d.ts')});
  await page.locator('[data-helper]').uncheck();
  await page.click('[data-story="pip-and-the-red-car"]');
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');await page.click('.briefing-screen.on [data-start]');
  await settle(null);
  await page.addStyleTag({content:'.md-rail-item,.md-rail-item b,.md-meaning{font-size:27px!important}'});
  await frame();
  await snapshot('first-portrait',320,568);
  // Each iteration casts a real answer. This is bounded gameplay.
  for(let n=0;n<12;n++){
    const round=await page.evaluate(()=>window.__apk3dView2d.state().round);
    if(round.prompt.includes(longest))break;
    const choice=round.choices.find(c=>c.wordId===round.wordId&&!c.blocked);
    assert.ok(choice,'correct choice exists');
    console.log('CAST',round.wordId,round.prompt,choice.index);
    await page.locator(`.apk2d-answer[data-id="${choice.index}"]`).click({timeout:10000});
    try {await settle(round.wordId);}
    catch(e){
      console.log('SETTLE FAILURE',await page.evaluate(()=>{
        const h=window.__apk3dView2d,s=h?.state();
        return {busy:h?.busy(),round:s?.round,held:s?.missiles.length,items:document.querySelectorAll('.md-rail-item').length,enabled:document.querySelectorAll('.apk2d-answer:not(:disabled)').length};
      }));
      throw e;
    }
  }
  assert.ok((await page.evaluate(()=>window.__apk3dView2d.state().round.prompt)).includes(longest),'longest prompt must be active');
  await snapshot('longest-portrait',320,568);
  await page.setViewportSize({width:844,height:390});
  await page.waitForFunction(()=>{
    const r=document.querySelector('.md-rail')?.getBoundingClientRect();
    return window.innerWidth===844&&r?.left>=844*.56&&window.__apk3dView2d&&!window.__apk3dView2d.busy();
  },undefined,{timeout:15000});
  await frame();
  await snapshot('longest-landscape',844,390);
} catch(e) {
  console.error(e);process.exitCode=1;
} finally {
  try {
    if(page&&!page.isClosed()){
      try {
        const clean=await bounded(page.evaluate(async()=>{
          const host=window.__apk3d;
          if(typeof host?.go!=='function')throw Error('host go missing');
          await host.go({name:'select'});
          const stage=window.__raStage;
          if(!stage||typeof stage.pause!=='function')throw Error('stage capture missing');
          stage.pause();
          const games=(window.__raGames??[]).map(r=>({destroyed:r.destroyed,loopRunning:r.game.loop?.running===true,canvasConnected:r.canvas.isConnected}));
          return {renderer:host.renderer(),gameLayer:!!document.querySelector('.game.on'),
            hooks:!!(window.__apk3dGame||window.__apk3dView2d),stagePaused:stage.paused,games,
            phaserCanvas:!!document.querySelector('.game canvas')};
        }),20000,'host unmount/renderer pause timed out');
        console.log('CLEANUP',JSON.stringify(clean));
        assert.equal(clean.renderer,null);assert.equal(clean.gameLayer,false);assert.equal(clean.hooks,false);
        assert.equal(clean.stagePaused,true);assert.equal(clean.phaserCanvas,false);
        assert.ok(clean.games.length>=1&&clean.games.every(g=>g.destroyed&&!g.loopRunning&&!g.canvasConnected));
      } finally {
        await bounded(page.close(),10000,'page close timed out');assert.ok(page.isClosed());console.log('PAGE CLOSED');
      }
    }
  } catch(e) {
    console.error('CLEANUP FAILURE',e);process.exitCode=1;
  } finally {
    try {await bounded(browser?.close()??Promise.resolve(),10000,'browser close timed out');}
    finally {await bounded(server.close(),10000,'server close timed out');}
  }
  console.log('CLOSED',JSON.stringify({errors,failures}));
  if(errors.length||failures.length)process.exitCode=1;
}
