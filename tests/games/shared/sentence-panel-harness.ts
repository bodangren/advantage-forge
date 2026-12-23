/**
 * Shared harness of the sentence panel tests (track `sentence_panel_20261223`, strategy
 * sections 3 to 5): the one-sentence fixture, the fake DOM, the fake Stage3D, the fake Phaser
 * scene, and the mount helpers that call each game's own `createGame` / `createGameConfig`.
 *
 * The fakes sit at the platform seams only (DOM, Phaser, Stage3D, audio). No fake covers the kit
 * panel and no fake covers a game's own call: the loop test imports the real view of every game.
 * The fixture is built in code, so a change to a story pack does not break the loop.
 */
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { Game2DContext, Game3DContext, Game3DInstance } from '../../../src/apk3d/factory/index.js';
import type { PracticeInput } from '../../../src/apk3d/contracts/index.js';
import { HudRoot } from '../../../src/apk3d/hud/root.js';
import { Stage3D } from '../../../src/apk3d/stage/stage.js';
import { fitGameSize } from '../../../src/apk3d/view2d/projection.js';

// ---------------------------------------------------------------- the 18 games and the fixture

/** The 18 sentence games of the specification, in its order. */
export const GAMES = [
  'abyssal-well',
  'astral-mage',
  'castle-defense',
  'devourer-slime',
  'dungeon-liberator',
  'griffin-riders-escape',
  'griffin-sky-joust',
  'gryphon-patrol',
  'haunted-library',
  'labyrinth',
  'potion-rush',
  'realm-carver',
  'rune-forge-chamber',
  'shadow-gate-dungeon',
  'sorcerer-ziggurat',
  'spellweavers-run',
  'storm-castle-tower',
  'village-guardian',
] as const;

export type GameId = (typeof GAMES)[number];

/** The game that shows its word order by design: the loop checks its meaning only. */
export const ORDER_GAME: GameId = 'potion-rush';

/** The phone viewport of the strategy. */
export const VIEW = { width: 390, height: 844 } as const;

/** The three words of the current sentence. */
export const WORDS = ['the', 'brave', 'cat'] as const;

/**
 * The Thai meaning of the fixture, written from code points so the test file holds no Thai
 * literal (the strategy, section 3). It reads "brave cat".
 */
export const MEANING = String.fromCodePoint(0x0e41, 0x0e21, 0x0e27, 0x0e01, 0x0e25, 0x0e49, 0x0e32, 0x0e2b, 0x0e32, 0x0e0d);

/**
 * One `PracticeInput` with one sentence of three words and the Thai translation. One sentence
 * makes "the current sentence" exact. An empty `translation` is the item with no meaning.
 */
export function fixture(translation: string = MEANING): PracticeInput {
  return {
    schemaVersion: 1,
    id: 'sentence-panel-fixture',
    level: 'A1',
    vocabulary: WORDS.map((term, index) => ({
      id: `w-${index + 1}`,
      term,
      translation: `${MEANING} ${index + 1}`,
      definition: `definition of ${term}`,
    })),
    sentences: [
      {
        id: 's-1',
        text: WORDS.join(' '),
        words: [...WORDS],
        translation,
      },
    ],
  };
}

// ---------------------------------------------------------------- chainable stubs

/** A stub that answers any property and any call with itself (a Phaser object with no layout). */
export function chainStub(): any {
  const target = function stub(): unknown {
    return proxy;
  };
  const proxy: any = new Proxy(target, {
    get: (_target, property) => {
      if (property === 'then') return undefined;
      if (property === Symbol.toPrimitive) return () => 0;
      if (property === Symbol.iterator) return function* empty(): Generator<never> {};
      if (property === 'length') return 0;
      if (property === 'toString') return () => '';
      if (property === 'valueOf') return () => 0;
      return chainStub();
    },
    apply: () => proxy,
    set: () => true,
  });
  return proxy;
}

// ---------------------------------------------------------------- fake DOM

type Listener = (...args: any[]) => void;

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

export class FakeClassList {
  constructor(private readonly owner: FakeElement) {}

  add(...tokens: string[]): void {
    const values = new Set(this.owner.className.split(/\s+/u).filter(Boolean));
    for (const token of tokens) values.add(token);
    this.owner.className = [...values].join(' ');
  }

  remove(...tokens: string[]): void {
    const drop = new Set(tokens);
    this.owner.className = this.owner.className
      .split(/\s+/u)
      .filter((token) => token && !drop.has(token))
      .join(' ');
  }

  toggle(token: string, force?: boolean): boolean {
    const next = force ?? !this.contains(token);
    if (next) this.add(token);
    else this.remove(token);
    return next;
  }

  contains(token: string): boolean {
    return this.owner.className.split(/\s+/u).includes(token);
  }
}

/** A small DOM element: real parent links, styles, attributes, dataset, text, and queries. */
export class FakeElement {
  readonly tagName: string;
  readonly style: Record<string, string> & { setProperty(name: string, value: string): void };
  readonly dataset: Record<string, string> = {};
  readonly classList: FakeClassList;
  children: FakeElement[] = [];
  readonly attrs = new Map<string, string>();
  readonly listeners = new Map<string, Listener[]>();
  parentElement: FakeElement | null = null;
  className = '';
  textContent = '';
  type = '';
  disabled = false;
  inert = false;
  scrollTop = 0;
  hidden = false;
  measuredWidth: number | null = null;
  measuredHeight: number | null = null;
  customRect: { left: number; top: number; width: number; height: number; right: number; bottom: number } | null = null;
  onclick: ((event: { target: FakeElement }) => void) | null = null;

  constructor(
    tagName = 'div',
    readonly ownerDocument?: FakeDocument,
  ) {
    this.tagName = tagName.toUpperCase();
    this.classList = new FakeClassList(this);
    this.style = {} as FakeElement['style'];
    this.style.setProperty = (name: string, value: string): void => {
      this.style[name] = value;
    };
  }

  get offsetWidth(): number {
    if (this.measuredWidth !== null) return this.measuredWidth;
    const styled = Number.parseFloat(this.style.width ?? '');
    if (Number.isFinite(styled)) return styled;
    return this.textContent.length > 0 ? this.textContent.length * 8 : 0;
  }

  get offsetHeight(): number {
    if (this.measuredHeight !== null) return this.measuredHeight;
    const styled = Number.parseFloat(this.style.height ?? '');
    if (Number.isFinite(styled)) return styled;
    return this.textContent.length > 0 ? 20 : 0;
  }

  get clientWidth(): number {
    return this.offsetWidth;
  }

  get clientHeight(): number {
    return this.offsetHeight;
  }

  set innerHTML(html: string) {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this.textContent = '';
    parseHtml(html, this);
  }

  get innerHTML(): string {
    return this.textContent;
  }

  append(...children: unknown[]): void {
    for (const child of children) {
      if (!(child instanceof FakeElement)) continue;
      child.remove();
      child.parentElement = this;
      this.children.push(child);
    }
  }

  prepend(...children: unknown[]): void {
    for (const child of children) {
      if (!(child instanceof FakeElement)) continue;
      child.remove();
      child.parentElement = this;
      this.children.unshift(child);
    }
  }

  remove(): void {
    if (!this.parentElement) return;
    this.parentElement.children = this.parentElement.children.filter((child) => child !== this);
    this.parentElement = null;
  }

  insertAdjacentHTML(position: string, html: string): void {
    if (position === 'afterbegin') {
      const holder = new FakeElement('div', this.ownerDocument);
      parseHtml(html, holder);
      this.prepend(...holder.children);
      this.textContent = `${holder.textContent}${this.textContent}`;
    } else {
      parseHtml(html, this);
    }
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name.startsWith('data-')) {
      const key = name.slice(5).replace(/-([a-z])/gu, (_all, letter: string) => letter.toUpperCase());
      this.dataset[key] = value;
    }
    if (name === 'class') this.className = value;
    if (name === 'disabled') this.disabled = true;
    if (name === 'inert') this.inert = true;
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name.startsWith('data-')) {
      const key = name.slice(5).replace(/-([a-z])/gu, (_all, letter: string) => letter.toUpperCase());
      delete this.dataset[key];
    }
    if (name === 'disabled') this.disabled = false;
    if (name === 'inert') this.inert = false;
  }

  querySelector<T = FakeElement>(selector: string): T | null {
    return (this.querySelectorAll(selector)[0] as T | undefined) ?? null;
  }

  querySelectorAll<T = FakeElement>(selector: string): T[] {
    const groups = selector.split(',').map((item) => item.trim()).filter(Boolean);
    const out: FakeElement[] = [];
    for (const child of this.children) {
      for (const group of groups) {
        if (matchesChain(child, group) && !out.includes(child)) out.push(child);
      }
      for (const found of child.querySelectorAll<T>(selector)) {
        const element = found as unknown as FakeElement;
        if (!out.includes(element)) out.push(element);
      }
    }
    return out as T[];
  }

  closest<T = FakeElement>(selector: string): T | null {
    let current: FakeElement | null = this;
    while (current) {
      if (matchesChain(current, selector)) return current as unknown as T;
      current = current.parentElement;
    }
    return null;
  }

  matches(selector: string): boolean {
    return matchesChain(this, selector);
  }

  addEventListener(type: string, fn: Listener): void {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(fn);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, fn: Listener): void {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((listener) => listener !== fn),
    );
  }

  click(): void {
    for (const fn of this.listeners.get('click') ?? []) fn({ target: this });
    this.onclick?.({ target: this });
  }

  focus(): void {
    if (this.ownerDocument) this.ownerDocument.activeElement = this;
  }

  scrollIntoView(): void {
    // No layout engine in the unit harness.
  }

  animate(): void {
    // No layout engine in the unit harness.
  }

  getBoundingClientRect(): { x: number; y: number; left: number; top: number; width: number; height: number; right: number; bottom: number } {
    if (this.customRect) {
      const { left, top, width, height } = this.customRect;
      return { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height };
    }
    const width = this.offsetWidth;
    const height = this.offsetHeight;
    const left = Number.parseFloat(this.style.left ?? '') || 0;
    const top = Number.parseFloat(this.style.top ?? '') || 0;
    return { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height };
  }
}

/** Every element of the subtree under `root` (root excluded), depth first. */
export function descendants(root: FakeElement): FakeElement[] {
  const out: FakeElement[] = [];
  for (const child of root.children) {
    out.push(child, ...descendants(child));
  }
  return out;
}

/** The text of an element and its descendants. */
export function deepText(element: FakeElement): string {
  return `${element.textContent}${element.children.map((child) => deepText(child)).join('')}`;
}

function parseHtml(html: string, holder: FakeElement): void {
  const stack: FakeElement[] = [holder];
  const token = /<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>|([^<]+)/gu;
  for (const match of html.matchAll(token)) {
    const [, closing, tag, attrs, selfClosing, text] = match;
    if (text !== undefined) {
      stack[stack.length - 1]!.textContent += text;
      continue;
    }
    if (closing) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const element = (holder.ownerDocument ?? (globalThis as any).document).createElement(tag!);
    for (const attribute of matchAttributes(attrs ?? '')) {
      if (attribute.name === 'class') element.className = attribute.value;
      else element.setAttribute(attribute.name, attribute.value);
    }
    stack[stack.length - 1]!.append(element);
    if (!selfClosing && !VOID_TAGS.has(tag!.toLowerCase())) stack.push(element);
  }
}

function* matchAttributes(source: string): Generator<{ name: string; value: string }> {
  for (const match of source.matchAll(/([:\w-]+)(?:\s*=\s*"([^"]*)")?/gu)) {
    yield { name: match[1]!, value: match[2] ?? '' };
  }
}

/** Splits a selector on spaces that are not inside brackets or parentheses. */
function selectorParts(selector: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (const char of selector.trim()) {
    if (char === '[' || char === '(') depth++;
    else if (char === ']' || char === ')') depth--;
    if (/\s/u.test(char) && depth === 0) {
      if (current) parts.push(current);
      current = '';
    } else current += char;
  }
  if (current) parts.push(current);
  return parts;
}

function matchesChain(element: FakeElement, selector: string): boolean {
  const parts = selectorParts(selector);
  if (parts.length === 0) return false;
  if (!matchesSimple(element, parts[parts.length - 1]!)) return false;
  let ancestor = element.parentElement;
  for (let index = parts.length - 2; index >= 0; index--) {
    const part = parts[index]!;
    while (ancestor && !matchesSimple(ancestor, part)) ancestor = ancestor.parentElement;
    if (!ancestor) return false;
    ancestor = ancestor.parentElement;
  }
  return true;
}

function matchesSimple(element: FakeElement, selector: string): boolean {
  const rest = selector.replace(/^([a-zA-Z][\w-]*)/u, (_all, tag: string) => {
    if (element.tagName !== tag.toUpperCase()) return '\u0000';
    return '';
  });
  if (rest.startsWith('\u0000')) return false;
  const token = /#([\w-]+)|\.([\w-]+)|\[([:\w-]+)(?:="([^"]*)")?\]/gu;
  for (const match of rest.matchAll(token)) {
    if (match[1] !== undefined) {
      if (element.getAttribute('id') !== match[1]) return false;
    } else if (match[2] !== undefined) {
      if (!element.classList.contains(match[2])) return false;
    } else {
      const name = match[3]!;
      const expected = match[4];
      if (name.startsWith('data-')) {
        const key = name.slice(5).replace(/-([a-z])/gu, (_all, letter: string) => letter.toUpperCase());
        if (element.dataset[key] === undefined) return false;
        if (expected !== undefined && element.dataset[key] !== expected) return false;
      } else {
        const value = element.getAttribute(name);
        if (value === null) return false;
        if (expected !== undefined && value !== expected) return false;
      }
    }
  }
  return true;
}

export class FakeDocument {
  readonly body = new FakeElement('body', this);
  readonly head = new FakeElement('head', this);
  readonly documentElement = new FakeElement('html', this);
  readonly elements: FakeElement[] = [];
  activeElement: FakeElement | null = null;

  createElement(tag: string): FakeElement {
    const element = new FakeElement(tag, this);
    if (tag.toLowerCase() === 'canvas') {
      (element as unknown as { getContext(): unknown }).getContext = () => chainStub();
    }
    this.elements.push(element);
    return element;
  }

  querySelector(selector: string): FakeElement | null {
    return this.body.querySelector(selector);
  }

  getElementById(): FakeElement | null {
    return null;
  }

  addEventListener(): void {
    // The panel tests never dispatch a document event.
  }

  removeEventListener(): void {
    // The panel tests never dispatch a document event.
  }
}

// ---------------------------------------------------------------- the window and document globals

export interface InstalledDom {
  document: FakeDocument;
  window: Record<string, any>;
  restore(): void;
}

/** Installs a fake document and window; `innerWidth`/`innerHeight` feed `fitGameSize()`'s defaults. */
export function installDom(width: number = VIEW.width, height: number = VIEW.height): InstalledDom {
  const real = globalThis as Record<string, any>;
  const previous = {
    document: real.document,
    window: real.window,
    innerWidth: real.innerWidth,
    innerHeight: real.innerHeight,
    getComputedStyle: real.getComputedStyle,
    MutationObserver: real.MutationObserver,
  };
  const document = new FakeDocument();
  const listeners = new Map<string, Set<Listener>>();
  const window: Record<string, any> = {
    innerWidth: width,
    innerHeight: height,
    devicePixelRatio: 1,
    addEventListener: (type: string, fn: Listener): void => {
      const set = listeners.get(type) ?? new Set<Listener>();
      set.add(fn);
      listeners.set(type, set);
    },
    removeEventListener: (type: string, fn: Listener): void => {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent: (event: { type: string }): boolean => {
      for (const fn of listeners.get(event.type) ?? []) fn(event);
      return true;
    },
    requestAnimationFrame: (fn: (time: number) => void): ReturnType<typeof setTimeout> => setTimeout(() => fn(performance.now()), 0),
    cancelAnimationFrame: (id: ReturnType<typeof setTimeout>): void => clearTimeout(id),
  };
  real.document = document;
  real.window = window;
  real.innerWidth = width;
  real.innerHeight = height;
  real.getComputedStyle = (element: FakeElement): Record<string, string> => ({
    position: element?.style?.position ?? 'static',
    display: element?.style?.display ?? 'block',
    visibility: element?.style?.visibility ?? 'visible',
  });
  real.MutationObserver = class {
    observe(): void {
      // The fake DOM never mutates on its own.
    }
    disconnect(): void {
      // The fake DOM never mutates on its own.
    }
  };
  return {
    document,
    window,
    restore: (): void => {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete real[key];
        else real[key] = value;
      }
    },
  };
}

// ---------------------------------------------------------------- fake events

export class FakeEvents {
  readonly onCalls: [string, Listener][] = [];
  readonly offCalls: [string, Listener | undefined][] = [];
  private readonly handlers = new Map<string, Set<Listener>>();

  on = (event: string, fn: Listener): this => {
    this.onCalls.push([event, fn]);
    this.add(event, fn);
    return this;
  };

  once = (event: string, fn: Listener): this => this.on(event, fn);

  off = (event: string, fn?: Listener): this => {
    this.offCalls.push([event, fn]);
    if (fn) this.handlers.get(event)?.delete(fn);
    else this.handlers.delete(event);
    return this;
  };

  emit(event: string, ...args: unknown[]): boolean {
    for (const fn of [...(this.handlers.get(event) ?? [])]) fn(...args);
    return true;
  }

  listenerCount(event: string): number {
    return this.handlers.get(event)?.size ?? 0;
  }

  private add(event: string, fn: Listener): void {
    const handlers = this.handlers.get(event) ?? new Set<Listener>();
    handlers.add(fn);
    this.handlers.set(event, handlers);
  }
}

// ---------------------------------------------------------------- fake Phaser game objects

interface Placed {
  x: number;
  y: number;
  parentContainer: FakeContainer | null;
}

export class FakeText implements Placed {
  x: number;
  y: number;
  text: string;
  width: number;
  height: number;
  name = '';
  originX = 0;
  originY = 0;
  visible = true;
  alpha = 1;
  depth = 0;
  destroyed = false;
  parentContainer: FakeContainer | null = null;
  private readonly fontSize: number;

  constructor(x: number, y: number, value: string, style: { fontSize?: string } = {}) {
    this.x = x;
    this.y = y;
    this.text = value;
    this.fontSize = Number.parseFloat(style.fontSize ?? '20px') || 20;
    this.width = Math.max(1, [...value].length * this.fontSize * 0.6);
    this.height = this.fontSize + 4;
  }

  setName(name: string): this {
    this.name = name;
    return this;
  }

  setText(value: string): this {
    this.text = value;
    this.width = Math.max(1, [...value].length * this.fontSize * 0.6);
    return this;
  }

  setOrigin(x: number, y = x): this {
    this.originX = x;
    this.originY = y;
    return this;
  }

  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }

  setX(x: number): this {
    this.x = x;
    return this;
  }

  setY(y: number): this {
    this.y = y;
    return this;
  }

  setVisible(visible: boolean): this {
    this.visible = visible;
    return this;
  }

  setAlpha(alpha: number): this {
    this.alpha = alpha;
    return this;
  }

  setDepth(depth: number): this {
    this.depth = depth;
    return this;
  }

  destroy(): void {
    this.destroyed = true;
    if (this.parentContainer) {
      this.parentContainer.list = this.parentContainer.list.filter((item) => item !== this);
      this.parentContainer = null;
    }
  }
}

// Phaser setter methods that return the object itself.
for (const method of [
  'setResolution',
  'setPadding',
  'setBackgroundColor',
  'setWordWrapWidth',
  'setStroke',
  'setColor',
  'setStyle',
  'setScale',
  'setScrollFactor',
  'setInteractive',
  'disableInteractive',
  'setFontSize',
  'setFontStyle',
  'setFontFamily',
  'setAlign',
  'setFixedSize',
  'setShadow',
  'setLineSpacing',
  'setMaxLines',
  'setBlendMode',
  'setTint',
  'setTintMode',
  'setTexture',
  'setFlipX',
  'setFrame',
  'setCrop',
  'off',
  'removeAllListeners',
]) {
  Object.defineProperty(FakeText.prototype, method, {
    value: function (this: FakeText): FakeText {
      return this;
    },
    writable: true,
  });
}

Object.defineProperty(FakeText.prototype, 'on', {
  value: function (this: FakeText): FakeText {
    return this;
  },
  writable: true,
});
Object.defineProperty(FakeText.prototype, 'once', {
  value: function (this: FakeText): FakeText {
    return this;
  },
  writable: true,
});

export class FakeContainer implements Placed {
  list: any[];
  x: number;
  y: number;
  width = 0;
  height = 0;
  scaleX = 1;
  scaleY = 1;
  alpha = 1;
  visible = true;
  depth = 0;
  name = '';
  destroyed = false;
  parentContainer: FakeContainer | null = null;
  private readonly data = new Map<string, unknown>();

  constructor(x: number, y: number, list: any[] = []) {
    this.x = x;
    this.y = y;
    this.list = [];
    this.add(...list);
  }

  add(...objects: any[]): this {
    for (const object of objects) {
      this.list.push(object);
      if (object && typeof object === 'object') object.parentContainer = this;
    }
    return this;
  }

  setSize(width: number, height: number): this {
    this.width = width;
    this.height = height;
    return this;
  }

  setScale(x: number, y = x): this {
    this.scaleX = x;
    this.scaleY = y;
    return this;
  }

  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }

  setX(x: number): this {
    this.x = x;
    return this;
  }

  setY(y: number): this {
    this.y = y;
    return this;
  }

  setDepth(depth: number): this {
    this.depth = depth;
    return this;
  }

  setAlpha(alpha: number): this {
    this.alpha = alpha;
    return this;
  }

  setVisible(visible: boolean): this {
    this.visible = visible;
    return this;
  }

  setName(name: string): this {
    this.name = name;
    return this;
  }

  setData(key: string, value: unknown): this {
    this.data.set(key, value);
    return this;
  }

  getData(key: string): unknown {
    return this.data.get(key);
  }

  setScrollFactor(): this {
    return this;
  }

  setBlendMode(): this {
    return this;
  }

  setInteractive(): this {
    return this;
  }

  disableInteractive(): this {
    return this;
  }

  on(): this {
    return this;
  }

  once(): this {
    return this;
  }

  off(): this {
    return this;
  }

  sort(): this {
    return this;
  }

  destroy(): void {
    for (const item of this.list) item?.destroy?.();
    this.list.length = 0;
    this.destroyed = true;
    if (this.parentContainer) {
      this.parentContainer.list = this.parentContainer.list.filter((item) => item !== this);
      this.parentContainer = null;
    }
  }

  getBounds(): { x: number; y: number; width: number; height: number } {
    return { x: this.x - this.width / 2, y: this.y - this.height / 2, width: this.width, height: this.height };
  }
}

export class FakeCircle implements Placed {
  name = '';
  depth = 0;
  parentContainer: FakeContainer | null = null;

  constructor(
    public x: number,
    public y: number,
    /** The recorded radius: the 44 px check parses this number. */
    public radius: number,
    public fillColor?: number,
    public fillAlpha?: number,
  ) {}

  setName(name: string): this {
    this.name = name;
    return this;
  }

  setStrokeStyle(): this {
    return this;
  }

  setScrollFactor(): this {
    return this;
  }

  setDepth(depth: number): this {
    this.depth = depth;
    return this;
  }

  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }

  setX(x: number): this {
    this.x = x;
    return this;
  }

  setY(y: number): this {
    this.y = y;
    return this;
  }

  setFillStyle(): this {
    return this;
  }

  setVisible(): this {
    return this;
  }

  setAlpha(): this {
    return this;
  }

  setBlendMode(): this {
    return this;
  }

  setInteractive(): this {
    return this;
  }

  on(): this {
    return this;
  }

  destroy(): void {
    // Nothing to free.
  }
}

export class FakeGraphics {
  readonly ops: { fill: number; x: number; y: number; width: number; height: number }[] = [];
  private fill = 0;
  fillStyle(color: number, _alpha?: number): this {
    this.fill = color;
    return this;
  }

  fillRoundedRect(x: number, y: number, width: number, height: number): this {
    this.ops.push({ fill: this.fill, x, y, width, height });
    return this;
  }

  fillRect(x: number, y: number, width: number, height: number): this {
    this.ops.push({ fill: this.fill, x, y, width, height });
    return this;
  }

  clear(): this {
    this.ops.length = 0;
    return this;
  }

  setAlpha(): this {
    return this;
  }

  setDepth(): this {
    return this;
  }

  setPosition(): this {
    return this;
  }

  setScrollFactor(): this {
    return this;
  }

  lineStyle(): this {
    return this;
  }

  strokeRoundedRect(): this {
    return this;
  }

  strokeRect(): this {
    return this;
  }

  strokeEllipse(): this {
    return this;
  }

  fillCircle(): this {
    return this;
  }

  fillTriangle(): this {
    return this;
  }

  fillEllipse(): this {
    return this;
  }

  fillPoints(): this {
    return this;
  }

  destroy(): void {
    // Nothing to free.
  }
}

/**
 * A graphics object that chains every call: the unit harness never draws pixels, and a view may
 * call any Phaser drawing method on it. Known methods still record their operations.
 */
function graphicsProxy(graphics: FakeGraphics): any {
  const proxy: any = new Proxy(graphics, {
    get: (target, property) => {
      if (property in target) {
        const value = (target as any)[property];
        if (typeof value !== 'function') return value;
        return (...args: any[]): any => {
          const result = value.apply(target, args);
          return result === target ? proxy : result;
        };
      }
      return chainStub();
    },
  });
  return proxy;
}

export class FakeSprite implements Placed {
  name = '';
  depth = 0;
  visible = true;
  alpha = 1;
  parentContainer: FakeContainer | null = null;
  readonly anims = { currentAnim: null as { key: string } | null };
  scene: any = null;

  constructor(
    public x: number,
    public y: number,
    public texture: string,
  ) {}

  setName(name: string): this {
    this.name = name;
    return this;
  }

  setOrigin(): this {
    return this;
  }

  setScale(): this {
    return this;
  }

  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }

  setDepth(depth: number): this {
    this.depth = depth;
    return this;
  }

  setVisible(visible: boolean): this {
    this.visible = visible;
    return this;
  }

  setAlpha(alpha: number): this {
    this.alpha = alpha;
    return this;
  }

  setTexture(texture: string): this {
    this.texture = texture;
    return this;
  }

  setTint(): this {
    return this;
  }

  setTintMode(): this {
    return this;
  }

  clearTint(): this {
    return this;
  }

  setBlendMode(): this {
    return this;
  }

  setAngle(): this {
    return this;
  }

  setRotation(): this {
    return this;
  }

  play(key?: string | { key: string }): this {
    this.anims.currentAnim = { key: typeof key === 'string' ? key : (key?.key ?? '') };
    return this;
  }

  on(): this {
    return this;
  }

  once(): this {
    return this;
  }

  off(): this {
    return this;
  }

  setInteractive(): this {
    return this;
  }

  disableInteractive(): this {
    return this;
  }

  setScrollFactor(): this {
    return this;
  }

  setFlipX(): this {
    return this;
  }

  destroy(): void {
    // Nothing to free.
  }
}

// ---------------------------------------------------------------- the fake Phaser scene

/** A fake Phaser scene that records the text, container, circle, graphics, and sprite objects. */
export class FakeScene {
  readonly events = new FakeEvents();
  readonly gameEvents = new FakeEvents();
  readonly texts: FakeText[] = [];
  readonly containers: FakeContainer[] = [];
  readonly circles: FakeCircle[] = [];
  readonly graphics: FakeGraphics[] = [];
  readonly sprites: FakeSprite[] = [];
  readonly camera: Record<string, any>;
  readonly cameras: Record<string, any>;
  readonly add: any;
  readonly scale: Record<string, any>;
  readonly input: Record<string, any>;
  readonly tweens: Record<string, any>;
  readonly time: Record<string, any>;
  readonly anims: Record<string, any>;
  readonly textures: Record<string, any>;
  readonly game: Record<string, any>;
  readonly sys: Record<string, any>;
  readonly load: any;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.camera = {
      scrollX: 0,
      scrollY: 0,
      setBackgroundColor: (): any => this.camera,
      shake: (): any => this.camera,
      fadeOut: (): any => this.camera,
      fadeIn: (): any => this.camera,
      on: (): any => this.camera,
      once: (): any => this.camera,
      off: (): any => this.camera,
      worldView: { x: 0, y: 0, width, height, right: width, bottom: height },
    };
    this.cameras = { main: this.camera };
    const add: Record<string, any> = {
      text: (x: number, y: number, value: string, style?: { fontSize?: string }): FakeText => {
        const text = new FakeText(x, y, value, style);
        this.texts.push(text);
        return text;
      },
      container: (x: number, y: number, list: any[] = []): FakeContainer => {
        const container = new FakeContainer(x, y, list);
        this.containers.push(container);
        return container;
      },
      circle: (x: number, y: number, radius: number, fillColor?: number, fillAlpha?: number): FakeCircle => {
        const circle = new FakeCircle(x, y, radius, fillColor, fillAlpha);
        this.circles.push(circle);
        return circle;
      },
      graphics: (): any => {
        const graphics = new FakeGraphics();
        this.graphics.push(graphics);
        return graphicsProxy(graphics);
      },
      sprite: (x: number, y: number, texture: string): FakeSprite => {
        const sprite = new FakeSprite(x, y, texture);
        sprite.scene = this;
        this.sprites.push(sprite);
        return sprite;
      },
      image: (): any => chainStub(),
      rectangle: (): any => chainStub(),
      ellipse: (): any => chainStub(),
      tileSprite: (): any => chainStub(),
      zone: (): any => chainStub(),
    };
    this.add = new Proxy(add, {
      get: (target, property) => (property in target ? (target as any)[property] : chainStub()),
    });
    this.scale = {
      width,
      height,
      displaySize: { width: VIEW.width, height: VIEW.height },
      displayWidth: VIEW.width,
      displayHeight: VIEW.height,
      on: (): any => this.scale,
      once: (): any => this.scale,
      off: (): any => this.scale,
      emit: (): any => this.scale,
    };
    this.input = {
      on: (): any => this.input,
      off: (): any => this.input,
      keyboard: chainStub(),
      dragDistanceThreshold: 0,
    };
    this.tweens = {
      add: (config: { onComplete?: () => void } = {}): any => {
        // A fake tween completes once, in a microtask: the mount drains the queue with a bound,
        // so a repeating tween (repeat: -1) cannot spin for ever.
        this.schedule(() => config.onComplete?.());
        return { stop: (): void => undefined, remove: (): void => undefined };
      },
      addCounter: (config: { onComplete?: () => void } = {}): any => {
        this.schedule(() => config.onComplete?.());
        return { getValue: (): number => 1 };
      },
      killTweensOf: (): void => undefined,
      isTweening: (): boolean => false,
    };
    this.time = {
      now: 0,
      delayedCall: (_ms: number, fn: () => void): any => {
        // One call, in a microtask; the mount's bounded drain cannot loop on a repeating timer.
        this.schedule(fn);
        return { remove: (): void => undefined };
      },
    };
    this.anims = {
      get: (): undefined => undefined,
      exists: (): boolean => false,
      create: (): undefined => undefined,
    };
    this.textures = {
      exists: (): boolean => false,
      addCanvas: (): undefined => undefined,
      createCanvas: (): any => ({
        getContext: (): any => chainStub(),
        refresh: (): void => undefined,
        saveTexture: (): void => undefined,
      }),
      get: (): undefined => undefined,
    };
    this.load = chainStub();
    const canvas = new FakeElement('canvas');
    canvas.measuredWidth = width;
    canvas.measuredHeight = height;
    this.game = { canvas, events: this.gameEvents };
    this.sys = { game: this.game };
  }

  /** The tween and timer callbacks that the mount drains, one microtask each, with a bound. */
  private readonly pendingSteps: (() => void)[] = [];

  /** Queues one tween or timer callback. */
  private schedule(step: () => void): void {
    this.pendingSteps.push(step);
  }

  /**
   * Runs the queued tween and timer callbacks in order, one microtask each, up to `limit` steps.
   * The bound is what keeps a repeating timer from spinning: the rest waits for the next drain.
   */
  async drain(limit = 200): Promise<void> {
    let steps = 0;
    while (this.pendingSteps.length > 0 && steps < limit) {
      const step = this.pendingSteps.shift()!;
      steps++;
      step();
      await Promise.resolve();
    }
  }

  update(time: number): void {
    // A game sets its own update through the returned config; this method is only a fallback.
    void time;
  }
}

/** Builds the fake scene at the game size of 390 x 844. */
export function createFakeScene(width = fitGameSize(VIEW.width, VIEW.height)[0], height = fitGameSize(VIEW.width, VIEW.height)[1]): FakeScene {
  return new FakeScene(width, height);
}

// ---------------------------------------------------------------- fake kit services

/** The i18n fake: every scope returns itself and every key returns the key. */
export function fakeI18n(): any {
  const i18n: any = {
    scope: (): any => i18n,
    t: (key: string): string => key,
  };
  return i18n;
}

/** The audio fake: every call is accepted and no sfx recipe runs. */
export function fakeAudio(): any {
  return new Proxy(
    {},
    {
      get: () => () => undefined,
    },
  );
}

/**
 * The edition fake: any binding and any pack file exists, so every game's `needed` list loads
 * through the fake loader. A file keeps the fields the views read (`id`, `origin`, `animations`).
 */
export function fakeEdition(id = 'sentence-panel-edition'): any {
  const file = (key: string): Record<string, unknown> => ({
    id: key,
    kind: 'image',
    view: 'full',
    origin: { x: 0.5, y: 0.5 },
    animations: {},
  });
  const files = new Proxy({} as Record<string, unknown>, {
    get: (_target, property) => (typeof property === 'string' ? file(property) : undefined),
  });
  const bindings = new Proxy({} as Record<string, unknown>, {
    get: (_target, property) => (typeof property === 'string' ? { key: property, file: property, usage: 'image', view: 'full', frame: 0 } : undefined),
  });
  return {
    id,
    title: id,
    runtimeApiVersion: '1.0.0',
    pack: { id, version: '1.0.0', files },
    bindings,
    tuning: {},
  };
}

// ---------------------------------------------------------------- fake Stage3D

/** One simple GLTF for every model name: a box mesh and no clips. */
function simpleGltf(): GLTF {
  const scene = new THREE.Group();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.4), new THREE.MeshStandardMaterial({ color: 0x888888 })));
  return { scene, animations: [], scenes: [scene], cameras: [], asset: {}, parser: {}, userData: {} } as unknown as GLTF;
}

export interface FakeStage extends Stage3D {
  [key: string]: any;
  pump(dt?: number, frames?: number): void;
}

/** A Stage3D-shaped fake: a real scene and camera, a fake loader and timeline, recorded frames. */
export function makeStage(width = VIEW.width, height = VIEW.height): FakeStage {
  const canvas = new FakeElement('canvas');
  canvas.measuredWidth = width;
  canvas.measuredHeight = height;
  canvas.customRect = { left: 0, top: 0, width, height, right: width, bottom: height };
  const models = new Map<string, GLTF>();
  const model = (path: string): GLTF => {
    let value = models.get(path);
    if (!value) {
      value = simpleGltf();
      models.set(path, value);
    }
    return value;
  };
  const updaters = new Set<(dt: number, time: number) => void>();
  const actors = new Set<any>();
  const stage = Object.create(Stage3D.prototype) as FakeStage;
  Object.defineProperty(stage, 'paused', { value: false, configurable: true, writable: true });
  Object.assign(stage, {
    canvas,
    camera: new THREE.PerspectiveCamera(40, width / height, 0.1, 150),
    tmp: new THREE.Vector3(),
    scene: new THREE.Scene(),
    pose: { pos: new THREE.Vector3(0, 2, 6), look: new THREE.Vector3(0, 1, 0), fov: 40 },
    timeline: {
      wait: async (): Promise<void> => undefined,
      tween: async (_seconds: number, update: (value: number) => void): Promise<void> => update(1),
      play: async (): Promise<void> => undefined,
      update: (): void => undefined,
      clear: (): void => undefined,
    },
    loader: {
      modelPath: (name: string): string => name,
      presetPath: (name: string, look: string): string => `${name}:${look}`,
      preload: async (paths: readonly string[], progress: (p: number) => void = () => undefined): Promise<{ missing: string[] }> => {
        paths.forEach((path, index) => {
          model(path);
          progress((index + 1) / Math.max(paths.length, 1));
        });
        return { missing: [] };
      },
      load: async (path: string): Promise<GLTF> => model(path),
      get: (path: string): GLTF | undefined => model(path),
      texture: async (): Promise<THREE.Texture> => new THREE.Texture(),
      json: async (): Promise<unknown> => ({}),
      bind: (): void => undefined,
      dispose: (): void => undefined,
    },
  });
  stage.setRig = (() => undefined) as any;
  stage.onFrame = ((fn: (dt: number, time: number) => void): (() => void) => {
    updaters.add(fn);
    return (): void => {
      updaters.delete(fn);
    };
  }) as any;
  stage.addActor = ((actor: any): any => {
    actors.add(actor);
    stage.scene.add(actor.root);
    return actor;
  }) as any;
  stage.removeActor = ((actor: any): void => {
    actors.delete(actor);
    stage.scene.remove(actor.root);
    actor.dispose?.();
  }) as any;
  stage.addSun = ((): THREE.DirectionalLight => new THREE.DirectionalLight()) as any;
  stage.shake = ((): void => undefined) as any;
  stage.setFreeArea = ((): void => undefined) as any;
  stage.screenOfPoint = ((): { x: number; y: number; visible: boolean } => ({ x: 0, y: 0, visible: true })) as any;
  stage.screenOf = ((): { x: number; y: number; visible: boolean } => ({ x: 0, y: 0, visible: true })) as any;
  stage.pump = (dt = 1 / 60, frames = 1): void => {
    for (let frame = 0; frame < frames; frame++) {
      for (const fn of [...updaters]) fn(dt, frame * dt);
    }
  };
  return stage;
}

// ---------------------------------------------------------------- the mount helpers

/** Lets pending promise chains run (the views chain their event handlers). */
export async function flush(): Promise<void> {
  for (let round = 0; round < 3; round++) {
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** Runs the stage's frame updaters a few times, letting the game's loop advance. */
export async function settleStage(stage: FakeStage, frames = 20): Promise<void> {
  for (let frame = 0; frame < frames; frame++) {
    stage.pump(1 / 60, 1);
    await flush();
  }
}

export interface Mounted3D {
  hudEl: FakeElement;
  hud: HudRoot;
  stage: FakeStage;
  instance: Game3DInstance;
  restore(): Promise<void>;
}

const VIEW_3D: Record<GameId, () => Promise<{ createGame(ctx: any): Promise<any> }>> = {
  'abyssal-well': () => import('../../../src/games/abyssal-well/view/game.js'),
  'astral-mage': () => import('../../../src/games/astral-mage/view/game.js'),
  'castle-defense': () => import('../../../src/games/castle-defense/view/game.js'),
  'devourer-slime': () => import('../../../src/games/devourer-slime/view/game.js'),
  'dungeon-liberator': () => import('../../../src/games/dungeon-liberator/view/game.js'),
  'griffin-riders-escape': () => import('../../../src/games/griffin-riders-escape/view/game.js'),
  'griffin-sky-joust': () => import('../../../src/games/griffin-sky-joust/view/game.js'),
  'gryphon-patrol': () => import('../../../src/games/gryphon-patrol/view/game.js'),
  'haunted-library': () => import('../../../src/games/haunted-library/view/game.js'),
  labyrinth: () => import('../../../src/games/labyrinth/view/game.js'),
  'potion-rush': () => import('../../../src/games/potion-rush/view/game.js'),
  'realm-carver': () => import('../../../src/games/realm-carver/view/game.js'),
  'rune-forge-chamber': () => import('../../../src/games/rune-forge-chamber/view/game.js'),
  'shadow-gate-dungeon': () => import('../../../src/games/shadow-gate-dungeon/view/game.js'),
  'sorcerer-ziggurat': () => import('../../../src/games/sorcerer-ziggurat/view/game.js'),
  'spellweavers-run': () => import('../../../src/games/spellweavers-run/view/game.js'),
  'storm-castle-tower': () => import('../../../src/games/storm-castle-tower/view/game.js'),
  'village-guardian': () => import('../../../src/games/village-guardian/view/game.js'),
};

const VIEW_2D: Record<GameId, () => Promise<{ createGameConfig(ctx: any): any }>> = {
  'abyssal-well': () => import('../../../src/games/abyssal-well/view2d/game.js'),
  'astral-mage': () => import('../../../src/games/astral-mage/view2d/game.js'),
  'castle-defense': () => import('../../../src/games/castle-defense/view2d/game.js'),
  'devourer-slime': () => import('../../../src/games/devourer-slime/view2d/game.js'),
  'dungeon-liberator': () => import('../../../src/games/dungeon-liberator/view2d/game.js'),
  'griffin-riders-escape': () => import('../../../src/games/griffin-riders-escape/view2d/game.js'),
  'griffin-sky-joust': () => import('../../../src/games/griffin-sky-joust/view2d/game.js'),
  'gryphon-patrol': () => import('../../../src/games/gryphon-patrol/view2d/game.js'),
  'haunted-library': () => import('../../../src/games/haunted-library/view2d/game.js'),
  labyrinth: () => import('../../../src/games/labyrinth/view2d/game.js'),
  'potion-rush': () => import('../../../src/games/potion-rush/view2d/game.js'),
  'realm-carver': () => import('../../../src/games/realm-carver/view2d/game.js'),
  'rune-forge-chamber': () => import('../../../src/games/rune-forge-chamber/view2d/game.js'),
  'shadow-gate-dungeon': () => import('../../../src/games/shadow-gate-dungeon/view2d/game.js'),
  'sorcerer-ziggurat': () => import('../../../src/games/sorcerer-ziggurat/view2d/game.js'),
  'spellweavers-run': () => import('../../../src/games/spellweavers-run/view2d/game.js'),
  'storm-castle-tower': () => import('../../../src/games/storm-castle-tower/view2d/game.js'),
  'village-guardian': () => import('../../../src/games/village-guardian/view2d/game.js'),
};

/** The 3D context of the strategy: fake stage, real HudRoot, fake audio, i18n, edition, host. */
export function context3d(stage: FakeStage, hud: HudRoot, translation: string): Game3DContext {
  return {
    stage,
    hud,
    audio: fakeAudio(),
    i18n: fakeI18n(),
    input: fixture(translation),
    edition: fakeEdition(),
    seed: 7,
    sessionMode: 'practice',
    composition: {
      profile: 'compact',
      safe: { x: 0, y: 0, width: VIEW.width, height: VIEW.height },
    },
    options: { helper: false, hero: 'knight', looks: {} },
    host: { openStory: (): void => undefined, toggleMute: (): boolean => false },
    complete: (): void => undefined,
    diagnostic: (): void => undefined,
  } as unknown as Game3DContext;
}

/** The 2D context of the strategy: fake edition, input controller, audio, i18n, host. */
export function context2d(translation: string): Game2DContext {
  return {
    input: fixture(translation),
    edition: fakeEdition(),
    complete: (): void => undefined,
    diagnostic: (): void => undefined,
    inputController: { snapshot: (): { keys: string[] } => ({ keys: [] }) } as any,
    sessionMode: 'practice',
    composition: {
      profile: 'compact',
      safe: { x: 0, y: 0, width: VIEW.width, height: VIEW.height },
    },
    seed: 7,
    i18n: fakeI18n(),
    options: { helper: false, hero: 'knight', looks: {} },
    host: { openStory: (): void => undefined, toggleMute: (): boolean => false },
    audio: fakeAudio(),
  } as unknown as Game2DContext;
}

/** Mounts one game's real 3D view: `await createGame(ctx)`, then `start` and a few frames. */
export async function mount3d(id: GameId, translation: string = MEANING): Promise<Mounted3D> {
  const dom = installDom();
  const stage = makeStage();
  const hudEl = new FakeElement('div', dom.document);
  hudEl.measuredWidth = VIEW.width;
  hudEl.measuredHeight = VIEW.height;
  hudEl.customRect = { left: 0, top: 0, width: VIEW.width, height: VIEW.height, right: VIEW.width, bottom: VIEW.height };
  dom.document.body.append(hudEl);
  const hud = new HudRoot(hudEl as unknown as HTMLElement, stage);
  try {
    const module = await VIEW_3D[id]();
    const instance = (await module.createGame(context3d(stage, hud, translation))) as Game3DInstance;
    instance.start();
    await settleStage(stage);
    return {
      hudEl,
      hud,
      stage,
      instance,
      restore: async (): Promise<void> => {
        try {
          await instance.destroy();
        } catch {
          // A view that cannot destroy cleanly is still torn down by the fake DOM's reset.
        }
        hud.dispose();
        dom.restore();
      },
    };
  } catch (error) {
    hud.dispose();
    dom.restore();
    throw error;
  }
}

export interface Mounted2D {
  scene: FakeScene;
  config: any;
  restore(): void;
}

/** Mounts one game's real 2D view: preload and create on the fake scene, then a few frames. */
export async function mount2d(
  id: GameId,
  translation: string = MEANING,
  viewport: { width: number; height: number } = VIEW,
): Promise<Mounted2D> {
  const dom = installDom(viewport.width, viewport.height);
  const [width, height] = fitGameSize(viewport.width, viewport.height);
  const scene = createFakeScene(width, height);
  try {
    const module = await VIEW_2D[id]();
    const config = module.createGameConfig(context2d(translation));
    config.scene.preload.call(scene);
    config.scene.create.call(scene);
    // The mount waits for the tweens and timers the view queued (bounded by the drain limit).
    await scene.drain();
    for (let frame = 1; frame <= 20; frame++) {
      config.scene.update?.call(scene, frame * 16);
      await flush();
      await scene.drain();
    }
    return {
      scene,
      config,
      restore: (): void => {
        try {
          scene.events.emit('shutdown');
          scene.events.emit('destroy');
        } catch {
          // A listener that cannot clean up does not hide the DOM reset.
        }
        dom.restore();
      },
    };
  } catch (error) {
    dom.restore();
    throw error;
  }
}

// ---------------------------------------------------------------- the panel readers

export interface Panel3D {
  roots: FakeElement[];
  meanings: FakeElement[];
  slots: { kind: 'found' | 'blank'; text: string; element: FakeElement }[];
}

/** Reads the 3D panel inside `hudEl`: the root marker, the meaning line, and the word slots. */
export function read3dPanel(hudEl: FakeElement): Panel3D {
  const all = [hudEl, ...descendants(hudEl)];
  const roots = all.filter((element) => element.dataset.sentencePanel !== undefined);
  const meanings: FakeElement[] = [];
  const slots: Panel3D['slots'] = [];
  for (const root of roots) {
    for (const element of [root, ...descendants(root)]) {
      if (element.dataset.sentenceMeaning !== undefined) meanings.push(element);
      if (element.tagName === 'SPAN' && element.classList.contains('found')) {
        slots.push({ kind: 'found', text: deepText(element), element });
      } else if (element.tagName === 'SPAN' && element.classList.contains('blank')) {
        slots.push({ kind: 'blank', text: deepText(element), element });
      }
    }
  }
  return { roots, meanings, slots };
}

export interface Panel2D {
  roots: FakeContainer[];
  meanings: FakeText[];
  slotTexts: FakeText[];
}

function walkContainer(container: FakeContainer): any[] {
  const out: any[] = [];
  for (const item of container.list) {
    out.push(item);
    if (item instanceof FakeContainer) out.push(...walkContainer(item));
  }
  return out;
}

/** Reads the 2D panel: the container named `sentence-panel`, its `sentence-meaning` text, and the rest. */
export function read2dPanel(scene: FakeScene): Panel2D {
  const roots = scene.containers.filter((container) => container.name === 'sentence-panel' && !container.destroyed);
  const meanings: FakeText[] = [];
  const slotTexts: FakeText[] = [];
  for (const root of roots) {
    for (const item of walkContainer(root)) {
      if (!(item instanceof FakeText) || item.destroyed) continue;
      if (item.name === 'sentence-meaning') meanings.push(item);
      else slotTexts.push(item);
    }
  }
  return { roots, meanings, slotTexts };
}

// ---------------------------------------------------------------- rectangles

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

function worldPosition(item: Placed): { x: number; y: number } {
  let x = item.x;
  let y = item.y;
  let parent = item.parentContainer;
  while (parent) {
    x += parent.x;
    y += parent.y;
    parent = parent.parentContainer;
  }
  return { x, y };
}

/** The rectangle of a text object, honoring its origin, in scene pixels. */
export function textRect(text: FakeText): Rect {
  const at = worldPosition(text);
  const left = at.x - text.width * text.originX;
  const top = at.y - text.height * text.originY;
  return { left, top, width: text.width, height: text.height, right: left + text.width, bottom: top + text.height };
}

/** The rectangle of a tag container: the box is centered on the container's position. */
export function containerRect(container: FakeContainer): Rect {
  const at = worldPosition(container);
  const width = container.width;
  const height = container.height;
  return { left: at.x - width / 2, top: at.y - height / 2, width, height, right: at.x + width / 2, bottom: at.y + height / 2 };
}

export function intersects(a: Rect, b: Rect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function rectLabel(rect: Rect): string {
  return `x=${rect.left.toFixed(0)} y=${rect.top.toFixed(0)} w=${rect.width.toFixed(0)} h=${rect.height.toFixed(0)}`;
}
