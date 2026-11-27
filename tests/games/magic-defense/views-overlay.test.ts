/**
 * Review A at 0f3df319, blocker A-R3-1: the new 2D DOM game controls cover the host story
 * reader and stay interactive while the game is paused, failing first.
 *
 * (1) The controls layer must stack below host overlays, pinned against the reader's own
 * z-index (host.css `.reader.over-game`), not a copied number. (2) While the game is paused
 * or the reader is open the controls must go non-interactive with `disabled` or `inert`, so
 * both pointer and keyboard input stop (CSS `pointer-events` alone leaves keyboard access).
 * (3) Closing the reader / resume must restore them (open-then-close sequence). The host
 * pauses the game under the reader (`openStory` pauses, reader close resumes); the game must
 * wire that state to its controls instead of removing them only on shutdown.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGameConfig } from '../../../src/games/magic-defense/view2d/game.js';
import type { Game2DContext } from '../../../src/apk3d/factory/index.js';
import type { RuntimeEdition } from '../../../src/apk3d/contracts/index.js';
import { STORY } from './helpers.js';

const ROOT = process.cwd();
const readSrc = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');

const game2d = readSrc('src/games/magic-defense/view2d/game.ts');
const gameCss = readSrc('src/games/magic-defense/view2d/magic-defense-2d.css');
const hostCss = readSrc('src/host/host.css');

/** A z-index parsed from a CSS rule, or 0 when the rule sets none (auto stacks by DOM order). */
function zIndexOf(css: string, selector: string, label: string): number {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rule = new RegExp(`${escaped}\\s*\\{[^}]*\\}`, 's').exec(css);
  expect(rule, `${label} exists`).not.toBeNull();
  const z = /z-index\s*:\s*(-?\d+)/.exec(rule![0]);
  return z ? Number.parseInt(z[1]!, 10) : 0;
}

describe('review A-R3-1: 2D controls stay below the story reader', () => {
  it('the controls layer stacks below the host reader layer', () => {
    const readerZ = zIndexOf(hostCss, '.reader.over-game', 'the host reader overlay rule');
    expect(readerZ, 'the reader names its own z-index (labeled px)').toBeGreaterThan(0);
    const controlsZ = zIndexOf(gameCss, '.md2d-controls', 'the 2D controls rule');
    expect(controlsZ, `controls z ${controlsZ} stays below reader z ${readerZ} (labeled px)`).toBeLessThan(
      readerZ,
    );
  });
});

describe('review A-R3-1: controls go non-interactive while paused or the reader is open', () => {
  // Assignments that actually stop keyboard input (a `disabled` or `inert` control cannot be
  // focused or activated; `pointer-events` alone cannot stop the keyboard).
  const suppressLines = game2d
    .split('\n')
    .filter((l) => /(\.disabled\s*=|setAttribute\(\s*['"](disabled|aria-disabled)['"]|\.inert\s*=)/.test(l));

  it('a controls-suppress path exists', () => {
    expect(suppressLines.length, 'suppress assignments exist (labeled count)').toBeGreaterThan(0);
  });

  it('suppression is tied to pause or the open reader', () => {
    expect(
      suppressLines.some((l) => /pause|resume|reader|Reader|paused|hidden|over-game/.test(l)),
      'a suppress assignment reads the paused or reader-open state',
    ).toBe(true);
  });

  it('closing the reader and resume restore the controls', () => {
    const restoreLines = game2d
      .split('\n')
      .filter((l) =>
        /(\.disabled\s*=|removeAttribute\(\s*['"]disabled['"]|classList\.(remove|toggle)|inert\s*=|aria-disabled)/.test(
          l,
        ),
      );
    expect(restoreLines.length, 'restore assignments exist (labeled count)').toBeGreaterThan(0);
    expect(
      restoreLines.some((l) => /resume|close|enable|restore|reader|Reader|paused|hidden|over-game/.test(l)),
      'a restore assignment runs on resume or reader close (open-then-close restores)',
    ).toBe(true);
  });
});

/**
 * Review C at b3b68e62, blocker F15: the factory pauses the whole Phaser game
 * (`game.pause()` emits the synchronous game-level `pause` event) before the queued scene
 * pause event can fire, so a pause without the reader leaves the 2D DOM controls active.
 * The view must subscribe to the game-level pause/resume events in addition to the scene
 * events, suppress on game pause, restore on resume, and remove both listeners on shutdown.
 */

type Listener = (...args: unknown[]) => void;

/** A minimal Phaser-style event emitter (on/once/off/emit). */
class FakeEvents {
  readonly onCalls: [string, Listener][] = [];
  readonly offCalls: [string, (Listener | undefined)?][] = [];
  private readonly handlers = new Map<string, Set<Listener>>();

  on = (event: string, fn: Listener): this => {
    this.add(event, fn);
    this.onCalls.push([event, fn]);
    return this;
  };

  once = (event: string, fn: Listener): this => {
    this.add(event, fn);
    this.onCalls.push([event, fn]);
    return this;
  };

  off = (event: string, fn?: Listener): this => {
    this.offCalls.push([event, fn]);
    const set = this.handlers.get(event);
    if (set) {
      if (fn) set.delete(fn);
      else set.clear();
    }
    return this;
  };

  emit(event: string, ...args: unknown[]): boolean {
    for (const fn of [...(this.handlers.get(event) ?? [])]) fn(...args);
    return true;
  }

  add(event: string, fn: Listener): void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(fn);
  }
}

interface FakeButton {
  tag: string;
  type: string;
  className: string;
  textContent: string;
  style: Record<string, string>;
  disabled: boolean;
  inert: boolean;
  classList: {
    add(...tokens: string[]): void;
    remove(...tokens: string[]): void;
    toggle(token: string, force?: boolean): boolean;
    contains(token: string): boolean;
  };
  setAttribute(key: string, value: string): void;
  getAttribute(key: string): string | null;
  addEventListener(type: string, fn: Listener): void;
  click(): void;
}

interface FakeParent {
  style: Record<string, string>;
  children: unknown[];
  append(child: unknown): void;
}

const NUMERIC_PROPS = new Set([
  'width',
  'height',
  'x',
  'y',
  'alpha',
  'scaleX',
  'scaleY',
  'depth',
  'originX',
  'originY',
  'rotation',
]);

/** A chainable stub: every call returns a stub, numeric reads return 0, never thenable. */
function chainStub(): any {
  const fn: any = (..._args: unknown[]) => proxy;
  const proxy = new Proxy(fn, {
    get: (_t, p) => {
      if (p === 'then') return undefined;
      if (typeof p === 'string' && NUMERIC_PROPS.has(p)) return 0;
      if (p === Symbol.toPrimitive) return () => 0;
      return chainStub();
    },
    apply: () => proxy,
  });
  return proxy;
}

function makeButton(glyph: string): FakeButton {
  const listeners = new Map<string, Listener[]>();
  const attrs = new Map<string, string>();
  const classes = new Set<string>();
  return {
    tag: 'button',
    type: '',
    className: '',
    textContent: glyph,
    style: {},
    disabled: false,
    inert: false,
    classList: {
      add: (...tokens: string[]): void => {
        for (const token of tokens) classes.add(token);
      },
      remove: (...tokens: string[]): void => {
        for (const token of tokens) classes.delete(token);
      },
      toggle: (token: string, force?: boolean): boolean => {
        const next = force ?? !classes.has(token);
        if (next) classes.add(token);
        else classes.delete(token);
        return next;
      },
      contains: (token: string): boolean => classes.has(token),
    },
    setAttribute: (k: string, v: string): void => {
      attrs.set(k, v);
    },
    getAttribute: (k: string): string | null => attrs.get(k) ?? null,
    addEventListener: (t: string, fn: Listener): void => {
      const list = listeners.get(t) ?? [];
      list.push(fn);
      listeners.set(t, list);
    },
    click: (): void => {
      for (const fn of listeners.get('click') ?? []) fn();
    },
  };
}

function makeParent(): FakeParent {
  return {
    style: {},
    children: [],
    append(child: unknown): void {
      this.children.push(child);
    },
  };
}

/** Mounts the real 2D `create` with a fake scene, game events, DOM, and reader state. */
function mount2d() {
  const createdButtons: FakeButton[] = [];
  const canvasParent = makeParent();
  const fakeGame = {
    canvas: { parentElement: canvasParent },
    events: new FakeEvents(),
  };
  const sceneEvents = new FakeEvents();
  const observed: unknown[][] = [];
  let disconnected = 0;
  const shutdownFns: Listener[] = [];
  const realDocument = (globalThis as Record<string, unknown>).document;
  const realWindow = (globalThis as Record<string, unknown>).window;
  const realGetComputedStyle = (globalThis as Record<string, unknown>).getComputedStyle;
  const realMutationObserver = (globalThis as Record<string, unknown>).MutationObserver;

  const fakeDocument = {
    createElement: (tag: string): unknown => {
      if (tag === 'button') {
        const button = makeButton('');
        createdButtons.push(button);
        return button;
      }
      if (tag === 'canvas') return { parentElement: canvasParent };
      const el = makeParent() as unknown as Record<string, unknown>;
      el.tag = tag;
      el.remove = (): void => undefined;
      return el;
    },
    body: makeParent(),
    querySelector: (_sel: string): null => null,
  };
  (globalThis as Record<string, unknown>).document = fakeDocument;
  (globalThis as Record<string, unknown>).window = {};
  (globalThis as Record<string, unknown>).getComputedStyle = () => ({ position: 'static' });
  (globalThis as Record<string, unknown>).MutationObserver = class {
    observe(...args: unknown[]): void {
      observed.push(args);
    }
    disconnect(): void {
      disconnected += 1;
    }
  };
  sceneEvents.once = ((event: string, fn: Listener): FakeEvents => {
    if (event === 'shutdown' || event === 'destroy') shutdownFns.push(fn);
    sceneEvents.add(event, fn);
    sceneEvents.onCalls.push([event, fn]);
    return sceneEvents;
  }) as FakeEvents['once'];
  const restoreGlobals = (): void => {
    if (realDocument === undefined) delete (globalThis as Record<string, unknown>).document;
    else (globalThis as Record<string, unknown>).document = realDocument;
    if (realWindow === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = realWindow;
    if (realGetComputedStyle === undefined) delete (globalThis as Record<string, unknown>).getComputedStyle;
    else (globalThis as Record<string, unknown>).getComputedStyle = realGetComputedStyle;
    if (realMutationObserver === undefined) delete (globalThis as Record<string, unknown>).MutationObserver;
    else (globalThis as Record<string, unknown>).MutationObserver = realMutationObserver;
  };

  const target: Record<string | symbol, unknown> = {
    scale: { width: 390, height: 844 },
    game: fakeGame,
    events: sceneEvents,
    sys: { game: fakeGame },
  };
  const fakeScene = new Proxy(target, {
    get: (t, p) => (p in t ? (t as Record<string | symbol, unknown>)[p] : chainStub()),
  });
  const fakeAudio = {
    play: (): void => undefined,
    music: (): void => undefined,
    defineSfx: (): void => undefined,
  };
  let muted = false;
  const ctx = {
    input: STORY,
    edition: { bindings: {}, pack: { files: {} } } as unknown as RuntimeEdition,
    options: { helper: false, hero: 'knight', looks: {} },
    seed: 7,
    audio: fakeAudio,
    host: {
      toggleMute: (): boolean => {
        muted = !muted;
        return muted;
      },
      openStory: (): void => undefined,
    },
  } as unknown as Game2DContext;
  const cfg = createGameConfig(ctx) as unknown as {
    scene: { create: (this: unknown) => void };
  };
  try {
    cfg.scene.create.call(fakeScene);
  } catch (error) {
    restoreGlobals();
    throw error;
  }
  const controlsEl = canvasParent.children.find(
    (c) => (c as { className?: string }).className === 'md2d-controls',
  ) as unknown as { inert: boolean; remove(): void } | undefined;
  return {
    buttons: createdButtons,
    controlsEl,
    gameEvents: fakeGame.events,
    sceneEvents,
    shutdown: (): void => {
      for (const fn of shutdownFns) fn();
    },
    restoreGlobals,
  };
}

function view2dSources(): string {
  const dir = join(ROOT, 'src/games/magic-defense/view2d');
  return readdirSync(dir)
    .filter((entry) => entry.endsWith('.ts'))
    .map((entry) => readSrc(join('src/games/magic-defense/view2d', entry)))
    .join('\n');
}

describe('review C F15: game-level pause suppresses the 2D controls', () => {
  it('the 2D view subscribes to game-level pause and resume, not only scene events', () => {
    const sources = view2dSources();
    expect(sources, 'the view subscribes to the game pause event').toMatch(
      /game\.events\s*\.\s*(on|once)\(\s*['"]pause['"]/,
    );
    expect(sources, 'the view subscribes to the game resume event').toMatch(
      /game\.events\s*\.\s*(on|once)\(\s*['"]resume['"]/,
    );
    expect(sources, 'the scene pause subscription stays').toMatch(
      /scene\.events\s*\.\s*(on|once)\(\s*['"]pause['"]/,
    );
  });

  it('game-level subscriptions are torn down on shutdown', () => {
    const sources = view2dSources();
    expect(sources, 'the view removes game-level listeners').toMatch(
      /game\.events\s*\.\s*(off|removeListener|removeAllListeners)/,
    );
  });

  it('game pause (not scene pause) disables the controls; resume restores them', () => {
    const mounted = mount2d();
    try {
      expect(mounted.buttons.length, 'three controls exist (labeled count)').toBeGreaterThanOrEqual(3);
      const [mute, storm, story] = mounted.buttons;
      expect(mute!.disabled, 'mute starts enabled').toBe(false);
      expect(storm!.disabled, 'storm starts disabled until its mana is ready').toBe(true);
      expect(story!.disabled, 'story starts enabled').toBe(false);
      // The factory pauses the game first; the queued scene event never fires while paused.
      mounted.gameEvents.emit('pause');
      for (const button of mounted.buttons) {
        expect(button.disabled, 'game pause disables every control').toBe(true);
      }
      expect(mounted.controlsEl?.inert, 'game pause makes the controls inert').toBe(true);
      expect(mute!.getAttribute('aria-disabled'), 'game pause marks mute aria-disabled').toBe('true');
      mounted.gameEvents.emit('resume');
      expect(mute!.disabled, 'resume restores mute').toBe(false);
      expect(story!.disabled, 'resume restores story').toBe(false);
      expect(mounted.controlsEl?.inert, 'resume clears inert').toBe(false);
      expect(storm!.disabled, 'resume keeps the unready storm disabled').toBe(true);
    } finally {
      mounted.restoreGlobals();
    }
  });

  it('scene pause still suppresses the controls (existing path kept)', () => {
    const mounted = mount2d();
    try {
      mounted.sceneEvents.emit('pause');
      for (const button of mounted.buttons) {
        expect(button.disabled, 'scene pause disables every control').toBe(true);
      }
      mounted.sceneEvents.emit('resume');
      expect(mounted.buttons[0]!.disabled, 'scene resume restores mute').toBe(false);
    } finally {
      mounted.restoreGlobals();
    }
  });

  it('shutdown disconnects the game-level listeners', () => {
    const mounted = mount2d();
    try {
      const offCalls = mounted.gameEvents.offCalls;
      mounted.shutdown();
      expect(
        offCalls.some(([event]) => event === 'pause'),
        'shutdown removes the game pause listener',
      ).toBe(true);
      expect(
        offCalls.some(([event]) => event === 'resume'),
        'shutdown removes the game resume listener',
      ).toBe(true);
    } finally {
      mounted.restoreGlobals();
    }
  });
});
