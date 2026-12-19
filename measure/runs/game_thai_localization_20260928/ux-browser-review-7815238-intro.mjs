// 3D intro-card probe (run 12376): does the 3D game leave its intro card after the story was opened from the HUD book and closed?
// Usage: node <file> <P|L> <control|detour>. Audit-only; no product file is touched.
import { launch, open, settle, shot, save, log, savedState } from './ux-browser-review-7815238-lib.mjs';

const DEV = process.argv[2] || 'P';
const MODE = process.argv[3] || 'control';
const STORY = 'mias-balloon-animals';
const tag = `${DEV}-intro-${MODE}`;
const out = { device: DEV, mode: MODE, samples: [] };
const raf2 = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

const browser = await launch();
try {
  const dev = await open(browser, DEV, { saved: savedState(STORY, 'A0'), seed: 2 });
  const { page } = dev;
  await settle(page);
  await page.locator('.selector [data-level="A0"]').click().catch(() => {});
  await page.locator(`.selector [data-story="${STORY}"]`).click();
  await page.locator('.selector [data-game="monster-encounters"]:not(.soon)').click();
  await page.locator('.selector [data-read]').click();
  await page.waitForSelector('.reader.on .para');
  await page.click('.reader [data-next]');
  await page.click('[data-start]');
  await page.waitForFunction(() => window.__apk3d.renderer() === 'three', undefined, { timeout: 90000, polling: 250 });
  await page.waitForSelector('canvas.stage:not(.off)');
  const t0 = Date.now();
  const state = () => page.evaluate(() => {
    const c = document.querySelector('.card.on');
    return { card: !!c, options: c ? c.querySelectorAll('[data-opt],[data-tok]').length : 0, feedback: !!(c && c.querySelector('.feedback')), text: c ? c.textContent.trim().slice(0, 50) : null, reader: document.querySelectorAll('.reader.on').length };
  });
  out.atStart = await state();
  if (MODE === 'detour') {
    // open the story from the HUD book while the intro card shows, wait, close it
    await page.locator('.book[data-story]').click();
    await page.waitForSelector('.reader.on.over-game');
    await page.waitForTimeout(1500);
    await shot(page, `${tag}-01-reader-open`);
    await page.locator('.reader.on .top [data-back]').click();
    await page.waitForFunction(() => document.querySelector('.reader.on') === null);
    await raf2(page);
    out.afterBack = await state();
    await shot(page, `${tag}-02-after-back`);
  }
  // poll for the first choice card
  let reached = null;
  for (let i = 0; i < 90; i++) {
    const s = await state();
    if (i % 10 === 0) out.samples.push({ t: Math.round((Date.now() - t0) / 1000), ...s });
    if (s.options > 0) { reached = Math.round((Date.now() - t0) / 1000); break; }
    await page.waitForTimeout(500);
  }
  out.firstChoiceCardAtSeconds = reached;
  await shot(page, `${tag}-03-end`);
  out.final = await state();
  if (reached === null) {
    // a tap on the intro card, as a student would do
    const c = page.locator('.card.on').first();
    if (await c.count()) { await c.click().catch(() => {}); await page.waitForTimeout(3000); out.afterTapOnCard = await state(); await shot(page, `${tag}-04-after-card-tap`); }
  }
  out.errors = [...dev.errors, ...dev.consoleErrors].slice(0, 5);
  await dev.ctx.close();
} catch (e) {
  out.fatal = String((e && e.stack) || e).slice(0, 500);
} finally {
  await browser.close();
  save(`intro-${DEV}-${MODE}`, out);
  log(JSON.stringify(out));
}
