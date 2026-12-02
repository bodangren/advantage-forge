/**
 * Review A and C at 1a1fe424: six view regressions, pinned failing first.
 *
 * A-R7-2/F16: native Card2D answers are opt-in for Magic Defense only.
 * A-R7-1/F17: healthy avatar sheets win; only a failed sheet load selects the silhouette.
 * A-R7-3: resize repositions native answers without changing the round or held missiles.
 * F18: answer targets keep 44 CSS px and an 8 CSS px gap after FIT scaling.
 * F19: native feedback matches the canvas chips and stays clear of the feedback marker.
 * F20: projected actor rectangles and measured tag rectangles never intersect.
 * F21: projected tag rectangles also clear the Story, Sound, and progress rectangles.
 * A-R9-1: scene shutdown removes the scale and window resize listeners.
 * A-R8-CSS: the scroll-clip overflow rule on .apk3d-layer is scoped to the Magic Defense
 * root marker the view adds to its mount element, so other 3D games keep their layout.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { Stage3D } from '../../../src/apk3d/stage/stage.js';
import { HudRoot } from '../../../src/apk3d/hud/root.js';
import { Card2D } from '../../../src/apk3d/view2d/card2d.js';
import { fitGameSize } from '../../../src/apk3d/view2d/projection.js';
import { createGameConfig } from '../../../src/games/magic-defense/view2d/game.js';
import { createGame } from '../../../src/games/magic-defense/view/game.js';
import { loadStory, STORY, STORY_IDS } from './helpers.js';

const ROOT = process.cwd();
const readSrc = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
const game2dSrc = readSrc('src/games/magic-defense/view2d/game.ts');

type Listener = (...args: unknown[]) => void;

class FakeEvents {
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

class FakeClassList {
  constructor(private readonly owner: FakeElement) {}

  add(...tokens: string[]): void {
    const values = new Set(this.owner.className.split(/\s+/u).filter(Boolean));
    for (const token of tokens) values.add(token);
    this.owner.className = [...values].join(' ');
  }

  remove(...tokens: string[]): void {
    this.owner.className = this.owner.className
      .split(/\s+/u)
      .filter((token) => token && !tokens.includes(token))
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

function attrFrom(source: string, name: string): string | null {
  const match = new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i').exec(source);
  return match?.[1] ?? null;
}

function textOf(html: string): string {
  return html.replace(/<[^>]*>/gu, '');
}

/** A small DOM fake with real parent links, styles, attributes, and measurable rectangles. */
class FakeElement {
  readonly tagName: string;
  readonly style: Record<string, string> = {};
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
  measuredWidth: number | null = null;
  measuredHeight: number | null = null;
  customRect: Omit<Rect, 'x' | 'y'> | null = null;

  constructor(
    tagName = 'div',
    private readonly ownerDocument?: FakeDocument,
  ) {
    this.tagName = tagName.toUpperCase();
    this.classList = new FakeClassList(this);
    (this.style as unknown as { setProperty(name: string, value: string): void }).setProperty = (
      name: string,
      value: string,
    ): void => {
      this.style[name] = value;
    };
  }

  get offsetWidth(): number {
    if (this.measuredWidth !== null) return this.measuredWidth;
    if (this.classList.contains('md-tag')) {
      const natural = Math.max(96, [...this.textContent].length * 12 + 24);
      const cap = Number.parseFloat(this.style.maxWidth ?? '') || Number.POSITIVE_INFINITY;
      const viewport = (globalThis as { window?: { innerWidth?: number } }).window?.innerWidth ?? 390;
      return Math.min(natural, cap, viewport * 0.34);
    }
    return Number.parseFloat(this.style.width ?? '') || 0;
  }

  get offsetHeight(): number {
    if (this.measuredHeight !== null) return this.measuredHeight;
    if (this.classList.contains('md-tag')) return this.classList.contains('active') ? 49 : 36;
    return Number.parseFloat(this.style.height ?? '') || 0;
  }

  get clientWidth(): number {
    return this.offsetWidth;
  }

  get clientHeight(): number {
    return this.offsetHeight;
  }

  set innerHTML(html: string) {
    this.textContent = textOf(html);
    this.children.splice(0).forEach((child) => (child.parentElement = null));
    for (const child of parseHtml(html, this.ownerDocument)) this.append(child);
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
    const children = parseHtml(html, this.ownerDocument);
    if (position === 'afterbegin') this.prepend(...children);
    else this.append(...children);
    this.textContent = `${position === 'afterbegin' ? textOf(html) : ''}${this.textContent}${
      position === 'afterbegin' ? '' : textOf(html)
    }`;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name.startsWith('data-')) {
      const key = name.slice(5).replace(/-([a-z])/gu, (_all, letter: string) => letter.toUpperCase());
      this.dataset[key] = value;
    }
    if (name === 'disabled') this.disabled = true;
    if (name === 'inert') this.inert = true;
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name === 'disabled') this.disabled = false;
    if (name === 'inert') this.inert = false;
  }

  querySelector(selector: string): FakeElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): FakeElement[] {
    const selectors = selector.split(',').map((item) => item.trim());
    const out: FakeElement[] = [];
    for (const child of this.children) {
      if (selectors.some((item) => child.matches(item))) out.push(child);
      out.push(...child.querySelectorAll(selector));
    }
    return out;
  }

  closest(selector: string): FakeElement | null {
    let current: FakeElement | null = this;
    while (current) {
      if (current.matches(selector)) return current;
      current = current.parentElement;
    }
    return null;
  }

  matches(selector: string): boolean {
    if (selector.startsWith('.')) {
      return selector
        .slice(1)
        .split('.')
        .every((token) => this.classList.contains(token));
    }
    if (selector.startsWith('[')) {
      const match = /^\[data-([a-zA-Z-]+)(?:="([^"]*)")?\]$/u.exec(selector);
      if (!match) return false;
      const key = match[1]!.replace(/-([a-z])/gu, (_all, letter: string) => letter.toUpperCase());
      return this.dataset[key] !== undefined && (match[2] === undefined || this.dataset[key] === match[2]);
    }
    return this.tagName === selector.toUpperCase();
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
    for (const fn of this.listeners.get('click') ?? []) fn();
    this.onclick?.({ target: this });
  }

  focus(): void {
    if (this.ownerDocument) this.ownerDocument.activeElement = this;
  }

  scrollIntoView(): void {
    // No layout engine is installed in this unit harness.
  }

  getBoundingClientRect(): Rect {
    if (this.customRect) {
      return { x: this.customRect.left, y: this.customRect.top, ...this.customRect };
    }
    const width = this.offsetWidth;
    const height = this.offsetHeight;
    const left = this.style.left !== undefined ? Number.parseFloat(this.style.left) : 0;
    const top = this.style.top !== undefined ? Number.parseFloat(this.style.top) : 0;
    return { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height };
  }

  onclick: ((event: { target: FakeElement }) => void) | null = null;
}

function parseHtml(html: string, ownerDocument?: FakeDocument): FakeElement[] {
  const out: FakeElement[] = [];
  for (const match of html.matchAll(/<([a-z][\w-]*)([^>]*)>/giu)) {
    const tag = match[1]!.toLowerCase();
    const attrs = match[2] ?? '';
    const element = ownerDocument ? ownerDocument.createElement(tag) : new FakeElement(tag);
    for (const attr of attrs.matchAll(/([:\w-]+)(?:="([^"]*)")?/gu)) {
      element.setAttribute(attr[1]!, attr[2] ?? '');
    }
    const classes = attrFrom(attrs, 'class');
    if (classes !== null) element.className = classes;
    if (tag === 'button') {
      const body = new RegExp(`<button[^>]*>(.*?)</button>`, 'isu').exec(html)?.[1] ?? '';
      element.textContent = textOf(body);
    }
    out.push(element);
  }
  return out;
}

interface Rect {
  x: number;
  y: number;
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

class FakeDocument {
  readonly elements: FakeElement[] = [];
  readonly buttons: FakeElement[] = [];
  readonly body = new FakeElement('body', this);
  activeElement: FakeElement | null = null;

  createElement(tag: string): FakeElement {
    const element = new FakeElement(tag, this);
    if (tag.toLowerCase() === 'canvas') {
      (element as unknown as { getContext(): unknown }).getContext = () => chainStub();
    }
    this.elements.push(element);
    if (tag.toLowerCase() === 'button') this.buttons.push(element);
    return element;
  }

  querySelector(selector: string): FakeElement | null {
    return this.body.querySelector(selector);
  }
}

function installFakeDom(
  cssW = 390,
  cssH = 844,
): {
  document: FakeDocument;
  window: Record<string, unknown>;
  listenerCount(type: string): number;
  restore(): void;
} {
  const real = globalThis as Record<string, unknown>;
  const previous = {
    document: real.document,
    window: real.window,
    getComputedStyle: real.getComputedStyle,
    MutationObserver: real.MutationObserver,
  };
  const fakeDocument = new FakeDocument();
  const windowListeners = new Map<string, Listener[]>();
  const fakeWindow: Record<string, unknown> = {
    innerWidth: cssW,
    innerHeight: cssH,
    devicePixelRatio: 1,
    addEventListener: (type: string, fn: Listener): void => {
      const listeners = windowListeners.get(type) ?? [];
      listeners.push(fn);
      windowListeners.set(type, listeners);
    },
    removeEventListener: (type: string, fn: Listener): void => {
      windowListeners.set(
        type,
        (windowListeners.get(type) ?? []).filter((listener) => listener !== fn),
      );
    },
    emit: (type: string): void => {
      for (const fn of windowListeners.get(type) ?? []) fn();
    },
  };
  real.document = fakeDocument;
  real.window = fakeWindow;
  real.getComputedStyle = (element: FakeElement): { position: string } => ({
    position: element.style.position ?? 'static',
  });
  real.MutationObserver = class {
    observe(): void {
      // The fake reader never mutates. Tests drive pause and resize events directly.
    }
    disconnect(): void {
      // Listener teardown is asserted through the fake event emitters.
    }
  };
  return {
    document: fakeDocument,
    window: fakeWindow,
    listenerCount: (type: string): number => windowListeners.get(type)?.length ?? 0,
    restore: (): void => {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete real[key];
        else real[key] = value;
      }
    },
  };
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

function chainStub(): any {
  const proxy: any = new Proxy((..._args: unknown[]) => proxy, {
    get: (_target, property) => {
      if (property === 'then') return undefined;
      if (property === Symbol.toPrimitive) return () => 0;
      if (typeof property === 'string' && NUMERIC_PROPS.has(property)) return 0;
      return chainStub();
    },
    apply: () => proxy,
  });
  return proxy;
}

class FakeGraphics {
  readonly ops: { fill: number; x: number; y: number; width: number; height: number }[] = [];
  private fill = 0;

  fillStyle(color: number): this {
    this.fill = color;
    return this;
  }

  lineStyle(): this {
    return this;
  }

  setScrollFactor(): this {
    return this;
  }

  setDepth(): this {
    return this;
  }

  clear(): this {
    this.ops.splice(0);
    return this;
  }

  fillRoundedRect(x: number, y: number, width: number, height: number): this {
    this.ops.push({ fill: this.fill, x, y, width, height });
    return this;
  }

  strokeRoundedRect(): this {
    return this;
  }

  destroy(): void {
    // No external resources.
  }
}

class FakeText {
  text: string;
  width: number;
  height: number;
  x: number;
  y: number;
  name = '';
  private readonly fontSize: number;

  constructor(x: number, y: number, text: string, style: { fontSize?: string } = {}) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.fontSize = Number.parseFloat(style.fontSize ?? '20px') || 20;
    this.width = Math.max(1, [...text].length * this.fontSize * 0.6);
    this.height = this.fontSize + 4;
  }

  setResolution(): this {
    return this;
  }

  setOrigin(): this {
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

  setStroke(): this {
    return this;
  }

  setDepth(): this {
    return this;
  }

  setWordWrapWidth(): this {
    return this;
  }

  setScrollFactor(): this {
    return this;
  }

  setScale(): this {
    return this;
  }

  setColor(): this {
    return this;
  }

  setStyle(): this {
    return this;
  }

  setText(text: string): this {
    this.text = text;
    this.width = Math.max(1, [...text].length * this.fontSize * 0.6);
    return this;
  }

  setName(name: string): this {
    this.name = name;
    return this;
  }

  destroy(): void {
    // No external resources.
  }
}

class FakeContainer {
  readonly list: unknown[];
  x: number;
  y: number;
  width = 0;
  height = 0;
  scaleX = 1;
  scaleY = 1;
  alpha = 1;
  name = '';
  private readonly data = new Map<string, unknown>();

  constructor(x: number, y: number, list: unknown[] = []) {
    this.x = x;
    this.y = y;
    this.list = list;
  }

  setScrollFactor(): this {
    return this;
  }

  setDepth(): this {
    return this;
  }

  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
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

  setData(key: string, value: unknown): this {
    this.data.set(key, value);
    return this;
  }

  getData(key: string): unknown {
    return this.data.get(key);
  }

  add(...objects: unknown[]): this {
    this.list.push(...objects);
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

  setAlpha(alpha: number): this {
    this.alpha = alpha;
    return this;
  }

  setName(name: string): this {
    this.name = name;
    return this;
  }

  destroy(): void {
    this.list.splice(0);
  }
}

interface CardMount {
  card: Card2D;
  document: FakeDocument;
  parent: FakeElement;
  graphics: FakeGraphics[];
  containers: FakeContainer[];
  restore(): void;
}

/** Mounts the real Card2D with deterministic text, chip, canvas, and FIT measurements. */
function mountCard(cssW: number, cssH: number, nativeAnswers = false): CardMount {
  const installed = installFakeDom(cssW, cssH);
  const [gameW, gameH] = fitGameSize(cssW, cssH);
  const parent = new FakeElement('div', installed.document);
  parent.customRect = { left: 0, top: 0, width: cssW, height: cssH, right: cssW, bottom: cssH };
  const canvas = new FakeElement('canvas', installed.document);
  canvas.customRect = { ...parent.customRect };
  (canvas as unknown as { getContext(): unknown }).getContext = () => chainStub();
  parent.append(canvas);
  const graphics: FakeGraphics[] = [];
  const containers: FakeContainer[] = [];
  const scene = {
    scale: {
      width: gameW,
      height: gameH,
      displaySize: { width: cssW, height: cssH },
    },
    game: { canvas },
    textures: { exists: (): boolean => false },
    add: {
      graphics: (): FakeGraphics => {
        const value = new FakeGraphics();
        graphics.push(value);
        return value;
      },
      text: (x: number, y: number, value: string, style?: { fontSize?: string }): FakeText =>
        new FakeText(x, y, value, style),
      container: (x: number, y: number, list: unknown[] = []): FakeContainer => {
        const value = new FakeContainer(x, y, list);
        containers.push(value);
        return value;
      },
    },
  };
  const area = (): { x: number; y: number; width: number; height: number } =>
    gameH > gameW
      ? { x: 10, y: gameH * 0.5, width: gameW - 20, height: gameH * 0.5 - 10 }
      : { x: gameW * 0.56 + 6, y: 66, width: gameW * 0.44 - 16, height: gameH - 74 };
  const CardConstructor = Card2D as unknown as new (...args: unknown[]) => Card2D;
  const args: unknown[] = [scene, area, () => undefined, gameH > gameW ? 'bottom' : 'top', 18_000];
  if (nativeAnswers) args.push({ nativeAnswers: true });
  const card = new CardConstructor(...args);
  return {
    card,
    document: installed.document,
    parent,
    graphics,
    containers,
    restore: installed.restore,
  };
}

function answerButtons(document: FakeDocument): FakeElement[] {
  return document.buttons.filter(
    (button) =>
      button.classList.contains('apk2d-answer') && button.parentElement?.classList.contains('apk2d-answers'),
  );
}

function rectOf(element: FakeElement): Rect {
  const rect = element.getBoundingClientRect();
  return {
    x: rect.left,
    y: rect.top,
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    right: rect.right,
    bottom: rect.bottom,
  };
}

function gapBetween(a: Rect, b: Rect): number {
  const dx = Math.max(0, a.left - b.right, b.left - a.right);
  const dy = Math.max(0, a.top - b.bottom, b.top - a.bottom);
  return Math.hypot(dx, dy);
}

function intersects(a: Rect, b: Rect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function feedbackState(button: FakeElement): 'right' | 'wrong' | 'neutral' {
  if (button.classList.contains('wrong') || button.dataset.state === 'wrong') return 'wrong';
  if (button.classList.contains('right') || button.dataset.state === 'right') return 'right';
  const label = button.getAttribute('aria-label') ?? '';
  if (label !== button.textContent && /wrong|incorrect|miss|fail/iu.test(label)) return 'wrong';
  if (label !== button.textContent && /right|correct|good/iu.test(label)) return 'right';
  return 'neutral';
}

/** A fake sheet loader with separate successful and failed load paths. */
class FakeSheetLoader {
  readonly loaded = new Set<string>();
  readonly failed: string[] = [];

  constructor(private readonly healthy: boolean) {}

  async load(key: string): Promise<void> {
    if (!this.healthy) {
      this.failed.push(key);
      throw new Error(`sheet failed: ${key}`);
    }
    this.loaded.add(key);
  }

  ready(key: string): boolean {
    return [...this.loaded].some((loaded) => key === loaded || key.endsWith(`:${loaded}`));
  }
}

interface MagicMount {
  hook(): {
    state(): {
      round: {
        wordId: string;
        prompt: string;
        castle: number;
        enemyId: string;
        choices: { index: number; wordId: string; term: string }[];
      } | null;
      missiles: unknown[];
      casts: number;
    };
  };
  document: FakeDocument;
  sceneEvents: FakeEvents;
  scaleEvents: FakeEvents;
  windowListenerCount(type: string): number;
  spriteKeys: string[];
  textureKeys: string[];
  fireResize(cssW: number, cssH: number): void;
  restore(): void;
}

/** Mounts the real Magic Defense 2D scene with a fake Phaser loader and scene events. */
function mountMagicDefense(cssW: number, cssH: number, loader: FakeSheetLoader): MagicMount {
  const installed = installFakeDom(cssW, cssH);
  const [gameW, gameH] = fitGameSize(cssW, cssH);
  const timeouts: ReturnType<typeof setTimeout>[] = [];
  const later = (fn: () => void): void => {
    timeouts.push(setTimeout(fn, 0));
  };
  const spriteKeys: string[] = [];
  const textureKeys: string[] = [];
  const sceneEvents = new FakeEvents();
  const gameEvents = new FakeEvents();
  const scaleEvents = new FakeEvents();
  const canvasParent = new FakeElement('div', installed.document);
  canvasParent.customRect = { left: 0, top: 0, width: cssW, height: cssH, right: cssW, bottom: cssH };
  const canvas = new FakeElement('canvas', installed.document);
  canvas.customRect = { ...canvasParent.customRect };
  (canvas as unknown as { getContext(): unknown }).getContext = () => chainStub();
  canvasParent.append(canvas);
  const scale = {
    width: gameW,
    height: gameH,
    displaySize: { width: cssW, height: cssH },
    displayWidth: cssW,
    displayHeight: cssH,
    on: scaleEvents.on,
    once: scaleEvents.once,
    off: scaleEvents.off,
    emit: scaleEvents.emit,
    events: scaleEvents,
  };
  const scene = new Proxy(
    {
      scale,
      game: { canvas, events: gameEvents },
      sys: { game: { events: gameEvents } },
      events: sceneEvents,
      time: {
        delayedCall: (_ms: number, fn: () => void): unknown => {
          later(fn);
          return { remove: (): void => undefined };
        },
      },
      tweens: {
        add: (config: { onComplete?: () => void }): unknown => {
          later(() => config.onComplete?.());
          return { stop: (): void => undefined };
        },
      },
      textures: {
        exists: (key: string): boolean => loader.ready(key),
        addCanvas: (key: string): void => {
          textureKeys.push(key);
        },
      },
      add: new Proxy(
        {
          graphics: (): FakeGraphics => new FakeGraphics(),
          text: (x: number, y: number, value: string, style?: { fontSize?: string }): FakeText =>
            new FakeText(x, y, value, style),
          container: (x: number, y: number, list: unknown[] = []): FakeContainer =>
            new FakeContainer(x, y, list),
          sprite: (...args: unknown[]): unknown => {
            if (typeof args[2] === 'string') spriteKeys.push(args[2]);
            return chainStub();
          },
        },
        {
          get: (target, property) =>
            property in target ? (target as Record<string | symbol, unknown>)[property] : chainStub(),
        },
      ),
    },
    {
      get: (target, property) =>
        property in target ? (target as Record<string | symbol, unknown>)[property] : chainStub(),
    },
  );
  const avatarIds = ['avatar-base.idle', 'avatar-base.cast'];
  const edition = {
    id: 'primary-chibi-2d',
    bindings: Object.fromEntries(avatarIds.map((id) => [id, { pack: 'primary-chibi-2d', file: id }])),
    pack: {
      files: Object.fromEntries(
        avatarIds.map((id) => [id, { id, animations: { idle: { frames: [0] }, cast: { frames: [0] } } }]),
      ),
    },
  };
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
    host: { toggleMute: (): boolean => false, openStory: (): void => undefined },
    complete: (): void => undefined,
  };
  const config = createGameConfig(ctx as never) as unknown as {
    scene: { create(this: unknown): void };
  };
  config.scene.create.call(scene);
  const hook = (): MagicMount['hook'] extends () => infer T ? T : never =>
    (installed.window as { __apk3dView2d?: MagicMount['hook'] extends () => infer T ? T : never })
      .__apk3dView2d as MagicMount['hook'] extends () => infer T ? T : never;
  const fireResize = (nextW: number, nextH: number): void => {
    // Phaser FIT keeps the logical game size and letterboxes the displayed canvas.
    const fit = Math.min(nextW / gameW, nextH / gameH);
    const displayW = gameW * fit;
    const displayH = gameH * fit;
    const left = (nextW - displayW) / 2;
    const top = (nextH - displayH) / 2;
    Object.assign(scale, {
      displaySize: { width: displayW, height: displayH },
      displayWidth: displayW,
      displayHeight: displayH,
    });
    Object.assign(canvas.customRect!, {
      left,
      top,
      width: displayW,
      height: displayH,
      right: left + displayW,
      bottom: top + displayH,
    });
    Object.assign(canvasParent.customRect!, {
      left: 0,
      top: 0,
      width: nextW,
      height: nextH,
      right: nextW,
      bottom: nextH,
    });
    installed.window.innerWidth = nextW;
    installed.window.innerHeight = nextH;
    (installed.window.emit as (type: string) => void)('resize');
    scaleEvents.emit('resize', { width: gameW, height: gameH });
    sceneEvents.emit('resize', { width: gameW, height: gameH });
  };
  return {
    hook: hook as MagicMount['hook'],
    document: installed.document,
    sceneEvents,
    scaleEvents,
    windowListenerCount: installed.listenerCount,
    spriteKeys,
    textureKeys,
    fireResize,
    restore: (): void => {
      for (const timeout of timeouts) clearTimeout(timeout);
      installed.restore();
    },
  };
}

async function waitFor(check: () => boolean, label: string, timeoutMs = 5000): Promise<void> {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) expect(check(), label).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

async function waitForRound(mounted: MagicMount, label: string): Promise<void> {
  await waitFor(() => Boolean(mounted.hook()?.state().round), label);
}

async function waitForAnswers(mounted: MagicMount, label: string): Promise<FakeElement[]> {
  await waitFor(() => answerButtons(mounted.document).length > 0, label);
  return answerButtons(mounted.document);
}

function stripped(path: string): string {
  return readSrc(path)
    .replace(/\/\*[\s\S]*?\*\//gu, '')
    .replace(/(^|\s)\/\/.*$/gmu, '$1');
}

function sourceFiles(directory: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(path));
    else if (entry.name.endsWith('.ts')) out.push(path);
  }
  return out;
}

describe('A-R7-2/F16: native answers are opt-in for Magic Defense only', () => {
  it('a default Card2D leaves the host DOM unchanged and keeps canvas targets', () => {
    const mounted = mountCard(390, 844);
    try {
      const beforeElements = mounted.document.elements.length;
      const beforeChildren = mounted.document.body.children.length;
      const beforePosition = mounted.parent.style.position;
      mounted.card.begin();
      void mounted.card.choose([
        { id: 'right', text: 'right' },
        { id: 'wrong', text: 'wrong' },
        { id: 'other', text: 'other' },
      ]);
      expect(mounted.document.elements.length, 'default Card2D creates no DOM nodes').toBe(beforeElements);
      expect(mounted.document.body.children.length, 'default Card2D leaves the body unchanged').toBe(
        beforeChildren,
      );
      expect(mounted.parent.style.position, 'default Card2D leaves host styles unchanged').toBe(
        beforePosition,
      );
      expect(mounted.card.targets.length, 'canvas pointer targets remain').toBe(3);
    } finally {
      mounted.restore();
    }
  });

  it('the nativeAnswers opt-in creates the overlay and shutdown detaches it', async () => {
    const direct = mountCard(390, 844, true);
    try {
      direct.card.begin();
      void direct.card.choose([
        { id: '0', text: 'cat' },
        { id: '1', text: 'dog' },
        { id: '2', text: 'bird' },
      ]);
      expect(answerButtons(direct.document).length, 'opt-in creates native answers').toBe(3);
      expect(
        answerButtons(direct.document).every((button) =>
          button.parentElement?.classList.contains('apk2d-answers'),
        ),
        'native answers are attached to the overlay',
      ).toBe(true);
    } finally {
      direct.restore();
    }

    const loader = new FakeSheetLoader(false);
    const mounted = mountMagicDefense(390, 844, loader);
    try {
      await waitForRound(mounted, 'Magic Defense reaches a round');
      const buttons = await waitForAnswers(mounted, 'Magic Defense creates native answers');
      expect(buttons.length, 'Magic Defense opts in to native answers').toBeGreaterThan(0);
      mounted.sceneEvents.emit('shutdown');
      expect(
        buttons.every(
          (button) =>
            button.parentElement?.classList.contains('apk2d-answers') &&
            button.parentElement.parentElement === null,
        ),
        'shutdown detaches the native overlay',
      ).toBe(true);
    } finally {
      mounted.restore();
    }
  }, 15000);

  it('Magic Defense passes nativeAnswers: true at its Card2D construction', () => {
    expect(stripped('src/games/magic-defense/view2d/game.ts')).toMatch(/\bnativeAnswers\s*:\s*true\b/u);
  });

  it('no other game passes the nativeAnswers opt-in', () => {
    const offenders: string[] = [];
    for (const path of sourceFiles(join(ROOT, 'src/games'))) {
      if (path.includes('/magic-defense/')) continue;
      const source = readFileSync(path, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//gu, '')
        .replace(/(^|\s)\/\/.*$/gmu, '$1');
      if (/\bnew\s+Card2D\s*\(/u.test(source) && /\bnativeAnswers\s*:\s*true\b/u.test(source)) {
        offenders.push(path.slice(ROOT.length + 1));
      }
    }
    expect(offenders, 'only Magic Defense opts in to native answers').toEqual([]);
  });
});

describe('A-R7-1/F17: only failed avatar sheets select the 2D silhouette', () => {
  const avatarIds = ['avatar-base.idle', 'avatar-base.cast'];

  it('a successful fake sheet load uses the real avatar texture', async () => {
    const loader = new FakeSheetLoader(true);
    await Promise.all(avatarIds.map((id) => loader.load(id)));
    await Promise.all(avatarIds.map((id) => loader.load(`apk:primary-chibi-2d:${id}`)));
    const mounted = mountMagicDefense(390, 844, loader);
    try {
      await waitFor(() => mounted.spriteKeys.length > 0, 'the avatar actor is created');
      expect(loader.failed, 'the healthy fake loader fails no sheet').toEqual([]);
      expect(mounted.textureKeys.filter((key) => /silhouette/iu.test(key))).toEqual([]);
      expect(mounted.spriteKeys[0], 'healthy sheets display the real avatar idle texture').toBe(
        'apk:primary-chibi-2d:avatar-base.idle',
      );
    } finally {
      mounted.restore();
    }
  }, 15000);

  it('a failed fake sheet load uses the neutral silhouette', async () => {
    const loader = new FakeSheetLoader(false);
    const results = await Promise.allSettled(avatarIds.map((id) => loader.load(id)));
    expect(
      results.every((result) => result.status === 'rejected'),
      'both sheet loads fail',
    ).toBe(true);
    const mounted = mountMagicDefense(390, 844, loader);
    try {
      await waitFor(() => mounted.spriteKeys.length > 0, 'the fallback actor is created');
      expect(
        mounted.textureKeys.some((key) => /silhouette/iu.test(key)) ||
          mounted.spriteKeys.some((key) => /silhouette/iu.test(key)),
        'failed sheets display the neutral silhouette',
      ).toBe(true);
    } finally {
      mounted.restore();
    }
  }, 15000);
});

describe('A-R7-3: resize repositions answers without resetting the round', () => {
  it('portrait to landscape and back keeps the round and held missiles inside the viewport', async () => {
    const mounted = mountMagicDefense(390, 844, new FakeSheetLoader(false));
    try {
      await waitForRound(mounted, 'a round is showing before resize');
      const before = mounted.hook().state();
      expect(before.missiles.length, 'held missiles exist before resize').toBeGreaterThan(0);
      for (const [cssW, cssH] of [
        [844, 390],
        [390, 844],
      ] as const) {
        mounted.fireResize(cssW, cssH);
        await new Promise((resolve) => setTimeout(resolve, 100));
        const after = mounted.hook().state();
        expect(after.round, 'resize keeps the same question').toEqual(before.round);
        expect(after.missiles, 'resize keeps every held missile').toEqual(before.missiles);
        expect(after.casts, 'resize casts no answer').toBe(before.casts);
        const buttons = answerButtons(mounted.document);
        expect(buttons.length, 'resize keeps the native answers').toBeGreaterThan(0);
        for (const button of buttons) {
          const rect = rectOf(button);
          expect(
            rect.left >= 0 && rect.top >= 0 && rect.right <= cssW && rect.bottom <= cssH,
            `answer stays inside ${cssW}x${cssH}: ${JSON.stringify(rect)}`,
          ).toBe(true);
        }
      }
    } finally {
      mounted.restore();
    }
  }, 15000);
});

describe('A-R7-3/F18: unanswered rotation keeps usable answer geometry', () => {
  it('an unanswered portrait-landscape-portrait rotation keeps separated targets and the same round', async () => {
    const mounted = mountMagicDefense(390, 844, new FakeSheetLoader(false));
    try {
      await waitForRound(mounted, 'a round is showing before resize');
      await waitForAnswers(mounted, 'native answers are ready before resize');
      await new Promise((resolve) => setTimeout(resolve, 100));
      const current = mounted.hook().state();
      const before = JSON.parse(JSON.stringify(current)) as typeof current;
      const beforeButtons = answerButtons(mounted.document);
      expect(before.casts, 'the round is unanswered before resize').toBe(0);
      expect(before.missiles.length, 'held missiles exist before resize').toBeGreaterThan(0);
      expect(beforeButtons.length, 'native answers exist before resize').toBeGreaterThan(0);
      const ids = beforeButtons.map((button) => button.dataset.id);
      const assertLayout = (cssW: number, cssH: number, stage: string): void => {
        const active = answerButtons(mounted.document);
        expect(
          active.map((button) => button.dataset.id),
          `${stage} keeps the answer identities`,
        ).toEqual(ids);
        for (const [index, button] of active.entries()) {
          expect(button, `${stage} keeps the same answer node ${index}`).toBe(beforeButtons[index]!);
          const rect = rectOf(button);
          expect(
            rect.left >= 0 && rect.top >= 0 && rect.right <= cssW && rect.bottom <= cssH,
            `${stage} answer ${index} stays inside ${cssW}x${cssH}: ${JSON.stringify(rect)}`,
          ).toBe(true);
          expect(rect.width, `${stage} answer ${index} keeps 44 CSS px width`).toBeGreaterThanOrEqual(44);
          expect(rect.height, `${stage} answer ${index} keeps 44 CSS px height`).toBeGreaterThanOrEqual(44);
        }
        for (let index = 0; index < active.length - 1; index++) {
          expect(
            gapBetween(rectOf(active[index]!), rectOf(active[index + 1]!)),
            `${stage} adjacent answers ${index} and ${index + 1} keep an 8 CSS px gap`,
          ).toBeGreaterThanOrEqual(8);
        }
      };
      assertLayout(390, 844, 'initial portrait');
      for (const [cssW, cssH, stage] of [
        [844, 390, 'rotated landscape'],
        [390, 844, 'restored portrait'],
      ] as const) {
        mounted.fireResize(cssW, cssH);
        await new Promise((resolve) => setTimeout(resolve, 100));
        const after = mounted.hook().state();
        expect(after.round, `${stage} keeps the same question`).toEqual(before.round);
        expect(after.missiles, `${stage} keeps every held missile`).toEqual(before.missiles);
        expect(after.casts, `${stage} casts no answer`).toBe(0);
        assertLayout(cssW, cssH, stage);
      }
    } finally {
      mounted.restore();
    }
  }, 15000);
});

describe('F18: answer targets keep 44 CSS px and an 8 CSS px FIT-scaled gap', () => {
  it.each([
    [390, 844],
    [844, 390],
    [1280, 720],
  ])('answers at %dx%d keep their minimum size and separation', (cssW, cssH) => {
    const mounted = mountCard(cssW, cssH, true);
    try {
      const [gameW] = fitGameSize(cssW, cssH);
      const fitScale = cssW / gameW;
      expect(fitScale, 'FIT scale converts game pixels to CSS pixels').toBeGreaterThan(0);
      mounted.card.begin();
      void mounted.card.choose([
        { id: '0', text: 'cat' },
        { id: '1', text: 'dog' },
        { id: '2', text: 'bird' },
      ]);
      const rects = answerButtons(mounted.document).map(rectOf);
      expect(rects.length, 'three answer targets exist').toBe(3);
      for (const rect of rects) {
        expect(rect.width, 'answer width meets 44 CSS px').toBeGreaterThanOrEqual(44);
        expect(rect.height, 'answer height meets 44 CSS px').toBeGreaterThanOrEqual(44);
        expect(rect.left >= 0 && rect.top >= 0 && rect.right <= cssW && rect.bottom <= cssH).toBe(true);
      }
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          expect(
            gapBetween(rects[i]!, rects[j]!),
            `answers ${i} and ${j} keep an 8 CSS px gap at ${cssW}x${cssH}`,
          ).toBeGreaterThanOrEqual(8);
        }
      }
    } finally {
      mounted.restore();
    }
  });
});

describe('A-R9-1: shutdown removes every Card2D resize listener', () => {
  it('scene shutdown leaves no resize listener on the scale manager or window', async () => {
    const mounted = mountMagicDefense(390, 844, new FakeSheetLoader(false));
    try {
      await waitForAnswers(mounted, 'native answers register resize listeners');
      expect(
        mounted.scaleEvents.listenerCount('resize'),
        'the scale manager has a resize listener',
      ).toBeGreaterThan(0);
      expect(mounted.windowListenerCount('resize'), 'the window has a resize listener').toBeGreaterThan(0);
      mounted.sceneEvents.emit('shutdown');
      expect(mounted.scaleEvents.listenerCount('resize'), 'shutdown removes the scale resize listener').toBe(
        0,
      );
      expect(mounted.windowListenerCount('resize'), 'shutdown removes the window resize listener').toBe(0);
    } finally {
      mounted.restore();
    }
  }, 15000);
});

describe('F19: native feedback matches the canvas card', () => {
  it('a wrong answer marks the picked button wrong and the right button right', async () => {
    const mounted = mountCard(390, 844, true);
    try {
      mounted.card.begin();
      const picked = mounted.card.choose([
        { id: 'right', text: 'right' },
        { id: 'wrong', text: 'wrong' },
        { id: 'other', text: 'other' },
      ]);
      const buttons = answerButtons(mounted.document);
      buttons.find((button) => button.textContent === 'wrong')!.click();
      await expect(picked).resolves.toBe('wrong');
      mounted.card.markChoice('wrong', false, 'right');
      expect(feedbackState(buttons.find((button) => button.textContent === 'wrong')!)).toBe('wrong');
      expect(feedbackState(buttons.find((button) => button.textContent === 'right')!)).toBe('right');
      expect(feedbackState(buttons.find((button) => button.textContent === 'other')!)).toBe('neutral');
    } finally {
      mounted.restore();
    }
  });

  it('a correct answer marks only the picked button right', async () => {
    const mounted = mountCard(390, 844, true);
    try {
      mounted.card.begin();
      const picked = mounted.card.choose([
        { id: 'right', text: 'right' },
        { id: 'wrong', text: 'wrong' },
        { id: 'other', text: 'other' },
      ]);
      const buttons = answerButtons(mounted.document);
      buttons.find((button) => button.textContent === 'right')!.click();
      await expect(picked).resolves.toBe('right');
      mounted.card.markChoice('right', true, 'right');
      expect(feedbackState(buttons.find((button) => button.textContent === 'right')!)).toBe('right');
      expect(feedbackState(buttons.find((button) => button.textContent === 'wrong')!)).toBe('neutral');
      expect(feedbackState(buttons.find((button) => button.textContent === 'other')!)).toBe('neutral');
    } finally {
      mounted.restore();
    }
  });

  it('Magic Defense supplies the right term to the native feedback state', async () => {
    const original = Card2D.prototype.markChoice;
    const calls: { pickedId: string; correct: boolean; correctText: string }[] = [];
    Card2D.prototype.markChoice = function (pickedId: string, correct: boolean, correctText: string): void {
      calls.push({ pickedId, correct, correctText });
      original.call(this, pickedId, correct, correctText);
    };
    const mounted = mountMagicDefense(390, 844, new FakeSheetLoader(false));
    try {
      await waitForRound(mounted, 'a round is showing before feedback');
      const round = mounted.hook().state().round!;
      const wrong = round.choices.find((choice) => choice.wordId !== round.wordId)!;
      const right = round.choices.find((choice) => choice.wordId === round.wordId)!;
      const buttons = await waitForAnswers(mounted, 'native answers exist before feedback');
      buttons.find((button) => button.textContent === wrong.term)!.click();
      await waitFor(() => calls.length > 0, 'the wrong cast reaches Card2D.markChoice');
      expect(calls[0]!.correct, 'the native layer receives a wrong result').toBe(false);
      expect(calls[0]!.correctText, 'the native layer receives the right answer text').toBe(right.term);
    } finally {
      Card2D.prototype.markChoice = original;
      mounted.restore();
    }
  }, 15000);

  it('feedback moves native buttons with the chips and never covers the feedback marker', async () => {
    const mounted = mountCard(390, 844, true);
    try {
      const [gameW] = fitGameSize(390, 844);
      const scale = 390 / gameW;
      mounted.card.begin();
      const picked = mounted.card.choose([
        { id: 'right', text: 'right' },
        { id: 'wrong', text: 'wrong' },
        { id: 'other', text: 'other' },
      ]);
      const buttons = answerButtons(mounted.document);
      buttons.find((button) => button.textContent === 'wrong')!.click();
      await expect(picked).resolves.toBe('wrong');
      mounted.card.markChoice('wrong', false, 'right');
      await mounted.card.feedback(false, '<b>Try again</b>');
      const targets = new Map(mounted.card.targets.map((target) => [target.id, target]));
      for (const button of answerButtons(mounted.document)) {
        const target = targets.get(button.textContent)!;
        expect(target, `${button.textContent} keeps a canvas target`).toBeDefined();
        const rect = rectOf(button);
        expect(rect.left + rect.width / 2, `${button.textContent} follows the canvas chip x`).toBeCloseTo(
          target.x * scale,
          1,
        );
        expect(rect.top + rect.height / 2, `${button.textContent} follows the canvas chip y`).toBeCloseTo(
          target.y * scale,
          1,
        );
      }
      const feedbackGraphic = mounted.graphics.find((graphic) =>
        graphic.ops.some((operation) => operation.fill === 0xfbe7e2),
      );
      expect(feedbackGraphic, 'the canvas feedback marker exists').toBeDefined();
      const operation = feedbackGraphic!.ops.find((op) => op.fill === 0xfbe7e2)!;
      const box = mounted.containers.find((container) => container.list.includes(feedbackGraphic))!;
      const marker: Rect = {
        x: (box.x + operation.x) * scale,
        y: (box.y + operation.y) * scale,
        left: (box.x + operation.x) * scale,
        top: (box.y + operation.y) * scale,
        width: operation.width * scale,
        height: operation.height * scale,
        right: (box.x + operation.x + operation.width) * scale,
        bottom: (box.y + operation.y + operation.height) * scale,
      };
      for (const button of answerButtons(mounted.document)) {
        expect(intersects(rectOf(button), marker), 'native answers do not cover feedback').toBe(false);
      }
    } finally {
      mounted.restore();
    }
  });
});

let mageGltf: GLTF;

beforeAll(async () => {
  const real = globalThis as Record<string, unknown>;
  const previousSelf = real.self;
  const previousBitmap = real.createImageBitmap;
  real.self = real;
  real.createImageBitmap = async (): Promise<unknown> => ({ width: 1, height: 1, close: () => undefined });
  try {
    const bytes = readFileSync(join(ROOT, 'demo/public/models/skeleton-mage.glb'));
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    mageGltf = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    );
  } finally {
    if (previousSelf === undefined) delete real.self;
    else real.self = previousSelf;
    if (previousBitmap === undefined) delete real.createImageBitmap;
    else real.createImageBitmap = previousBitmap;
  }
}, 15000);

function simpleGltf(size: readonly [number, number, number]): GLTF {
  const scene = new THREE.Group();
  scene.add(
    new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color: 0x888888 })),
  );
  return { scene, animations: [] } as unknown as GLTF;
}

function makeHudRoot(
  cssW: number,
  cssH: number,
  document: FakeDocument,
  stage: any,
): {
  root: HudRoot;
  el: FakeElement;
  anchors: Map<FakeElement, () => { x: number; y: number; visible: boolean }>;
} {
  const el = new FakeElement('div', document);
  el.measuredWidth = cssW;
  el.measuredHeight = cssH;
  el.customRect = { left: 0, top: 0, width: cssW, height: cssH, right: cssW, bottom: cssH };
  const root = new HudRoot(el as unknown as HTMLElement, stage as Stage3D);
  const anchors = (
    root as unknown as {
      anchors: Map<FakeElement, () => { x: number; y: number; visible: boolean }>;
    }
  ).anchors;
  return { root, el, anchors };
}

function make3dStage(cssW: number, cssH: number, profile: 'compact' | 'wide'): any {
  const canvas = new FakeElement('canvas');
  canvas.measuredWidth = cssW;
  canvas.measuredHeight = cssH;
  canvas.customRect = { left: 0, top: 0, width: cssW, height: cssH, right: cssW, bottom: cssH };
  const stage = Object.create(Stage3D.prototype) as any;
  const models = new Map<string, GLTF>([
    ['avatar-base', simpleGltf([0.5, 1, 0.4])],
    ['fireball', simpleGltf([0.3, 0.3, 0.3])],
    ['grass-ground', simpleGltf([4, 0.1, 4])],
    ['hill-slope', simpleGltf([2, 2, 2])],
    ['rampart', simpleGltf([1, 3.67, 1])],
    ['skeleton-mage', mageGltf],
  ]);
  Object.assign(stage, {
    canvas,
    camera: new THREE.PerspectiveCamera(38, 1, 0.1, 150),
    tmp: new THREE.Vector3(),
    scene: new THREE.Scene(),
    pose: { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 38 },
    actors: [] as any[],
    timeline: {
      wait: async (): Promise<void> => undefined,
      tween: async (_seconds: number, update: (value: number) => void): Promise<void> => update(1),
    },
    loader: {
      modelPath: (name: string): string => name,
      presetPath: (name: string): string => name,
      preload: async (): Promise<{ missing: string[] }> => ({ missing: [] }),
      load: async (name: string): Promise<GLTF> => models.get(name)!,
      get: (name: string): GLTF | undefined => models.get(name),
      texture: async (): Promise<THREE.Texture> => new THREE.Texture(),
    },
    setRig: (rig: unknown): void => {
      stage.__rig = rig;
    },
    onFrame: (fn: (dt: number, time: number) => void): (() => void) => {
      stage.__updaters.push(fn);
      return (): void => {
        stage.__updaters = stage.__updaters.filter((item: unknown) => item !== fn);
      };
    },
    addActor: (actor: any): any => {
      stage.actors.push(actor);
      stage.scene.add(actor.root);
      return actor;
    },
    removeActor: (actor: any): void => {
      stage.actors = stage.actors.filter((item: any) => item !== actor);
      actor.dispose();
    },
    addSun: (): void => undefined,
    shake: (): void => undefined,
    __updaters: [] as ((dt: number, time: number) => void)[],
    __free: profile === 'compact' ? ([0, 0, 1, 0.55] as const) : ([0, 0, 0.56, 1] as const),
    __updateCamera: (): void => {
      stage.setFreeArea(stage.__free);
      stage.__rig.update(0, stage.pose);
      stage.camera.position.copy(stage.pose.pos);
      stage.camera.fov = stage.pose.fov;
      stage.camera.lookAt(stage.pose.look);
      stage.camera.updateProjectionMatrix();
      stage.camera.updateMatrixWorld(true);
      stage.scene.updateMatrixWorld(true);
    },
  });
  return stage;
}

function projectedActorRect(stage: any, actor: any): Rect {
  const box = new THREE.Box3().setFromObject(actor.root, true);
  const points: { x: number; y: number }[] = [];
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        points.push(stage.screenOfPoint(new THREE.Vector3(x, y, z)));
      }
    }
  }
  const left = Math.min(...points.map((point) => point.x));
  const right = Math.max(...points.map((point) => point.x));
  const top = Math.min(...points.map((point) => point.y));
  const bottom = Math.max(...points.map((point) => point.y));
  return { x: left, y: top, left, top, width: right - left, height: bottom - top, right, bottom };
}

function displayedTagRect(element: FakeElement): Rect {
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const centerX = Number.parseFloat(element.style.left ?? '') || 0;
  const bottom = Number.parseFloat(element.style.top ?? '') || 0;
  const left = centerX - width / 2;
  const top = bottom - height;
  return { x: left, y: top, left, top, width, height, right: left + width, bottom };
}

/** Measures the real HUD children in the status row; the fake DOM has no flex layout engine. */
function statusKeepOutRects(status: FakeElement, cssW: number): { name: string; rect: Rect }[] {
  const progress = status.querySelector('.place');
  const story = status.querySelector('[data-story]');
  const sound = status.querySelector('[data-mute]');
  expect(progress, 'the progress panel exists').not.toBeNull();
  expect(story, 'the Story button exists').not.toBeNull();
  expect(sound, 'the Sound button exists').not.toBeNull();
  const touch = Number.parseFloat(status.style['--md-touch'] ?? '') || 44;
  const top = 10;
  const soundLeft = cssW - 10 - touch;
  const storyLeft = soundLeft - 8 - touch;
  const setRect = (element: FakeElement, left: number, width: number): void => {
    element.measuredWidth = width;
    element.measuredHeight = touch;
    element.customRect = { left, top, width, height: touch, right: left + width, bottom: top + touch };
  };
  setRect(sound!, soundLeft, touch);
  setRect(story!, storyLeft, touch);
  setRect(progress!, 10, Math.max(0, storyLeft - 18));
  return [
    { name: 'progress', rect: rectOf(progress!) },
    { name: 'Story', rect: rectOf(story!) },
    { name: 'Sound', rect: rectOf(sound!) },
  ];
}

function longestThai(): string {
  let longest = '';
  for (const id of STORY_IDS) {
    const story = loadStory(id) as unknown as { vocabulary?: { translation?: unknown }[] };
    expect(Array.isArray(story.vocabulary), `${id} holds vocabulary`).toBe(true);
    for (const word of story.vocabulary!) {
      const translation = typeof word.translation === 'string' ? word.translation : '';
      if (/[ก-๿]/u.test(translation) && translation.length > longest.length) longest = translation;
    }
  }
  expect(longest.length, 'a longest Thai label exists').toBeGreaterThan(0);
  return longest;
}

describe('F20: projected mage rectangles and measured Thai tags stay disjoint', () => {
  it('the longest Thai label clears every mage at all three viewports and measured sizes', async () => {
    const thai = longestThai();
    const collisions: string[] = [];
    for (const [cssW, cssH, profile] of [
      [390, 844, 'compact'],
      [844, 390, 'wide'],
      [1280, 720, 'wide'],
    ] as const) {
      const installed = installFakeDom(cssW, cssH);
      const stage = make3dStage(cssW, cssH, profile);
      const { root, el, anchors } = makeHudRoot(cssW, cssH, installed.document, stage);
      let instance: Awaited<ReturnType<typeof createGame>> | undefined;
      try {
        const ctx = {
          stage,
          hud: root,
          audio: { play: (): void => undefined, music: (): void => undefined },
          i18n: { scope: (): { t: (key: string) => string } => ({ t: (key: string) => key }) },
          input: loadStory('pip-and-the-red-car'),
          edition: {},
          seed: 2,
          sessionMode: 'story',
          composition: { profile, safe: { x: 0, y: 0, width: cssW, height: cssH } },
          options: { helper: true, hero: 'knight', looks: {} },
          host: {},
          complete: (): void => undefined,
          diagnostic: (): void => undefined,
        };
        instance = await createGame(ctx as never);
        instance.start();
        await waitFor(
          () => anchors.size === 2 && root.card.visible,
          `settled tags and card at ${cssW}x${cssH}`,
        );
        const status = el.querySelector('.md-status');
        expect(status, 'the status panel exists').not.toBeNull();
        status!.measuredHeight = 59;
        status!.customRect = { left: 0, top: 0, width: cssW, height: 59, right: cssW, bottom: 59 };
        const settleHud = (): void => {
          for (let frame = 0; frame < 20; frame++) (root as unknown as { place(): void }).place();
        };
        stage.__updateCamera();
        settleHud();
        const mages = stage.actors.filter((actor: any) => actor.kind === 'skeleton-mage');
        expect(mages.length, 'projected mage actors exist').toBeGreaterThan(0);
        const mageRects = mages.map((mage: any) => projectedActorRect(stage, mage));
        for (const mageRect of mageRects) {
          expect(mageRect.width > 0 && mageRect.height > 0, 'projected mage rectangle has area').toBe(true);
        }
        expect(
          [...anchors.keys()].some((element) => element.textContent.includes(thai)),
          'the longest Thai label is displayed',
        ).toBe(true);
        for (const enlargement of [0, 1]) {
          for (const element of anchors.keys()) {
            if (enlargement === 1) {
              element.measuredWidth = element.offsetWidth + 24;
              element.measuredHeight = element.offsetHeight + 12;
            }
            settleHud();
            const tagRect = displayedTagRect(element);
            expect(tagRect.width > 0 && tagRect.height > 0, 'measured tag rectangle has area').toBe(true);
            for (const [index, mageRect] of mageRects.entries()) {
              if (intersects(tagRect, mageRect)) {
                collisions.push(
                  `${cssW}x${cssH} size=${enlargement} tag=${JSON.stringify(tagRect)} mage${index}=${JSON.stringify(mageRect)}`,
                );
              }
            }
          }
        }
      } finally {
        await instance?.destroy();
        root.dispose();
        installed.restore();
      }
    }
    expect(collisions, 'no displayed Thai tag intersects a projected mage rectangle').toEqual([]);
  }, 30000);
});

describe('F21: projected Thai tags clear HUD controls, progress, and mages', () => {
  it('the longest Thai label clears every HUD and mage rectangle at all three viewports', async () => {
    const thai = longestThai();
    const collisions: string[] = [];
    for (const [cssW, cssH, profile] of [
      [390, 844, 'compact'],
      [844, 390, 'wide'],
      [1280, 720, 'wide'],
    ] as const) {
      const installed = installFakeDom(cssW, cssH);
      const stage = make3dStage(cssW, cssH, profile);
      const { root, el, anchors } = makeHudRoot(cssW, cssH, installed.document, stage);
      let instance: Awaited<ReturnType<typeof createGame>> | undefined;
      try {
        const ctx = {
          stage,
          hud: root,
          audio: { play: (): void => undefined, music: (): void => undefined },
          i18n: { scope: (): { t: (key: string) => string } => ({ t: (key: string) => key }) },
          input: loadStory('pip-and-the-red-car'),
          edition: {},
          seed: 2,
          sessionMode: 'story',
          composition: { profile, safe: { x: 0, y: 0, width: cssW, height: cssH } },
          options: { helper: true, hero: 'knight', looks: {} },
          host: { openStory: (): void => undefined, toggleMute: (): boolean => false },
          complete: (): void => undefined,
          diagnostic: (): void => undefined,
        };
        instance = await createGame(ctx as never);
        instance.start();
        await waitFor(
          () => anchors.size === 2 && root.card.visible,
          `settled tags and card at ${cssW}x${cssH}`,
        );
        const status = el.querySelector('.md-status');
        expect(status, 'the status panel exists').not.toBeNull();
        const hudRects = statusKeepOutRects(status!, cssW);
        const settleHud = (): void => {
          for (let frame = 0; frame < 20; frame++) (root as unknown as { place(): void }).place();
        };
        stage.__updateCamera();
        settleHud();
        const mages = stage.actors.filter((actor: any) => actor.kind === 'skeleton-mage');
        expect(mages.length, 'projected mage actors exist').toBeGreaterThan(0);
        const keepOuts = [
          ...hudRects,
          ...mages.map((mage: any, index: number) => ({
            name: `mage${index}`,
            rect: projectedActorRect(stage, mage),
          })),
        ];
        for (const keep of keepOuts) {
          expect(keep.rect.width > 0 && keep.rect.height > 0, `${keep.name} rectangle has area`).toBe(true);
        }
        expect(
          [...anchors.keys()].some((element) => element.textContent.includes(thai)),
          'the longest Thai label is displayed',
        ).toBe(true);
        for (const enlargement of [0, 1]) {
          for (const element of anchors.keys()) {
            if (enlargement === 1) {
              element.measuredWidth = element.offsetWidth + 24;
              element.measuredHeight = element.offsetHeight + 12;
            }
            settleHud();
            const tagRect = displayedTagRect(element);
            for (const keep of keepOuts) {
              if (intersects(tagRect, keep.rect)) {
                collisions.push(
                  `${cssW}x${cssH} size=${enlargement} tag=${JSON.stringify(tagRect)} ${keep.name}=${JSON.stringify(keep.rect)}`,
                );
              }
            }
          }
        }
      } finally {
        await instance?.destroy();
        root.dispose();
        installed.restore();
      }
    }
    expect(collisions, 'no displayed Thai tag intersects a HUD or mage rectangle').toEqual([]);
  }, 30000);
});

// ---------------------------------------------------------------------------
// A-R8-CSS: the Magic Defense scroll-clip rule stays inside the Magic Defense layer.
//
// Review A at 887394d1: `.apk3d-layer { overflow: hidden }` in magic-defense.css matches the
// shared factory layer of every 3D cartridge, so loading the Magic Defense stylesheet changes
// the layout of every other 3D game. The clip must be scoped to the Magic Defense root marker
// that the view adds to its own mount element.
// ---------------------------------------------------------------------------

/** One parsed stylesheet rule: its selector list and its declaration block. */
interface CssRule {
  selectors: string[];
  declarations: string;
}

function parseCssRules(css: string): CssRule[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//gu, '');
  const rules: CssRule[] = [];
  for (const match of withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/gu)) {
    const selectors = match[1]!
      .split(',')
      .map((selector) => selector.trim())
      .filter(Boolean);
    if (selectors.length === 0) continue;
    rules.push({ selectors, declarations: match[2] ?? '' });
  }
  expect(rules.length, 'the Magic Defense stylesheet holds parsed rules').toBeGreaterThan(0);
  return rules;
}

/** True when a declaration block sets an overflow property (overflow, overflow-x, overflow-y). */
function hasOverflowDeclaration(declarations: string): boolean {
  return declarations
    .split(';')
    .map((part) => part.split(':')[0]?.trim().toLowerCase())
    .some((property) => property === 'overflow' || property === 'overflow-x' || property === 'overflow-y');
}

/**
 * A Magic Defense root marker: a class or data attribute the view adds to its own mount
 * element, so a scoped rule still clips the Magic Defense layer but never a foreign one.
 */
const MD_ROOT_MARKER = /(?:\.md-game|\.magic-defense|#magic-defense|\[data-(?:game|md)[^\]]*\])/u;

function overflowRulesOnLayer(rules: CssRule[]): CssRule[] {
  return rules.filter(
    (rule) =>
      rule.selectors.some((selector) => selector.includes('.apk3d-layer')) &&
      hasOverflowDeclaration(rule.declarations),
  );
}

/**
 * True when a selector matches a bare .apk3d-layer element with no Magic Defense ancestor:
 * the situation of every other 3D game after the Magic Defense stylesheet loads.
 */
function selectorAppliesToBareLayer(selector: string, layer: FakeElement): boolean {
  if (MD_ROOT_MARKER.test(selector)) return false;
  const parts = selector
    .split(/[\s>+~]+/u)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  const target = parts[parts.length - 1]!.replace(/:{1,2}[\w-]+(\([^)]*\))?/gu, '');
  if (!target.includes('.apk3d-layer')) return false;
  const names = layer.className.split(/\s+/u).filter(Boolean);
  for (const match of target.matchAll(/\.([\w-]+)/gu)) {
    if (!names.includes(match[1]!)) return false;
  }
  if (/#[\w-]+/u.test(target)) return false;
  if (/\[/u.test(target)) return false;
  const tag = /^([a-z][\w-]*)/iu.exec(target)?.[1];
  if (tag && tag.toLowerCase() !== 'div' && tag.toLowerCase() !== layer.tagName.toLowerCase()) return false;
  return true;
}

describe('A-R8-CSS: the scroll-clip rule is scoped to the Magic Defense layer', () => {
  const css = readSrc('src/games/magic-defense/view/magic-defense.css');
  const viewSources = [
    readSrc('src/games/magic-defense/view/hud.ts'),
    readSrc('src/games/magic-defense/view/game.ts'),
  ].join('\n');

  it('no top-level rule with the bare .apk3d-layer selector sets overflow', () => {
    const bare = overflowRulesOnLayer(parseCssRules(css)).filter((rule) =>
      rule.selectors.some((selector) => selector === '.apk3d-layer'),
    );
    expect(bare, 'bare .apk3d-layer overflow rules leak into every 3D game').toEqual([]);
  });

  it('every overflow rule on .apk3d-layer is scoped to the Magic Defense root marker', () => {
    const rules = overflowRulesOnLayer(parseCssRules(css));
    expect(rules.length, 'the stylesheet keeps one scoped scroll-clip rule').toBeGreaterThan(0);
    const unscoped = rules.filter((rule) =>
      rule.selectors.some((selector) => !MD_ROOT_MARKER.test(selector)),
    );
    expect(unscoped, 'every .apk3d-layer overflow rule carries the Magic Defense root marker').toEqual([]);
  });

  it('the view adds the root marker to its mount element, so the scoped rule takes effect', () => {
    const rules = overflowRulesOnLayer(parseCssRules(css));
    const markers = new Set<string>();
    for (const rule of rules) {
      for (const selector of rule.selectors) {
        for (const match of selector.matchAll(
          /\.md-game|\.magic-defense|#magic-defense|\[data-(?:game|md)[^\]]*\]/gu,
        )) {
          markers.add(match[0]!);
        }
      }
    }
    expect([...markers], 'the stylesheet names a Magic Defense root marker for the clip').not.toEqual([]);
    const attached = [...markers].filter((marker) => {
      const token =
        /^\[data-([a-z]+)/u.exec(marker)?.[1] ?? marker.replace(/^[.#]/u, '').split(/[^a-z0-9-]+/iu)[0];
      return (
        token !== undefined &&
        token.length > 0 &&
        new RegExp(`(root\\.el|hud\\.el)\\.(classList\\.add|setAttribute)\\([^\\n]*${token}`).test(
          viewSources,
        )
      );
    });
    expect(attached, 'the view adds its scoped clip marker to its own mount element').not.toEqual([]);
  });

  it('a .apk3d-layer outside the Magic Defense root keeps no overflow:hidden from this stylesheet', () => {
    const rules = parseCssRules(css);
    const layer = new FakeElement('div');
    layer.className = 'apk3d-layer';
    expect(layer.parentElement, 'the probed layer has no Magic Defense ancestor').toBeNull();
    const matched: string[] = [];
    for (const rule of rules) {
      if (!hasOverflowDeclaration(rule.declarations)) continue;
      for (const selector of rule.selectors) {
        if (selectorAppliesToBareLayer(selector, layer)) {
          matched.push(`${selector} { ${rule.declarations.trim()} }`);
        }
      }
    }
    expect(matched, 'no stylesheet rule gives a foreign .apk3d-layer an overflow').toEqual([]);
  });
});
