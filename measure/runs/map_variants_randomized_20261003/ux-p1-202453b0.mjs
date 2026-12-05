import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const out = join(process.cwd(), 'measure/runs/map_variants_randomized_20261003/ux-p1-202453b0');
mkdirSync(out, { recursive: true });
const server = await createServer({
  configFile: join(process.cwd(), 'vite.config.ts'),
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5199, strictPort: true, hmr: false },
  plugins: [{ name: 'audit-no-watch', config: c => { (c.server ??= {}).watch = null; } }],
});
let browser;
try {
  await server.listen();
  const base = `${server.resolvedUrls.local[0]}hamlet.html`;
  console.log('PROJECT_DEV_URL', base);
  browser = await chromium.launch({
    args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
  });
  for (const [width, height] of [[1280, 720], [390, 844]]) {
    const viewport = `${width}x${height}`;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: width < 500 });
    const errors = [], failed = [], consoleErrors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) failed.push({ status: r.status(), url: r.url() }); });
    for (const [name, query] of [
      ['crystal-cave', 'scene=crystal-cave'],
      ['quarry', 'scene=quarry'],
      ['cave-default', 'scene=cave'],
      ['missing-seed', 'map=seeded/labyrinth-1'],
    ]) {
      errors.length = failed.length = consoleErrors.length = 0;
      const report = { viewport, name, url: `${base}?${query}` };
      const prefix = `${viewport}-${name}`;
      try {
        await page.goto(report.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        report.initialStatus = await page.locator('.status').textContent({ timeout: 10000 });
        await page.waitForFunction(() => window.__hamletReady === true && window.__hamletStats?.calls > 0, undefined, { timeout: 45000 });
        await page.waitForTimeout(500);
        report.state = await page.evaluate(() => ({
          status: document.querySelector('.status').textContent,
          seeded: window.__hamletSeeded,
          missing: window.__hamletMissing,
          instanced: window.__hamletInstanced,
          stats: window.__hamletStats,
          scrollWidth: document.documentElement.scrollWidth,
          width: innerWidth,
          statusRect: document.querySelector('.status').getBoundingClientRect().toJSON(),
          buttons: Array.from(document.querySelectorAll('button'), b => ({ text: b.textContent, rect: b.getBoundingClientRect().toJSON() })),
        }));
        await page.screenshot({ path: join(out, `${prefix}.png`), timeout: 30000 });
        const ax = await page.locator('body').ariaSnapshot();
        writeFileSync(join(out, `${prefix}-ax.txt`), ax);
        if (name === 'crystal-cave' || name === 'quarry') {
          await page.keyboard.press('Tab');
          const first = await page.evaluate(() => document.activeElement.textContent);
          await page.keyboard.press('Tab');
          const second = await page.evaluate(() => document.activeElement.textContent);
          await page.keyboard.press('Enter');
          await page.waitForTimeout(400);
          await page.screenshot({ path: join(out, `${prefix}-top.png`), timeout: 30000 });
          await page.getByRole('button', { name: 'Map', exact: true }).click();
          report.interaction = { first, second, restored: await page.evaluate(() => document.activeElement.textContent) };
          await page.waitForTimeout(300);
        }
      } catch (e) {
        report.failure = String(e);
      } finally {
        report.pageErrors = [...errors];
        report.consoleErrors = [...consoleErrors];
        report.failedResponses = [...failed];
        writeFileSync(join(out, `${prefix}-interaction.json`), JSON.stringify(report, null, 2));
        console.log(prefix, JSON.stringify(report));
      }
    }
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
