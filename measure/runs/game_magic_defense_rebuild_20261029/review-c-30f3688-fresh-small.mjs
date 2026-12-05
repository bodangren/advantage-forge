// Fresh 2D mounts complement the rotation matrix and measure sprite keep-outs.
import {readFileSync} from 'node:fs';
const prior=readFileSync(new URL('./review-c-30f3688-probe.mjs',import.meta.url),'utf8');
const source=prior.slice(0,prior.lastIndexOf('\ntry{'))
 .replace("from 'vite'",`from '${import.meta.resolve('vite')}'`)
 .replace("from 'playwright'",`from '${import.meta.resolve('playwright')}'`)
 .replace('async function open(helper,stress,r){','async function open(helper,stress,r,w=390,h=844){')
 .replace('viewport:{width:390,height:844}','viewport:{width:w,height:h}')
 .replace('const held=window.__apk3d.game().state().missiles.map(m=>m.id);',`
    if(r==='phaser'){
      const sx=(canvas[2]-canvas[0])/stage.scene.scale.width,sy=(canvas[3]-canvas[1])/stage.scene.scale.height;
      const actorBox=a=>{const b=a.sprite.getBounds();return [canvas[0]+b.left*sx,canvas[1]+b.top*sy,canvas[0]+b.right*sx,canvas[1]+b.bottom*sy].map(x=>+x.toFixed(1));};
      mages=[...stage.mages.values()].map(actorBox);
      missiles=[...stage.missiles.values()].map(m=>actorBox(m.actor));
    }
    const held=window.__apk3d.game().state().missiles.map(m=>m.id);`)
 + `
try {
 await server.listen();browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
 for(const [w,h] of [[320,480],[360,640],[844,390],[1280,720]]) {
  const p=await open(false,true,'phaser',w,h);
  await p.addStyleTag({content:'.md-rail-item,.md-rail-item b,.md-rail-item .md-meaning{font-size:27px!important}'});
  await p.waitForTimeout(650);
  const name='fresh-sprite-phaser-crowded-off-150-'+w+'x'+h;
  // Test vertical movement before the sample changes horizontal scroll.
  const el=p.locator('.md-rail-item.active .md-meaning');
  const b=await el.boundingBox();
  const before=await el.evaluate(e=>({top:e.scrollTop,max:e.scrollHeight-e.clientHeight}));
  if(b&&before.max>1){
   await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.wheel(0,200);await p.waitForTimeout(300);
   const a=await el.evaluate(e=>e.scrollTop);await p.waitForTimeout(500);const after=await el.evaluate(e=>e.scrollTop);
   log('VERTICAL SCROLL',{name,before,a,after});
   await p.mouse.wheel(0,-1000);await p.waitForTimeout(300);
  }
  await sample(p,'phaser',name);
  await p.close();
 }
}catch(e){log('SPRITE ERROR',{message:String(e),stack:e.stack});process.exitCode=1;}
finally {await browser?.close();await server.close();log('SPRITE CLOSED',{errors});if(errors.length)process.exitCode=1;}
`;
await import(`data:text/javascript,${encodeURIComponent(source)}`);
