import { chromium, type Browser } from 'playwright';
import { createServer } from 'vite';
import { expect, it } from 'vitest';

it('keeps all held Thai meanings readable at 150% text size after rotation to 480x320', async () => {
  const server = await createServer({
    configFile: 'vite.demo.config.ts',
    logLevel: 'error',
    server: { port: 0, hmr: false, watch: null },
  });
  let browser: Browser | undefined;
  try {
    await server.listen();
    browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    // Raw seed 14 gives game seed 7.
    await page.addInitScript(() => {
      const original = Crypto.prototype.getRandomValues;
      let first = true;
      (Crypto.prototype as unknown as Record<string, unknown>).getRandomValues = function (array: unknown) {
        if (first && array instanceof Uint32Array && array.length === 1) {
          first = false;
          array[0] = 14;
          return array;
        }
        return (original as (array: unknown) => unknown).call(this, array);
      };
    });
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
    for (let i = 0; i < 8; i++) {
      const round = await page.evaluate(() => {
        const sim = (
          window as unknown as {
            __apk3dGame: {
              sim: {
                state: {
                  casts: number;
                  targets: { id: string; term: string }[];
                  round: {
                    wordId: string;
                    prompt: string;
                    choices: { index: number; term: string; blocked: boolean }[];
                  };
                };
              };
            };
          }
        ).__apk3dGame.sim.state;
        return {
          casts: sim.casts,
          prompt: sim.round.prompt,
          answer: sim.round.choices.find(
            (c) => !c.blocked && c.term === sim.targets.find((t) => t.id === sim.round.wordId)?.term,
          )?.index,
        };
      });
      expect(round.casts).toBe(i);
      expect(round.answer).toBeDefined();
      await page.click(`.card.on [data-choice="${round.answer}"]`);
      await page.waitForFunction(
        (previous) => {
          const prompt = document.querySelector('.card.on .prompt');
          return prompt && prompt.textContent !== previous && !document.querySelector('.card.on .picked');
        },
        round.prompt,
        { timeout: 60_000 },
      );
      await page.waitForSelector('.card.on [data-choice]');
    }
    expect(await page.locator('.md-tag b').allTextContents()).toEqual(['การทำงานเป็นทีม', 'เศร้า', 'เล็ก']);
    await page.addStyleTag({
      content: '.md-tag b { font-size: 27px !important; } .md-tag small { font-size: 16.5px !important; }',
    });
    await page.setViewportSize({ width: 320, height: 480 });
    await page.waitForTimeout(500);
    await page.setViewportSize({ width: 480, height: 320 });
    await page.waitForTimeout(1000);
    const observation = await page.evaluate(() => {
      const tags = [...document.querySelectorAll<HTMLElement>('.md-tag')];
      const overlap = (a: DOMRect, b: DOMRect) =>
        a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      return {
        tags: tags.map((tag) => tag.querySelector('b')?.textContent),
        occluded: tags.flatMap((tag, index) => {
          const meaning = tag.querySelector('b')!;
          const walker = document.createTreeWalker(meaning, NodeFilter.SHOW_TEXT);
          const textRects: DOMRect[] = [];
          while (walker.nextNode()) {
            const range = document.createRange();
            range.selectNodeContents(walker.currentNode!);
            textRects.push(...range.getClientRects());
          }
          // The later tags paint over the earlier tags.
          return tags.slice(index + 1).flatMap((other) => {
            const box = other.getBoundingClientRect();
            return textRects.some((r) => r.width > 0 && r.height > 0 && overlap(r, box))
              ? [`${meaning.textContent} is covered by ${other.textContent}`]
              : [];
          });
        }),
      };
    });
    expect(observation.tags).toEqual(['การทำงานเป็นทีม', 'เศร้า', 'เล็ก']);
    expect(observation.occluded, 'a later tag must not cover any held Thai text').toEqual([]);
  } finally {
    await browser?.close();
    await server.close();
  }
}, 180_000);
