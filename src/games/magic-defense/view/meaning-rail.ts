/** One reserved meaning list and one numbered badge for each held missile. */
import { esc } from '../../../apk3d/hud/dom.js';
import { computeLayout, type LayoutInput, type LayoutResult, type RailContent } from './layout.js';

export interface RailRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface RailItem {
  el: HTMLLIElement;
  marker: HTMLSpanElement;
  meaning: HTMLElement;
  activeMark: HTMLSpanElement;
  badge: HTMLDivElement;
  badgeNumber: HTMLSpanElement;
  prompt: string;
  missileId: string;
}

const MARKER_COLORS = ['#66d9ff', '#ffd84a', '#ff8fc7', '#8cff9a', '#c7a2ff', '#ff9f66'];

type ThaiSegmenter = { segment(input: string): Iterable<{ segment: string; isWordLike?: boolean }> };
const SegmenterCtor = (
  Intl as unknown as {
    Segmenter?: new (locale: string, options: { granularity: 'word' }) => ThaiSegmenter;
  }
).Segmenter;

/** Escapes a meaning and keeps Thai wrap points between words. */
function markedText(value: string): string {
  if (!SegmenterCtor) return esc(value);
  const segmenter = new SegmenterCtor('th', { granularity: 'word' });
  let out = '';
  for (const part of segmenter.segment(value))
    out += part.isWordLike ? `<wbr>${esc(part.segment)}` : esc(part.segment);
  return out;
}

/** The shared rail used by the 3D HUD and the Phaser view. */
export class MeaningRail {
  readonly el: HTMLUListElement;
  private readonly items = new Map<string, RailItem>();
  private active: string | null = null;
  private layoutSignature = '';
  private scrolledActive: string | null = null;

  constructor(
    parent: HTMLElement,
    private readonly badgeParent: HTMLElement,
    private readonly activeLabel: string,
    private readonly maxFraction = 0.48,
    private readonly minScene = 0,
  ) {
    this.el = document.createElement('ul');
    this.el.className = 'md-rail';
    if (typeof this.el.setAttribute === 'function') {
      this.el.setAttribute('role', 'list');
      this.el.setAttribute('aria-label', activeLabel);
    }
    this.el.style.display = 'none';
    parent.append(this.el);
  }

  /** Adds one meaning in arrival order and returns its scene badge. */
  add(key: string, prompt: string, missileId: string): HTMLElement {
    this.remove(key);
    const el = document.createElement('li');
    el.className = 'md-rail-item';
    el.setAttribute('data-missile', missileId);
    el.title = prompt;
    const marker = document.createElement('span');
    marker.className = 'md-marker';
    const meaning = document.createElement('b');
    meaning.className = 'md-meaning';
    meaning.innerHTML = markedText(prompt);
    const activeMark = document.createElement('span');
    activeMark.className = 'md-active-mark';
    activeMark.setAttribute('role', 'img');
    el.append(marker, meaning, activeMark);

    const badge = document.createElement('div');
    badge.className = 'md-badge';
    badge.setAttribute('aria-hidden', 'true');
    badge.style.width = '24px';
    badge.style.height = '24px';
    badge.innerHTML = `<span class="md-badge-number"></span><span class="md-badge-meaning" hidden>${esc(prompt)}</span>`;
    const badgeNumber = badge.querySelector<HTMLSpanElement>('.md-badge-number')!;
    this.badgeParent.append(badge);
    this.el.append(el);
    this.items.set(key, {
      el,
      marker,
      meaning,
      activeMark,
      badge,
      badgeNumber,
      prompt,
      missileId,
    });
    this.renumber();
    return badge;
  }

  badge(key: string): HTMLElement | undefined {
    return this.items.get(key)?.badge;
  }

  item(key: string): HTMLElement | undefined {
    return this.items.get(key)?.el;
  }

  remove(key: string): void {
    const item = this.items.get(key);
    if (!item) return;
    item.el.remove();
    item.badge.remove();
    this.items.delete(key);
    this.layoutSignature = '';
    this.renumber();
  }

  /** Marks the active meaning with a frame, a text symbol, and aria-current. */
  setActive(key: string | null): void {
    const changed = this.active !== key;
    this.active = key;
    for (const [id, item] of this.items) {
      const active = id === key;
      item.el.classList.toggle('active', active);
      item.el.setAttribute('data-active', String(active));
      item.activeMark.textContent = active ? '★' : '';
      if (active) {
        item.el.setAttribute('aria-current', 'true');
        item.activeMark.setAttribute('aria-label', this.activeLabel);
      } else {
        item.el.removeAttribute('aria-current');
        item.activeMark.removeAttribute('aria-label');
      }
    }
    if (key && changed) {
      this.items.get(key)?.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      this.scrolledActive = key;
    }
  }

  /** Numbers stay unique and match the badge attached to each missile. */
  private renumber(): void {
    let index = 0;
    for (const item of this.items.values()) {
      index += 1;
      const marker = String(index);
      const color = MARKER_COLORS[(index - 1) % MARKER_COLORS.length]!;
      item.el.setAttribute('data-marker', marker);
      item.marker.textContent = marker;
      item.marker.style.setProperty('--md-marker', color);
      item.badge.setAttribute('data-marker', marker);
      item.badge.setAttribute('data-missile', item.missileId);
      item.badgeNumber.textContent = marker;
      item.badge.style.setProperty('--md-marker', color);
    }
    this.setActive(this.active);
  }

  /** Whole item heights at the current font and width, for the shared layout. */
  contentHeights(): RailContent {
    let maxItemHeight = 0;
    let totalHeight = 0;
    for (const item of this.items.values()) {
      const height = item.el.offsetHeight;
      maxItemHeight = Math.max(maxItemHeight, height);
      totalHeight += height;
    }
    return { maxItemHeight, totalHeight, count: this.items.size };
  }

  /**
   * Each meaning grows to its full wrapped text. Chrome counts a few px of Thai
   * glyph ink past the line box, so give the text box its scroll height. The
   * student reads a whole line without a scroll inside the item.
   */
  private sizeMeanings(): void {
    for (const item of this.items.values()) {
      item.meaning.style.minHeight = '';
      item.meaning.style.minHeight = `${item.meaning.scrollHeight}px`;
    }
  }

  /**
   * Game path: write the rail rectangle from the one shared layout. Every item is
   * one full-width row in a vertical scroll box, so no meaning is clipped by an
   * ancestor and a vertical scroll reaches every item.
   */
  place(layout: LayoutResult, parent: { left: number; top: number }): number {
    if (this.items.size === 0 || layout.railHeight <= 0 || layout.screenClass === 'cover') {
      this.el.style.display = 'none';
      return 0;
    }
    const rail = layout.rail;
    const width = Math.max(0, rail.right - rail.left);
    const height = Math.max(0, rail.bottom - rail.top);
    if (width <= 0 || height <= 0) {
      this.el.style.display = 'none';
      return 0;
    }
    this.el.style.display = 'flex';
    this.el.style.left = `${rail.left - parent.left}px`;
    this.el.style.top = `${rail.top - parent.top}px`;
    this.el.style.right = 'auto';
    this.el.style.bottom = 'auto';
    this.el.style.width = `${width}px`;
    this.el.style.height = `${height}px`;
    this.el.style.maxHeight = 'none';
    this.el.style.flexDirection = 'column';
    this.el.style.alignItems = 'stretch';
    this.el.style.justifyContent = 'flex-start';
    this.el.style.overflowX = 'hidden';
    this.el.style.overflowY = 'auto';
    this.el.classList.remove('compact', 'many', 'side-by-side', 'horizontal');

    const fonts = [...this.items.values()].map(
      (item) => Number.parseFloat(getComputedStyle(item.meaning).fontSize) || 0,
    );
    const signature = `${width}|${height}|${fonts.join(',')}|${[...this.items]
      .map(([key, item]) => `${key}:${item.missileId}:${item.prompt}`)
      .join('|')}`;
    if (signature !== this.layoutSignature) {
      this.layoutSignature = signature;
      this.scrolledActive = null;
      this.el.scrollTop = 0;
      this.el.scrollLeft = 0;
    }
    this.sizeMeanings();
    if (this.active && this.scrolledActive !== this.active) {
      this.items.get(this.active)?.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      this.scrolledActive = this.active;
    }
    return Math.ceil(height);
  }

  /**
   * Standalone entry used by the rail-scroll pin. It derives a strip layout from
   * the free rectangle and keeps the horizontal layout only when a whole item
   * cannot fit the strip. The game renderers call `place` with the shared layout;
   * this method is not used by either game.
   */
  measure(free: RailRect, viewportHeight: number, minimumScene = this.minScene): number {
    void minimumScene;
    void this.maxFraction;
    if (this.items.size === 0) {
      this.el.style.display = 'none';
      return 0;
    }
    const input: LayoutInput = {
      viewport: { width: Math.max(1, free.right - free.left), height: Math.max(1, viewportHeight) },
      hud: { left: free.left, top: 0, right: free.right, bottom: Math.max(0, free.top) },
      card: {
        left: free.left,
        top: Math.max(0, free.bottom),
        right: free.right,
        bottom: Math.max(1, viewportHeight),
      },
      content: this.contentHeights(),
      textScale: 1,
    };
    const layout = computeLayout(input);
    const width = Math.max(0, layout.rail.right - layout.rail.left);
    const height = Math.max(0, layout.rail.bottom - layout.rail.top);
    if (width <= 0 || height <= 0) {
      this.el.style.display = 'none';
      return 0;
    }
    this.el.style.display = 'flex';
    this.el.style.left = `${layout.rail.left - free.left}px`;
    this.el.style.top = `${layout.rail.top}px`;
    this.el.style.right = 'auto';
    this.el.style.bottom = 'auto';
    this.el.style.width = `${width}px`;
    this.el.style.height = `${height}px`;
    this.el.style.maxHeight = 'none';
    this.el.style.alignItems = 'flex-start';
    this.el.style.justifyContent = 'flex-start';
    const horizontal = this.contentHeights().maxItemHeight > Math.max(0, height - 12);
    this.el.style.flexDirection = horizontal ? 'row' : 'column';
    this.el.style.overflowX = horizontal ? 'auto' : 'hidden';
    this.el.style.overflowY = horizontal ? 'hidden' : 'auto';
    this.el.classList.remove('compact', 'many', 'side-by-side');
    this.el.classList.toggle('horizontal', horizontal);
    const fonts = [...this.items.values()].map(
      (item) => Number.parseFloat(getComputedStyle(item.meaning).fontSize) || 0,
    );
    const signature = `${width}|${height}|${horizontal}|${fonts.join(',')}|${[...this.items]
      .map(([key, item]) => `${key}:${item.missileId}:${item.prompt}`)
      .join('|')}`;
    if (signature !== this.layoutSignature) {
      this.layoutSignature = signature;
      this.scrolledActive = null;
      this.el.scrollTop = 0;
      this.el.scrollLeft = 0;
    }
    this.sizeMeanings();
    return Math.ceil(height);
  }

  clear(): void {
    for (const item of this.items.values()) {
      item.el.remove();
      item.badge.remove();
    }
    this.items.clear();
    this.active = null;
    this.layoutSignature = '';
    this.scrolledActive = null;
    this.el.style.display = 'none';
  }

  dispose(): void {
    this.clear();
    this.el.remove();
  }
}
