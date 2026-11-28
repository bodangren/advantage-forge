/**
 * The Magic Defense overlay on the kit HUD: the status bar (wave, courage, story, sound), the
 * Thai meaning of each held missile over its castle, banners, popups, and the card that holds the meaning to find.
 * Every text comes from the game's catalog scope. Nothing here is timed.
 */
import type { ScopedI18n } from '../../../apk3d/contracts/index.js';
import type { AudioBus } from '../../../apk3d/audio/index.js';
import type { HostServices } from '../../../apk3d/factory/index.js';
import { esc, feedback, hasThai, type HudRoot, type PopKind } from '../../../apk3d/hud/index.js';
import type { Stage3D } from '../../../apk3d/stage/index.js';
import type { Round } from '../core/index.js';
import { layoutTags, trayStrip, type Box, type TagPlacement, type TagRequest } from './tag-layout.js';
import './magic-defense.css';

/** A screen point of a held missile tag, with the actors the tag must avoid. */
interface TagPoint {
  x: number;
  y: number;
  visible: boolean;
  keepOut?: readonly Box[];
}

/** The free scene rectangle as fractions of the HUD: left, top, right, bottom. */
type FreeRect = readonly [number, number, number, number];

/** The grid (px) the mage rectangles snap to before a tag is placed. */
const MAGE_GRID = 4;

/** A Thai word iterator: break opportunities fall between words, never inside one. */
type ThaiSegmenter = { segment(input: string): Iterable<{ segment: string; isWordLike?: boolean }> };
const SegmenterCtor = (
  Intl as unknown as {
    Segmenter?: new (locale: string, options: { granularity: 'word' }) => ThaiSegmenter;
  }
).Segmenter;

/** Escapes a label and inserts word break opportunities at Thai word boundaries. */
function markedText(value: string): string {
  if (!SegmenterCtor || !hasThai(value)) return esc(value);
  const segmenter = new SegmenterCtor('th', { granularity: 'word' });
  let out = '';
  for (const part of segmenter.segment(value))
    out += part.isWordLike ? `<wbr>${esc(part.segment)}` : esc(part.segment);
  return out;
}

export class MagicHud {
  private readonly status: HTMLElement;
  private readonly tags = new Map<string, HTMLElement>();
  /** Where each held tag is measured from, and the free scene they share. */
  private readonly points = new Map<string, () => TagPoint>();
  private freeArea: () => FreeRect = () => [0, 0, 1, 1];
  /** The last placement of every tag, with the size it was placed at (see tag-layout.ts). */
  private placements = new Map<string, TagPlacement & { width: number; height: number; fontPx: number }>();
  /** The screen point of every tag in the last pass. */
  private readonly wanted = new Map<string, TagPoint>();
  /** The tags that read their place in this pass: a second read of one starts the next pass. */
  private readonly served = new Set<string>();
  private dirty = true;
  /** The size of the HUD when the tags were last placed. */
  private placedSize = '';
  /** The tags went into the tray: they stay there until the layout changes. */
  private tray = false;
  private tagMaxWidth = '';
  /** The union of every rectangle each mage had since the layout started, per tag. */
  private readonly swept = new Map<string, Box[]>();
  /** The height of the tray strip the scene keeps free (px), and the last height the game was told. */
  private reserved = 0;
  private announced = 0;
  /**
   * The passes that place every tag afresh after the camera moved: the first pass measures the mages
   * while the camera still moves, so the second one starts from the settled scene.
   */
  private refresh = 0;
  private paused = false;
  private answerLocked = false;
  private stormReady = false;
  readonly t: ScopedI18n['t'];
  /** Called when the student taps the storm button. */
  onStorm: (() => void) | null = null;
  /** Called with the height (px) of the strip at the bottom of the free scene that the tray may use. */
  onReserve: ((px: number) => void) | null = null;

  constructor(
    private readonly root: HudRoot,
    private readonly stage: Stage3D,
    private readonly i18n: ScopedI18n,
    private readonly audio: AudioBus,
    host: HostServices,
    touchPx = 44,
  ) {
    this.t = i18n.scope('hud').t;
    const t = this.t;
    this.status = document.createElement('div');
    this.status.className = 'status md-status';
    // Accessible controls stay at least as large as the composition's touch minimum.
    this.status.style.setProperty('--md-touch', `${touchPx}px`);
    this.status.innerHTML = `
      <div class="place"><small>${esc(t('place'))}</small><span data-place></span></div>
      <div class="meter md-castles">${esc(t('castles'))}<b data-castles></b></div>
      <button class="book md-storm" data-storm aria-label="${esc(t('stormButton'))}" disabled><span data-mana></span> <span class="md-storm-name">${esc(t('stormButton'))}</span></button>
      ${host.openStory ? `<button class="book" data-story aria-label="${esc(t('story'))}">${esc(t('story'))}</button>` : ''}
      ${host.toggleMute ? `<button class="book" data-mute aria-label="${esc(t('mute'))}, ${esc(t('unmuted'))}" aria-pressed="false">🔊</button>` : ''}`;
    // The Magic Defense root marker. The scroll-clip rule in this stylesheet names the marker,
    // so loading Magic Defense CSS leaves the layer of every other 3D game unchanged.
    root.el.classList.add('md-game');
    root.el.prepend(this.status);
    this.status.querySelector('[data-storm]')?.addEventListener('click', () => this.onStorm?.());
    this.status.querySelector('[data-story]')?.addEventListener('click', () => host.openStory?.());
    const mute = this.status.querySelector<HTMLButtonElement>('[data-mute]');
    mute?.addEventListener('click', () => {
      const muted = host.toggleMute?.() ?? false;
      mute.textContent = muted ? '🔇' : '🔊';
      mute.setAttribute('aria-label', `${t('mute')}, ${muted ? t('muted') : t('unmuted')}`);
      mute.setAttribute('aria-pressed', String(muted));
    });
  }

  private readonly tap = (): void => this.audio.play('tap');

  label(key: 'intro' | 'castleHit' | 'blocked'): string {
    return this.t(key);
  }

  setProgress(wave: number, count: number, done: number, size: number): void {
    this.status.querySelector('[data-place]')!.textContent = this.t('progress', { wave, count, done, size });
  }

  /** The hearts of each castle; a castle in ruins shows no heart. */
  setCastles(castles: readonly number[], max: number): void {
    // One group of hearts for each castle (a gap between the groups, no brackets: it fits a phone).
    this.status.querySelector('[data-castles]')!.innerHTML = castles
      .map((h) => `<i>${'❤'.repeat(h)}${'♡'.repeat(Math.max(0, max - h))}</i>`)
      .join('');
  }

  /** The storm button shows the mana and wakes when the mana is full. */
  setMana(value: number, max: number): void {
    this.stormReady = value >= max;
    this.status.querySelector('[data-mana]')!.textContent = `${value}/${max}`;
    const b = this.status.querySelector<HTMLButtonElement>('[data-storm]')!;
    b.disabled = !this.stormReady || this.paused;
    b.classList.toggle('ready', this.stormReady);
  }

  /** Paused, including the host reader: stop pointer and keyboard input, then restore it. */
  setPaused = (paused: boolean): void => {
    this.paused = paused;
    if (!paused) this.answerLocked = false;
    // The frame loop stops while paused, so the tags cannot follow a new screen size (the kit turn
    // cover shows on a phone on its side). They hide under the pause and come back placed afresh,
    // as on a new mount.
    for (const el of this.tags.values()) el.style.display = paused ? 'none' : '';
    if (!paused) {
      this.placedSize = '';
      this.dirty = true;
    }
    const card = this.root.card;
    card.el.style.pointerEvents = paused ? 'none' : '';
    for (const b of card.el.querySelectorAll<HTMLButtonElement>('[data-choice]')) {
      b.disabled = paused || b.classList.contains('blocked');
    }
    for (const b of this.status.querySelectorAll<HTMLButtonElement>('button')) {
      b.disabled = paused || (b.classList.contains('md-storm') && !this.stormReady);
    }
  };

  // ---------------------------------------------------------------- the held missiles

  /** Shows the meaning of a held missile over its place (`where` gives the screen point every frame). */
  addMissile(
    key: string,
    prompt: string,
    where: () => TagPoint,
    freeArea: () => FreeRect = () => [0, 0, 1, 1],
  ): void {
    this.removeMissile(key);
    const el = document.createElement('div');
    const thai = hasThai(prompt);
    el.className = `md-tag ${thai ? 'th' : ''}`;
    el.innerHTML = `<b class="${thai ? 'th' : ''}">${markedText(prompt)}</b>`;
    // The tag is an absolute box: without a width of its own it shrinks to the space left to
    // the right of its left edge, so one meaning would change size with its placement, and a
    // tag near the right edge would be measured smaller than it is drawn.
    el.style.width = 'max-content';
    if (this.paused) el.style.display = 'none';
    this.tags.set(key, el);
    // `where().keepOut` lists the mage rectangles: arrange() keeps every tag clear of each one.
    this.points.set(key, where);
    this.freeArea = freeArea;
    this.dirty = true;
    this.tray = false;
    this.root.anchor(el, () => this.spotOf(key), { spread: false });
  }

  /** The screen point of one tag this frame; the first read of a pass places every tag. */
  private spotOf(key: string): TagPoint {
    if (this.dirty || this.served.has(key)) {
      this.arrange();
      this.served.clear();
      this.dirty = false;
    }
    this.served.add(key);
    const spot = this.placements.get(key);
    const at = this.wanted.get(key) ?? { x: 0, y: 0, visible: false };
    return spot ? { x: spot.x, y: spot.y, visible: true } : { x: at.x, y: at.y, visible: false };
  }

  /**
   * One pass for every tag of the frame: all measures first, then one layout, then the writes.
   * The keep-out list is the status controls, the answer card, the mages, and the tags placed
   * before (see tag-layout.ts).
   */
  private arrange(): void {
    const rootEl = this.root.el;
    const width = rootEl.clientWidth;
    const height = rootEl.clientHeight;
    // A new screen size starts a fresh placement: the boxes of the old layout describe a screen
    // the player no longer has.
    const size = `${width}x${height}`;
    if (size !== this.placedSize) {
      this.placedSize = size;
      this.placements = new Map();
      this.swept.clear();
      this.tray = false;
      // The game holds the strip as a fraction of the screen height: tell it again on a new size.
      this.announced = -1;
    }
    const [leftF, topF, rightF, bottomF] = this.freeArea();
    const free: Box = {
      left: width * leftF,
      top: height * topF,
      right: width * rightF,
      bottom: height * bottomF,
    };
    const maxWidth = `${Math.max(80, free.right - free.left - 20)}px`;
    if (maxWidth !== this.tagMaxWidth) {
      this.tagMaxWidth = maxWidth;
      for (const el of this.tags.values()) el.style.maxWidth = maxWidth;
    }
    const settling = this.refresh > 0;
    if (settling) {
      this.refresh -= 1;
      this.swept.clear();
    }
    const previous = settling
      ? new Map<string, TagPlacement & { width: number; height: number; fontPx: number }>()
      : this.placements;
    // Reads: the screen rectangles, then the size and the font of every tag.
    const rootBox = rootEl.getBoundingClientRect();
    const controls = this.statusRects(rootBox);
    const card = this.cardRect();
    const requests: TagRequest[] = [];
    this.wanted.clear();
    for (const [key, el] of this.tags) {
      const at = this.points.get(key)!();
      this.wanted.set(key, at);
      if (!at.visible) continue;
      const meaning = el.querySelector('b');
      requests.push({
        key,
        x: at.x,
        y: at.y,
        width: el.offsetWidth,
        height: el.offsetHeight,
        fontPx: meaning ? parseFloat(getComputedStyle(meaning).fontSize) || 0 : 0,
        keepOut: this.sweep(key, at.keepOut ?? []),
      });
    }
    // The tray strip is part of the free scene calculation: the game places the camera and the
    // mages above it, so a mage never stands where the tray goes. The strip depends only on the
    // tags held now, so a resized screen and a fresh mount hold the same scene.
    const need = Math.min(
      trayStrip(requests, free.right - free.left - 2 * 4),
      (free.bottom - free.top) * 0.3,
    );
    this.reserved = Math.ceil(need);
    // A new strip moves the camera, and with it every mage: the rectangles of this pass describe
    // the scene as it was, so the next pass places the tags afresh, as a fresh mount does.
    const moved = this.announceReserve();
    const layout = layoutTags({ requests, free, controls, card, previous, tray: this.tray });
    this.tray = layout.tray;
    this.placements = new Map();
    if (moved) this.refresh = 2;
    // Writes: the drawn size lives on the element. The origin is the bottom edge, so the box
    // still hangs above its anchor point when it is scaled.
    for (const request of requests) {
      const spot = layout.placements.get(request.key);
      const el = this.tags.get(request.key);
      if (!spot || !el) continue;
      this.placements.set(request.key, {
        ...spot,
        width: request.width,
        height: request.height,
        fontPx: request.fontPx,
      });
      this.drawLeader(el, request, spot);
      const transform = spot.scale === 1 ? '' : `translate(-50%, -100%) scale(${spot.scale})`;
      if (el.style.transform !== transform) el.style.transform = transform;
      const origin = spot.scale === 1 ? '' : '50% 100%';
      if (el.style.transformOrigin !== origin) el.style.transformOrigin = origin;
    }
  }

  /** Tells the game the tray strip height once per change; true when the strip changed. */
  private announceReserve(): boolean {
    if (this.reserved === this.announced) return false;
    this.announced = this.reserved;
    this.onReserve?.(this.reserved);
    return true;
  }

  /**
   * A tag that cannot sit nearer its own missile than another carries a line to its own missile.
   * The line lives in the tag, so it follows the tag and its drawn size.
   */
  private drawLeader(el: HTMLElement, request: TagRequest, spot: TagPlacement): void {
    let line = el.querySelector<HTMLElement>('.md-leader');
    if (!spot.leader) {
      line?.remove();
      return;
    }
    if (!line) {
      line = document.createElement('span');
      line.className = 'md-leader';
      line.setAttribute('aria-hidden', 'true');
      line.style.cssText =
        'position:absolute;left:50%;top:100%;height:3px;margin-top:-1px;border-radius:2px;background:#d9c4ff;transform-origin:0 50%;pointer-events:none';
      el.append(line);
    }
    const dx = request.x - spot.x;
    const dy = request.y - spot.y;
    const scale = spot.scale || 1;
    line.style.width = `${Math.hypot(dx, dy) / scale}px`;
    line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
  }

  /**
   * The area each mage has covered so far. A mage moves with its animation, and a tag that
   * followed every move would jump: the union only grows, so a settled tag keeps its spot.
   * A new mage count starts the union again.
   */
  private sweep(key: string, rects: readonly Box[]): Box[] {
    const before = this.swept.get(key);
    const next = rects.map((raw, i) => {
      // A mage idles by a pixel or two: the rectangle snaps outward to a 4 px grid, so a tag at
      // the edge of the clearance gets the same answer in every frame and on every mount.
      const rect = {
        left: Math.floor(raw.left / MAGE_GRID) * MAGE_GRID,
        top: Math.floor(raw.top / MAGE_GRID) * MAGE_GRID,
        right: Math.ceil(raw.right / MAGE_GRID) * MAGE_GRID,
        bottom: Math.ceil(raw.bottom / MAGE_GRID) * MAGE_GRID,
      };
      const old = before && before.length === rects.length ? before[i] : undefined;
      return old
        ? {
            left: Math.min(old.left, rect.left),
            top: Math.min(old.top, rect.top),
            right: Math.max(old.right, rect.right),
            bottom: Math.max(old.bottom, rect.bottom),
          }
        : { ...rect };
    });
    this.swept.set(key, next);
    return next;
  }

  /** The displayed status controls and progress panel are excluded tag zones. */
  private statusRects(rootBox: DOMRect): Box[] {
    const zones: Box[] = [];
    for (const selector of ['.place', '.md-castles', '[data-storm]', '[data-story]', '[data-mute]']) {
      for (const control of this.status.querySelectorAll(selector)) {
        const r = control.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        zones.push({
          left: r.left - rootBox.left,
          top: r.top - rootBox.top,
          right: r.right - rootBox.left,
          bottom: r.bottom - rootBox.top,
        });
      }
    }
    return zones;
  }

  /** The layout box of the answer card (its slide transform does not move it), or null. */
  private cardRect(): Box | null {
    const card = this.root.card.el;
    if (card.offsetParent !== this.root.el || card.offsetWidth <= 0 || card.offsetHeight <= 0) return null;
    return {
      left: card.offsetLeft,
      top: card.offsetTop,
      right: card.offsetLeft + card.offsetWidth,
      bottom: card.offsetTop + card.offsetHeight,
    };
  }

  removeMissile(key: string): void {
    const el = this.tags.get(key);
    if (!el) return;
    this.root.unanchor(el);
    this.tags.delete(key);
    this.points.delete(key);
    this.placements.delete(key);
    this.swept.delete(key);
    this.dirty = true;
    this.tray = false;
  }

  /** The tag of the active missile (the one the card asks about) shows its label and a bright frame. */
  setActive(key: string | null): void {
    for (const [k, el] of this.tags) {
      el.classList.toggle('active', k === key);
      el.querySelector('small')?.remove();
      if (k === key) el.insertAdjacentHTML('afterbegin', `<small>${esc(this.t('missile'))}</small>`);
    }
  }

  clearMissiles(): void {
    for (const el of this.tags.values()) this.root.unanchor(el);
    this.tags.clear();
    this.points.clear();
    this.placements.clear();
    this.swept.clear();
    this.dirty = true;
    this.tray = false;
    this.reserved = 0;
    this.announceReserve();
  }

  // ---------------------------------------------------------------- the card

  /** The meaning to find, and one button per spell word. */
  showRound(round: Round, cast: (choice: number) => void): void {
    const t = this.t;
    this.answerLocked = false;
    this.setActive(round.enemyId);
    const thai = hasThai(round.prompt);
    const buttons = round.choices
      .map(
        (c) =>
          `<button class="opt md-spell${c.blocked ? ' blocked' : ''}" data-choice="${c.index}" ${c.blocked ? 'disabled' : ''}>${esc(c.term)}</button>`,
      )
      .join('');
    const card = this.root.card;
    card.show(
      `<div class="ask">${esc(t('castThe'))}</div><div class="prompt ${thai ? 'th' : ''}">${esc(round.prompt)}</div><div class="options md-spells">${buttons}</div>`,
    );
    card.el.onclick = (e) => {
      // A paused game (or an open reader) never casts from a hidden answer.
      if (this.paused || this.answerLocked) return;
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-choice]');
      if (!b || b.disabled) return;
      this.answerLocked = true;
      b.classList.add('picked');
      this.tap();
      cast(Number(b.dataset.choice));
    };
  }

  hideCard(): void {
    this.root.card.hide();
  }

  /** Marks the chosen spell on the card and on the missile label, then holds a short beat. */
  async markCast(choice: number, correct: boolean): Promise<void> {
    const card = this.root.card;
    card.el
      .querySelector<HTMLElement>(`[data-choice="${choice}"]`)
      ?.classList.add(correct ? 'right' : 'wrong');
    const active = [...this.tags.values()].find((el) => el.classList.contains('active'));
    active?.classList.add(correct ? 'right' : 'failed');
    if (!correct) setTimeout(() => active?.classList.remove('failed'), 900);
    if (correct) await feedback(card, true, `<b>${esc(this.t('right'))}</b>`);
    else await feedback(card, false, esc(this.t('blocked')));
    await this.stage.timeline.wait(correct ? 0.5 : 0.8);
  }

  // ---------------------------------------------------------------- messages

  banner(
    key: 'rest' | 'victory' | 'storm' | null,
    title: string,
    text: string,
    seconds = 2.2,
  ): Promise<void> {
    return this.root.banner.show(
      key ? this.t(`${key}.title`) : title,
      key ? this.t(`${key}.text`) : text,
      seconds,
    );
  }

  popup(at: { x: number; y: number; visible: boolean }, text: string, kind: PopKind = ''): void {
    this.root.popup(at, text, kind);
  }

  /** A popup over the middle of the card. */
  popupOver(text: string, kind: PopKind = 'good'): void {
    const r = this.root.card.el.getBoundingClientRect();
    const o = this.root.el.getBoundingClientRect();
    this.root.popup(
      { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, visible: true },
      text,
      kind,
    );
  }

  dispose(): void {
    this.clearMissiles();
    this.status.remove();
    this.root.card.hide();
  }
}
