import { chromium, type Browser } from 'playwright';
import { createServer } from 'vite';
import { expect, it, onTestFinished } from 'vitest';

it('keeps the sound control and the missile labels inside the 320px touch viewport during keyboard navigation', async () => {
  const server = await createServer({
    configFile: 'vite.demo.config.ts',
    logLevel: 'error',
    server: { port: 0, hmr: false, watch: null },
  });
  let browser: Browser | undefined;
  try {
    await server.listen();
    browser = await chromium.launch({
      args: ['--use-angle=gl', '--enable-unsafe-swiftshader'],
    });
    const page = await browser.newPage({ viewport: { width: 320, height: 480 }, hasTouch: true });
    onTestFinished(() => page.close());
    await page.goto(`${server.resolvedUrls!.local[0]}?qc=1&renderer=three&stories=fixtures`);
    await page.waitForFunction('window.__apk3dReady === true');
    await page.locator('[data-helper]').uncheck();
    await page.click('[data-story="pip-and-the-red-car"]');
    await page.click('[data-game="magic-defense"]');
    await page.click('[data-read]');
    await page.waitForSelector('.reader.on .para');
    await page.click('[data-next]');
    await page.click('.briefing-screen.on [data-start]');
    await page.waitForSelector('.card.on [data-choice]');
    // Wait for the slide to end. The test measures the settled card, not the transition.
    await page.waitForFunction(() => {
      const card = document.querySelector('.card.on');
      return card && card.getBoundingClientRect().bottom <= innerHeight + 0.5;
    });
    const labelCount = await page.locator('.md-rail-item').count();
    expect(labelCount).toBe(3);

    const sound = page.locator('.md-status [data-mute]');
    const before = await sound.evaluate((button) => {
      const rect = button.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return { left: rect.left, right: rect.right, width: rect.width, hit: button.contains(hit) };
    });
    expect.soft(before.width, 'the sound target keeps its touch width').toBeGreaterThanOrEqual(44);
    expect.soft(before.right, 'the sound target is inside the viewport').toBeLessThanOrEqual(320);
    expect.soft(before.hit, 'the sound target can receive a touch at its center').toBe(true);

    await page.locator('.md-status [data-story]').focus();
    await page.keyboard.press('Tab');
    expect(await sound.evaluate((button) => document.activeElement === button)).toBe(true);
    const after = await page.evaluate(() => {
      const layer = document.querySelector('.apk3d-layer.md-game')!;
      const card = layer.querySelector('.card')!.getBoundingClientRect();
      return {
        scrollLeft: layer.scrollLeft,
        cardLeft: card.left,
        tagLefts: [...layer.querySelectorAll('.md-rail-item')].map((tag) => tag.getBoundingClientRect().left),
      };
    });
    expect.soft(after.scrollLeft, 'keyboard focus must not scroll the HUD layer').toBe(0);
    expect.soft(after.cardLeft, 'the answer card must remain in the viewport').toBeGreaterThanOrEqual(0);
    expect
      .soft(Math.min(...after.tagLefts), 'each held meaning must remain in the viewport')
      .toBeGreaterThanOrEqual(0);
    expect(after.tagLefts.length, 'held rail items exist (labeled count)').toBeGreaterThan(0);
    await page.keyboard.press('Enter');
    expect(await sound.getAttribute('aria-pressed')).toBe('true');
  } finally {
    await browser?.close();
    await server.close();
  }
}, 120_000);
