import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ configFile: 'vite.demo.config.ts', logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 480 }, hasTouch: true });
  page.on('console', (message) => console.log('PAGE', message.text()));
  await page.addInitScript(() => {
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
  const base = server.resolvedUrls.local[0];
  await page.goto(`${base}?qc=1&renderer=three&stories=fixtures`);
  await page.waitForFunction(() => window.__apk3dReady === true, undefined, { timeout: 90_000 });
  await page.locator('[data-helper]').uncheck();
  await page.click('[data-story="pip-and-the-red-car"]');
  await page.click('[data-game="magic-defense"]');
  await page.click('[data-read]');
  await page.waitForSelector('.reader.on .para');
  await page.click('[data-next]');
  await page.click('.briefing-screen.on [data-start]');
  await page.waitForSelector('.card.on [data-choice]');
  for (let step = 0; step < 8; step += 1) {
    const state = await page.evaluate(() => window.__apk3dGame.sim.state);
    const term = state.targets.find((target) => target.id === state.round.wordId)?.term;
    const answer = state.round.choices.find((choice) => !choice.blocked && choice.term === term).index;
    const before = await page.locator('.card.on .prompt').textContent();
    await page.click(`.card.on [data-choice="${answer}"]`);
    await page.waitForFunction((previous) => {
      const prompt = document.querySelector('.card.on .prompt');
      return prompt && prompt.textContent !== previous && !document.querySelector('.card.on .picked');
    }, before, { timeout: 60_000 });
  }
  await page.waitForTimeout(1500);
  await page.evaluate(`(async () => { const mod = await import('/@fs${process.cwd()}/src/apk3d/stage/stage.ts'); const proto = mod.Stage3D.prototype; if (!proto.__probe) { proto.__probe = true; const original = proto.screenOfPoint; proto.screenOfPoint = function (point) { window.__mdStage = this; return original.call(this, point); }; } })()`);
  const facts = await page.evaluate(`(async () => {
    const three = await import('/@fs${process.cwd()}/node_modules/three/build/three.module.js');
    const scene = await import('/@fs${process.cwd()}/src/games/magic-defense/view/scene.ts');
    const stage = window.__mdStage;
    const box = (el) => { const r = el.getBoundingClientRect(); return [r.left,r.top,r.right,r.bottom].map((v) => +v.toFixed(1)); };
    const places = scene.placesOf(window.__apk3dGame.sim.state.castles.length);
    const missiles = window.__apk3dGame.sim.state.missiles.map((m) => { const p = stage.screenOfPoint(new three.Vector3(places.castles[m.castle][0], scene.SCENE_LAYOUT.missileHeight + 0.55, places.castles[m.castle][2])); return { id:m.id, x:+p.x.toFixed(1), y:+p.y.toFixed(1) }; });
    return { region: stage.region, missiles, badges: [...document.querySelectorAll('.md-badge')].map((el) => ({ id:el.dataset.missile, box:box(el) })), rail: box(document.querySelector('.md-rail')), controls: [...document.querySelectorAll('.md-status .place,.md-status .md-castles,.md-status button,.card.on button')].map(box), card: box(document.querySelector('.card.on')) };
  })()`);
  console.log('FACTS', JSON.stringify(facts));
  await page.screenshot({ path: 'measure/runs/game_magic_defense_rebuild_20261029/views/green-r19-badge-debug.png' });
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
}
