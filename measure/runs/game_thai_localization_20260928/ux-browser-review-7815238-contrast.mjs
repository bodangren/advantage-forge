// Contrast and pixel probe of the Thai box and the gloss (run 12376). Audit-only. Usage: node <file> <P|L>
import { launch, open, settle, shot, save, log, savedState } from './ux-browser-review-7815238-lib.mjs';
import { writeFileSync } from 'node:fs';

const DEV = process.argv[2] || 'P';
const out = { device: DEV };
const browser = await launch();
try {
  const dev = await open(browser, DEV, { saved: savedState('aunt-anna-and-the-band', 'A1') });
  const { page } = dev;
  await settle(page);
  await page.locator('.selector [data-story="aunt-anna-and-the-band"]').click();
  await page.locator('.selector [data-game="monster-encounters"]:not(.soon)').click();
  await page.locator('.selector [data-read]').click();
  await page.waitForSelector('.reader.on .para');
  await settle(page);
  await page.locator('.reader.on [data-th]').first().click();
  await settle(page);
  const colors = async (sel) => page.evaluate((s) => {
    const el = document.querySelector(s); const cs = getComputedStyle(el);
    const chain = []; for (let n = el; n; n = n.parentElement) { const b = getComputedStyle(n); chain.push({ tag: n.tagName.toLowerCase() + '.' + (n.className || '').toString().split(' ')[0], bg: b.backgroundColor, img: b.backgroundImage.slice(0, 60) }); if (chain.length > 6) break; }
    return { color: cs.color, fontSize: cs.fontSize, fontWeight: cs.fontWeight, chain };
  }, sel);
  out.th = await colors('.reader.on .para .th:not([hidden])');
  // pixel sample: crop the Thai box, take the dominant (background) and darkest (text) pixel colors
  const box = page.locator('.reader.on .para .th:not([hidden])').first();
  await box.scrollIntoViewIfNeeded();
  const path = `/home/daniebo/.cache/opencode-scratch/ux-p4/${DEV}-contrast-thai-box.png`;
  await box.screenshot({ path });
  const vocab = page.locator('.reader.on .vocab').first();
  await vocab.scrollIntoViewIfNeeded(); await vocab.click(); await page.waitForSelector('.gloss.on'); await settle(page);
  out.thm = await colors('.gloss.on .thm');
  const g = page.locator('.gloss.on');
  const gpath = `/home/daniebo/.cache/opencode-scratch/ux-p4/${DEV}-contrast-gloss.png`;
  await g.screenshot({ path: gpath });
  // keyboard path to the gloss close button: from the vocab word, how many Tab presses reach it
  await vocab.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const hops = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const s = await page.evaluate(() => { const e = document.activeElement; return e && e !== document.body ? `${e.tagName.toLowerCase()}.${(e.className || '').toString().split(' ')[0]}` : 'body'; });
    hops.push(s);
    if (s.includes('close') || s === 'body') break;
  }
  out.keyboardToGlossClose = { hops: hops.length, last: hops[hops.length - 1], sample: hops.slice(0, 6) };
  out.glossFocusAfterOpenByEnter = await page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName.toLowerCase()}.${(e.className || '').toString().split(' ')[0]}` : null; });
  out.pngs = [path, gpath];
  await dev.ctx.close();
} finally {
  await browser.close();
}
save(`contrast-${DEV}`, out);
writeFileSync(`/home/daniebo/.cache/opencode-scratch/ux-p4/contrast-${DEV}.txt`, JSON.stringify(out, null, 1));
log(JSON.stringify(out, null, 1));
