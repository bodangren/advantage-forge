import { chromium } from 'playwright';
import { createServer } from 'vite';
const server = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 480 }, hasTouch: true });
  await page.goto(`${server.resolvedUrls.local[0]}?qc=1&renderer=three&stories=fixtures`);
  await page.waitForFunction('window.__apk3dReady === true');
  await page.locator('[data-helper]').uncheck();
  await page.click('[data-story="pip-and-the-red-car"]');
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  await page.waitForSelector('.card.on [data-choice]');
  await page.waitForTimeout(1200);
  console.log(JSON.stringify(await page.evaluate(() => {
    const st = document.querySelector('.md-status');
    const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.width), e.scrollWidth]; };
    return { status: r(st), kids: [...st.children].map((c) => [c.className || c.tagName, c.textContent.trim().slice(0, 30), ...r(c)]) };
  }), null, 1));
} finally { await browser?.close(); await server.close(); }
