/** Live regression probe for the six review findings. Run through the heavy-run wrapper. */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const port = 5190 + Math.floor(Math.random() * 200);
const s = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port, strictPort: false, hmr: false, watch: null } });
await s.listen();
const url = s.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const frame = (name) => `measure/runs/game_magic_defense_rebuild_20261029/views/green-r8-${name}.png`;
async function open(game, renderer, size, block) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, hasTouch: true });
  if (block) await page.route(block, (route) => route.abort());
  await page.goto(`${url}?qc=1&renderer=${renderer}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000, polling: 500 });
  await page.click(`[data-game="${game}"]`);
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.waitForSelector('.briefing-screen.on [data-start]');
  await page.click('[data-start]');
  await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()), undefined, { timeout: 180000 });
  return page;
}
const boxes = () => [...document.querySelectorAll('.apk2d-answer')].map((b) => {
  const r = b.getBoundingClientRect();
  return { text: b.textContent, label: b.getAttribute('aria-label'), state: b.dataset.state ?? null, cls: b.className, x: r.x, y: r.y, w: r.width, h: r.height };
});
try {
  // MD 2D: answer geometry, keyboard, feedback and rotation.
  const md = await open('magic-defense', 'phaser', { width: 390, height: 844 });
  try {
    await md.waitForSelector('.apk2d-answer:not([disabled])', { timeout: 180000 });
    await md.waitForTimeout(600);
    const before = await md.evaluate(boxes);
    await md.screenshot({ path: frame('2d-answers-390x844') });
    const first = md.locator('.apk2d-answer:not([disabled])').first();
    await first.focus();
    const focus = await md.evaluate(() => document.activeElement?.className ?? null);
    await md.keyboard.press('Enter');
    await md.waitForTimeout(900);
    const after = await md.evaluate(boxes);
    await md.screenshot({ path: frame('2d-feedback-390x844') });
    console.log(`MD_2D_BEFORE ${JSON.stringify(before)}`);
    console.log(`MD_2D_FOCUS ${focus}`);
    console.log(`MD_2D_FEEDBACK ${JSON.stringify(after)}`);
    await md.setViewportSize({ width: 844, height: 390 });
    await md.waitForTimeout(1200);
    const rotated = await md.evaluate(boxes);
    const round = await md.evaluate(() => window.__apk3d.game().state().round?.prompt ?? null);
    await md.screenshot({ path: frame('2d-rotated-844x390') });
    console.log(`MD_2D_ROTATED ${JSON.stringify(rotated)} round=${round}`);
  } finally { await md.close(); }

  // Healthy avatar sheets: no block. Fallback: block idle and cast sheets.
  const healthy = await open('magic-defense', 'phaser', { width: 390, height: 844 });
  try {
    await healthy.waitForTimeout(1500);
    await healthy.screenshot({ path: frame('2d-avatar-healthy') });
    console.log(`AVATAR_HEALTHY sheets200=${JSON.stringify(await healthy.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('avatar-base')).map((n) => n.split('/').pop())))}`);
  } finally { await healthy.close(); }
  const blocked = await open('magic-defense', 'phaser', { width: 390, height: 844 }, '**/sprites/avatar-base/*.png');
  try {
    await blocked.waitForFunction(() => Boolean(window.__apk3d.game()?.state?.()?.round), undefined, { timeout: 180000 });
    await blocked.screenshot({ path: frame('2d-avatar-fallback') });
    console.log('AVATAR_FALLBACK round ready with sheets blocked');
  } finally { await blocked.close(); }

  // Monster Encounters 2D must have no native answer overlay.
  const me = await open('monster-encounters', 'phaser', { width: 390, height: 844 });
  try {
    await me.waitForTimeout(1200);
    const count = await me.locator('.apk2d-answer').count();
    await me.screenshot({ path: frame('monster-encounters-2d') });
    console.log(`ME_2D_NATIVE_ANSWERS ${count}`);
  } finally { await me.close(); }

  // Thai held labels at three sizes.
  for (const [w, h] of [[390, 844], [844, 390], [1280, 720]]) {
    const page = await open('magic-defense', 'three', { width: w, height: h });
    try {
      await page.waitForSelector('.md-tag', { timeout: 180000 });
      await page.waitForTimeout(700);
      await page.screenshot({ path: frame(`3d-thai-${w}x${h}`) });
      console.log(`THAI_3D ${w}x${h} tags=${await page.locator('.md-tag').count()}`);
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  await s.close();
}
