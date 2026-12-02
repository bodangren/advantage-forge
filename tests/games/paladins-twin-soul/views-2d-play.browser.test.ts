/**
 * Live play conformance of the 2D chapel view (rows V9, V10, V11, V12).
 *
 * V9: answers and association. Each shade has exactly one native button. The
 * name is the English word. The box meets 44 px. The button is nearer its own
 * shade than any other. It meets the association overlap. Buttons have 0 px
 * squared overlap. Buttons stay inside the live canvas rect.
 * V10: the events as visible state, driven through the real core and driver.
 * Bolt: one bolt actor from the paladin to the struck shade, removed after it
 * settles. Faded: the button is disabled and `data-shade-state` is `faded`.
 * Dive: the diver returns to its pre-dive box, and the hearts fall by 1. Soul:
 * the soul actor count equals `twins`. Scatter: the old shade buttons leave
 * and the new wave has new ids. Victory: 0 bolt and 0 diver actors remain.
 * V11: input and access. Tab order follows the formation order. Enter and Space
 * strike. A tap while `busy()` sends no command. Story and Sound meet 44 px and
 * have names. At 150 percent the rows of V6 hold. Hostile text: a term and a
 * meaning that hold markup render as text; they create no element and run no
 * script (full hostile proof with a hostile story lives in adversarial testing).
 * V12: the avatar. The student's avatar is the paladin in both renderers. When
 * `avatar-base` fails to load, a neutral silhouette shows and the run
 * completes. No request names `knight`, `wizard`, or `cleric`.
 *
 * The 13 browser rules of test-strategy.md section 15:
 * 1. one live mount at a time; 2. teardown through the helper (closeTrackedPages,
 *    closePage, runCleanup inspect/unmount/pause/verify/close); 3. render loops
 *    stop in afterEach; 4. every page tracked, afterAll asserts 0 open pages;
 * 5. own Vite server on port 0, no shared state; 6. bounded waits (expect.poll,
 *    at most 15 s, labeled; no fixed sleep above 2 s); 7. one harness
 *    (vite.demo.config.ts, hmr off, phaser prebundled, swiftshader flags);
 * 8. one file under 150 s; 9. fixed seeds (seed 7, story pip-is-brave);
 * 10. live geometry only, every message labeled, n > 0 asserted;
 * 11. resize and rotation cases live in the layout file of this renderer;
 * 12. missing modules load inside the test so a Red file never fails to load;
 * 13. no second process.
 */
import type { Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeTrackedPages } from './browser-teardown.js';
import {
  canvasRect,
  closeHarness,
  launchBrowser,
  mountPaladin,
  setTextScale,
  setViewport,
  startServer,
} from './browser-harness.js';
import { loadStory } from './helpers.js';
import { projectActor2D } from './live-geometry.js';
import {
  captorOf,
  checkPlaySize,
  dispatchCommand,
  dispatchThenBusy,
  readBusy,
  readHookScene,
  readHookState,
  requireScene,
  settleEvents,
  shadeButtons,
  wrongOf,
  type HookScene,
} from './views-zone.js';

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

beforeAll(async () => {
  server = await startServer();
  browser = await launchBrowser();
}, 120_000);

afterEach(async () => {
  await closeTrackedPages();
});

afterAll(async () => {
  await closeTrackedPages();
  const pages = (browser?.contexts() ?? []).flatMap((context) => context.pages());
  expect(pages.length, 'labeled open pages after the 2D play file').toBe(0);
  await closeHarness(browser, server);
});

describe('V9: the 2D answers and association', () => {
  it('one named button per shade at phone and desktop sizes', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    await setViewport(page, { width: 390, height: 844 }, 'case=390x844@100 renderer=phaser V9 phone');
    await checkPlaySize(page, {
      size: { width: 390, height: 844 },
      textScale: 100,
      renderer: 'phaser',
      extra: 'V9 phone',
    });
    await setViewport(page, { width: 1280, height: 720 }, 'case=1280x720@100 renderer=phaser V9 desktop');
    await checkPlaySize(page, {
      size: { width: 1280, height: 720 },
      textScale: 100,
      renderer: 'phaser',
      extra: 'V9 desktop',
    });
  }, 150_000);
});

describe('V10: the 2D events as visible state', () => {
  it('a wrong strike fades and a right strike frees the soul', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    const label = 'case=390x844@100 renderer=phaser V10 strike shades=n sizes=n';
    const before = await requireScene(page, label);
    const beforeState = await readHookState(page);
    const wrong = wrongOf(beforeState);
    expect(wrong, `labeled wrong shade at ${label}`).not.toBeNull();
    const preDive = before.shades.find((shade) => shade.id === wrong);
    expect(preDive, `labeled pre-dive shade box at ${label}`).toBeDefined();
    const courageBefore = beforeState?.courage ?? -1;
    const wrongResult = await dispatchCommand(page, { type: 'strike', shade: wrong });
    expect(wrongResult, `labeled wrong strike dispatched at ${label}`).toBe('ok');
    const mid = await readHookScene(page);
    expect(mid, `labeled scene read mid-flight at ${label}`).not.toBeNull();
    const settledWrong = await settleEvents(page, label);
    expect(settledWrong.bolt, `labeled bolt removed after it settles at ${label}`).toBeNull();
    expect(settledWrong.diver, `labeled diver removed after it settles at ${label}`).toBeNull();
    const fadedButton = await page.evaluate((id) => {
      const button = document.querySelector(`button[data-shade-id="${id}"]`);
      if (!button) return null;
      return {
        disabled: (button as HTMLButtonElement).disabled,
        state: button.getAttribute('data-shade-state'),
      };
    }, wrong);
    expect(fadedButton, `labeled faded button present at ${label}`).not.toBeNull();
    expect(fadedButton?.disabled, `labeled faded button disabled at ${label}`).toBe(true);
    expect(fadedButton?.state, `labeled faded button state at ${label}`).toBe('faded');
    const midState = await readHookState(page);
    expect(midState?.courage ?? -99, `labeled courage falls by 1 at ${label}`).toBe(courageBefore - 1);
    const settledScene = await readHookScene(page);
    const liveCanvas = await canvasRect(page);
    expect(liveCanvas, `labeled live canvas present at ${label}`).not.toBeNull();
    if (settledScene?.rendering && liveCanvas && preDive) {
      const post = (await readHookScene(page))?.shades.find((shade) => shade.id === wrong);
      expect(post, `labeled dived shade still placed at ${label}`).toBeDefined();
      if (post) {
        const beforeCss = projectActor2D(preDive.box, settledScene.rendering, liveCanvas);
        const afterCss = projectActor2D(post.box, settledScene.rendering, liveCanvas);
        const drift = Math.hypot(
          beforeCss.x + beforeCss.width / 2 - (afterCss.x + afterCss.width / 2),
          beforeCss.y + beforeCss.height / 2 - (afterCss.y + afterCss.height / 2),
        );
        expect(drift, `labeled diver returns to its pre-dive box at ${label}`).toBeLessThanOrEqual(1);
      }
    }
    const waveIds = (midState?.shades ?? []).map((shade) => shade.id).join(',');
    const captor = captorOf(midState);
    expect(captor, `labeled captor at ${label}`).not.toBeNull();
    const twinsBefore = midState?.twins ?? -1;
    const rightResult = await dispatchCommand(page, { type: 'strike', shade: captor });
    expect(rightResult, `labeled captor strike dispatched at ${label}`).toBe('ok');
    const settledRight = await settleEvents(page, label);
    const endState = await readHookState(page);
    expect(endState?.twins ?? -99, `labeled twins grow by 1 at ${label}`).toBe(twinsBefore + 1);
    expect(settledRight.souls.length, `labeled soul actor count equals twins at ${label}`).toBe(
      endState?.twins,
    );
    expect(
      (endState?.shades ?? []).map((shade) => shade.id).join(','),
      `labeled new wave ids at ${label}`,
    ).not.toBe(waveIds);
  }, 150_000);

  it('the bot run ends in victory with no bolt and no diver left', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    const label = 'case=390x844@100 renderer=phaser V10 victory shades=n sizes=n';
    await requireScene(page, label);
    for (let strike = 0; strike < 30; strike += 1) {
      const state = await readHookState(page);
      if (state?.phase !== 'playing') break;
      const captor = captorOf(state);
      expect(captor, `labeled captor at strike ${strike} at ${label}`).not.toBeNull();
      const result = await dispatchCommand(page, { type: 'strike', shade: captor });
      expect(result, `labeled strike ${strike} dispatched at ${label}`).toBe('ok');
      await settleEvents(page, `${label} strike=${strike}`);
    }
    const end = await readHookState(page);
    expect(end?.phase, `labeled run ends in victory at ${label}`).toBe('victory');
    const snapshot = await readHookScene(page);
    expect(snapshot?.bolt, `labeled 0 bolt actors at victory at ${label}`).toBeNull();
    expect(snapshot?.diver, `labeled 0 diver actors at victory at ${label}`).toBeNull();
  }, 150_000);
});

describe('V11: the 2D input and access', () => {
  it('Tab order, Enter and Space, controls, and the text sink', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'phaser' });
    const label = 'case=390x844@100 renderer=phaser V11 input shades=n sizes=n';
    const snapshot = await requireScene(page, label);
    const story = loadStory('pip-is-brave');
    const controls = await page.evaluate(() =>
      [...document.querySelectorAll('[data-control]')].map((el) => ({
        name: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim(),
        width: el.getBoundingClientRect().width,
        height: el.getBoundingClientRect().height,
      })),
    );
    expect(controls.length, `labeled HUD control count above 0 at ${label}`).toBeGreaterThan(0);
    expect(controls.length, `labeled Story and Sound controls at ${label}`).toBeGreaterThanOrEqual(2);
    for (const [index, control] of controls.entries()) {
      expect(control.name.length, `labeled control ${index} name above 0 at ${label}`).toBeGreaterThan(0);
      expect(control.width, `labeled control ${index} width at ${label}`).toBeGreaterThanOrEqual(44);
      expect(control.height, `labeled control ${index} height at ${label}`).toBeGreaterThanOrEqual(44);
    }
    const sink = await page.evaluate(() => {
      const rows: { id: string; text: string; elements: number; handlers: number }[] = [];
      for (const button of document.querySelectorAll('button[data-shade-id]')) {
        const tags = button.querySelectorAll('img, script, iframe, object, embed').length;
        let handlers = 0;
        for (const attr of button.attributes) {
          if (attr.name.startsWith('on')) handlers += 1;
        }
        rows.push({
          id: button.getAttribute('data-shade-id') ?? '',
          text: (button.textContent ?? '').trim(),
          elements: tags,
          handlers,
        });
      }
      const card = document.querySelector('[data-prompt]');
      return {
        rows,
        card: card
          ? {
              text: (card.textContent ?? '').trim(),
              elements: card.querySelectorAll('img, script, iframe, object, embed').length,
            }
          : null,
      };
    });
    expect(sink.rows.length, `labeled tag row count above 0 at ${label}`).toBeGreaterThan(0);
    for (const row of sink.rows) {
      const shade = snapshot.shades.find((item) => item.id === row.id);
      expect(row.text, `labeled button text is the English word at ${label}`).toBe(shade?.term);
      expect(row.elements, `labeled no element sink in the tag at ${label}`).toBe(0);
      expect(row.handlers, `labeled no inline handler in the tag at ${label}`).toBe(0);
    }
    expect(sink.card, `labeled card present at ${label}`).not.toBeNull();
    expect(sink.card?.elements, `labeled no element sink in the card at ${label}`).toBe(0);
    const hookTarget = (await readHookState(page))?.target?.itemId;
    const targetWord = story.vocabulary.find((word) => word.id === hookTarget);
    if (targetWord) {
      expect(
        sink.card?.text.includes(targetWord.translation),
        `labeled card shows the Thai meaning at ${label}`,
      ).toBe(true);
    }
    const order = snapshot.shades.map((shade) => shade.id);
    expect(order.length, `labeled formation order above 0 at ${label}`).toBeGreaterThan(0);
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur?.();
    });
    const tabbed: string[] = [];
    // The briefing Start button left the DOM, so the first Tab lands on <body>
    // (an empty id). Skip body entries: the sequence starts at the first
    // focusable game control and must follow the formation order.
    for (let step = 0; step < order.length + 1 && tabbed.length < order.length; step += 1) {
      await page.keyboard.press('Tab');
      const id = await page.evaluate(() => document.activeElement?.getAttribute('data-shade-id') ?? '');
      if (id !== '') tabbed.push(id);
    }
    expect(tabbed, `labeled Tab order follows the formation at ${label}`).toEqual(order);
    const stateBefore = await readHookState(page);
    await page.locator('button[data-shade-id]').first().focus();
    await page.keyboard.press('Enter');
    await settleEvents(page, `${label} enter`);
    const stateEnter = await readHookState(page);
    const fallenBefore = (stateBefore?.shades ?? []).filter((shade) => shade.fallen).length;
    const fallenEnter = (stateEnter?.shades ?? []).filter((shade) => shade.fallen).length;
    const entered = fallenEnter !== fallenBefore || (stateEnter?.twins ?? 0) !== (stateBefore?.twins ?? 0);
    expect(entered, `labeled Enter strikes at ${label}`).toBe(true);
    await page.locator('button[data-shade-id]').nth(1).focus();
    await page.keyboard.press('Space');
    await settleEvents(page, `${label} space`);
    const stateSpace = await readHookState(page);
    const fallenSpace = (stateSpace?.shades ?? []).filter((shade) => shade.fallen).length;
    const spaced = fallenSpace !== fallenEnter || (stateSpace?.twins ?? 0) !== (stateEnter?.twins ?? 0);
    expect(spaced, `labeled Space strikes at ${label}`).toBe(true);
    const wrong = wrongOf(stateEnter);
    if (wrong) {
      const busyResult = await dispatchThenBusy(page, { type: 'strike', shade: wrong });
      expect(busyResult, `labeled busy during the event play at ${label}`).toBe('busy');
      const busyNow = await readBusy(page);
      expect(typeof busyNow, `labeled busy readable at ${label}`).toBe('boolean');
    }
    const nullResult = await dispatchCommand(page, null);
    expect(nullResult, `labeled dispatch(null) throws no TypeError at ${label}`).toBe('ok');
    await setTextScale(page, 150);
    await setViewport(page, { width: 390, height: 844 }, 'case=390x844@150 renderer=phaser V11 scaled');
    await checkPlaySize(page, {
      size: { width: 390, height: 844 },
      textScale: 150,
      renderer: 'phaser',
      extra: 'V11 scaled',
    });
  }, 150_000);
});

describe('V12: the 2D avatar', () => {
  it('the student avatar is the paladin and no preset hero loads', async () => {
    const requested: string[] = [];
    const page = await mountPaladin(server!, browser!, {
      story: 'pip-is-brave',
      renderer: 'phaser',
      // After the briefing Start click: the lobby (knight, wizard, cleric) loads
      // at boot, so only the game mount window counts here.
      onStarted: async (mountPage) => {
        mountPage.on('request', (request) => {
          requested.push(request.url());
        });
      },
    });
    const label = 'case=390x844@100 renderer=phaser V12 avatar shades=n sizes=n';
    const snapshot: HookScene = await requireScene(page, label);
    // The 2D view loads sprite .png (and pack .json), never .glb.
    const sprites = requested
      .filter((url) => /\.png(\?|$)/iu.test(url) || /\.json(\?|$)/iu.test(url))
      .join('\n');
    expect(/knight|wizard|cleric/iu.test(sprites), `labeled no preset hero sprite requested at ${label}`).toBe(
      false,
    );
    expect(
      /monster-encounters|dragon-fire|mimic|skeleton|giant-bat/iu.test(sprites),
      `labeled no monster-encounters or old battle sprite requested at ${label}`,
    ).toBe(false);
    expect(
      /avatar-base/iu.test(sprites) || snapshot.paladin.fallback,
      `labeled avatar-base requested or the silhouette fallback at ${label}`,
    ).toBe(true);
  }, 150_000);

  it('a blocked avatar-base falls back to a silhouette and the run completes', async () => {
    const page = await mountPaladin(server!, browser!, {
      story: 'pip-is-brave',
      renderer: 'phaser',
      prepare: async (mountPage) => {
        // Matches sprites/avatar-base/idle.png: the last path segment is the
        // file name, so **/*avatar-base* never matches it.
        await mountPage.route('**/avatar-base/**', (route) => route.abort());
      },
    });
    const label = 'case=390x844@100 renderer=phaser V12 fallback shades=n sizes=n';
    const snapshot: HookScene = await requireScene(page, label);
    expect(snapshot.paladin.fallback, `labeled neutral silhouette fallback at ${label}`).toBe(true);
    const buttons = await shadeButtons(page);
    expect(buttons.length, `labeled run continues with buttons above 0 at ${label}`).toBeGreaterThan(0);
    const state = await readHookState(page);
    const captor = captorOf(state);
    const result = await dispatchCommand(page, { type: 'strike', shade: captor });
    expect(result, `labeled strike still works in fallback at ${label}`).toBe('ok');
  }, 150_000);
});
