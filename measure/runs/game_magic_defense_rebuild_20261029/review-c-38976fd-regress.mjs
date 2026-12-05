// Repeat the previous independent control, avatar, and foreign-route probe.
// Also sample the new badge and directly exercise the turn cover on both routes.
import {readFileSync} from 'node:fs';
const extra = `
async function newContract(p,r) {
  const facts = await p.evaluate(()=>({
    rail:[...document.querySelectorAll('.md-rail-item')].map(e=>[e.dataset.missile,e.dataset.marker,e.textContent]),
    badges:[...document.querySelectorAll('.md-badge')].map(e=>[e.dataset.missile,e.dataset.marker,e.textContent]),
    held:window.__apk3d.game().state().missiles.map(m=>m.id)
  }));
  check(facts.rail.length>0&&facts.rail.every(item=>facts.badges.some(b=>b[0]===item[0]&&b[1]===item[1])), 'MARKER PARITY '+r, facts);
  await frame(p,r+'-markers');
  await p.locator(selectors[r]+':not(:disabled)').first().focus();
  await resize(p,568,320);
  const cdp=await p.context().newCDPSession(p);
  const tree=await cdp.send('Accessibility.getFullAXTree');await cdp.detach();
  const ax=tree.nodes.filter(n=>!n.ignored&&/rotate your device/i.test(n.name?.value||'')).map(n=>[n.role?.value,n.name?.value]);
  const before=(await p.evaluate(state)).casts;
  const tabs=[];
  for(let n=0;n<10;n++){await p.keyboard.press('Tab');tabs.push(await p.evaluate(()=>({name:document.activeElement?.className,game:!!document.activeElement?.closest('.apk3d-layer,.apk2d-layer')})));}
  const hit=await p.evaluate(()=>!!document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('.apk3d-turn'));
  await p.mouse.click(284,160);await p.keyboard.press('Enter');
  const after=(await p.evaluate(state)).casts;
  check(ax.some(n=>n[0]==='dialog')&&hit&&tabs.every(t=>!t.game)&&before===after,'DIRECT COVER '+r,{ax,hit,tabs,before,after});
  await frame(p,r+'-direct-cover');
  await resize(p,390,844);await ready(p,r);
}
`;
const source=readFileSync(new URL('./review-c-3406b48-regress.mjs',import.meta.url),'utf8')
  .replaceAll('review-c-3406b48','review-c-38976fd')
  .replace("from 'vite'",`from '${import.meta.resolve('vite')}'`)
  .replace("from 'playwright'",`from '${import.meta.resolve('playwright')}'`)
  .replace("try {\n  await server.listen();",extra+"\ntry {\n  await server.listen();")
  .replace("await keys(fallback,r);","await newContract(fallback,r);\n    await keys(fallback,r);");
await import(`data:text/javascript,${encodeURIComponent(source)}`);
