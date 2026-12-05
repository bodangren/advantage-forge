/** Live r10 regression probe: answer reflow, Thai/HUD geometry, avatar and other games. */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const port = 5190 + Math.floor(Math.random() * 200);
const s = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port, strictPort: false, hmr: false, watch: null } });
await s.listen();
const url = s.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const frame = (name) => `measure/runs/game_magic_defense_rebuild_20261029/views/green-r10-${name}.png`;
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
const geometry = () => {
  const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height }; };
  const answers = [...document.querySelectorAll('.apk2d-answer')].map((b) => ({ id: b.dataset.id, text: b.textContent, ...rect(b) }));
  const gap = (a, b) => Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));
  const canvas = document.querySelector('canvas');
  return {
    viewport: { w: innerWidth, h: innerHeight },
    canvas: canvas ? rect(canvas) : null,
    game: window.__apk3dView2d?.size?.() ?? null,
    state: { casts: window.__apk3d?.game?.()?.state?.()?.casts ?? null, prompt: window.__apk3d?.game?.()?.state?.()?.round?.prompt ?? null, missiles: window.__apk3d?.game?.()?.state?.()?.missiles?.length ?? null },
    answers,
    gaps: answers.slice(1).map((b, i) => gap(answers[i], b)),
  };
};
const hudGeometry = () => {
  const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height }; };
  const tags = [...document.querySelectorAll('.md-tag')].map((el) => ({ text: el.textContent, ...rect(el) }));
  const hud = ['.md-status .place', '.md-status [data-story]', '.md-status [data-mute]'].flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => ({ sel, ...rect(el) })));
  const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  return { tags, hud, collisions: tags.flatMap((t) => hud.filter((h) => hit(t, h)).map((h) => ({ tag: t.text, hud: h.sel }))) };
};
try {
  // Unanswered round rotation: measure before any answer is cast.
  const md = await open('magic-defense', 'phaser', { width: 390, height: 844 });
  try {
    await md.waitForSelector('.apk2d-answer:not([disabled])', { timeout: 180000 });
    await md.waitForTimeout(700);
    const p1 = await md.evaluate(geometry);
    await md.screenshot({ path: frame('2d-unanswered-390x844') });
    await md.setViewportSize({ width: 844, height: 390 });
    await md.waitForTimeout(1000);
    const l = await md.evaluate(geometry);
    await md.screenshot({ path: frame('2d-unanswered-844x390') });
    await md.setViewportSize({ width: 390, height: 844 });
    await md.waitForTimeout(1000);
    const p2 = await md.evaluate(geometry);
    await md.screenshot({ path: frame('2d-unanswered-back-390x844') });
    console.log(`ROTATE_PORTRAIT ${JSON.stringify(p1)}`);
    console.log(`ROTATE_LANDSCAPE ${JSON.stringify(l)}`);
    console.log(`ROTATE_BACK ${JSON.stringify(p2)}`);
  } finally { await md.close(); }

  // Fresh desktop layout.
  const desk = await open('magic-defense', 'phaser', { width: 1280, height: 720 });
  try {
    await desk.waitForSelector('.apk2d-answer:not([disabled])', { timeout: 180000 });
    await desk.waitForTimeout(700);
    const g = await desk.evaluate(geometry);
    await desk.screenshot({ path: frame('2d-answers-1280x720') });
    console.log(`DESKTOP_GEOMETRY ${JSON.stringify(g)}`);
  } finally { await desk.close(); }

  // Thai labels versus displayed HUD controls at three sizes.
  for (const [w, h] of [[390, 844], [844, 390], [1280, 720]]) {
    const page = await open('magic-defense', 'three', { width: w, height: h });
    try {
      await page.waitForSelector('.md-tag', { timeout: 180000 });
      await page.waitForTimeout(800);
      const g = await page.evaluate(hudGeometry);
      await page.screenshot({ path: frame(`3d-hud-${w}x${h}`) });
      console.log(`HUD_GEOMETRY ${w}x${h} ${JSON.stringify(g)}`);
    } finally { await page.close(); }
  }

  // Avatar healthy and blocked, Monster Encounters unchanged.
  const healthy = await open('magic-defense', 'phaser', { width: 390, height: 844 });
  try { await healthy.waitForTimeout(1200); await healthy.screenshot({ path: frame('2d-avatar-healthy') }); console.log('AVATAR_HEALTHY real sheets served'); } finally { await healthy.close(); }
  const blocked = await open('magic-defense', 'phaser', { width: 390, height: 844 }, '**/sprites/avatar-base/*.png');
  try { await blocked.waitForFunction(() => Boolean(window.__apk3d.game()?.state?.()?.round), undefined, { timeout: 180000 }); await blocked.screenshot({ path: frame('2d-avatar-fallback') }); console.log('AVATAR_FALLBACK ready with sheets blocked'); } finally { await blocked.close(); }
  const me = await open('monster-encounters', 'phaser', { width: 390, height: 844 });
  try { await me.waitForTimeout(1000); const count = await me.locator('.apk2d-answer').count(); await me.screenshot({ path: frame('monster-encounters-2d') }); console.log(`ME_2D_NATIVE_ANSWERS ${count}`); } finally { await me.close(); }
} finally {
  await browser.close();
  await s.close();
}
