// Separate fresh-landscape checks distinguish the declined Phaser rotation debt.
import {readFileSync} from 'node:fs';
const prior=readFileSync(new URL('./review-c-30f3688-probe.mjs',import.meta.url),'utf8');
const former=readFileSync(new URL('./review-c-38976fd-probe.mjs',import.meta.url),'utf8');
const cover=former.slice(former.indexOf('async function cover('),former.indexOf('\ntry{'));
const source=prior.slice(0,prior.lastIndexOf('\ntry{'))
 .replace("from 'vite'",`from '${import.meta.resolve('vite')}'`)
 .replace("from 'playwright'",`from '${import.meta.resolve('playwright')}'`)
 .replace('async function open(helper,stress,r){','async function open(helper,stress,r,w=390,h=844){')
 .replace('viewport:{width:390,height:844}','viewport:{width:w,height:h}')
 + '\nasync function resize(p,w,h){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(600);}\n'
 + cover + `
try {
 await server.listen();browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
 for(const stress of [false,true]) {
  const p=await open(false,stress,'phaser',844,390);
  if(!stress)for(let i=0;i<8;i++)await cast(p,'phaser');
  await p.addStyleTag({content:'.md-rail-item,.md-rail-item b,.md-rail-item .md-meaning{font-size:27px!important}'});
  await p.waitForTimeout(600);await sample(p,'phaser','fresh-phaser-'+(stress?'crowded':'seed7')+'-off-150-844x390');
  await p.close();
 }
 for(const r of ['three','phaser']){
  const p=await open(false,false,r);
  await cover(p,r);await p.close();
 }
}catch(e){log('FRESH ERROR',{message:String(e),stack:e.stack});process.exitCode=1;}
finally {await browser?.close();await server.close();log('FRESH CLOSED',{errors});if(errors.length)process.exitCode=1;}
`;
await import(`data:text/javascript,${encodeURIComponent(source)}`);
