import {readFileSync} from 'node:fs';
const old=readFileSync(new URL('./review-c-30f3688-probe.mjs',import.meta.url),'utf8');
let source=old.slice(0,old.lastIndexOf('\ntry{'))
 .replaceAll('review-c-30f3688','review-c-28b148d-probe')
 .replace("from 'vite'",`from '${import.meta.resolve('vite')}'`)
 .replace("from 'playwright'",`from '${import.meta.resolve('playwright')}'`)
 .replace("configFile:'vite.demo.config.ts'","configFile:'vite.demo.config.ts',cacheDir:'measure/runs/game_magic_defense_rebuild_20261029/.review-c-28b148d-vite-'+process.pid")
 .replace("viewport:{width:390,height:844}","viewport:{width:"+(process.env.REVIEW_LANDSCAPE?'844':'390')+",height:"+(process.env.REVIEW_LANDSCAPE?'390':'844')+"}")
 .replace("await p.locator('[data-helper]').setChecked(helper);",`if(r==='phaser') await p.evaluate(async()=>{const {Card2D}=await import('/@fs'+${JSON.stringify(process.cwd())}+'/src/apk3d/view2d/card2d.ts');const old=Card2D.prototype.begin;Card2D.prototype.begin=function(...args){window.__reviewCard=this;return old.apply(this,args);};}); await p.locator('[data-helper]').setChecked(helper);`)
 .replace('let mages=[],missiles=[];','let mages=[],missiles=[],avatar=[];')
 .replace("missiles=[...stage.actors].filter(a=>a.kind==='fireball').map(actorBox);","missiles=[...stage.actors].filter(a=>a.kind==='fireball').map(actorBox); avatar=[...stage.actors].filter(a=>a.kind==='avatar-base').map(actorBox);")
 .replace("const held=window.__apk3d.game().state().missiles.map(m=>m.id);",`
    if(r==='phaser'){
      const size=window.__apk3dView2d.size(),sx=(canvas[2]-canvas[0])/size.width,sy=(canvas[3]-canvas[1])/size.height;
      const actorBox=a=>{const b=a.sprite.getBounds();return [canvas[0]+b.left*sx,canvas[1]+b.top*sy,canvas[0]+b.right*sx,canvas[1]+b.bottom*sy].map(x=>+x.toFixed(1));};
      mages=[...stage.mages.values()].map(actorBox);
      missiles=[...stage.missiles.values()].map(m=>actorBox(m.actor));
      avatar=[actorBox(stage.avatar)];
    }
    const held=window.__apk3d.game().state().missiles.map(m=>m.id);
    const top=rect(document.querySelector(r==='three'?'.md-status':'.md2d-controls'))[3];
    const bottom=r==='three'?rect(document.querySelector('.card.on'))[1]:canvas[1]+window.__reviewCard.area().y*(canvas[3]-canvas[1])/window.__apk3dView2d.size().height;
    const share=(rb[1]-top)/(bottom-top);
    const distance=(a,b)=>b?Math.hypot((a[0]+a[2]-b[0]-b[2])/2,(a[1]+a[3]-b[1]-b[3])/2):null;
    const ownership=badges.map(b=>({id:b.id,own:distance(b.box,missiles[held.indexOf(b.id)]),nearest:missiles.map(m=>distance(b.box,m))}));
 `)
 .replace('items,badges,mages,missiles,held,','items,badges,mages,missiles,avatar,share,top,bottom,ownership,held,');
source=source.slice(0,source.indexOf('  const scroll=await p.evaluate'))+`
}
async function railRead(p,name){
 const info=()=>p.evaluate(()=>{
   const r=document.querySelector('.md-rail'),b=r.getBoundingClientRect();
   const clip={l:b.left+r.clientLeft,t:b.top+r.clientTop,r:b.left+r.clientLeft+r.clientWidth,b:b.top+r.clientTop+r.clientHeight};
   return {scroll:r.scrollLeft,max:r.scrollWidth-r.clientWidth,clip,items:[...r.children].map(e=>{
      const m=e.querySelector('.md-meaning'),box=e.getBoundingClientRect();
      const rs=[...m.childNodes].filter(n=>n.nodeType===3).flatMap(n=>{const q=document.createRange();q.selectNodeContents(n);return [...q.getClientRects()].filter(x=>x.width&&x.height);});
      return {num:e.dataset.marker,active:e.dataset.active,mark:e.querySelector('.md-active-mark').textContent,text:m.textContent,box:[box.left,box.top,box.right,box.bottom],font:getComputedStyle(m).fontSize,lines:rs.length,whole:rs.filter(x=>x.left>=clip.l-1&&x.right<=clip.r+1&&x.top>=clip.t-1&&x.bottom<=clip.b+1).length,ink:[Math.min(...rs.map(x=>x.top)),Math.max(...rs.map(x=>x.bottom))]};
   })};
 });
 const initial=await info();log('RAIL INITIAL',{name,...initial});
 const c=await p.context().newCDPSession(p);const {l,t,r,b}=initial.clip;const y=(t+b)/2;
 async function swipe(dir){const start=dir>0?r-12:l+12,end=dir>0?l+12:r-12;await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start,y}]});for(let i=1;i<=8;i++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start+(end-start)*i/8,y}]});await p.waitForTimeout(25);}await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(300);}
 if(initial.max>4){
   for(const dir of [-1,-1,1,1,1]){await swipe(dir);log('SWIPE',{name,dir,...await info()});}
   for(let i=0;i<initial.items.length;i++){
     await p.locator('.md-rail-item').nth(i).evaluate(e=>e.scrollIntoView({block:'nearest',inline:'nearest'}));
     await p.waitForTimeout(150);log('ALIGNED',{name,...await info()});await snap(p,name+'-item'+i);
   }
 }
 await c.detach();
}
try{
 await server.listen();browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
 const r=process.env.REVIEW_RENDERER||'three';
 const p=await open(false,true,r);
 const sizes=process.env.REVIEW_LANDSCAPE?[[844,390,100],[1280,720,100]]:[[320,568,150],[360,640,150],[320,480,100],[844,390,100],[1280,720,100]];
 async function cases(label,ss){for(const [w,h,percent] of ss){
   await p.evaluate(percent=>{document.getElementById('review-font')?.remove();const s=document.createElement('style');s.id='review-font';s.textContent='.md-rail-item,.md-rail-item b,.md-rail-item .md-meaning{font-size:'+18*percent/100+'px!important}';document.head.append(s);},percent);
   await p.setViewportSize({width:w,height:h});await p.waitForTimeout(700);
   const name=r+'-'+label+'-'+w+'x'+h+'-'+percent;await sample(p,r,name);await railRead(p,name);
 }}
 await cases('crowded',sizes);
 if(!process.env.REVIEW_LANDSCAPE){
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400);
 for(let i=0;i<10;i++){const s=await p.evaluate(()=>window.__apk3d.game().state());if(s.round.prompt.includes('การทำงานเป็นทีม'))break;await cast(p,r);}
 log('TALLEST',await p.evaluate(()=>window.__apk3d.game().state().round.prompt));
 await cases('tallest',sizes.slice(0,3));}await p.close();
}catch(e){log('ERROR',{message:String(e),stack:String(e.stack).slice(0,500)});process.exitCode=1;}
finally{await browser?.close();await server.close();log('CLOSED',{errors});if(errors.length)process.exitCode=1;}
`;
if(process.env.REVIEW_GREEN_FIXTURE)source=source.replace("entries.map(e=>({...e,translation:Array(6).fill(e.translation).join(' / ')}))","base.vocabulary.map(e=>({...e,translation:Array(3).fill(e.translation).join('/')}))").replace("prefix='review-c-28b148d-probe'","prefix='review-c-28b148d-green-probe'");
if(process.env.REVIEW_LANDSCAPE)source=source.replace("prefix='review-c-28b148d-probe'","prefix='review-c-28b148d-landscape-probe'");
await import(`data:text/javascript,${encodeURIComponent(source)}`);
