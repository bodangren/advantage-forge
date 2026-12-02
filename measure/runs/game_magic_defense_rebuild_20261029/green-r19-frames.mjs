import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const OUT = 'measure/runs/game_magic_defense_rebuild_20261029/views';
const server = await createServer({
  configFile: 'vite.demo.config.ts',
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
});
let browser;

const seed = (page) =>
  page.addInitScript(() => {
    const original = Crypto.prototype.getRandomValues;
    let used = false;
    Crypto.prototype.getRandomValues = function (array) {
      if (!used && array instanceof Uint32Array && array.length === 1) {
        used = true;
        array[0] = 14;
        return array;
      }
      return original.call(this, array);
    };
  });

async function mount(page, base, renderer) {
  await page.goto(`${base}?qc=1&renderer=${renderer}&stories=fixtures`, { timeout: 90_000 });
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90_000 });
  await page.locator('[data-helper]').uncheck();
  await page.click('[data-story="pip-and-the-red-car"]');
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  if (renderer === 'three') await page.waitForSelector('.card.on [data-choice]', { timeout: 90_000 });
  else await page.waitForSelector('.apk2d-answer', { timeout: 90_000 });
}

async function play(page, renderer) {
  for (let step = 0; step < 8; step += 1) {
    const state = await page.evaluate((kind) => {
      const value = kind === 'three' ? window.__apk3dGame : window.__apk3dView2d;
      const current = value.sim?.state ?? value.state();
      const term = current.targets.find((target) => target.id === current.round.wordId)?.term;
      return {
        correct: current.round.choices.find((choice) => !choice.blocked && choice.term === term)?.index,
        casts: current.casts,
      };
    }, renderer);
    if (state.correct === undefined) break;
    if (renderer === 'three') {
      const before = await page.locator('.card.on .prompt').textContent();
      await page.click(`.card.on [data-choice="${state.correct}"]`);
      await page.waitForFunction(
        (previous) => {
          const prompt = document.querySelector('.card.on .prompt');
          return prompt && prompt.textContent !== previous && !document.querySelector('.card.on .picked');
        },
        before,
        { timeout: 60_000 },
      );
    } else {
      await page.click(`.apk2d-answer[data-id="${state.correct}"]`);
      await page.waitForFunction(
        (previous) => {
          const view = window.__apk3dView2d;
          return view.state().casts > previous && !view.busy() && view.card().awaiting === 'round';
        },
        state.casts,
        { timeout: 60_000 },
      );
    }
  }
  await page.waitForTimeout(1500);
}

const font = (page, percent) =>
  page.evaluate((scale) => {
    document.getElementById('green-r19-font')?.remove();
    const style = document.createElement('style');
    style.id = 'green-r19-font';
    style.textContent = `.md-rail-item,.md-rail-item b,.md-rail-item .md-meaning{font-size:${(18 * scale) / 100}px!important}`;
    document.head.append(style);
  }, percent);

const info = (page) =>
  page.evaluate(() => ({
    rail: [...document.querySelectorAll('.md-rail-item')].map((el) => {
      const rect = el.getBoundingClientRect();
      const meaning = el.querySelector('b,.md-meaning');
      return {
        marker: el.dataset.marker,
        missile: el.dataset.missile,
        text: meaning?.textContent,
        active: el.dataset.active,
        box: [rect.left, rect.top, rect.right, rect.bottom].map((value) => +value.toFixed(1)),
        font: Number.parseFloat(getComputedStyle(meaning).fontSize),
      };
    }),
    badges: [...document.querySelectorAll('.md-badge')].map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        marker: el.dataset.marker,
        box: [rect.left, rect.top, rect.right, rect.bottom].map((value) => +value.toFixed(1)),
      };
    }),
    floating: document.querySelectorAll('.md-tag').length,
    leaders: document.querySelectorAll('.md-leader').length,
  }));

async function shot(page, name) {
  const facts = await info(page);
  const badgeOverlap = facts.badges.some((badge, index) =>
    facts.badges
      .slice(index + 1)
      .some(
        (other) =>
          badge.box[0] < other.box[2] - 0.5 &&
          badge.box[2] > other.box[0] + 0.5 &&
          badge.box[1] < other.box[3] - 0.5 &&
          badge.box[3] > other.box[1] + 0.5,
      ),
  );
  if (
    facts.rail.length === 0 ||
    facts.badges.length !== facts.rail.length ||
    badgeOverlap ||
    facts.floating !== 0 ||
    facts.leaders !== 0
  )
    throw new Error(`${name} violates the rail contract: ${JSON.stringify(facts)}`);
  console.log(name, JSON.stringify(facts));
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });

  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await seed(page);
  await mount(page, base, 'three');
  await play(page, 'three');
  await shot(page, 'green-r19-390x844');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(1500);
  await shot(page, 'green-r19-844x390');
  await page.setViewportSize({ width: 320, height: 480 });
  await font(page, 150);
  await page.waitForTimeout(1500);
  await shot(page, 'green-r19-320x480-150');
  await font(page, 100);
  await page.setViewportSize({ width: 568, height: 320 });
  await page.waitForTimeout(1500);
  const cover = await page.evaluate(() => {
    const el = document.querySelector('.apk3d-turn');
    return {
      display: el ? getComputedStyle(el).display : 'none',
      role: el?.getAttribute('role'),
      text: el?.textContent?.trim(),
    };
  });
  console.log('green-r19-568x320-cover', JSON.stringify(cover));
  await page.screenshot({ path: `${OUT}/green-r19-568x320-cover.png` });
  await page.close();

  const crowded = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true });
  await seed(crowded);
  const story = JSON.parse(readFileSync('tests/fixtures/stories/pip-and-the-red-car/story.json', 'utf8'));
  const repeated = {
    ...story,
    vocabulary: story.vocabulary.map((word) => ({
      ...word,
      translation: `${word.translation}/${word.translation}/${word.translation}`,
    })),
  };
  await crowded.route('**/stories/pip-and-the-red-car/story.json', (route) =>
    route.fulfill({ json: repeated }),
  );
  await mount(crowded, base, 'three');
  await play(crowded, 'three');
  await font(crowded, 150);
  await crowded.waitForTimeout(1500);
  await shot(crowded, 'green-r19-360x640-150-crowded');
  await crowded.close();

  const page2d = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await seed(page2d);
  await mount(page2d, base, 'phaser');
  await play(page2d, 'phaser');
  await shot(page2d, 'green-r19-2d-390x844');
  await page2d.close();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
  console.log('CLOSED');
}
