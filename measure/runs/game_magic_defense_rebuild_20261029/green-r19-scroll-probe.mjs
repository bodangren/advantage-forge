import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(server.resolvedUrls.local[0]);
  await page.addStyleTag({ url: `/@fs${process.cwd()}/src/games/magic-defense/view/magic-defense.css` });
  const result = await page.evaluate(`(async () => {
    const mod = await import('/@fs${process.cwd()}/src/games/magic-defense/view/meaning-rail.ts');
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;top:0;width:250px;z-index:1';
    document.body.append(host);
    const rail = new mod.MeaningRail(host, document.body, 'missile');
    const long = 'ความหมายยาว '.repeat(18);
    rail.add('k1', long + 'one', 'm-1');
    rail.add('k2', long + 'two', 'm-2');
    rail.add('k3', long + 'three', 'm-3');
    const free = { left: 0, top: 0, right: 250, bottom: 480 };
    rail.measure(free, 480);
    await new Promise(requestAnimationFrame);
    rail.measure(free, 480);
    rail.setActive('k1');
    rail.el.scrollLeft = Math.min(66, rail.el.scrollWidth - rail.el.clientWidth);
    const rows = [];
    const read = (label) => rows.push({ label, scroll: rail.el.scrollLeft, width: rail.el.clientWidth, scrollWidth: rail.el.scrollWidth, signature: rail.layoutSignature, scrolled: rail.scrolledActive, active: rail.active });
    read('manual');
    for (let i = 0; i < 4; i += 1) {
      await new Promise(requestAnimationFrame);
      rail.measure(free, 480);
      read('measure' + i);
    }
    rail.dispose(); host.remove();
    return rows;
  })()`);
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
