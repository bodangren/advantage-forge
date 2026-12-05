// Second pass: keyboard filter selection and pointer Export, Copy and Note.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:5199/docs/map-review.html';
const OUT = 'measure/runs/map_variants_randomized_20261003/ux-p4-fafd435b';
const out = {};

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  permissions: ['clipboard-read', 'clipboard-write'],
  acceptDownloads: true,
});
const page = await context.newPage();
page.setDefaultTimeout(60000);
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
page.on('pageerror', (e) => consoleErrors.push(String(e)));

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForSelector('#grid .card');

const cardCount = () => page.locator('#grid .card').count();
const countText = async () => (await page.locator('#count').textContent()).trim();

// Keyboard filter: Tab from the body reaches the select, then the arrow keys change it.
await page.evaluate(() => document.body.focus());
await page.keyboard.press('Tab');
out.filterFocus = await page.evaluate(() => document.activeElement.id);
const filterSteps = [];
for (const [key, label] of [
  ['ArrowDown', 'Undecided'],
  ['ArrowDown', 'Accepted'],
  ['ArrowDown', 'Rejected'],
]) {
  await page.keyboard.press(key);
  await page.waitForTimeout(120);
  filterSteps.push({ key, label, value: await page.locator('#filter').inputValue(), cards: await cardCount(), countText: await countText() });
}
await page.screenshot({ path: `${OUT}/1280x800-keyboard-filter-rejected.png` });
await page.keyboard.press('ArrowUp');
await page.keyboard.press('ArrowUp');
await page.keyboard.press('ArrowUp');
await page.waitForTimeout(120);
out.filterSteps = filterSteps;
out.filterBackToAll = { value: await page.locator('#filter').inputValue(), cards: await cardCount() };

// Pointer Export.
const exportWait = page.waitForEvent('download', { timeout: 15000 });
await page.locator('#export').click();
const d = await exportWait;
const p = path.join(OUT, 'download-export-pointer.json');
await d.saveAs(p);
out.pointerExport = { filename: d.suggestedFilename(), rows: JSON.parse(fs.readFileSync(p, 'utf8')).length };

// Pointer Copy, with the real clipboard call plus a recording wrapper.
await page.evaluate(() => {
  window.__copied = [];
  const orig = navigator.clipboard.writeText.bind(navigator.clipboard);
  navigator.clipboard.writeText = (t) => {
    window.__copied.push(t);
    return orig(t);
  };
});
await page.locator('#copy').click();
await page.waitForTimeout(300);
const copied = await page.evaluate(() => window.__copied);
out.pointerCopy = { calls: copied.length, lines: copied.length ? copied[0].split('\n').length : 0 };

// Pointer Note: type in the seeded-cave-1 note and click the heading to blur.
const card = page.locator('#grid .card').filter({ has: page.locator('h2', { hasText: /^seeded-cave-1$/ }) }).first();
await card.scrollIntoViewIfNeeded();
await card.locator('input.note').click();
await page.keyboard.type('pointer note');
await page.locator('h1').click();
await page.waitForTimeout(200);
out.pointerNote = await page.evaluate(() => JSON.parse(localStorage.getItem('map-review-v1') || '{}')['seeded-cave-1'] || null);

out.consoleErrors = consoleErrors;
fs.writeFileSync(`${OUT}/1280x800-interaction-keyboard-pointer.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
await context.close();
await browser.close();
