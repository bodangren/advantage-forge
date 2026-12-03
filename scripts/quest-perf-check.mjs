// Browser check for the Quest light and performance card.
//   FORGE_SHOT_BASE=http://127.0.0.1:5317/hamlet.html node scripts/quest-perf-check.mjs <outdir> name=query ...
// Writes one PNG per view and report.json with the viewer's own counters.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.env.FORGE_SHOT_BASE ?? 'http://127.0.0.1:5199/hamlet.html';
const [outdir, ...specs] = process.argv.slice(2);
mkdirSync(outdir, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(240000);
page.on('console', (msg) => { if (msg.type() === 'error') console.log('page error:', msg.text()); });
const report = {};
for (const spec of specs) {
  const i = spec.indexOf('=');
  const name = spec.slice(0, i);
  const query = spec.slice(i + 1);
  await page.goto(`${base}?${query}`);
  await page.waitForFunction('window.__hamletReady === true', { timeout: 240000 });
  await page.waitForTimeout(1200);
  report[name] = await page.evaluate(() => ({
    status: document.querySelector('.status')?.textContent?.trim() ?? '',
    lights: window.__hamletLights ?? null,
    render: window.__hamletStats ?? null,
    instanced: window.__hamletInstanced ?? null,
    missing: window.__hamletMissing ?? [],
  }));
  await page.screenshot({ path: `${outdir}/${name}.png` });
  console.log(name, JSON.stringify(report[name]));
}
writeFileSync(`${outdir}/report.json`, `${JSON.stringify(report, null, 2)}\n`);
await browser.close();
