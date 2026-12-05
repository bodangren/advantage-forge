import {readFileSync} from 'node:fs';
const prior=readFileSync(new URL('./review-c-38976fd-regress.mjs',import.meta.url),'utf8');
let extra=prior.slice(prior.indexOf('const extra = `')+'const extra = `'.length,prior.indexOf('`;\nconst source='));
extra=extra.replace("await resize(p,568,320);","for(const [w,h] of [[568,320],[640,360]]){await resize(p,w,h);")
 .replace("await frame(p,r+'-direct-cover');","await frame(p,r+'-direct-cover-'+w);}");
let source=readFileSync(new URL('./review-c-3406b48-regress.mjs',import.meta.url),'utf8')
 .replaceAll('review-c-3406b48','review-c-28b148d-regress')
 .replace("from 'vite'",`from '${import.meta.resolve('vite')}'`)
 .replace("from 'playwright'",`from '${import.meta.resolve('playwright')}'`)
 .replace("configFile:'vite.demo.config.ts'","configFile:'vite.demo.config.ts',cacheDir:'measure/runs/game_magic_defense_rebuild_20261029/.review-c-28b148d-vite-'+process.pid")
 .replace("try {\n  await server.listen();",extra+"\ntry {\n  await server.listen();")
 .replace("await keys(fallback,r);","await newContract(fallback,r);\n    await keys(fallback,r);");
if(process.env.REVIEW_PAUSED_ROTATION){
 source=source.replaceAll('review-c-28b148d-regress','review-c-28b148d-paused')
 .replace("await p.waitForSelector('.reader.on.over-game');","await p.waitForSelector('.reader.on.over-game');await resize(p,568,320);await resize(p,640,360);await resize(p,390,844);check(await p.locator('.reader.on.over-game').count()===1&&await p.locator(selectors[r]+':not(:disabled)').count()===0,'PRIOR PAUSE '+r,{});");
}
await import(`data:text/javascript,${encodeURIComponent(source)}`);
