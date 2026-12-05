/** Live keyboard and Thai-label probe for ADV-V2 and UX F1-F3. Run through the heavy-run wrapper. */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const port = 5190 + Math.floor(Math.random() * 200);
const s = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port, strictPort: false, hmr: false, watch: null } });
await s.listen();
const url = s.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const cast = () => window.__apk3d.game().state().casts;
async function open(renderer, size) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, hasTouch: true });
  await page.goto(`${url}?qc=1&renderer=${renderer}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000, polling: 500 });
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.waitForSelector('.briefing-screen.on [data-start]');
  await page.click('[data-start]');
  await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()?.state?.()?.round), undefined, { timeout: 180000, polling: 250 });
  await page.waitForTimeout(1800);
  return page;
}
const frame = (name) => `measure/runs/game_magic_defense_rebuild_20261029/views/green-r7-${name}.png`;
try {
  // 1. 3D reader: Tab, Enter and Space must not cast while the reader is open.
  const three = await open('three', { width: 390, height: 844 });
  try {
    const before = await three.evaluate(cast);
    await three.click('.md-status [data-story]');
    await three.waitForSelector('.reader.on.over-game');
    await three.waitForTimeout(300);
    await three.keyboard.press('Tab');
    await three.keyboard.press('Tab');
    await three.keyboard.press('Enter');
    await three.keyboard.press('Space');
    await three.waitForTimeout(400);
    const during = await three.evaluate(cast);
    console.log(`3D_READER_KEYS castsBefore=${before} castsDuring=${during} reader=${await three.locator('.reader.over-game').count()}`);
    await three.screenshot({ path: frame('3d-reader-keys-390x844') });
    await three.click('.reader.on [data-back]');
    await three.waitForFunction(() => !document.querySelector('.reader.over-game'));
    console.log(`3D_READER_CLOSED casts=${await three.evaluate(cast)}`);
  } finally { await three.close(); }

  // 2. Thai held labels at three sizes, after the intro settles.
  for (const [w, h] of [[390, 844], [844, 390], [1280, 720]]) {
    const page = await open('three', { width: w, height: h });
    try {
      await page.waitForSelector('.md-tag', { timeout: 90000 });
      await page.waitForTimeout(600);
      const labels = await page.evaluate(() => [...document.querySelectorAll('.md-tag')].map((el) => {
        const r = el.getBoundingClientRect();
        const card = document.querySelector('.card')?.getBoundingClientRect();
        return { text: el.textContent, w: Math.round(r.width), h: Math.round(r.height), wbr: el.innerHTML.includes('<wbr>'), wordBreak: getComputedStyle(el).wordBreak, cardOverlap: Boolean(card && r.right > card.left && r.left < card.right && r.bottom > card.top && r.top < card.bottom) };
      }));
      console.log(`3D_LABELS ${w}x${h} ${JSON.stringify(labels)}`);
      await page.screenshot({ path: frame(`3d-thai-${w}x${h}`) });
    } finally { await page.close(); }
  }

  // 3. 2D answer buttons: CSS size, keyboard focus and Enter at both touch sizes.
  for (const [w, h] of [[390, 844], [844, 390]]) {
    const page = await open('phaser', { width: w, height: h });
    try {
      const answers = await page.locator('.apk2d-answer:not([disabled])').first();
      const box = await answers.boundingBox();
      await page.screenshot({ path: frame(`2d-answers-${w}x${h}`) });
      await answers.focus();
      const focused = await page.evaluate(() => document.activeElement?.className ?? null);
      const before = await page.evaluate(cast);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(700);
      const after = await page.evaluate(cast);
      console.log(`2D_ANSWERS ${w}x${h} box=${JSON.stringify(box)} focus=${focused} castsBefore=${before} castsAfter=${after}`);
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  await s.close();
}
