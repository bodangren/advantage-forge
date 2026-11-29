/** One reserved meaning list and one numbered badge for each held missile. */
import { esc } from '../../../apk3d/hud/dom.js';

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

/** The scene keeps this share before the rail can grow. */
export const MIN_SCENE_SHARE = 0.55;
/** A numbered marker and its padding stay readable in the smallest rail. */
export const MIN_RAIL_HEIGHT = 56;
/** The rail keeps a gutter from the controls at both ends of the free area. */
const RAIL_GUTTER = 8;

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

  /**
   * Places the strip at the free-scene bottom and returns the height to reserve.
   * The scene keeps its share of the free height first. The rail takes the rest
   * and scrolls horizontally to reach every whole meaning; it never covers the
   * card below it.
   */
  measure(free: RailRect, viewportHeight: number, minimumScene = this.minScene): number {
    if (this.items.size === 0) {
      this.el.style.display = 'none';
      return 0;
    }
    this.el.style.display = 'flex';
    const width = Math.max(0, free.right - free.left - 8);
    const available = Math.max(0, free.bottom - free.top);
    const sceneFloor = Math.max(minimumScene, available * MIN_SCENE_SHARE);
    // A hard rail minimum may not take the scene's guaranteed share. At the
    // portrait floor the taller card leaves less free height, so the rail
    // shrinks and scrolls instead of growing into the card.
    const maxHeight = Math.max(
      0,
      Math.min(available * this.maxFraction, available - sceneFloor - RAIL_GUTTER),
    );
    this.el.style.left = `${free.left + 4}px`;
    this.el.style.width = `${width}px`;
    this.el.style.bottom = `${Math.max(0, viewportHeight - free.bottom + 4)}px`;
    this.el.style.maxHeight = `${maxHeight}px`;
    const fonts = [...this.items.values()].map(
      (item) => Number.parseFloat(getComputedStyle(item.meaning).fontSize) || 0,
    );
    const signature = `${width}|${maxHeight}|${fonts.join(',')}|${[...this.items]
      .map(([key, item]) => `${key}:${item.missileId}:${item.prompt}`)
      .join('|')}`;
    if (signature !== this.layoutSignature) {
      this.layoutSignature = signature;
      this.scrolledActive = null;
      this.el.scrollTop = 0;
      this.el.scrollLeft = 0;
      this.el.classList.remove('compact', 'many', 'tight');
      // Each meaning grows to its full wrapped text. Chrome counts a few px of
      // Thai glyph ink past the line box, so give the box its scroll height.
      // The student then reads a complete line without scrolling inside it.
      const sizeMeanings = (): void => {
        for (const item of this.items.values()) {
          item.meaning.style.minHeight = '';
          item.meaning.style.minHeight = `${item.meaning.scrollHeight}px`;
        }
      };
      this.el.classList.remove('compact', 'many', 'tight');
      // Side-by-side items must fit inside the rail. When a wrapped meaning
      // would be taller than the capped strip, give one whole item the rail's
      // width and scroll to the next item instead.
      const docWidth = document?.documentElement?.clientWidth || width;
      const docHeight = document?.documentElement?.clientHeight || viewportHeight;
      const landscape = docWidth > docHeight;
      const smallText = fonts.length > 0 && fonts.every((font) => font <= 20);
      let sideBySide = smallText || docWidth >= 390 || landscape;
      this.el.classList.toggle('side-by-side', sideBySide);
      sizeMeanings();
      // A wrapped side-by-side item can outgrow the strip's content box. An
      // item taller than that box is pushed above the rail by flex-end, where
      // no scroll can reveal it. Give one whole item the rail width instead.
      // A landscape scene keeps side-by-side items so they stay off the card.
      const railStyle = getComputedStyle(this.el);
      const padding =
        (Number.parseFloat(railStyle.paddingTop) || 0) + (Number.parseFloat(railStyle.paddingBottom) || 0);
      const railHeight = this.el.clientHeight > 0 ? this.el.clientHeight : maxHeight;
      const usableHeight = Math.max(0, railHeight - padding);
      const tallest = Math.max(0, ...[...this.items.values()].map((item) => item.el.offsetHeight));
      if (sideBySide && !landscape && tallest > usableHeight) {
        sideBySide = false;
        this.el.classList.remove('side-by-side');
        sizeMeanings();
      }
      this.el.style.flexDirection = 'row';
      this.el.style.justifyContent = '';
      // max-height caps the strip; natural item height sizes it. No explicit
      // height is written, so a fake DOM keeps the same reserve as before.
      if (this.items.size > 1) {
        this.el.classList.add('compact');
        this.el.classList.toggle('many', this.items.size > 2);
      }
      if (this.active && this.scrolledActive !== this.active) {
        this.items.get(this.active)?.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        this.scrolledActive = this.active;
      }
    }
    const height = Number(this.el.offsetHeight) || 0;
    return height > 0 ? Math.ceil(height + 8) : 0;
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
