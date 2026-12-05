/** Live reader/control probe for Review A A-R3-1. Run through the heavy-run wrapper. */
import { createServer } from 'vite';
import { chromium } from 'playwright';

const port = 5190 + Math.floor(Math.random() * 200);
const s = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port, strictPort: false, hmr: false, watch: null },
});
await s.listen();
const url = s.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const snap = () => page.evaluate(() => {
  const layer = document.querySelector('.md2d-controls');
  const reader = document.querySelector('.reader');
  const buttons = [...layer.querySelectorAll('button')];
  return {
    controlsZ: Number(getComputedStyle(layer).zIndex),
    readerZ: Number(getComputedStyle(reader).zIndex),
    controlsInert: layer.inert,
    readerOpen: Boolean(document.querySelector('.reader.over-game')),
    buttons: buttons.map((b) => {
      const r = b.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      return {
        label: b.getAttribute('aria-label'),
        glyph: b.textContent,
        disabled: b.disabled,
        ariaDisabled: b.getAttribute('aria-disabled'),
        pressed: b.getAttribute('aria-pressed'),
        w: Math.round(r.width),
        h: Math.round(r.height),
        x, y,
        hit: { tag: hit?.tagName ?? null, cls: hit?.className ?? null, inReader: Boolean(hit?.closest?.('.reader.over-game')), inControls: Boolean(hit?.closest?.('.md2d-control')) },
      };
    }),
  };
});
try {
  await page.goto(`${url}?qc=1&renderer=phaser`, { timeout: 180000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 300000, polling: 500 });
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.waitForSelector('.briefing-screen.on [data-start]');
  await page.click('[data-start]');
  await page.waitForFunction(() => Boolean(window.__apk3d?.game?.()), undefined, { timeout: 180000 });
  await page.waitForTimeout(1800);
  console.log(`BEFORE ${JSON.stringify(await snap())}`);

  await page.evaluate(() => [...document.querySelectorAll('.md2d-control')].find((b) => b.textContent.includes('📖'))?.click());
  await page.waitForSelector('.reader.on.over-game');
  await page.waitForTimeout(500);
  const open = await snap();
  console.log(`OPEN ${JSON.stringify(open)}`);
  await page.screenshot({ path: 'measure/runs/game_magic_defense_rebuild_20261029/views/green-r5-reader-open-390x844.png' });
  const mute = open.buttons.find((b) => b.label?.startsWith('🔊'));
  const pressedBefore = mute?.pressed;
  if (mute) await page.mouse.click(mute.x, mute.y);
  await page.waitForTimeout(300);
  const afterClick = await snap();
  console.log(`OPEN_CLICK pressedBefore=${pressedBefore} pressedAfter=${afterClick.buttons.find((b) => b.label?.startsWith('🔊'))?.pressed}`);

  await page.click('.reader.on [data-back]');
  await page.waitForFunction(() => !document.querySelector('.reader.over-game'));
  await page.waitForTimeout(500);
  console.log(`CLOSED ${JSON.stringify(await snap())}`);
  const restored = await snap();
  await page.screenshot({ path: 'measure/runs/game_magic_defense_rebuild_20261029/views/green-r5-controls-restored-390x844.png' });
  const mute2 = restored.buttons.find((b) => b.label?.startsWith('🔊'));
  if (mute2) await page.mouse.click(mute2.x, mute2.y);
  await page.waitForTimeout(300);
  const afterRestoreClick = await snap();
  console.log(`RESTORED_CLICK pressedBefore=${mute2?.pressed} pressedAfter=${afterRestoreClick.buttons.find((b) => b.label?.startsWith('🔊'))?.pressed}`);
  console.log(`ERRORS ${errors.length ? errors.join(' | ') : 'none'}`);
} finally {
  await browser.close();
  await s.close();
}
