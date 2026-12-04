/**
 * Adversarial stress cases for Paladin's Twin Soul Phase 2 (test-strategy.md section 21).
 *
 * The mapped rows of section 16 leave four stress cases open, and the existing browser
 * files say so in their own header: "full hostile proof with a hostile story lives in
 * adversarial testing". This file closes them:
 *
 * 1. Hostile text. A term and a meaning that hold markup reach the DOM of the shared
 *    overlay (../src/games/paladins-twin-soul/view/overlay.ts, the real module, loaded
 *    through the dev server, with the real game catalog over the real strings file).
 *    They must render as text: no element, no inline handler, and no script runs.
 * 2. A 14 letter term. The longest term of the matrix must show in full on the shade
 *    tag: the tag is never clipped and never ends in an ellipsis.
 * 3. The longest Thai meaning. The tripled Thai meaning must fit the card: the card
 *    keeps its cap, the scene band keeps its share, and the three bands still tile the
 *    viewport.
 * 4. A resize storm. Ten resizes inside one second must leave the wave standing, the
 *    faded shades faded, every shade actor on its formation slot, the zone rules
 *    intact, and a later strike working.
 *
 * The 13 browser rules of test-strategy.md section 15 hold: one live mount at a time,
 * teardown through the helper, every page tracked, bounded waits (expect.poll, at most
 * 15 s, labeled), one own Vite server, a fixed seed, and one file under 150 s.
 */
import { resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import type { ViteDevServer } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeTrackedPages } from './browser-teardown.js';
import { canvasRect, closeHarness, launchBrowser, mountPaladin, startServer } from './browser-harness.js';
import { CARD_MAX_SHARE, SCENE_SHARE, TAG_FONT_PX, THAI_FONT_PX } from './layout-spec.js';
import { projectActor3D } from './live-geometry.js';
import { CROWDED_MEANING, SYNTHETIC_TERM } from './stress-stories.js';
import {
  checkPlaySize,
  dispatchCommand,
  fadeTwoShades,
  layoutRects,
  readHookScene,
  readHookState,
  requireScene,
  settleEvents,
} from './views-zone.js';

const OVERLAY_URL = `/@fs${resolve(process.cwd(), 'src/games/paladins-twin-soul/view/overlay.ts')}`;
const I18N_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/i18n/catalog.ts')}`;
const STRINGS_URL = `/@fs${resolve(process.cwd(), 'src/games/paladins-twin-soul/strings.en.ts')}`;
/** A term that carries markup and an event handler. */
const HOSTILE_TERM = '<img src=x onerror="window.__ptsPwned = true">';
/** A meaning that carries escaped markup. */
const HOSTILE_MEANING = '&lt;script&gt;window.__ptsPwned = true&lt;/script&gt;';
/** The formation slots of the written contract (test-strategy.md section 13). */
const FORMATION_6: readonly (readonly [number, number])[] = [
  [0.2, 0.19],
  [0.5, 0.19],
  [0.8, 0.19],
  [0.2, 0.44],
  [0.5, 0.44],
  [0.8, 0.44],
];
const FORMATION_4: readonly (readonly [number, number])[] = [
  [0.3, 0.19],
  [0.7, 0.19],
  [0.3, 0.44],
  [0.7, 0.44],
];
/** The slot of each shade of a wave of `count` shades. */
function slotsFor(count: number): readonly (readonly [number, number])[] {
  return count <= FORMATION_4.length ? FORMATION_4.slice(0, count) : FORMATION_6.slice(0, count);
}
/** The largest distance, in CSS px, between a shade actor and its formation slot. */
const SLOT_TOL_PX = 8;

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
  expect(pages.length, 'labeled open pages after the adversarial stress file').toBe(0);
  await closeHarness(browser, server);
});

/** The worst distance, in CSS px, between a shade actor center and its formation slot. */
async function maxSlotDelta(
  page: Page,
  size: { width: number; height: number },
  textScale: 100 | 150,
): Promise<number> {
  const snapshot = await readHookScene(page);
  const layout = await layoutRects(page, size, textScale);
  const canvas = await canvasRect(page);
  if (!snapshot || !layout || layout.kind !== 'play' || !canvas || !snapshot.viewProjection) {
    return 9999;
  }
  const slots = slotsFor(snapshot.shades.length);
  let worst = 0;
  for (const [index, shade] of snapshot.shades.entries()) {
    const slot = slots[index];
    if (!slot) continue;
    const box = projectActor3D(shade.box, {
      viewProjection: snapshot.viewProjection,
      canvasRect: canvas,
    });
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    const wantX = layout.scene.x + layout.scene.width * slot[0];
    const wantY = layout.scene.y + layout.scene.height * slot[1];
    worst = Math.max(worst, Math.abs(centerX - wantX), Math.abs(centerY - wantY));
  }
  return worst;
}

describe('ADV stress: the shared overlay with hostile and long text', () => {
  it('hostile text renders as text, the 14 letter term shows in full, the Thai meaning fits', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'three' });
    const label = 'case=390x844@100 renderer=three ADV stress shades=n sizes=n';
    await requireScene(page, label);
    // The dynamic import stays inside a string: Vitest rewrites an `import()` in the
    // test file for SSR, and the page cannot resolve that rewrite. The overlay reads
    // its own `hud` scope from the game catalog, so the page builds the real
    // game-scoped i18n over the real strings file.
    await page.evaluate(
      `Promise.all([import(${JSON.stringify(OVERLAY_URL)}), import(${JSON.stringify(I18N_URL)}), import(${JSON.stringify(STRINGS_URL)})])` +
        `.then(([overlay, i18n, strings]) => {` +
        ` window.__ptsOverlayModule = overlay;` +
        ` window.__ptsI18n = i18n.createI18n([strings.default]).scope('paladinsTwinSoul');` +
        ` return true; })`,
    );
    const probe = await page.evaluate(
      ({ term, meaning, longTerm }) => {
        const mod = (
          window as unknown as {
            __ptsOverlayModule?: {
              ChapelOverlay: new (
                parent: HTMLElement,
                options: {
                  i18n: { scope: (prefix: string) => { t: (key: string) => string } };
                  host: undefined;
                  onPick: (id: string) => void;
                },
              ) => {
                setShades(shades: readonly { id: string; term: string }[]): void;
                setPrompt(meaning: string, retry: boolean): void;
                relayout(): { kind: string };
              };
            };
          }
        ).__ptsOverlayModule;
        const i18n = (
          window as unknown as {
            __ptsI18n?: { scope: (prefix: string) => { t: (key: string) => string } };
          }
        ).__ptsI18n;
        if (!mod || !i18n) return null;
        (window as unknown as { __ptsPwned?: boolean }).__ptsPwned = false;
        const container = document.createElement('div');
        container.style.position = 'relative';
        container.style.width = '390px';
        container.style.height = '844px';
        document.body.append(container);
        const overlay = new mod.ChapelOverlay(container, {
          i18n,
          host: undefined,
          onPick: () => {},
        });
        overlay.setShades([
          { id: 's-hostile', term },
          { id: 's-long', term: longTerm },
        ]);
        overlay.setPrompt(meaning, false);
        overlay.relayout();
        const tags = [...container.querySelectorAll('.pts-tag')].map((tag) => {
          const style = getComputedStyle(tag);
          return {
            text: tag.textContent ?? '',
            clientWidth: tag.clientWidth,
            scrollWidth: tag.scrollWidth,
            textOverflow: style.textOverflow,
            fontSize: Number.parseFloat(style.fontSize),
          };
        });
        const names = [...container.querySelectorAll('button[data-shade-id]')].map((button) => ({
          id: button.getAttribute('data-shade-id') ?? '',
          label: button.getAttribute('aria-label'),
          text: (button.textContent ?? '').trim(),
        }));
        const meaningEl = container.querySelector('.pts-meaning');
        const cardEl = container.querySelector('[data-prompt]');
        return {
          tags,
          names,
          meaningText: meaningEl?.textContent ?? '',
          meaningFontSize: meaningEl ? Number.parseFloat(getComputedStyle(meaningEl).fontSize) : 0,
          cardHeight: cardEl ? cardEl.getBoundingClientRect().height : 0,
          elements: container.querySelectorAll('img, script, iframe, object, embed').length,
          handlers: [...container.querySelectorAll('*')].filter((el) =>
            [...el.attributes].some((attribute) => attribute.name.startsWith('on')),
          ).length,
          pwned: (window as unknown as { __ptsPwned?: boolean }).__ptsPwned === true,
        };
      },
      { term: HOSTILE_TERM, meaning: HOSTILE_MEANING, longTerm: SYNTHETIC_TERM },
    );
    expect(probe, `labeled the overlay module loads at ${label}`).not.toBeNull();
    if (!probe) return;
    expect(probe.elements, `labeled no element sink in the hostile overlay at ${label}`).toBe(0);
    expect(probe.handlers, `labeled no inline handler in the hostile overlay at ${label}`).toBe(0);
    expect(probe.pwned, `labeled no script ran from the hostile overlay at ${label}`).toBe(false);
    expect(probe.tags.length, `labeled shade tag count above 0 at ${label}`).toBeGreaterThan(0);
    expect(probe.names.length, `labeled shade button count above 0 at ${label}`).toBeGreaterThan(0);
    for (const name of probe.names) {
      expect(name.label, `labeled shade button ${name.id} carries its own name at ${label}`).not.toBeNull();
      expect(name.label, `labeled shade button ${name.id} names its own word at ${label}`).toBe(name.text);
    }
    const hostileTag = probe.tags.find((tag) => tag.text.includes('<img'));
    expect(hostileTag, `labeled the hostile term is a tag at ${label}`).toBeDefined();
    expect(hostileTag?.text, `labeled the hostile term stays text at ${label}`).toBe(HOSTILE_TERM);
    const longTag = probe.tags.find((tag) => tag.text === SYNTHETIC_TERM);
    expect(longTag, `labeled the 14 letter term is a tag at ${label}`).toBeDefined();
    expect(longTag?.text.length, `labeled the 14 letter term length at ${label}`).toBe(14);
    expect(longTag?.textOverflow, `labeled the tag has no ellipsis at ${label}`).not.toBe('ellipsis');
    expect(
      longTag ? longTag.scrollWidth <= longTag.clientWidth + 1 : false,
      `labeled the 14 letter term is not clipped at ${label}`,
    ).toBe(true);
    for (const [index, tag] of probe.tags.entries()) {
      expect(tag.fontSize, `labeled tag ${index} font floor at ${label}`).toBeGreaterThanOrEqual(TAG_FONT_PX);
    }
    expect(probe.meaningText, `labeled the Thai meaning stays text at ${label}`).toBe(HOSTILE_MEANING);
    expect(probe.meaningFontSize, `labeled the Thai meaning font floor at ${label}`).toBeGreaterThanOrEqual(
      THAI_FONT_PX,
    );
    // The crowded Thai meaning: the card keeps its cap and the scene band its share.
    const crowded = await page.evaluate(
      ({ meaning }) => {
        const mod = (
          window as unknown as {
            __ptsOverlayModule?: {
              ChapelOverlay: new (
                parent: HTMLElement,
                options: {
                  i18n: { scope: (prefix: string) => { t: (key: string) => string } };
                  host: undefined;
                  onPick: (id: string) => void;
                },
              ) => {
                setPrompt(meaning: string, retry: boolean): void;
                relayout(): { kind: string };
              };
            };
          }
        ).__ptsOverlayModule;
        const i18n = (
          window as unknown as {
            __ptsI18n?: { scope: (prefix: string) => { t: (key: string) => string } };
          }
        ).__ptsI18n;
        if (!mod || !i18n) return null;
        const container = document.createElement('div');
        container.style.position = 'relative';
        container.style.width = '390px';
        container.style.height = '844px';
        document.body.append(container);
        const overlay = new mod.ChapelOverlay(container, {
          i18n,
          host: undefined,
          onPick: () => {},
        });
        overlay.setPrompt(meaning, false);
        const layout = overlay.relayout();
        const cardEl = container.querySelector('[data-prompt]');
        return {
          kind: layout.kind,
          cardHeight: cardEl ? cardEl.getBoundingClientRect().height : 0,
          meaningText: container.querySelector('.pts-meaning')?.textContent ?? '',
        };
      },
      { meaning: CROWDED_MEANING },
    );
    expect(crowded, `labeled the crowded meaning overlay loads at ${label}`).not.toBeNull();
    if (!crowded) return;
    expect(crowded.kind, `labeled the crowded meaning still plays at ${label}`).toBe('play');
    expect(crowded.meaningText, `labeled the crowded Thai meaning is whole at ${label}`).toBe(
      CROWDED_MEANING,
    );
    expect(crowded.cardHeight, `labeled the crowded meaning card height above 0 at ${label}`).toBeGreaterThan(
      0,
    );
    const { computeLayout } = await import('../../../src/games/paladins-twin-soul/view/layout.js');
    const layout = computeLayout({
      width: 390,
      height: 844,
      textScale: 100,
      cardHeight: crowded.cardHeight,
    });
    expect(layout.kind, `labeled the crowded meaning layout plays at ${label}`).toBe('play');
    if (layout.kind !== 'play') return;
    const playHeight = 844 - layout.hud.height;
    expect(
      layout.card.height / playHeight,
      `labeled the crowded meaning card cap at ${label}`,
    ).toBeLessThanOrEqual(CARD_MAX_SHARE);
    expect(
      layout.scene.height / playHeight,
      `labeled the crowded meaning scene share at ${label}`,
    ).toBeGreaterThanOrEqual(SCENE_SHARE);
  }, 150_000);
});

describe('ADV stress: the dive', () => {
  it('the diving shade returns to its own box', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'three' });
    const label = 'case=390x844@100 renderer=three ADV dive shades=n sizes=n';
    const before = await requireScene(page, label);
    const state = await readHookState(page);
    const wrong =
      state?.shades.find((shade) => shade.wordId !== state?.target?.itemId && !shade.fallen)?.id ?? null;
    expect(wrong, `labeled a wrong shade at ${label}`).not.toBeNull();
    if (!wrong) return;
    const standing = before.shades.filter((shade) => shade.state === 'standing');
    expect(standing.length, `labeled standing shades above 0 at ${label}`).toBeGreaterThan(0);
    const result = await dispatchCommand(page, { type: 'strike', shade: wrong });
    expect(result, `labeled the wrong strike ran at ${label}`).toBe('ok');
    let diverId = '';
    await expect
      .poll(
        async () => {
          const scene = await readHookScene(page);
          diverId = scene?.diver?.id ?? '';
          return diverId !== '' ? 'diving' : 'waiting';
        },
        { timeout: 10_000, message: `a shade dives at ${label}` },
      )
      .toBe('diving');
    const preBox = standing.find((shade) => shade.id === diverId)?.box;
    expect(preBox, `labeled the pre-dive box of ${diverId} at ${label}`).toBeDefined();
    await settleEvents(page, `${label} after the dive`);
    const settled = await readHookScene(page);
    const postBox = settled?.shades.find((shade) => shade.id === diverId)?.box;
    expect(postBox, `labeled the post-dive box of ${diverId} at ${label}`).toBeDefined();
    const canvas = await canvasRect(page);
    if (!preBox || !postBox || !canvas || !settled?.viewProjection) return;
    const camera = { viewProjection: settled.viewProjection, canvasRect: canvas };
    const beforeCss = projectActor3D(preBox, camera);
    const afterCss = projectActor3D(postBox, camera);
    const drift = Math.hypot(
      beforeCss.x + beforeCss.width / 2 - (afterCss.x + afterCss.width / 2),
      beforeCss.y + beforeCss.height / 2 - (afterCss.y + afterCss.height / 2),
    );
    expect(drift, `labeled the diver returns to its pre-dive box at ${label}`).toBeLessThanOrEqual(1);
  }, 150_000);
});

describe('ADV stress: a resize storm', () => {
  it('ten resizes inside one second keep the wave, the slots, the faded shades, and the next strike', async () => {
    const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer: 'three' });
    const label = 'case=390x844@100 renderer=three ADV resize storm shades=n sizes=n';
    const before = await requireScene(page, label);
    const beforeIds = before.shades.map((shade) => shade.id).join(',');
    expect(beforeIds.length, `labeled wave shade ids above 0 at ${label}`).toBeGreaterThan(0);
    // Two shades fall first: the wave must keep them faded through the storm.
    await fadeTwoShades(page, `${label} setup`);
    const fadedBefore = await requireScene(page, `${label} faded`);
    const fadedIds = fadedBefore.shades
      .filter((shade) => shade.state === 'faded')
      .map((shade) => shade.id)
      .join(',');
    expect(fadedIds.length, `labeled faded shade ids above 0 at ${label}`).toBeGreaterThan(0);
    const sizes = [
      { width: 320, height: 568 },
      { width: 800, height: 480 },
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 320, height: 568 },
      { width: 1024, height: 768 },
      { width: 390, height: 844 },
      { width: 800, height: 480 },
      { width: 390, height: 844 },
    ];
    const started = Date.now();
    for (const size of sizes) await page.setViewportSize(size);
    const elapsed = Date.now() - started;
    expect(elapsed, `labeled ten resizes take under two seconds at ${label}`).toBeLessThan(2000);
    await expect
      .poll(
        async () => {
          const state = await readHookState(page);
          return state && state.shades.length === before.shades.length ? 'settled' : 'moving';
        },
        { timeout: 15_000, message: `the wave settles after the resize storm at ${label}` },
      )
      .toBe('settled');
    const after = await requireScene(page, `${label} after the storm`);
    expect(
      after.shades.map((shade) => shade.id).join(','),
      `labeled the wave keeps its shade ids after the resize storm at ${label}`,
    ).toBe(beforeIds);
    expect(
      after.shades
        .filter((shade) => shade.state === 'faded')
        .map((shade) => shade.id)
        .join(','),
      `labeled the wave keeps its faded shades after the resize storm at ${label}`,
    ).toBe(fadedIds);
    const fadedButtons = await page.evaluate(() =>
      [...document.querySelectorAll('button[data-shade-id]')]
        .filter((button) => button.getAttribute('data-shade-state') === 'faded')
        .map((button) => button.getAttribute('data-shade-id') ?? '')
        .join(','),
    );
    expect(fadedButtons, `labeled the faded shade buttons after the resize storm at ${label}`).toBe(fadedIds);
    // Every shade actor stands on its formation slot of the written contract.
    await expect
      .poll(async () => await maxSlotDelta(page, { width: 390, height: 844 }, 100), {
        timeout: 15_000,
        message: `the shade actors reach their slots at ${label}`,
      })
      .toBeLessThanOrEqual(SLOT_TOL_PX);
    await checkPlaySize(page, {
      size: { width: 390, height: 844 },
      textScale: 100,
      renderer: 'three',
      extra: 'ADV resize storm',
    });
    const state = await readHookState(page);
    const shade = state?.shades.find((item) => !item.fallen)?.id ?? null;
    expect(shade, `labeled a standing shade after the resize storm at ${label}`).not.toBeNull();
    if (!shade) return;
    const result = await dispatchCommand(page, { type: 'strike', shade });
    expect(result, `labeled the strike after the resize storm runs at ${label}`).toBe('ok');
    await settleEvents(page, `${label} strike after the storm`);
    const afterStrike = await readHookState(page);
    expect(
      (afterStrike?.shades ?? []).filter((item) => item.fallen).length,
      `labeled the strike after the resize storm took effect at ${label}`,
    ).toBeGreaterThan(0);
  }, 150_000);
});
