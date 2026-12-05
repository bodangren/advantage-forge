import {createServer} from 'vite';
import {chromium} from 'playwright';
import {appendFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const dir=resolve('measure/runs/game_magic_defense_rebuild_20261029/ux');
const s=await createServer({configFile:'vite.demo.config.ts',cacheDir:dir+'/vite-cache',logLevel:'error', server:{port:5394,strictPort:false,hmr:false,watch:null}});
let browser;
try{
 await s.listen();browser=await chromium.launch({args:['--use-angle=gl','--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const log=(...a)=>{console.log(...a);appendFileSync(dir+'/paused-key.log',a.join(' ')+'\n')};
 await p.goto(s.resolvedUrls.local[0]+'?qc=1');await p.waitForFunction(()=>window.__apk3dReady);
 await p.locator('[data-helper]').uncheck();await p.locator('[data-game="magic-defense"]').tap();await p.locator('[data-read]').tap();await p.locator('[data-next]').tap();await p.locator('[data-start]').tap();
 await p.locator('.card.on [data-choice]').first().waitFor();await p.waitForTimeout(800);
 await p.locator('.md-status [data-story]').tap();await p.locator('.reader.on.over-game').waitFor();
 const state=()=>p.evaluate(()=>{const s=window.__apk3d.game().state();return {casts:s.casts,castles:s.castles,reader:!!document.querySelector('.reader.over-game'),focus:document.activeElement?.textContent?.trim(),choice:document.activeElement?.getAttribute('data-choice')}});
 await p.keyboard.press('Tab');await p.keyboard.press('Tab');log('BEFORE',JSON.stringify(await state()));await p.keyboard.press('Enter');await p.waitForTimeout(400);log('AFTER',JSON.stringify(await state()));
 await p.screenshot({path:dir+'/three-390x844-reader-hidden-cast.png'});
 writeFileSync(dir+'/three-390x844-reader-hidden-cast.aria.txt',await p.locator('body').ariaSnapshot());
 await p.locator('.reader.on [data-back]').first().tap();await p.waitForTimeout(1400);await p.screenshot({path:dir+'/three-390x844-after-hidden-cast.png'});
 log('RESUMED',JSON.stringify(await state()));
}finally{await browser?.close();await s.close();}
