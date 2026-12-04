/**
 * Adversarial ADV-V1/ADV-V2 and UX browser F1-F3, failing first.
 *
 * ADV-V1: when the avatar-base assets are missing or fail, both renderers still start and show
 * a neutral silhouette fallback (no crash, no hang, no blank scene). The 3D mount rejects today
 * when the base GLB 404s; the 2D view crashes when the avatar sheets are missing.
 * ADV-V2/UX F1: keyboard input must not cast a spell while the 3D reader is open or the game is
 * paused. The 3D pause/resume hooks are no-ops and nothing suppresses the card.
 * UX F2: the 2D answers are 42 game px tall (about 34 CSS px after the FIT scale) canvas chips
 * with no keyboard access. The fix is native DOM answer buttons with names and a 44 CSS px
 * minimum at 390x844 and 844x390.
 * UX F3: a held Thai meaning must not break mid-word across four lines or cover its mage. The
 * fix wraps at Thai word boundaries (or sizes the label up front) and places labels clear of
 * the mage actor rectangles.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGameConfig } from '../../../src/games/magic-defense/view2d/game.js';
import type { Game2DContext } from '../../../src/apk3d/factory/index.js';
import type { RuntimeEdition } from '../../../src/apk3d/contracts/index.js';
import { playerBody } from '../../../src/apk3d/stage/avatar.js';
import type { ModelLoader } from '../../../src/apk3d/stage/loader.js';
import type { APKDiagnosticInput } from '../../../src/apk3d/contracts/index.js';
import { MagicHud } from '../../../src/games/magic-defense/view/hud.js';
import { Card } from '../../../src/apk3d/hud/widgets.js';
import type { Round } from '../../../src/games/magic-defense/core/index.js';
import { Card2D } from '../../../src/apk3d/view2d/index.js';
import type { CardOption } from '../../../src/apk3d/view2d/index.js';
import { GAME_LOADS } from '../../../src/apk3d/contracts/index.js';
import { loadStory, STORY, STORY_IDS } from './helpers.js';

const ROOT = process.cwd();
const readSrc = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');

const game3d = readSrc('src/games/magic-defense/view/game.ts');
const hud3d = readSrc('src/games/magic-defense/view/hud.ts');
const rail3d = readSrc('src/games/magic-defense/view/meaning-rail.ts');
const game2d = readSrc('src/games/magic-defense/view2d/game.ts');
const tagCss = readSrc('src/games/magic-defense/view/magic-defense.css');
const avatarSrc = readSrc('src/apk3d/stage/avatar.ts');
const card2dSrc = readSrc('src/apk3d/view2d/card2d.ts');

/** The source between the opening brace at `openAt` and its matching close. */
function braceBlock(src: string, openAt: number, label: string): string {
  const start = src.indexOf('{', openAt);
  expect(start, `${label} opens a block`).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') {
      depth -= 1;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error(`${label} never closes`);
}

/** The body of the first method or function that starts with `marker`. */
function fnBody(src: string, marker: string): string {
  const at = src.indexOf(marker);
  expect(at, `holds ${marker}`).toBeGreaterThanOrEqual(0);
  return braceBlock(src, at, marker);
}

/** Every TypeScript source of the 2D view. */
function view2dSources(): string {
  const dir = join(ROOT, 'src/games/magic-defense/view2d');
  return readdirSync(dir)
    .filter((entry) => entry.endsWith('.ts'))
    .map((entry) => readSrc(join('src/games/magic-defense/view2d', entry)))
    .join('\n');
}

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

function attrString(source: string, name: string): string | null {
  const m = new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i').exec(source);
  return m ? (m[1] as string) : null;
}

class FakeButton {
  readonly tag = 'button';
  textContent = '';
  className = '';
  dataset: Record<string, string> = {};
  disabled = false;
  style: Record<string, string> = {};
  bubblesTo: { onclick: ((e: { target: FakeButton }) => void) | null } | null = null;
  readonly classList = makeClassList();
  private readonly attrs = new Map<string, string>();
  private readonly listeners = new Map<string, Listener[]>();

  constructor(attrSource: string, text: string) {
    const dataChoice = attrString(attrSource, 'data-choice') ?? attrString(attrSource, 'data-opt');
    if (dataChoice !== null) this.dataset.choice = dataChoice;
    if (/(^|\s)disabled([\s=>]|$)/i.test(attrSource)) this.disabled = true;
    const classes = /class\s*=\s*"([^"]*)"/i.exec(attrSource);
    for (const token of (classes?.[1] ?? '').split(/\s+/).filter(Boolean)) this.classList.add(token);
    this.textContent = text.replace(/<[^>]*>/g, '');
    const label = attrString(attrSource, 'aria-label');
    if (label !== null) this.attrs.set('aria-label', label);
  }

  setAttribute(key: string, value: string): void {
    this.attrs.set(key, value);
  }

  getAttribute(key: string): string | null {
    return this.attrs.get(key) ?? null;
  }

  addEventListener(type: string, fn: Listener): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  click(): void {
    for (const fn of this.listeners.get('click') ?? []) fn();
    this.bubblesTo?.onclick?.({ target: this });
  }

  focus(): void {
    (globalThis as Record<string, unknown>).activeFakeElement = this;
  }

  closest(selector: string): FakeButton | null {
    if (selector === '[data-choice]' || selector === '[data-opt]') {
      return this.dataset.choice !== undefined ? this : null;
    }
    return null;
  }
}

function makeClassList(): {
  add(...tokens: string[]): void;
  remove(...tokens: string[]): void;
  toggle(token: string, force?: boolean): boolean;
  contains(token: string): boolean;
  picked(): boolean;
} {
  const classes = new Set<string>();
  return {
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
    picked: (): boolean => classes.has('picked'),
  };
}

class FakeElement {
  tagName: string;
  className = '';
  textContent = '';
  scrollTop = 0;
  style: Record<string, string | ((name: string, value: string) => void)> = {
    setProperty: (name: string, value: string): void => {
      (this.style as Record<string, string>)[name] = value;
    },
  };
  children: (FakeElement | FakeButton)[] = [];
  dataset: Record<string, string> = {};
  disabled = false;
  onclick: ((e: { target: FakeElement | FakeButton }) => void) | null = null;
  innerHTMLValue = '';
  readonly classList = makeClassList();
  private readonly attrs = new Map<string, string>();
  buttons: FakeButton[] = [];

  constructor(tagName = 'div') {
    this.tagName = tagName;
  }

  set innerHTML(html: string) {
    this.innerHTMLValue = html;
    this.buttons = [];
    for (const m of html.matchAll(/<button([^>]*)>(.*?)<\/button>/gis)) {
      const button = new FakeButton(m[1] ?? '', m[2] ?? '');
      button.bubblesTo = this as unknown as { onclick: ((e: { target: FakeButton }) => void) | null };
      this.buttons.push(button);
    }
  }

  get innerHTML(): string {
    return this.innerHTMLValue;
  }

  styleSetProperty(name: string, value: string): void {
    this.style[name] = value;
  }

  append(child: unknown): void {
    this.children.push(child as FakeElement);
  }

  prepend(child: unknown): void {
    this.children.unshift(child as FakeElement);
  }

  remove(): void {
    // Detached in the fake tree; the parent drops its own reference.
  }

  setAttribute(key: string, value: string): void {
    this.attrs.set(key, value);
  }

  getAttribute(key: string): string | null {
    return this.attrs.get(key) ?? null;
  }

  querySelector(sel: string): FakeElement | FakeButton | null {
    const attr = /\[data-([a-zA-Z-]+)(?:="([^"]*)")?\]/.exec(sel);
    if (attr) {
      const key = attr[1]!;
      const want = attr[2];
      for (const b of this.buttons) {
        const got = key === 'choice' || key === 'opt' ? b.dataset.choice : undefined;
        if (got !== undefined && (want === undefined || got === want)) return b;
      }
      return new FakeElement();
    }
    if (sel === 'h3' || sel === 'p') return new FakeElement();
    return new FakeElement();
  }

  querySelectorAll(sel: string): (FakeElement | FakeButton)[] {
    const one = this.querySelector(sel);
    return one ? [one] : [];
  }

  addEventListener(_type: string, _fn: Listener): void {
    // Recorded nowhere: the fake harness drives handlers directly.
  }
}

/* ------------------------------------------------------------------ */
/* Shared fake-DOM and fake-scene harness for the adversarial pins.   */
/* ------------------------------------------------------------------ */

interface InstalledGlobals {
  restore(): void;
}

/** Installs a fake document, window, getComputedStyle, and MutationObserver. */
function installFakeDom(): { document: FakeDocument; restore(): void } {
  const createdButtons: FakeButton[] = [];
  const createdElements: FakeElement[] = [];
  const realDocument = (globalThis as Record<string, unknown>).document;
  const realWindow = (globalThis as Record<string, unknown>).window;
  const realGetComputedStyle = (globalThis as Record<string, unknown>).getComputedStyle;
  const realMutationObserver = (globalThis as Record<string, unknown>).MutationObserver;
  const fakeDocument = {
    buttons: createdButtons,
    createElement: (tag: string): FakeElement | FakeButton => {
      if (tag === 'button') {
        const button = new FakeButton('', '');
        createdButtons.push(button);
        return button as unknown as FakeElement;
      }
      const el = new FakeElement(tag);
      createdElements.push(el);
      return el;
    },
    body: new FakeElement('body'),
    querySelector: (_sel: string): null => null,
  };
  (globalThis as Record<string, unknown>).document = fakeDocument;
  (globalThis as Record<string, unknown>).window = {};
  (globalThis as Record<string, unknown>).getComputedStyle = () => ({ position: 'static' });
  (globalThis as Record<string, unknown>).MutationObserver = class {
    observe(): void {
      // The fake reader never mutates; sync paths are driven directly.
    }
    disconnect(): void {
      // Recorded nowhere: teardown is asserted through listener removal.
    }
  };
  return {
    document: fakeDocument as unknown as FakeDocument,
    restore: (): void => {
      if (realDocument === undefined) delete (globalThis as Record<string, unknown>).document;
      else (globalThis as Record<string, unknown>).document = realDocument;
      if (realWindow === undefined) delete (globalThis as Record<string, unknown>).window;
      else (globalThis as Record<string, unknown>).window = realWindow;
      if (realGetComputedStyle === undefined) delete (globalThis as Record<string, unknown>).getComputedStyle;
      else (globalThis as Record<string, unknown>).getComputedStyle = realGetComputedStyle;
      if (realMutationObserver === undefined) delete (globalThis as Record<string, unknown>).MutationObserver;
      else (globalThis as Record<string, unknown>).MutationObserver = realMutationObserver;
    },
  };
}

interface FakeDocument {
  buttons: FakeButton[];
  createElement(tag: string): FakeElement | FakeButton;
  body: FakeElement;
  querySelector(sel: string): null;
}

/** A fake Phaser scene: explicit fields win, everything else is a chainable stub. */
function makeFakeScene(extra: Record<string, unknown> = {}): Record<string, unknown> & {
  game: { canvas: { parentElement: FakeElement }; events: FakeEvents };
  events: FakeEvents;
} {
  const gameEvents = new FakeEvents();
  const sceneEvents = new FakeEvents();
  const canvasParent = new FakeElement('div');
  const base: Record<string, unknown> = {
    scale: { width: 390, height: 844 },
    game: { canvas: { parentElement: canvasParent }, events: gameEvents },
    events: sceneEvents,
    sys: { game: { events: gameEvents } },
    ...extra,
  };
  return new Proxy(base, {
    get: (t, p) => (p in t ? (t as Record<string | symbol, unknown>)[p] : chainStub()),
  }) as Record<string, unknown> & {
    game: { canvas: { parentElement: FakeElement }; events: FakeEvents };
    events: FakeEvents;
  };
}

/** Mounts the real 2D `create` with a fake scene, edition, host, and DOM. */
function mount2dGame(options?: {
  avatarBindings?: Record<string, { pack: string; file: string }>;
  avatarFiles?: Record<string, { id: string }>;
}): {
  gameEvents: FakeEvents;
  sceneEvents: FakeEvents;
  spriteKeys: string[];
  textCalls: unknown[][];
  hooked: boolean;
  shutdown: () => void;
  restore: () => void;
} {
  const { restore } = installFakeDom();
  const spriteKeys: string[] = [];
  const textCalls: unknown[][] = [];
  const fakeAdd = {
    sprite: (...args: unknown[]): unknown => {
      if (typeof args[2] === 'string') spriteKeys.push(args[2]);
      return chainStub();
    },
    text: (...args: unknown[]): unknown => {
      textCalls.push(args);
      return chainStub();
    },
  };
  const scene = makeFakeScene({
    add: new Proxy(fakeAdd, {
      get: (t, p) => ((p as string) in t ? (t as Record<string, unknown>)[p as string] : chainStub()),
    }),
  });
  const shutdownFns: Listener[] = [];
  const sceneEvents = scene.events as FakeEvents;
  const rawOnce = sceneEvents.once.bind(sceneEvents);
  sceneEvents.once = ((event: string, fn: Listener): FakeEvents => {
    if (event === 'shutdown' || event === 'destroy') shutdownFns.push(fn);
    return rawOnce(event, fn);
  }) as FakeEvents['once'];
  const edition = {
    id: 'primary-chibi-2d',
    bindings: { ...(options?.avatarBindings ?? {}) },
    pack: { files: { ...(options?.avatarFiles ?? {}) } },
  } as unknown as RuntimeEdition;
  const ctx = {
    input: STORY,
    edition,
    options: { helper: false, hero: 'knight', looks: {} },
    seed: 7,
    audio: {
      play: (): void => undefined,
      music: (): void => undefined,
      defineSfx: (): void => undefined,
    },
    host: {
      toggleMute: (): boolean => false,
      openStory: (): void => undefined,
    },
  } as unknown as Game2DContext;
  const cfg = createGameConfig(ctx) as unknown as {
    scene: { create: (this: unknown) => void };
  };
  try {
    cfg.scene.create.call(scene);
  } catch (error) {
    restore();
    throw error;
  }
  const fakeWindow = (globalThis as Record<string, unknown>).window as Record<string, unknown>;
  return {
    gameEvents: (scene.game as { events: FakeEvents }).events,
    sceneEvents,
    spriteKeys,
    textCalls,
    hooked: (fakeWindow as Record<string, unknown>).__apk3dView2d !== undefined,
    shutdown: (): void => {
      for (const fn of shutdownFns) fn();
    },
    restore,
  };
}

/** The longest Thai meaning and the longest English word across the game stories. */
function longestLabel(): { thai: string; english: string } {
  let thai = '';
  let english = '';
  expect(STORY_IDS.length, 'stories exist (labeled count)').toBeGreaterThan(0);
  for (const id of STORY_IDS) {
    const raw = (loadStory(id) as unknown as { vocabulary?: unknown }).vocabulary;
    expect(Array.isArray(raw), `${id} holds vocabulary`).toBe(true);
    for (const item of raw as { term?: unknown; translation?: unknown }[]) {
      const term = typeof item.term === 'string' ? item.term : '';
      const translation = typeof item.translation === 'string' ? item.translation : '';
      if (/[ก-๿]/.test(translation) && translation.length > thai.length) thai = translation;
      if (term.length > english.length) english = term;
    }
  }
  return { thai, english };
}

/** The longest Thai meaning across the game stories. */
function longestThai(): string {
  return longestLabel().thai;
}

describe('ADV-V1: the 3D view falls back when the avatar base is missing', () => {
  it('playerBody resolves a neutral silhouette instead of rejecting the mount', async () => {
    const seen: { level: string; code: string | undefined }[] = [];
    const fakeLoader = {
      modelPath: (m: string): string => `packs/test/${m}.glb`,
      load: (p: string): Promise<unknown> => {
        if (p.includes('avatar-base')) return Promise.reject(new Error(`404 ${p}`));
        return Promise.resolve({ scene: { name: 'other' } });
      },
    } as unknown as ModelLoader;
    const outcome = await playerBody(fakeLoader, undefined, 'avatar-base', (d) => {
      seen.push({ level: d.level, code: (d as { code?: string }).code });
    }).then(
      (v) => ({ ok: true as const, v }),
      (e: unknown) => ({ ok: false as const, e }),
    );
    expect(outcome.ok, 'playerBody resolves a fallback when the base is missing').toBe(true);
    if (!outcome.ok) return;
    expect(
      seen.some((d) => d.level === 'warning'),
      'a warning diagnostic is recorded',
    ).toBe(true);
    const marker = JSON.stringify(outcome.v ?? {});
    const flagged =
      /fallback|silhouette|neutral/i.test(marker) || (outcome.v as { fallback?: unknown }).fallback === true;
    expect(flagged, 'the resolved body is marked as the neutral fallback').toBe(true);
  });

  it('the missing base load is guarded with a fallback', () => {
    const body = fnBody(avatarSrc, 'export async function playerBody');
    const at = body.indexOf('if (!avatar)');
    if (at >= 0) {
      const stmt = body.slice(at, body.indexOf('\n', at));
      expect(stmt, 'the missing base load selects a fallback').toMatch(
        /try|catch|fallback|silhouette|neutral/i,
      );
    } else {
      expect(body, 'a no-avatar fallback path exists').toMatch(/fallback|silhouette|neutral/i);
    }
  });
});

describe('ADV-V1: the 2D view falls back when the avatar assets are missing', () => {
  const avatarBindings = {
    'avatar-base.idle': { pack: 'primary-chibi-2d', file: 'avatar-base.idle' },
    'avatar-base.cast': { pack: 'primary-chibi-2d', file: 'avatar-base.cast' },
  };

  it('a missing base still reaches the ready state with a fallback actor', () => {
    const mounted = mount2dGame({ avatarBindings: {}, avatarFiles: {} });
    try {
      expect(mounted.hooked, 'the view reaches the ready state').toBe(true);
      expect(mounted.spriteKeys.length, 'an avatar sprite exists (labeled count)').toBeGreaterThan(0);
      expect(mounted.spriteKeys[0], 'the avatar is the neutral fallback, not a missing texture').toMatch(
        /fallback|silhouette|neutral/i,
      );
    } finally {
      mounted.restore();
    }
  });

  it('missing sheets resolve to the fallback instead of crashing', () => {
    const mounted = mount2dGame({
      avatarBindings,
      avatarFiles: {
        'avatar-base.idle': { id: 'avatar-base.idle' },
        'avatar-base.cast': { id: 'avatar-base.cast' },
      },
    });
    try {
      expect(mounted.hooked, 'the view reaches the ready state').toBe(true);
      expect(mounted.spriteKeys[0], 'unplayable sheets resolve to the fallback').toMatch(
        /fallback|silhouette|neutral/i,
      );
    } finally {
      mounted.restore();
    }
  });

  it('the avatar construction selects a fallback when assets are missing', () => {
    expect(view2dSources(), 'missing avatar assets select a neutral fallback').toMatch(
      /avatar[\s\S]{0,160}?(fallback|silhouette|neutral)/i,
    );
  });
});

describe('ADV-V2 / UX F1: 3D keyboard input is suppressed while paused or the reader is open', () => {
  it('pause and resume are implemented, not no-ops', () => {
    const pauseBody = /pause:\s*\(\)\s*=>\s*([^\n,;]+)/.exec(game3d);
    const resumeBody = /resume:\s*\(\)\s*=>\s*([^\n,;]+)/.exec(game3d);
    expect(pauseBody, 'a pause hook exists').not.toBeNull();
    expect(resumeBody, 'a resume hook exists').not.toBeNull();
    expect(pauseBody![1], 'pause does more than nothing').not.toMatch(/^\s*undefined\s*$/);
    expect(resumeBody![1], 'resume does more than nothing').not.toMatch(/^\s*undefined\s*$/);
  });

  it('the 3D HUD suppresses input on pause or reader-open and restores after', () => {
    expect(hud3d, 'a pause-aware suppression path exists').toMatch(
      /setPaused|setPausedState|suppressInput|\.inert|paused/,
    );
  });

  it('cast input is guarded while paused', () => {
    const dispatchBody = fnBody(game3d, 'dispatch: (command)');
    const showRoundBody = fnBody(hud3d, 'showRound(');
    expect(dispatchBody + showRoundBody, 'casts check the paused or reader-open state').toMatch(
      /paused|suppress|inert|reader/,
    );
  });

  it('Enter on a focused answer casts only when the game is not paused', () => {
    const { restore } = installFakeDom();
    try {
      const rootEl = new FakeElement('div');
      const card = new Card(rootEl as unknown as HTMLElement);
      const root = {
        el: rootEl,
        card,
        banner: { show: async (): Promise<void> => undefined },
        popup: (): void => undefined,
        anchor: (): void => undefined,
        unanchor: (): void => undefined,
      };
      const stage = { timeline: { wait: (): Promise<unknown> => Promise.resolve() } };
      const i18n = { scope: (): { t: (key: string) => string } => ({ t: (key: string) => key }) };
      const audio = { play: (): void => undefined };
      const hud = new MagicHud(root as never, stage as never, i18n as never, audio as never, {} as never);
      const round = {
        enemyId: 'e0',
        wordId: 'w0',
        prompt: 'xxx',
        castle: 0,
        choices: [
          { index: 0, wordId: 'w0', blocked: false, term: 'cat' },
          { index: 1, wordId: 'w1', blocked: true, term: 'dog' },
        ],
      } as unknown as Round;
      const cast: number[] = [];
      hud.showRound(round, (choice: number) => {
        cast.push(choice);
      });
      const cardEl = card.el as unknown as FakeElement;
      const buttons = cardEl.buttons.filter((b) => b.classList.contains('md-spell'));
      expect(buttons.length, 'answer buttons exist (labeled count)').toBeGreaterThan(0);
      const cat = buttons.find((b) => !b.disabled)!;
      expect(cat, 'an enabled answer exists').toBeDefined();
      const pressEnter = (button: FakeButton): void => {
        button.focus();
        if (cardEl.getAttribute('inert') !== null) return;
        if ((globalThis as Record<string, unknown>).activeFakeElement !== button) return;
        if (button.disabled) return;
        button.click();
      };
      pressEnter(cat!);
      expect(cast, 'Enter on a focused answer casts (harness baseline)').toEqual([0]);
      const apiNames = ['setPaused', 'setPausedState', 'suppressInput', 'setInputPaused'];
      const api = apiNames
        .map((name) => (hud as unknown as Record<string, unknown>)[name])
        .find((fn): fn is (paused: boolean) => void => typeof fn === 'function');
      expect(api, 'the HUD exposes a pause-suppression API').toBeTypeOf('function');
      if (!api) return;
      api(true);
      pressEnter(cat!);
      expect(cast, 'no cast fires while paused or the reader is open').toEqual([0]);
      api(false);
      pressEnter(cat!);
      expect(cast, 'resume restores keyboard casting').toEqual([0, 0]);
    } finally {
      restore();
    }
  });
});

describe('UX F2: 2D answers are native DOM buttons with a 44 CSS px minimum', () => {
  it('answers are created as native DOM buttons with names and a 44px minimum', () => {
    const body = fnBody(card2dSrc, 'choose(');
    expect(body, 'answers are native DOM buttons').toMatch(/document\.createElement\(\s*['"]button['"]/);
    expect(body, 'answers carry accessible names').toMatch(/aria-label|textContent|innerText/);
    expect(body, 'answers meet the 44 CSS px minimum').toMatch(
      /min-(width|height)\s*:\s*[^;{]*44|min(Width|Height)\s*=\s*['"]?44/,
    );
  });

  it('answers activate on click, not only canvas pointerup', () => {
    const body = fnBody(card2dSrc, 'choose(');
    expect(body, 'answers activate on click for keyboard users').toMatch(
      /addEventListener\(\s*['"]click['"]|onclick\s*=/,
    );
  });

  it('answer buttons are keyboard-operable DOM controls with disabled states', async () => {
    const { document: fakeDocument, restore } = installFakeDom();
    try {
      const scene = makeFakeScene({
        scale: { width: 390, height: 844 },
        add: chainStub(),
      });
      const card = new Card2D(
        scene as never,
        () => ({ x: 10, y: 400, width: 370, height: 230 }),
        () => undefined,
        'bottom',
        18_000,
        { nativeAnswers: true },
      );
      const prompt = 'ความหมายยาว';
      card.begin();
      card.line(prompt, 30);
      const picked = card.choose([
        { id: '0', text: 'cat' },
        { id: '1', text: 'dog', disabled: true },
      ]);
      const doc = fakeDocument as unknown as { buttons: FakeButton[] };
      expect(doc.buttons.length, 'two DOM answer buttons exist (labeled count)').toBe(2);
      const [cat, dog] = doc.buttons as [FakeButton, FakeButton];
      expect(cat!.tag, 'answers are native buttons').toBe('button');
      expect(cat!.textContent, 'the English choice keeps its name').toContain('cat');
      expect(dog!.disabled, 'blocked words stay disabled').toBe(true);
      const minSize = (b: FakeButton): number => {
        const style = (b as unknown as { style: Record<string, string> }).style;
        const w = Number.parseFloat(style.minWidth ?? '');
        const h = Number.parseFloat(style.minHeight ?? '');
        return Math.min(Number.isFinite(w) ? w : 0, Number.isFinite(h) ? h : 0);
      };
      const cssHas44 = /min-(width|height)\s*:\s*44px/.test(
        readSrc('src/games/magic-defense/view2d/magic-defense-2d.css') + readSrc('src/apk3d/view2d/hud2d.ts'),
      );
      expect(
        minSize(cat!) >= 44 || (cat!.className.length > 0 && cssHas44),
        'answer targets meet the 44 CSS px minimum at both phone sizes',
      ).toBe(true);
      cat!.focus();
      const active = (globalThis as Record<string, unknown>).activeFakeElement;
      expect(active, 'answers are keyboard-focusable').toBe(cat);
      cat!.click();
      await expect(picked, 'Enter or tap on a focused answer resolves it').resolves.toBe('0');
    } finally {
      restore();
    }
  });
});

describe('UX F3: long Thai labels wrap without mid-word breaks and clear the mage', () => {
  // The rail decision moves meanings into `.md-rail-item` rows; the wrap contract
  // covers both selectors so the rail keeps it.
  const tagBlock = /(?:\.md-tag|\.md-rail-item)\s*\{[^}]*\}/s.exec(tagCss)?.[0] ?? '';

  it('held tags never break mid-word', () => {
    const arbitraryBreak =
      /overflow-wrap\s*:\s*(anywhere|break-word)/.test(tagBlock) ||
      /word-break\s*:\s*break-all/.test(tagBlock);
    // The Thai segmentation moved with the rail refactor: meaning-rail.ts
    // now owns the Intl Segmenter and <wbr> insertion, so the evidence
    // search covers it alongside the HUD and game sources.
    const segmented =
      /Intl\.Segmenter|segment\(|<wbr|\\u200b|wordBreak/i.test(game3d + hud3d + rail3d + tagCss) ||
      /min-width\s*:\s*\d+px/i.test(tagBlock);
    expect(!arbitraryBreak || segmented, 'Thai labels wrap at word boundaries or size up front').toBe(true);
  });

  it('tag placement accounts for the mage actors', () => {
    const addMissile = fnBody(hud3d, 'addMissile(');
    const callSites = game3d
      .split('\n')
      .filter((l) => l.includes('tagPoint') || l.includes('.anchor('))
      .join('\n');
    expect(addMissile + callSites, 'labels are placed clear of the mage actors').toMatch(
      /mage|actor(?!Body)|overlap|clearOf|keepOut/i,
    );
  });

  it('the longest Thai label wraps instead of overflowing', () => {
    const { thai } = longestLabel();
    expect(thai.length, 'a longest Thai meaning exists (labeled chars)').toBeGreaterThan(0);
    expect(tagCss, 'tags wrap long meanings').toMatch(/overflow-wrap|word-break|word-wrap/);
  });
});

describe('ADV-V4 guard: hero games bind the preset heroes independent of the load flag', () => {
  it('every game that counts a preset hero binds knight, wizard, and cleric', async () => {
    const heroGames = Object.entries(GAME_LOADS)
      .filter(([, load]) => load.hero === true)
      .map(([id]) => id);
    expect(heroGames.length, 'hero games exist (labeled count)').toBeGreaterThan(0);
    const loaders = import.meta.glob<{
      manifest: { requiredModelBindings: readonly string[] };
    }>('../../../src/games/*/manifest.ts');
    expect(Object.keys(loaders).length, 'game manifests exist (labeled count)').toBeGreaterThan(0);
    for (const id of heroGames) {
      const key = Object.keys(loaders).find((k) => k.endsWith(`/games/${id}/manifest.ts`));
      expect(key, `${id} ships a manifest`).toBeDefined();
      const m = await loaders[key!]!();
      for (const hero of ['knight', 'wizard', 'cleric'] as const) {
        expect(m.manifest.requiredModelBindings, `${id} binds ${hero}`).toContain(hero);
      }
    }
  });
});
