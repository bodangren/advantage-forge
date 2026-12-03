/**
 * The DOM layer of Paladin's Twin Soul, shared by the 3D view and the 2D view: the HUD band (status
 * and the Story and Sound controls), the prompt card (the find label and the Thai meaning), and one
 * native button for each shade. It holds no renderer code. Each renderer places the shade buttons
 * with its own canvas-to-CSS mapping and reads the rects of `computeLayout` from `relayout()`.
 *
 * Every text goes in with `textContent` or `setAttribute`; no content text reaches `innerHTML`.
 */
import type { ScopedI18n } from '../../../apk3d/contracts/index.js';
import type { HostServices } from '../../../apk3d/factory/index.js';
import {
  CARD_MARGIN_PX,
  CARD_MAX_WIDTH,
  TARGET_PX,
  computeLayout,
  textScaleOf,
  type Layout,
  type Rect,
  type TextScale,
} from './layout.js';
import './paladins-twin-soul.css';

export type ShadeUiState = 'standing' | 'faded' | 'diving';
export type PlayLayout = Extract<Layout, { kind: 'play' }>;

export interface OverlayOptions {
  /** The game-scoped catalog (`paladinsTwinSoul`); the overlay reads its `hud` scope. */
  i18n: ScopedI18n;
  host: HostServices | undefined;
  /** Called with the shade id when the student taps or presses a shade button. */
  onPick(id: string): void;
}

export interface Viewport {
  width: number;
  height: number;
  textScale: TextScale;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent?: HTMLElement,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  parent?.append(el);
  return el;
}

export class ChapelOverlay {
  readonly el: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly place: HTMLElement;
  private readonly courage: HTMLElement;
  private readonly twins: HTMLElement;
  private readonly card: HTMLElement;
  private readonly label: HTMLElement;
  private readonly note: HTMLElement;
  private readonly meaning: HTMLElement;
  private readonly shadeLayer: HTMLElement;
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly t: ScopedI18n['t'];
  private signature = '';
  private promptVersion = 0;
  private layout: Layout = { kind: 'cover' };

  constructor(
    parent: HTMLElement,
    private readonly options: OverlayOptions,
  ) {
    this.t = options.i18n.scope('hud').t;
    const t = this.t;
    this.el = element('div', 'pts-ui', parent);
    // Shade buttons come first in the DOM, so Tab starts on the formation; the HUD controls follow.
    this.shadeLayer = element('div', 'pts-shades', this.el);
    this.hud = element('div', 'pts-hud', this.el);
    this.hud.setAttribute('data-hud', '');
    const status = element('div', 'pts-status', this.hud);
    this.place = element('span', 'pts-chip', status);
    this.courage = element('span', 'pts-chip pts-courage', status);
    this.twins = element('span', 'pts-chip', status);
    const controls = element('div', 'pts-controls', this.hud);
    const host = options.host;
    if (host?.openStory) {
      const story = this.control(controls, 'story', '📖', t('story'));
      story.addEventListener('click', () => host.openStory?.());
    }
    if (host?.toggleMute) {
      const sound = this.control(controls, 'sound', '🔊', `${t('sound')}, ${t('soundOn')}`);
      sound.setAttribute('aria-pressed', 'false');
      sound.addEventListener('click', () => {
        const muted = host.toggleMute?.() ?? false;
        sound.textContent = muted ? '🔇' : '🔊';
        sound.setAttribute('aria-label', `${t('sound')}, ${muted ? t('soundOff') : t('soundOn')}`);
        sound.setAttribute('aria-pressed', String(muted));
      });
    }
    this.card = element('div', 'card on pts-card', this.el);
    this.card.setAttribute('data-prompt', '');
    this.card.setAttribute('role', 'status');
    this.label = element('small', 'pts-find', this.card);
    this.note = element('i', 'pts-again', this.card);
    this.note.textContent = t('again');
    this.note.style.visibility = 'hidden';
    this.meaning = element('b', 'pts-meaning', this.card);
    this.label.textContent = t('find');
  }

  private control(parent: HTMLElement, id: string, glyph: string, name: string): HTMLButtonElement {
    const button = element('button', 'pts-control', parent);
    button.type = 'button';
    button.setAttribute('data-control', id);
    button.setAttribute('aria-label', name);
    button.textContent = glyph;
    button.style.width = `${TARGET_PX}px`;
    button.style.height = `${TARGET_PX}px`;
    return button;
  }

  // ---------------------------------------------------------------- HUD

  setPlace(text: string): void {
    this.place.textContent = text;
  }

  setCourage(value: number, max: number): void {
    this.courage.textContent = `${this.t('courage')} ${'❤'.repeat(value)}${'♡'.repeat(Math.max(0, max - value))}`;
    this.courage.setAttribute('aria-label', `${this.t('courage')} ${value}/${max}`);
  }

  setTwins(freed: number, count: number): void {
    this.twins.textContent = `✦ ${this.t('twinCount', { freed, count })}`;
  }

  // ---------------------------------------------------------------- card

  /** Shows the meaning of the wave. `retry` adds the note that a wrong shade fell. */
  setPrompt(meaning: string, retry: boolean): void {
    this.meaning.textContent = meaning;
    // The note keeps its line when hidden, so the card (and the scene above it) never changes height mid-wave.
    this.note.style.visibility = retry ? 'visible' : 'hidden';
    this.promptVersion += 1;
  }

  get promptText(): string {
    return this.meaning.textContent ?? '';
  }

  // ---------------------------------------------------------------- shades

  /** Replaces the shade buttons: one native button for each shade, in formation order. */
  setShades(shades: readonly { id: string; term: string }[]): void {
    this.clearShades();
    for (const shade of shades) {
      const button = element('button', 'pts-shade', this.shadeLayer);
      button.type = 'button';
      button.setAttribute('data-shade-id', shade.id);
      button.setAttribute('data-shade-state', 'standing');
      button.setAttribute('aria-label', shade.term);
      const tag = element('span', 'pts-tag', button);
      tag.textContent = shade.term;
      button.style.width = `${TARGET_PX}px`;
      button.style.height = `${TARGET_PX}px`;
      button.addEventListener('click', () => this.options.onPick(shade.id));
      this.buttons.set(shade.id, button);
    }
  }

  clearShades(): void {
    for (const button of this.buttons.values()) button.remove();
    this.buttons.clear();
  }

  get shadeIds(): string[] {
    return [...this.buttons.keys()];
  }

  /** Centers the button of one shade on a point in CSS px, relative to this layer. */
  moveShade(id: string, x: number, y: number): void {
    const button = this.buttons.get(id);
    if (!button) return;
    button.style.left = `${x - TARGET_PX / 2}px`;
    button.style.top = `${y - TARGET_PX / 2}px`;
  }

  setShadeState(id: string, state: ShadeUiState): void {
    const button = this.buttons.get(id);
    if (!button) return;
    button.setAttribute('data-shade-state', state);
    button.disabled = state === 'faded';
  }

  // ---------------------------------------------------------------- layout

  viewport(): Viewport {
    const rect = this.el.getBoundingClientRect();
    const font = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return { width: Math.round(rect.width), height: Math.round(rect.height), textScale: textScaleOf(font) };
  }

  /** The height of the card content: it changes when a font loads, with no resize and no new prompt. */
  private contentHeight(): number {
    return Math.round(this.label.offsetHeight + this.note.offsetHeight + this.meaning.offsetHeight);
  }

  private signatureOf(v: Viewport): string {
    return `${v.width}x${v.height}@${v.textScale}#${this.promptVersion}:${this.contentHeight()}`;
  }

  /** True when the viewport, the text scale, the prompt, or the card content changed since the last `relayout()`. */
  changed(): boolean {
    return this.signatureOf(this.viewport()) !== this.signature;
  }

  /** Measures the viewport and the card, applies the HUD and card rects, and returns the layout. */
  relayout(): Layout {
    const v = this.viewport();
    if (v.width <= 0 || v.height <= 0) {
      this.layout = { kind: 'cover' };
      return this.layout;
    }
    const cardWidth = Math.min(v.width - CARD_MARGIN_PX, CARD_MAX_WIDTH);
    this.card.style.width = `${cardWidth}px`;
    this.card.style.height = 'auto';
    const natural = this.card.getBoundingClientRect().height;
    this.signature = this.signatureOf(v);
    this.layout = computeLayout({
      width: v.width,
      height: v.height,
      textScale: v.textScale,
      cardHeight: natural,
    });
    if (this.layout.kind === 'play') this.apply(this.layout);
    return this.layout;
  }

  get current(): Layout {
    return this.layout;
  }

  private apply(layout: PlayLayout): void {
    this.place_(this.hud, layout.hud);
    this.place_(this.card, layout.card);
  }

  private place_(el: HTMLElement, rect: Rect): void {
    el.style.left = `${rect.x}px`;
    el.style.top = `${rect.y}px`;
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
  }

  dispose(): void {
    this.el.remove();
    this.buttons.clear();
  }
}
