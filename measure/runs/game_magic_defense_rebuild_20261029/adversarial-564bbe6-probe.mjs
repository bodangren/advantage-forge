import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({configFile:'vite.demo.config.ts', logLevel:'error', server:{port:5981,strictPort:false,hmr:false,watch:null}});
await server.listen();
let browser;
const errors=[];
const facts=()=>{
 const selectors=['.apk3d-layer','.card','.md-tag','.md-status button','.md-status .place','.md-status .md-castles','.apk2d-answer'];
 return {size:[innerWidth,innerHeight],casts:window.__apk3d.game()?.state().casts,scroll:[scrollX,document.documentElement.scrollLeft,document.querySelector('.apk3d-layer')?.scrollLeft,document.querySelector('.apk3d-layer')?.scrollTop],elements:selectors.flatMap(s=>[...document.querySelectorAll(s)].map(e=>{const r=e.getBoundingClientRect();return {s,text:e.textContent,disabled:e.disabled,rect:[r.left,r.top,r.right,r.bottom],hit:document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)?.closest('button')===e,overflow:getComputedStyle(e).overflow}}))};
};
async function start(p){await p.waitForSelector('.briefing-screen.on [data-start]');await p.click('[data-start]');}
async function open(renderer,viewport,block){const p=await browser.newPage({viewport,deviceScaleFactor:1,hasTouch:true});p.on('pageerror',e=>errors.push(String(e))); if(block)await p.route(block,r=>r.abort());await p.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=${renderer}&stories=fixtures`);await p.waitForFunction(()=>window.__apk3dReady);await p.locator('[data-helper]').uncheck();await p.click('[data-story="pip-and-the-red-car"]');await p.click('[data-game="magic-defense"]');await p.click('[data-read]');await p.waitForSelector('.reader.on .para');await p.click('[data-next]');await start(p);return p;}
async function go(p,game){await p.evaluate(game=>window.__apk3d.go({name:'play',game,story:'pip-and-the-red-car'}),game);await start(p);}
try{browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
for(const renderer of ['three','phaser']){
 const p=await open(renderer,{width:320,height:480},renderer==='three'?'**/missile-defense/**/avatar-base.glb':'**/avatar-base/cast.png');
 const button=renderer==='three'?'.card.on [data-choice]':'.apk2d-answer';
 try{
 await p.waitForSelector(button,{state:'attached',timeout:90000});
 if(renderer==='three'){
  // Browser focus normally scrolls the focused target into view, even for a hidden-overflow ancestor.
  await p.locator(button).first().focus();
  console.log(renderer,'slide focus',JSON.stringify(await p.evaluate(facts)));
 }
 await p.waitForTimeout(500);console.log(renderer,'tiny',JSON.stringify(await p.evaluate(facts)));
 // Rotate repeatedly and inspect final native geometry, including a very narrow landscape.
 for(const [width,height] of [[480,320],[320,480],[844,390],[320,480],[480,320]])await p.setViewportSize({width,height});
 await p.waitForTimeout(600);console.log(renderer,'storm',JSON.stringify(await p.evaluate(facts)));
 await p.locator(button).first().focus();await p.keyboard.press('Enter');await p.keyboard.press('Enter');
 await p.waitForTimeout(150);console.log(renderer,'doubleEnter',JSON.stringify(await p.evaluate(facts)));
 // Leave during feedback, when animation and resize work could still be pending.
 await p.evaluate(()=>{for(let i=0;i<30;i++)window.dispatchEvent(new Event('resize'));});
 await go(p,'magic-defense');await p.waitForSelector(button,{state:'attached',timeout:90000});await p.waitForTimeout(450);console.log(renderer,'remount',JSON.stringify(await p.evaluate(facts)));
 await p.evaluate(()=>{const styles=[...document.querySelectorAll('style')].filter(x=>x.textContent.includes('.apk3d-layer.md-game'));for(const s of styles)document.head.append(s.cloneNode(true));});
 await go(p,'monster-encounters');await p.waitForTimeout(3500);console.log(renderer,'foreign',JSON.stringify(await p.evaluate(facts)));
 }finally{await p.close()}
}
console.log('PAGE_ERRORS',JSON.stringify(errors));
}finally{await browser?.close();await server.close()}
