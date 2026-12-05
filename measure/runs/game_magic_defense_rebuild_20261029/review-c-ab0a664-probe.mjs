// Repeat the independent R17 probe with current renderer geometry and vertical scroll.
import {readFileSync} from 'node:fs';
const prior=readFileSync(new URL('./review-c-30f3688-probe.mjs',import.meta.url),'utf8');
let source=prior.slice(0,prior.lastIndexOf('\ntry{'))
 .replaceAll('review-c-30f3688','review-c-ab0a664')
 .replace("from 'vite'",`from '${import.meta.resolve('vite')}'`)
 .replace("from 'playwright'",`from '${import.meta.resolve('playwright')}'`)
 .replace('let mages=[],missiles=[];','let mages=[],missiles=[],avatar=[];')
 .replace("missiles=[...stage.actors].filter(a=>a.kind==='fireball').map(actorBox);","missiles=[...stage.actors].filter(a=>a.kind==='fireball').map(actorBox); avatar=[...stage.actors].filter(a=>a.kind==='avatar-base').map(actorBox);")
 .replace('const held=window.__apk3d.game().state().missiles.map(m=>m.id);',`
    if(r==='phaser'){
      const sx=(canvas[2]-canvas[0])/stage.scene.scale.width,sy=(canvas[3]-canvas[1])/stage.scene.scale.height;
      const actorBox=a=>{const b=a.sprite.getBounds();return [canvas[0]+b.left*sx,canvas[1]+b.top*sy,canvas[0]+b.right*sx,canvas[1]+b.bottom*sy].map(x=>+x.toFixed(1));};
      mages=[...stage.mages.values()].map(actorBox);
      missiles=[...stage.missiles.values()].map(m=>actorBox(m.actor));
      avatar=[actorBox(stage.avatar)];
    }
    const held=window.__apk3d.game().state().missiles.map(m=>m.id);
    const top=rect(document.querySelector(r==='three'?'.md-status':'.md2d-controls'))[3];
    const bottom=rect(document.querySelector(r==='three'?'.card.on':'.apk2d-answer'))[1];
    const share=(rb[1]-top)/(bottom-top);
    const distance=(a,b)=>b?Math.hypot((a[0]+a[2]-b[0]-b[2])/2,(a[1]+a[3]-b[1]-b[3])/2):null;
    const ownership=badges.map(b=>({id:b.id,own:distance(b.box,missiles[held.indexOf(b.id)]),nearest:missiles.map(m=>distance(b.box,m))}));
    `)
 .replace('items,badges,mages,missiles,held,','items,badges,mages,missiles,avatar,share,ownership,held,')
 .replace('const scroll=await p.evaluate','const scroll=await p.evaluate')
 + `
try{
 await server.listen();browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
 const r=process.env.REVIEW_RENDERER||'three',stress=process.env.REVIEW_STRESS!=='0',helper=process.env.REVIEW_HELPER==='1';
 const p=await open(helper,stress,r);
 if(!stress)for(let i=0;i<8;i++)await cast(p,r);
 for(const percent of process.env.REVIEW_FOCUSED?[150]:[150,100]){
   await p.evaluate(percent=>{document.getElementById('review-font')?.remove();const s=document.createElement('style');s.id='review-font';s.textContent='.md-rail-item,.md-rail-item b,.md-rail-item .md-meaning{font-size:'+18*percent/100+'px!important}';document.head.append(s);},percent);
   for(const [w,h] of process.env.REVIEW_FOCUSED?[[320,480]]:[[320,480],[360,640],[390,844],[844,390],[1280,720]]){
     await p.setViewportSize({width:w,height:h});await p.waitForTimeout(900);
     const name=r+'-'+(stress?'crowded':'seed7')+'-'+(helper?'on':'off')+'-'+percent+'-'+w+'x'+h;
     await sample(p,r,name);
     const els=p.locator('.md-rail-item .md-meaning');
     for(let i=0;i<await els.count();i++){
       const el=els.nth(i),b=await el.boundingBox(),before=await el.evaluate(e=>{const range=document.createRange();range.selectNodeContents(e);return {marker:e.parentElement.dataset.marker,top:e.scrollTop,max:e.scrollHeight-e.clientHeight,height:e.clientHeight,line:getComputedStyle(e).lineHeight,rangeHeight:Math.max(...[...range.getClientRects()].map(r=>r.height))};});
       if(b&&before.max>1&&b.x>=0&&b.x+b.width<=w){
         await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.wheel(0,before.top>before.max/2?-200:200);await p.waitForTimeout(250);
         const a=await el.evaluate(e=>e.scrollTop);await p.waitForTimeout(400);const after=await el.evaluate(e=>e.scrollTop);
         log('VERTICAL SCROLL',{name,before,a,after});
       }
     }
   }
 }
 await p.close();
}catch(e){log('ERROR',{message:String(e),stack:e.stack});process.exitCode=1;}
finally{await browser?.close();await server.close();log('CLOSED',{errors});if(errors.length)process.exitCode=1;}
`;
if(process.env.REVIEW_GREEN_FIXTURE){
  source=source.replace('entries.map(e=>({...e,translation:Array(6).fill(e.translation).join(\' / \')}))',
    "base.vocabulary.map(e=>({...e,translation:Array(3).fill(e.translation).join('/')}))");
  source=source.replace("prefix='review-c-ab0a664'", "prefix='review-c-ab0a664-green-fixture'");
}
await import(`data:text/javascript,${encodeURIComponent(source)}`);
