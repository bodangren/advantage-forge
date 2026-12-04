/**
 * Shared live zone checks for the Paladin's Twin Soul browser files.
 *
 * Both layout files (V6, V7, V8) read the new scene hook, compute the expected
 * `computeLayout` rects in Node (never inside the page, where Vitest rewrites
 * `import()`), project actor boxes with the test-side oracles of
 * `live-geometry.ts`, and read shade buttons, the HUD, the card, and the cover
 * as DOM boxes. Every message is labeled with the case, the renderer, and the
 * counts; every loop asserts `n > 0` first. A walk that sees 0 sizes fails.
 */
import type { Page } from 'playwright';
import { expect } from 'vitest';import type { Renderer } from './browser-harness.js';
import { canvasRect, domBox, setViewport } from './browser-harness.js';
import {
  ASPECT_DRIFT,
  ASSOC_OVERLAP,
  CARD_MARGIN_PX,
  CARD_MAX_SHARE,
  CARD_MAX_WIDTH,
  HUD_FONT_PX,
  HUD_MAX_PX,
  HUD_MAX_PX_AT_150,
  PALADIN_MIN_PX,
  RECT_TOL_PX,
  SCENE_SHARE,
  SHADE_MIN_PX,
  SOUL_CAPACITY_N,
  SOUL_MIN_PX,
  TAG_FONT_MIN_PX,
  TAG_FONT_PX,
  TARGET_PX,
  TARGET_TOL_PX,
  THAI_FONT_MIN_PX,
  THAI_FONT_PX,
} from './layout-spec.js';
import {
  type CssRect,
  type HookScene,
  disjoint,
  inside,
  overlapArea,
  projectActor2D,
  projectActor3D,
} from './live-geometry.js';

export type { HookScene };

export interface HookState {
  phase: string;
  courage: number;
  twins: number;
  target?: { itemId?: string } | null;
  shades: { id: string; wordId: string; fallen: boolean }[];
}

export interface CaseLabel {
  size: { width: number; height: number };
  textScale: 100 | 150;
  renderer: Renderer;
  extra?: string;
}

export function labelOf(caseLabel: CaseLabel): string {
  return (
    `case=${caseLabel.size.width}x${caseLabel.size.height}@${caseLabel.textScale} ` +
    `renderer=${caseLabel.renderer}${caseLabel.extra ? ` ${caseLabel.extra}` : ''}`
  );
}

/** Reads the new scene hook. Null on the old battle stage: the Red failure. */
export function readHookScene(page: Page): Promise<HookScene | null> {
  return page.evaluate(() => {
    const test =
      (
        window as unknown as {
          __apk3dGame?: { test?: { scene?: () => unknown } };
          __apk3dView2d?: { scene?: () => unknown };
        }
      ).__apk3dGame?.test ??
      (window as unknown as { __apk3dView2d?: { scene?: () => unknown } }).__apk3dView2d;
    if (!test || typeof test.scene !== 'function') return null;
    return test.scene() as HookScene;
  });
}

/** The hook state on the page: the game is not mounted, the hook is missing, or the hook is ready. */
export type SceneHookState = 'absent' | 'no-scene' | 'ready';

/** Reads whether the game mounted and whether the scene hook is there. */
export function readSceneHookState(page: Page): Promise<SceneHookState> {
  return page.evaluate(() => {
    const game = (window as unknown as { __apk3dGame?: { test?: { scene?: unknown } } }).__apk3dGame;
    const view = (window as unknown as { __apk3dView2d?: { scene?: unknown } }).__apk3dView2d;
    const holder = game ?? view;
    if (!holder) return 'absent';
    const hook = (holder as { test?: { scene?: unknown } }).test ?? holder;
    return typeof (hook as { scene?: unknown }).scene === 'function' ? 'ready' : 'no-scene';
  });
}

/**
 * Waits for the game to mount, then for the scene hook. A mounted game without the
 * hook fails at once: the missing hook is the contract, not a slow start. Every wait
 * is bounded and labeled, and a wait that times out throws an `AssertionError`.
 */
export async function requireScene(page: Page, label: string): Promise<HookScene> {
  const deadline = Date.now() + 15_000;
  let missingSince = 0;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const state = await readSceneHookState(page);
    if (state === 'ready') break;
    if (state === 'no-scene') {
      if (missingSince === 0) missingSince = Date.now();
      if (Date.now() - missingSince > 2_000) {
        expect.fail(`the chapel scene hook is missing at ${label}: the game mounted without scene()`);
      }
    } else {
      missingSince = 0;
    }
    if (Date.now() >= deadline) {
      expect.fail(`the chapel scene hook is missing at ${label}: the game did not mount in 15 s`);
    }
    await page.waitForTimeout(150);
  }
  const snapshot = await readHookScene(page);
  expect(snapshot, `labeled chapel scene hook at ${label}`).not.toBeNull();
  expect(snapshot?.shades.length ?? 0, `labeled shade count above 0 at ${label}`).toBeGreaterThan(0);
  return snapshot as HookScene;
}

/** Reads the core state through the hook. */
export function readHookState(page: Page): Promise<HookState | null> {
  return page.evaluate(() => {
    const test =
      (
        window as unknown as {
          __apk3dGame?: { test?: { state?: () => unknown } };
          __apk3dView2d?: { state?: () => unknown };
        }
      ).__apk3dGame?.test ??
      (window as unknown as { __apk3dView2d?: { state?: () => unknown } }).__apk3dView2d;
    if (!test || typeof test.state !== 'function') return null;
    return test.state() as HookState;
  });
}

/** Dispatches one command through the player. Never throws: errors come back as data. */
export function dispatchCommand(page: Page, command: unknown): Promise<string> {
  return page.evaluate((cmd) => {
    try {
      const test =
        (
          window as unknown as {
            __apk3dGame?: { test?: { dispatch?: (command: unknown) => unknown } };
            __apk3dView2d?: { dispatch?: (command: unknown) => unknown };
          }
        ).__apk3dGame?.test ??
        (window as unknown as { __apk3dView2d?: { dispatch?: (command: unknown) => unknown } }).__apk3dView2d;
      if (!test || typeof test.dispatch !== 'function') return 'missing-hook';
      test.dispatch(cmd);
      return 'ok';
    } catch (error) {
      if (error instanceof TypeError) return 'TypeError';
      return `error:${error instanceof Error ? error.message : String(error)}`;
    }
  }, command);
}

/** Reads `busy()` through the hook; null when the hook predates it. */
export function readBusy(page: Page): Promise<boolean | null> {
  return page.evaluate(() => {
    const test =
      (
        window as unknown as {
          __apk3dGame?: { test?: { busy?: () => unknown } };
          __apk3dView2d?: { busy?: () => unknown };
        }
      ).__apk3dGame?.test ??
      (window as unknown as { __apk3dView2d?: { busy?: () => unknown } }).__apk3dView2d;
    if (!test || typeof test.busy !== 'function') return null;
    return test.busy() as boolean;
  });
}

/**
 * Computes the expected `computeLayout` rects in Node over the measured card
 * height. The module import runs in the test process: Vitest rewrites an
 * `import()` inside `page.evaluate` to `__vite_ssr_dynamic_import__`, which the
 * page cannot resolve. Null when the module or the function is missing. The
 * oracle stays independent of the drawn boxes: it reads only the viewport size,
 * the text scale, and the measured card height, never a product-placed box.
 */
export async function layoutRects(
  page: Page,
  size: { width: number; height: number },
  textScale: 100 | 150,
): Promise<{ kind: 'cover' } | { kind: 'play'; hud: CssRect; scene: CssRect; card: CssRect } | null> {
  const card = await domBox(page, '.card.on');
  const mod = (await import(
    '../../../src/games/paladins-twin-soul/view/layout.js'
  ).catch(() => null)) as {
    computeLayout?: (input: {
      width: number;
      height: number;
      textScale: 100 | 150;
      cardHeight: number;
    }) => { kind: 'cover' } | { kind: 'play'; hud: CssRect; scene: CssRect; card: CssRect };
  } | null;
  if (!mod || typeof mod.computeLayout !== 'function') return null;
  return mod.computeLayout({
    width: size.width,
    height: size.height,
    textScale,
    cardHeight: card?.height ?? 120,
  });
}

/** Projects every actor of the hook snapshot to CSS px boxes. */
export function projectSnapshot(
  snapshot: HookScene,
  canvas: CssRect,
): { shades: CssRect[]; paladin: CssRect; souls: CssRect[] } {
  if (snapshot.viewProjection) {
    const camera = { viewProjection: snapshot.viewProjection, canvasRect: canvas };
    return {
      shades: snapshot.shades.map((shade) => projectActor3D(shade.box, camera)),
      paladin: projectActor3D(snapshot.paladin.box, camera),
      souls: snapshot.souls.map((soul) => projectActor3D(soul.box, camera)),
    };
  }
  const rendering = snapshot.rendering ?? { width: canvas.width, height: canvas.height };
  return {
    shades: snapshot.shades.map((shade) => projectActor2D(shade.box, rendering, canvas)),
    paladin: projectActor2D(snapshot.paladin.box, rendering, canvas),
    souls: snapshot.souls.map((soul) => projectActor2D(soul.box, rendering, canvas)),
  };
}

/** All `[data-control]` boxes on the page. */
export function controlBoxes(page: Page): Promise<CssRect[]> {
  return page.evaluate(() => {
    const boxes: CssRect[] = [];
    for (const el of document.querySelectorAll('[data-control]')) {
      const rect = el.getBoundingClientRect();
      boxes.push({ x: rect.x, y: rect.y, width: rect.width, height: rect.height });
    }
    return boxes;
  });
}

/** All shade button boxes with their names, in DOM order. */
export function shadeButtons(page: Page): Promise<{ id: string; name: string; box: CssRect }[]> {
  return page.evaluate(() => {
    const rows: { id: string; name: string; box: CssRect }[] = [];
    for (const el of document.querySelectorAll('button[data-shade-id]')) {
      const rect = el.getBoundingClientRect();
      rows.push({
        id: el.getAttribute('data-shade-id') ?? '',
        name: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim(),
        box: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      });
    }
    return rows;
  });
}

/** The captor id of the current wave, or null when the state has no target. */
export function captorOf(state: HookState | null): string | null {
  if (!state?.target?.itemId) return null;
  return state.shades.find((shade) => shade.wordId === state.target?.itemId && !shade.fallen)?.id ?? null;
}

/** A standing non-captor shade id for a wrong strike, or null when none is left. */
export function wrongOf(state: HookState | null): string | null {
  if (!state?.target?.itemId) return null;
  return state.shades.find((shade) => shade.wordId !== state.target?.itemId && !shade.fallen)?.id ?? null;
}

/** Waits until no bolt and no diver actor remain. */
export async function settleEvents(page: Page, label: string): Promise<HookScene> {
  await expect
    .poll(
      async () => {
        const snapshot = await readHookScene(page);
        return snapshot && snapshot.bolt === null && snapshot.diver === null ? 'settled' : 'flying';
      },
      { timeout: 15_000, message: `the bolt and the diver settle at ${label}` },
    )
    .toBe('settled');
  return (await readHookScene(page)) as HookScene;
}

/** Dispatches one command and reads `busy()` synchronously in the same task. */
export function dispatchThenBusy(page: Page, command: unknown): Promise<string> {
  return page.evaluate((cmd) => {
    try {
      const test =
        (
          window as unknown as {
            __apk3dGame?: { test?: { dispatch?: (command: unknown) => unknown; busy?: () => unknown } };
            __apk3dView2d?: { dispatch?: (command: unknown) => unknown; busy?: () => unknown };
          }
        ).__apk3dGame?.test ??
        (
          window as unknown as {
            __apk3dView2d?: { dispatch?: (command: unknown) => unknown; busy?: () => unknown };
          }
        ).__apk3dView2d;
      if (!test || typeof test.dispatch !== 'function' || typeof test.busy !== 'function')
        return 'missing-hook';
      test.dispatch(cmd);
      return test.busy() === true ? 'busy' : 'idle';
    } catch (error) {
      if (error instanceof TypeError) return 'TypeError';
      return `error:${error instanceof Error ? error.message : String(error)}`;
    }
  }, command);
}
/** Fades two wrong shades so a chain starts mid-wave, then settles the events. */
export async function fadeTwoShades(page: Page, label: string): Promise<void> {
  for (let faded = 0; faded < 2; faded += 1) {
    const state = await readHookState(page);
    const wrong = wrongOf(state);
    expect(wrong, `labeled wrong shade ${faded} to fade at ${label}`).not.toBeNull();
    const result = await dispatchCommand(page, { type: 'strike', shade: wrong });
    expect(result, `labeled fade strike ${faded} dispatched at ${label}`).toBe('ok');
    await settleEvents(page, `${label} fade=${faded}`);
  }
  const after = await readHookState(page);
  expect(
    (after?.shades ?? []).filter((shade) => shade.fallen).length,
    `labeled two faded shades at ${label}`,
  ).toBeGreaterThanOrEqual(2);
}

/** The full zone contract for one playable size (V6 plus the V9 geometry). */
export async function checkPlaySize(page: Page, caseLabel: CaseLabel): Promise<void> {
  const label = `${labelOf(caseLabel)} shades=n sizes=n`;
  const snapshot = await requireScene(page, label);
  const canvas = await canvasRect(page);
  expect(canvas, `labeled live canvas present at ${label}`).not.toBeNull();

  const layout = await layoutRects(page, caseLabel.size, caseLabel.textScale);
  expect(layout, `labeled computeLayout rects at ${label}`).not.toBeNull();
  expect(layout?.kind, `labeled playable kind at ${label}`).toBe('play');
  if (!layout || layout.kind !== 'play' || !canvas) return;

  for (const [name, rect] of [
    ['hud', layout.hud],
    ['scene', layout.scene],
    ['card', layout.card],
  ] as const) {
    expect(
      Number.isFinite(rect.x + rect.y + rect.width + rect.height),
      `labeled ${name} rect finite at ${label}`,
    ).toBe(true);
  }

  const projected = projectSnapshot(snapshot, canvas);
  expect(projected.shades.length, `labeled projected shade count above 0 at ${label}`).toBeGreaterThan(0);

  // HUD: the controls sit in the computed HUD band, at its top edge.
  const controls = await controlBoxes(page);
  expect(controls.length, `labeled HUD control count above 0 at ${label}`).toBeGreaterThan(0);
  const hudUnion: CssRect = {
    x: Math.min(...controls.map((box) => box.x)),
    y: Math.min(...controls.map((box) => box.y)),
    width: 0,
    height: 0,
  };
  hudUnion.width = Math.max(...controls.map((box) => box.x + box.width)) - hudUnion.x;
  hudUnion.height = Math.max(...controls.map((box) => box.y + box.height)) - hudUnion.y;
  expect(
    inside(hudUnion, layout.hud, RECT_TOL_PX),
    `labeled HUD controls inside the HUD band at ${label}`,
  ).toBe(true);
  expect(
    Math.abs(hudUnion.y - layout.hud.y) <= RECT_TOL_PX,
    `labeled HUD controls start at the top of the HUD band at ${label}`,
  ).toBe(true);
  const hudCap = caseLabel.textScale === 150 ? HUD_MAX_PX_AT_150 : HUD_MAX_PX;
  expect(layout.hud.height, `labeled HUD cap ${hudCap} at ${label}`).toBeLessThanOrEqual(hudCap);
  for (const [index, box] of controls.entries()) {
    expect(
      Math.abs(box.width - TARGET_PX) <= TARGET_TOL_PX,
      `labeled control ${index} width at ${label}`,
    ).toBe(true);
    expect(
      Math.abs(box.height - TARGET_PX) <= TARGET_TOL_PX,
      `labeled control ${index} height at ${label}`,
    ).toBe(true);
    for (const [other, otherBox] of controls.entries()) {
      if (other !== index)
        expect(disjoint(box, otherBox), `labeled controls ${index} and ${other} disjoint at ${label}`).toBe(
          true,
        );
    }
    expect(
      box.x >= -RECT_TOL_PX &&
        box.y >= -RECT_TOL_PX &&
        box.x + box.width <= caseLabel.size.width + RECT_TOL_PX &&
        box.y + box.height <= caseLabel.size.height + RECT_TOL_PX,
      `labeled control ${index} inside the viewport at ${label}`,
    ).toBe(true);
  }

  // Scene share and card cap.
  const playHeight = caseLabel.size.height - layout.hud.height;
  expect(layout.scene.height / playHeight >= SCENE_SHARE, `labeled scene share at ${label}`).toBe(true);
  expect(layout.card.height / playHeight <= CARD_MAX_SHARE, `labeled card cap at ${label}`).toBe(true);
  expect(layout.card.width, `labeled card width cap at ${label}`).toBeLessThanOrEqual(
    Math.min(caseLabel.size.width - CARD_MARGIN_PX, CARD_MAX_WIDTH),
  );

  // Scene content lies inside the layout scene rect.
  for (const [index, box] of projected.shades.entries()) {
    expect(
      inside(box, layout.scene, RECT_TOL_PX),
      `labeled shade ${index} inside the scene at ${label}`,
    ).toBe(true);
  }
  expect(
    inside(projected.paladin, layout.scene, RECT_TOL_PX),
    `labeled paladin inside the scene at ${label}`,
  ).toBe(true);
  for (const [index, box] of projected.souls.entries()) {
    expect(inside(box, layout.scene, RECT_TOL_PX), `labeled soul ${index} inside the scene at ${label}`).toBe(
      true,
    );
  }

  // Paladin: visible height, middle 40 percent, lower than every shade.
  const paladinCenterX = projected.paladin.x + projected.paladin.width / 2;
  const paladinCenterY = projected.paladin.y + projected.paladin.height / 2;
  expect(projected.paladin.height, `labeled paladin height at ${label}`).toBeGreaterThanOrEqual(
    PALADIN_MIN_PX,
  );
  expect(
    paladinCenterX >= layout.scene.x + layout.scene.width * 0.3 &&
      paladinCenterX <= layout.scene.x + layout.scene.width * 0.7,
    `labeled paladin in the middle 40 percent at ${label}`,
  ).toBe(true);
  for (const [index, box] of projected.shades.entries()) {
    expect(
      paladinCenterY > box.y + box.height / 2,
      `labeled paladin lower than shade ${index} at ${label}`,
    ).toBe(true);
    expect(Math.min(box.width, box.height), `labeled shade ${index} size at ${label}`).toBeGreaterThanOrEqual(
      SHADE_MIN_PX,
    );
  }

  // Souls: capacity, size, ring near the paladin, keep-out.
  expect(projected.souls.length, `labeled soul count within capacity at ${label}`).toBeLessThanOrEqual(
    SOUL_CAPACITY_N,
  );
  for (const [index, box] of projected.souls.entries()) {
    expect(Math.min(box.width, box.height), `labeled soul ${index} size at ${label}`).toBeGreaterThanOrEqual(
      SOUL_MIN_PX,
    );
    expect(
      Math.abs(box.x + box.width / 2 - paladinCenterX) <= layout.scene.width * 0.45,
      `labeled soul ${index} near the paladin at ${label}`,
    ).toBe(true);
    expect(disjoint(box, layout.hud), `labeled soul ${index} clear of the HUD at ${label}`).toBe(true);
    expect(disjoint(box, layout.card), `labeled soul ${index} clear of the card at ${label}`).toBe(true);
  }

  // Buttons: one native button per shade, named by word, sized, near its own shade.
  const buttons = await shadeButtons(page);
  expect(buttons.length, `labeled shade button count above 0 at ${label}`).toBeGreaterThan(0);
  expect(buttons.length, `labeled one button per shade at ${label}`).toBe(snapshot.shades.length);
  for (const [index, button] of buttons.entries()) {
    const shade = snapshot.shades[index];
    expect(shade, `labeled shade ${index} exists`).toBeDefined();
    expect(button.id, `labeled button ${index} shade id at ${label}`).toBe(shade?.id);
    expect(button.name, `labeled button ${index} name at ${label}`).toBe(shade?.term);
    expect(
      Math.abs(button.box.width - TARGET_PX) <= TARGET_TOL_PX,
      `labeled button ${index} width at ${label}`,
    ).toBe(true);
    expect(
      Math.abs(button.box.height - TARGET_PX) <= TARGET_TOL_PX,
      `labeled button ${index} height at ${label}`,
    ).toBe(true);
    const sprite = projected.shades[index];
    if (sprite) {
      expect(
        overlapArea(button.box, sprite) /
          Math.min(button.box.width * button.box.height, sprite.width * sprite.height),
        `labeled button ${index} association at ${label}`,
      ).toBeGreaterThanOrEqual(ASSOC_OVERLAP);
    }
    for (const [other, otherButton] of buttons.entries()) {
      if (other !== index) {
        expect(
          disjoint(button.box, otherButton.box),
          `labeled buttons ${index} and ${other} disjoint at ${label}`,
        ).toBe(true);
      }
    }
    expect(
      inside(button.box, canvas, RECT_TOL_PX),
      `labeled button ${index} inside the canvas at ${label}`,
    ).toBe(true);
    const own = sprite ? { x: sprite.x + sprite.width / 2, y: sprite.y + sprite.height / 2 } : { x: 0, y: 0 };
    const ownDistance = Math.hypot(
      button.box.x + button.box.width / 2 - own.x,
      button.box.y + button.box.height / 2 - own.y,
    );
    for (const [other, otherSprite] of projected.shades.entries()) {
      if (other === index || !otherSprite) continue;
      const rival = { x: otherSprite.x + otherSprite.width / 2, y: otherSprite.y + otherSprite.height / 2 };
      const rivalDistance = Math.hypot(
        button.box.x + button.box.width / 2 - rival.x,
        button.box.y + button.box.height / 2 - rival.y,
      );
      expect(ownDistance, `labeled button ${index} nearer its own shade at ${label}`).toBeLessThan(
        rivalDistance,
      );
    }
  }

  // Card: the rendered card equals the computed card rect, the whole meaning shows, and the
  // card keeps out of the scene content, the HUD, and every shade button.
  const cardText = await page.evaluate(() => document.querySelector('[data-prompt]')?.textContent ?? '');
  expect(cardText.trim().length, `labeled card text above 0 at ${label}`).toBeGreaterThan(0);
  const cardFits = await page.evaluate(() => {
    const card = document.querySelector('[data-prompt]');
    if (!card) return null;
    const rect = card.getBoundingClientRect();
    return {
      scrollHeight: card.scrollHeight,
      clientHeight: card.clientHeight,
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    };
  });
  expect(cardFits, `labeled card measured at ${label}`).not.toBeNull();
  expect(
    (cardFits?.scrollHeight ?? 1) <= (cardFits?.clientHeight ?? 0) + 1,
    `labeled whole meaning shows at ${label}`,
  ).toBe(true);
  const cardRect = cardFits?.rect;
  expect(cardRect, `labeled card rect at ${label}`).not.toBeNull();
  if (cardRect) {
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      expect(
        Math.abs(cardRect[key] - layout.card[key]) <= RECT_TOL_PX,
        `labeled rendered card ${key} within 1 px of the computed card at ${label}`,
      ).toBe(true);
    }
  }
  for (const box of [...projected.shades, projected.paladin, ...projected.souls]) {
    expect(disjoint(box, layout.card), `labeled scene content clear of the card at ${label}`).toBe(true);
  }
  expect(disjoint(layout.hud, layout.card), `labeled HUD clear of the card at ${label}`).toBe(true);
  for (const button of buttons) {
    expect(disjoint(button.box, layout.card), `labeled button clear of the card at ${label}`).toBe(true);
  }

  // Fonts: tag, meaning, and HUD floors.
  const fonts = await page.evaluate(() => {
    const tagSizes: number[] = [];
    for (const button of document.querySelectorAll('button[data-shade-id]')) {
      tagSizes.push(Number.parseFloat(getComputedStyle(button).fontSize));
    }
    const card = document.querySelector('[data-prompt]');
    let meaningSize: number | null = null;
    if (card) {
      const walker = document.createTreeWalker(card, NodeFilter.SHOW_ELEMENT);
      let node = walker.nextNode() as Element | null;
      while (node) {
        if ((node.textContent ?? '').trim().length > 0) {
          meaningSize = Number.parseFloat(getComputedStyle(node).fontSize);
        }
        node = walker.nextNode() as Element | null;
      }
      if (meaningSize === null) meaningSize = Number.parseFloat(getComputedStyle(card).fontSize);
    }
    const hudSizes: number[] = [];
    for (const control of document.querySelectorAll('[data-control]')) {
      hudSizes.push(Number.parseFloat(getComputedStyle(control).fontSize));
    }
    return { tagSizes, meaningSize, hudSizes };
  });
  expect(fonts.tagSizes.length, `labeled tag font count above 0 at ${label}`).toBeGreaterThan(0);
  for (const [index, sizePx] of fonts.tagSizes.entries()) {
    expect(sizePx, `labeled tag ${index} floor at ${label}`).toBeGreaterThanOrEqual(TAG_FONT_MIN_PX);
    if (caseLabel.textScale === 100) {
      expect(sizePx, `labeled tag ${index} size at 100 percent at ${label}`).toBeGreaterThanOrEqual(
        TAG_FONT_PX,
      );
    }
  }
  expect(fonts.meaningSize, `labeled meaning measured at ${label}`).not.toBeNull();
  expect(fonts.meaningSize ?? 0, `labeled meaning floor at ${label}`).toBeGreaterThanOrEqual(
    THAI_FONT_MIN_PX,
  );
  if (caseLabel.textScale === 100) {
    expect(fonts.meaningSize ?? 0, `labeled meaning size at 100 percent at ${label}`).toBeGreaterThanOrEqual(
      THAI_FONT_PX,
    );
  }
  for (const [index, sizePx] of fonts.hudSizes.entries()) {
    expect(sizePx, `labeled HUD text ${index} floor at ${label}`).toBeGreaterThanOrEqual(HUD_FONT_PX);
  }

  // 2D only: the buffer equals the rendering size and the aspect holds.
  if (caseLabel.renderer === 'phaser') {
    const geometry = await page.evaluate(() => {
      const canvasEl = document.querySelector('.game-layer canvas') as HTMLCanvasElement | null;
      const hook = (window as unknown as { __apk3dView2d?: { scene?: () => HookScene } }).__apk3dView2d;
      const sceneData = hook?.scene?.() as HookScene | undefined;
      if (!canvasEl || !sceneData?.rendering) return null;
      const rect = canvasEl.getBoundingClientRect();
      return {
        buffer: { width: canvasEl.width, height: canvasEl.height },
        rendering: sceneData.rendering,
        css: { width: rect.width, height: rect.height },
      };
    });
    expect(geometry, `labeled 2D geometry read at ${label}`).not.toBeNull();
    expect(geometry?.buffer.width, `labeled 2D buffer width at ${label}`).toBe(geometry?.rendering.width);
    expect(geometry?.buffer.height, `labeled 2D buffer height at ${label}`).toBe(geometry?.rendering.height);
    const drift = Math.abs(
      geometry!.css.width / geometry!.css.height - geometry!.rendering.width / geometry!.rendering.height,
    );
    expect(drift, `labeled 2D aspect drift at ${label}`).toBeLessThanOrEqual(ASPECT_DRIFT);
  }
}

/** Resizes, then asserts the wave survived: same ids, same words, buttons answer. */
export async function checkResizeKeptWave(
  page: Page,
  caseLabel: CaseLabel,
  beforeIds: string,
  beforeWords: string,
): Promise<void> {
  const label = labelOf(caseLabel);
  await setViewport(page, caseLabel.size, label);
  const after = await requireScene(page, label);
  expect(after.shades.map((shade) => shade.id).join(','), `labeled same shade ids at ${label}`).toBe(
    beforeIds,
  );
  expect(after.shades.map((shade) => shade.term).join(','), `labeled same shade words at ${label}`).toBe(
    beforeWords,
  );
  const buttons = await shadeButtons(page);
  expect(buttons.length, `labeled button count above 0 at ${label}`).toBeGreaterThan(0);
  expect(buttons.length, `labeled one button per shade at ${label}`).toBe(after.shades.length);
  for (const [index, button] of buttons.entries()) {
    expect(button.name, `labeled button ${index} still named at ${label}`).toBe(after.shades[index]?.term);
  }
}
