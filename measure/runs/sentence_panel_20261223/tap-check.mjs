/**
 * Touch-tap check of the sentence panel and the round buttons, on a 390 x 844 phone browser context
 * (track sentence_panel_20261223). It changes no product code and no test.
 *
 * Run it from the repository root: node --import tsx measure/runs/sentence_panel_20261223/tap-check.mjs
 * It writes tap-check.json beside this file and exits 1 when a check fails.
 *
 * Game: Haunted Library. It has the most round buttons of the 18 games: sound, story, Open, Down.
 * Every tap is a touchscreen tap. Two sources show which control answered: the handler that got the
 * event, and the change in the game. The QC hook of the game removes the ghosts and places the hero
 * before a tap, so that each control has a visible result and no ghost changes it.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEMO_DIR,
  DEVICES,
  ROOT,
  baseLevel,
  loadIndex,
  savedState,
  startRig,
} from '../../../tests/host/thai-shots.ts';

const GAME = 'haunted-library';
const STORY = 'aunt-anna-and-the-band';
const SEED = 7;
const INSIDE = 2;
const MIN_BOX = 44;
const OUT = join(ROOT, 'measure', 'runs', 'sentence_panel_20261223', 'tap-check.json');
const HUD2D = `/@fs${join(ROOT, 'src/apk3d/view2d/hud2d.ts')}`;
const CONTROLS = ['sound', 'story', 'open', 'down'];

/** Keeps the sentences with the most text: the tallest panel (as in sentence-panel-shots). */
function longestSentences(pack) {
  const weight = (s) => s.text.length + (s.translation ?? '').length;
  return { ...pack, sentences: [...pack.sentences].sort((a, b) => weight(b) - weight(a)).slice(0, 4) };
}

/** Lets the page draw `count` frames: Phaser and the game loop act on frames. */
const frames = (page, count = 12) =>
  page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let left = n;
        const next = () => (--left <= 0 ? resolve() : requestAnimationFrame(next));
        requestAnimationFrame(next);
      }),
    count,
  );

/** Removes the ghosts and puts the hero at the next door (or at the middle of the top floor). */
const arm = (page, control) =>
  page.evaluate((name) => {
    const state = window.__apk3d.game().state();
    state.hazards.length = 0;
    const door = state.doors.find((d) => d.index === state.next && !d.open);
    const hero = state.hero;
    const at = name === 'down' || !door ? { x: 0, floor: 2 } : { x: door.x, floor: door.floor };
    Object.assign(hero, at, { toFloor: at.floor, travelMs: 0, controlMs: 0, hurtMs: 0, push: 0 });
    state.move = 0;
  }, control);

const snapshot = (page) =>
  page.evaluate(() => {
    const state = window.__apk3d.game().state();
    const reader = document.querySelector('.reader');
    const domMute = document.querySelector('.game-layer [data-mute]');
    const icon = window.__tap.muteText?.();
    return {
      timeMs: Math.round(state.timeMs),
      move: state.move,
      heroX: Math.round(state.hero.x * 100) / 100,
      floor: state.hero.floor,
      toFloor: state.hero.toFloor,
      opened: state.opened,
      sound: icon ?? domMute?.textContent ?? null,
      story: reader.classList.contains('on'),
      hits: [...window.__tap.hits],
      joystickStarts: window.__tap.joystick,
    };
  });

/** Which of the four controls changed the game between two snapshots. */
const effects = (before, after) =>
  [
    before.sound !== after.sound && 'sound',
    !before.story && after.story && 'story',
    after.opened > before.opened && 'open',
    after.toFloor < before.toFloor && 'down',
  ].filter(Boolean);

/** Installs the recorders of the 3D view: clicks on the buttons, touches on the joystick area. */
const record3d = (page) =>
  page.evaluate(() => {
    window.__tap = { hits: [], joystick: 0, muteText: () => undefined };
    window.addEventListener(
      'click',
      (e) => {
        const button = e.target.closest?.('button');
        if (!button) return;
        const names = { mute: 'sound', story: 'story', open: 'open', down: 'down' };
        const key = Object.keys(names).find((k) => button.hasAttribute(`data-${k}`));
        window.__tap.hits.push(key ? names[key] : `other:${button.textContent.trim()}`);
      },
      true,
    );
    window.addEventListener(
      'pointerdown',
      (e) => void (e.target.closest?.('.joystick-zone') && (window.__tap.joystick += 1)),
      true,
    );
  });

/** Installs the recorders of the 2D view on the live Phaser objects. */
const record2d = (page) =>
  page.evaluate(() => {
    const scene = window.__scene;
    const list = scene.children.list;
    const disc = (label) => list.find((o) => o.type === 'Arc' && o.name === label && o.input);
    const pill = (re) =>
      list.find(
        (o) => o.type === 'Container' && o.input && o.list.some((c) => c.type === 'Text' && re.test(c.text)),
      );
    const objects = { sound: disc('🔊'), story: disc('📖'), open: pill(/open/i), down: pill(/down/i) };
    const muteLabel = list.find((o) => o.type === 'Text' && o.name === '🔊');
    window.__tap = { hits: [], joystick: 0, objects, muteText: () => muteLabel.text };
    for (const [name, object] of Object.entries(objects)) {
      if (!object) throw new Error(`no 2D button: ${name}`);
      object.on('pointerup', () => window.__tap.hits.push(name));
    }
    // The floating joystick starts where a touch hits no button, below the status bar.
    scene.input.on('pointerdown', (pointer, over) => {
      if (!over.length && pointer.y >= 66) window.__tap.joystick += 1;
    });
  });

/** The screen boxes (CSS px) of the four buttons: the tap area of each. */
const boxes = (page, view) =>
  page.evaluate((mode) => {
    const out = {};
    if (mode === '3d') {
      const selectors = {
        sound: '[data-mute]',
        story: '[data-story]',
        open: '[data-open]',
        down: '[data-down]',
      };
      for (const [name, selector] of Object.entries(selectors)) {
        const r = document.querySelector(`.game-layer ${selector}`).getBoundingClientRect();
        out[name] = { left: r.left, top: r.top, width: r.width, height: r.height };
      }
      return out;
    }
    const scene = window.__scene;
    const canvas = scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / scene.scale.width;
    for (const [name, o] of Object.entries(window.__tap.objects)) {
      const area = o.input.hitArea;
      const left = o.x - o.displayOriginX * o.scaleX + area.x * o.scaleX;
      const top = o.y - o.displayOriginY * o.scaleY + area.y * o.scaleY;
      out[name] = {
        left: canvas.left + left * k,
        top: canvas.top + top * k,
        width: area.width * o.scaleX * k,
        height: area.height * o.scaleY * k,
      };
    }
    return out;
  }, view);

/** The edges of one button that face another button: left, right, top, or bottom. */
function facing(name, all) {
  const centre = (b) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 });
  const own = all[name];
  const a = centre(own);
  const edges = new Set();
  for (const [other, box] of Object.entries(all)) {
    if (other === name) continue;
    const b = centre(box);
    const gapX = Math.abs(a.x - b.x) - (own.width + box.width) / 2;
    const gapY = Math.abs(a.y - b.y) - (own.height + box.height) / 2;
    if (Math.max(gapX, gapY) > MIN_BOX) continue;
    if (gapY < 0) edges.add(b.x < a.x ? 'left' : 'right');
    else edges.add(b.y < a.y ? 'top' : 'bottom');
  }
  return [...edges];
}

/** A point 2 px inside one edge of a box of `width` x `height` centred on (x, y). */
function inside(edge, x, y, width, height) {
  if (edge === 'left') return { x: x - width / 2 + INSIDE, y };
  if (edge === 'right') return { x: x + width / 2 - INSIDE, y };
  if (edge === 'top') return { x, y: y - height / 2 + INSIDE };
  return { x, y: y + height / 2 - INSIDE };
}

const round = (value) => Math.round(value * 10) / 10;
const roundBox = (b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, round(v)]));

async function tapPanel(page, view) {
  const rect = await page.evaluate((mode) => {
    if (mode === '3d') {
      const r = document.querySelector('.game-layer [data-sentence-panel]').getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    }
    const scene = window.__scene;
    const canvas = scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / scene.scale.width;
    const b = window.__panel.box.list.find((o) => o.name === 'sentence-panel').getBounds();
    return {
      left: canvas.left + b.x * k,
      top: canvas.top + b.y * k,
      width: b.width * k,
      height: b.height * k,
    };
  }, view);
  const taps = [];
  for (const [label, share] of [
    ['meaning line', 0.2],
    ['centre', 0.5],
    ['word line', 0.85],
  ]) {
    const point = { x: rect.left + rect.width / 2, y: rect.top + rect.height * share };
    await arm(page, 'open');
    await frames(page);
    const before = await snapshot(page);
    await page.touchscreen.tap(point.x, point.y);
    await frames(page, 30);
    const after = await snapshot(page);
    const hits = after.hits.slice(before.hits.length);
    const changed = effects(before, after);
    const moved =
      after.move !== before.move ||
      after.heroX !== before.heroX ||
      after.floor !== before.floor ||
      after.toFloor !== before.toFloor;
    const running = after.timeMs > before.timeMs && !after.story;
    taps.push({
      label,
      point: { x: round(point.x), y: round(point.y) },
      buttonsThatAnswered: hits,
      controlsThatChangedTheGame: changed,
      heroMoved: moved,
      joystickTouched: after.joystickStarts > before.joystickStarts,
      gameTimeMs: { before: before.timeMs, after: after.timeMs },
      pass: hits.length === 0 && changed.length === 0 && !moved && running,
    });
  }
  return { rect: roundBox(rect), taps };
}

async function tapButtons(page, view) {
  const results = [];
  for (const name of CONTROLS) {
    await arm(page, name);
    await frames(page);
    const first = await boxes(page, view);
    const edges = facing(name, first);
    const wanted = [{ label: 'centre' }];
    for (const edge of edges) {
      wanted.push({ label: `44 px box, ${edge} edge`, edge, width: MIN_BOX, height: MIN_BOX });
      // The tap area of a large button goes beyond the 44 px box: check its own edge too.
      const size = edge === 'left' || edge === 'right' ? first[name].width : first[name].height;
      if (size > MIN_BOX + 1) wanted.push({ label: `tap area, ${edge} edge`, edge, own: true });
    }
    const taps = [];
    for (const want of wanted) {
      await arm(page, name);
      await frames(page);
      const box = (await boxes(page, view))[name];
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const point = !want.edge
        ? { x, y }
        : inside(want.edge, x, y, want.own ? box.width : want.width, want.own ? box.height : want.height);
      const before = await snapshot(page);
      // In 3D: is the point on the drawn button, or outside it (the browser can still give it the tap)?
      const onDrawnButton =
        view === '3d'
          ? await page.evaluate(
              ([px, py, control]) => {
                const attribute = control === 'sound' ? 'data-mute' : `data-${control}`;
                return document.elementFromPoint(px, py)?.closest('button')?.hasAttribute(attribute) ?? false;
              },
              [point.x, point.y, name],
            )
          : undefined;
      await page.touchscreen.tap(point.x, point.y);
      await frames(page, 30);
      const after = await snapshot(page);
      const hits = after.hits.slice(before.hits.length);
      const changed = effects(before, after);
      taps.push({
        label: want.label,
        onDrawnButton,
        point: { x: round(point.x), y: round(point.y) },
        buttonsThatAnswered: hits,
        controlsThatChangedTheGame: changed,
        pass: hits.length === 1 && hits[0] === name && changed.length === 1 && changed[0] === name,
      });
      if (after.story) {
        await page.tap('.reader [data-back]');
        await page.waitForFunction(() => !document.querySelector('.reader.on'), undefined, { polling: 100 });
        await frames(page, 30);
        const resumed = await snapshot(page);
        taps.at(-1).gameResumedAfterStory = resumed.timeMs > after.timeMs;
        if (!taps.at(-1).gameResumedAfterStory) taps.at(-1).pass = false;
      }
    }
    const box = (await boxes(page, view))[name];
    results.push({
      control: name,
      tapArea: roundBox(box),
      atLeast44: box.width >= MIN_BOX - 0.5 && box.height >= MIN_BOX - 0.5,
      edgesThatFaceAButton: edges,
      taps,
    });
  }
  return results;
}

/** Every pair of tap areas that share screen space. */
function overlaps(all) {
  const names = Object.keys(all);
  const found = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const a = all[names[i]];
      const b = all[names[j]];
      const width = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
      const height = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
      if (width > 0.01 && height > 0.01)
        found.push({ pair: [names[i], names[j]], width: round(width), height: round(height) });
    }
  }
  return found;
}

async function runView(rig, view) {
  const level = baseLevel(loadIndex(DEMO_DIR).find((row) => row.id === STORY).level);
  const context = await rig.browser.newContext({ ...DEVICES.P });
  const errors = [];
  try {
    await context.addInitScript(`{
      const real = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (a) => (a instanceof Uint32Array && a.length === 1 ? ((a[0] = ${SEED}), a) : real(a));
      localStorage.setItem('chibi-quest', '${JSON.stringify(savedState(STORY, level, GAME))}');
    }`);
    const page = await context.newPage();
    page.setDefaultTimeout(180000);
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.route(`**/stories/${STORY}/story.json`, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, json: longestSentences(await response.json()) });
    });
    await page.goto(`${rig.base}?qc=1&renderer=${view === '2d' ? 'phaser' : 'three'}`);
    await page.waitForFunction(() => window.__apk3dReady === true, undefined, { polling: 250 });
    if (view === '2d') {
      // Keeps a reference to the live scene and the live panel, so the check can read their boxes.
      await page.evaluate(async (url) => {
        const mod = await import(url);
        const { icon } = mod.StatusBar2D.prototype;
        mod.StatusBar2D.prototype.icon = function (...args) {
          window.__scene = this.scene;
          return icon.apply(this, args);
        };
        const { sentence } = mod.WordPanel2D.prototype;
        mod.WordPanel2D.prototype.sentence = function (...args) {
          window.__panel = this;
          return sentence.apply(this, args);
        };
      }, HUD2D);
    }
    await page.evaluate(
      ([story, id]) => void window.__apk3d.go({ name: 'read', story, game: id }),
      [STORY, GAME],
    );
    await page.waitForSelector('.reader.on .para');
    await page.click('.reader [data-next]');
    await page.click('[data-start]');
    await page.waitForFunction(
      (want) => window.__apk3d.renderer() === want && window.__apk3d.game() != null,
      view === '2d' ? 'phaser' : 'three',
      { polling: 250 },
    );
    if (view === '3d') await page.waitForSelector('[data-sentence-meaning]', { state: 'visible' });
    else
      await page.waitForFunction(() => window.__panel?.box && window.__apk3d.game().state().doors.length > 0);
    await page.waitForTimeout(view === '2d' ? 6500 : 4500);
    if (view === '3d') await record3d(page);
    else await record2d(page);

    const panel = await tapPanel(page, view);
    const buttons = await tapButtons(page, view);
    await arm(page, 'open');
    await frames(page);
    return { panel, buttons, overlappingTapAreas: overlaps(await boxes(page, view)), pageErrors: errors };
  } finally {
    await context.close();
  }
}

const rig = await startRig();
const report = { game: GAME, story: STORY, seed: SEED, viewport: DEVICES.P.viewport, views: {} };
try {
  // One page at a time.
  for (const view of ['3d', '2d']) report.views[view] = await runView(rig, view);
} finally {
  await rig.close();
}

const failures = [];
for (const [view, result] of Object.entries(report.views)) {
  for (const tap of result.panel.taps) if (!tap.pass) failures.push(`${view} panel, ${tap.label}`);
  for (const button of result.buttons) {
    for (const tap of button.taps) {
      if (!tap.pass)
        failures.push(
          `${view} ${button.control}, ${tap.label}: answered [${tap.buttonsThatAnswered.join(', ')}]`,
        );
    }
  }
  for (const o of result.overlappingTapAreas)
    failures.push(`${view} tap areas overlap: ${o.pair.join(' and ')}`);
  for (const error of result.pageErrors) failures.push(`${view} page error: ${error}`);
}
report.pass = failures.length === 0;
report.failures = failures;
writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);

for (const [view, result] of Object.entries(report.views)) {
  const panel = result.panel.taps.map(
    (t) => `${t.label}:${t.pass ? 'ok' : 'FAIL'}${t.joystickTouched ? '(joystick touched)' : ''}`,
  );
  console.log(`${view} panel ${panel.join(' ')}`);
  for (const b of result.buttons) {
    const taps = b.taps.map((t) => `${t.label}:${t.pass ? 'ok' : `FAIL[${t.buttonsThatAnswered}]`}`);
    console.log(`${view} ${b.control} ${b.tapArea.width}x${b.tapArea.height} ${taps.join(' | ')}`);
  }
  console.log(`${view} overlaps ${result.overlappingTapAreas.length} errors ${result.pageErrors.length}`);
}
console.log(report.pass ? 'PASS' : `FAIL (${failures.length})\n${failures.join('\n')}`);
process.exitCode = report.pass ? 0 : 1;
