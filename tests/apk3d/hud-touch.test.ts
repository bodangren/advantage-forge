import type Phaser from 'phaser';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { expect, it } from 'vitest';

it('keeps the phone HUD targets live and the sentence panel outside both joysticks', async () => {
  const server = await createServer({
    configFile: false,
    server: { host: '127.0.0.1', port: 0, hmr: false },
    optimizeDeps: { noDiscovery: true },
    cacheDir: process.env.FORGE_VITE_CACHE ?? 'node_modules/.vite',
  });
  await server.listen();
  const browser = await chromium.launch({ args: ['--renderer-process-limit=3'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await page.route('**/touch.html', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<style>body{margin:0}.apk3d-hud{position:absolute;inset:0}</style>
        <main class="apk3d-hud">
          <div class="status"><div class="place">Library</div><button class="book" data-story>Story</button><button class="book" data-mute>🔊</button></div>
          <div class="sentence-bar"></div>
          <div class="lib-actions"><button class="open">Open</button><button class="down">Down ⬇</button></div>
        </main>`,
      }),
    );
    await page.goto(`${server.resolvedUrls!.local[0]}touch.html`);
    for (const name of ['apk3d/hud/theme', 'apk3d/hud/hud', 'games/haunted-library/view/haunted-library']) {
      await page.addStyleTag({ path: `src/${name}.css` });
    }
    const edge = async (selector: string) => {
      const button = page.locator(selector);
      // A transition that still runs would move the box between the measure and the press.
      await page.waitForFunction(() => !document.getAnimations().some((a) => 'transitionProperty' in a));
      const box = (await button.boundingBox())!;
      const x = Math.floor(box.x + box.width / 2),
        y = Math.ceil(box.y) + 1;
      await button.evaluate((el) =>
        el.addEventListener('click', () => el.setAttribute('answered', 'yes'), { once: true }),
      );
      await page.mouse.move(x, y);
      await page.mouse.down();
      // Wait for the pressed style itself: a fixed time can end before the button has moved.
      await page.waitForFunction(
        (el) => {
          const style = getComputedStyle(el!).transform;
          return !el!.getAnimations().length && style !== 'none' && new DOMMatrix(style).m42 > 0;
        },
        await button.elementHandle(),
      );
      const hit = await button.evaluate((el, { x, y }) => el.contains(document.elementFromPoint(x, y)), {
        x,
        y,
      });
      await page.mouse.up();
      expect.soft(hit, `${selector}: hit while pressed`).toBe(true);
      expect.soft(await button.getAttribute('answered'), `${selector}: click`).toBe('yes');
    };
    await edge('.down');
    await edge('.open');
    // The ready pulse grows and shrinks the Open button: a press on the edge of the large face must
    // still click when the button is small again at the release. The pulse is set by hand, not by time.
    const open = page.locator('.open');
    await open.evaluate((el) => {
      el.classList.add('ready');
      el.addEventListener('click', () => el.setAttribute('clicks', `${Number(el.getAttribute('clicks')) + 1}`));
    });
    const pulse = (time: number) =>
      open.evaluate((el, time) => {
        const animation = el.getAnimations().find((a) => (a as CSSAnimation).animationName === 'lib-pulse')!;
        animation.pause();
        animation.currentTime = time;
      }, time);
    await pulse(450);
    const peak = (await open.boundingBox())!;
    const midX = peak.x + peak.width / 2,
      midY = peak.y + peak.height / 2;
    let clicks = 0;
    for (const [side, x, y] of [
      ['left', peak.x + 1, midY],
      ['right', peak.x + peak.width - 1, midY],
      ['top', midX, peak.y + 1],
      ['bottom', midX, peak.y + peak.height - 1],
    ] as const) {
      await pulse(450);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await pulse(0);
      await page.mouse.up();
      const now = Number(await open.getAttribute('clicks'));
      expect.soft(now - clicks, `ready pulse, ${side} edge`).toBe(1);
      clicks = now;
    }
    // The live area of the Open button must not cover the top of the Down button below it.
    await pulse(450);
    const down = (await page.locator('.down').boundingBox())!;
    expect
      .soft(
        await page
          .locator('.down')
          .evaluate((el, { x, y }) => el.contains(document.elementFromPoint(x, y)), {
            x: down.x + down.width / 2,
            y: down.y + 1,
          }),
        'ready pulse, top of Down',
      )
      .toBe(true);
    for (const selector of ['[data-story]', '[data-mute]']) {
      const box = (await page.locator(selector).boundingBox())!;
      expect
        .soft(Math.min(box.width, box.height), `${selector}: ${box.width} × ${box.height}`)
        .toBeGreaterThanOrEqual(44);
    }
    await page
      .locator('.lib-actions')
      .evaluate((el) => (el.innerHTML = '<button data-shield>Shield</button>'));
    await page.addStyleTag({ path: 'src/games/enchanted-library/view/enchanted-library.css' });
    await edge('[data-shield]');
    await page.locator('.lib-actions').evaluate((el) => {
      el.setAttribute('class', 'card on');
      el.innerHTML =
        '<button class="opt">Answer</button><button class="btn">Next</button><button class="rpg-card">Card</button>';
      el.setAttribute('style', 'position:absolute;top:300px;left:20px;display:grid;pointer-events:auto');
    });
    await page.addStyleTag({ path: 'src/games/rpg-battle/view/rpg-battle.css' });
    for (const selector of ['.opt', '.btn', '.rpg-card']) await edge(selector);
    await page.locator('.card').evaluate((el) => el.remove());
    await page.evaluate(async () => {
      const load = new Function('path', 'return import(path)');
      const { attachJoystick } = await load('/src/apk3d/hud/joystick.ts');
      const { sentenceBar } = await load('/src/apk3d/hud/widgets.ts');
      attachJoystick(document.querySelector('main'), { change() {} });
      sentenceBar(document.querySelector('.sentence-bar'), ['One', 'two'], 0, true, 'Count with me');
    });
    const session = await page.context().newCDPSession(page);
    const touch = async (y: number) => {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y }] });
      await page.waitForTimeout(80);
    };
    const release = () => session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const panel = (await page.locator('.sentence-bar').boundingBox())!;
    for (const [y, active] of [
      [400, true],
      [panel.y + panel.height / 2, false],
    ] as const) {
      await touch(y);
      expect.soft(await page.locator('.joystick.on').count(), `3D y=${y}`).toBe(Number(active));
      await release();
    }
    await page.evaluate(() => document.body.replaceChildren());
    await page.addScriptTag({ path: 'node_modules/phaser/dist/phaser.min.js' });
    const middle = await page.evaluate(async () => {
      const load = new Function('path', 'return import(path)');
      const { Joystick2D } = await load('/src/apk3d/view2d/joystick.ts');
      const { WordPanel2D } = await load('/src/apk3d/view2d/hud2d.ts');
      const Phaser = (window as any).Phaser;
      return new Promise<number>((resolve) => {
        new Phaser.Game({
          type: Phaser.CANVAS,
          width: 390,
          height: 844,
          audio: { noAudio: true },
          scene: {
            create(this: Phaser.Scene) {
              const panel = new WordPanel2D(this, 66);
              new Joystick2D(this, { top: 66, hint: 'Move', change() {} });
              panel.sentence(['One', 'two'], 0, true, 'Count with me');
              (window as any).stick = this.children.list.find(
                (obj) => (obj as Phaser.GameObjects.Arc).depth === 19400,
              );
              resolve((66 + panel.bottom - 8) / 2);
            },
          },
        });
      });
    });
    const position = () => page.evaluate(() => [(window as any).stick.x, (window as any).stick.y]);
    const rest = await position();
    await touch(400);
    expect(await position()).not.toEqual(rest);
    await release();
    expect(await position()).toEqual(rest);
    await touch(middle);
    expect.soft(await position(), '2D sentence panel').toEqual(rest);
    await release();
  } finally {
    await browser.close();
    await server.close();
  }
}, 45000);
