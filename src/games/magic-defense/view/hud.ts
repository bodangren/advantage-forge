/** The Magic Defense HUD, reserved meaning rail, missile badges, and spell card. */
import type { ScopedI18n } from '../../../apk3d/contracts/index.js';
import type { AudioBus } from '../../../apk3d/audio/index.js';
import type { HostServices } from '../../../apk3d/factory/index.js';
import { esc, feedback, hasThai, type HudRoot, type PopKind } from '../../../apk3d/hud/index.js';
import type { Stage3D } from '../../../apk3d/stage/index.js';
import type { Round } from '../core/index.js';
import { layoutBadge, type BadgeRequest, type BadgePlacement, type Box } from './tag-layout.js';
import { computeLayout, type LayoutInput, type LayoutResult, type RailContent } from './layout.js';
import { MeaningRail } from './meaning-rail.js';
import './magic-defense.css';

/** A missile screen point and the actor rectangles its badge must avoid. */
interface TagPoint {
  x: number;
  y: number;
  visible: boolean;
  keepOut?: readonly Box[];
}

type FreeRect = readonly [number, number, number, number];

export class MagicHud {
  private readonly status: HTMLElement;
  private readonly rail: MeaningRail;
  private readonly resizeObserver: ResizeObserver | null;
  private readonly badges = new Map<string, HTMLElement>();
  private readonly points = new Map<string, () => TagPoint>();
  private readonly placements = new Map<string, BadgePlacement>();
  private readonly wanted = new Map<string, TagPoint>();
  private dirty = true;
  private latest: LayoutResult | null = null;
  /** Last measured rail content. A hidden rail (the cover) reads zero; reuse the last real size. */
  private lastContent: RailContent | null = null;
  private badgeSizeSignature = '';
  private layoutSignature = '';
  private paused = false;
  private answerLocked = false;
  private stormReady = false;
  private activeKey: string | null = null;
  readonly t: ScopedI18n['t'];
  onStorm: (() => void) | null = null;
  /** The game frames the camera and mages from the one shared layout. */
  onLayout: ((layout: LayoutResult) => void) | null = null;
  /** The last layout this HUD computed, for callers that place the scene first. */
  get layout(): LayoutResult | null {
    return this.latest;
  }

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
    this.status.style.setProperty('--md-touch', `${touchPx}px`);
    this.status.innerHTML = `
      <div class="place"><small>${esc(t('place'))}</small><span data-place></span></div>
      <div class="meter md-castles">${esc(t('castles'))}<b data-castles></b></div>
      <button class="book md-storm" data-storm aria-label="${esc(t('stormButton'))}" disabled><span data-mana></span> <span class="md-storm-name">${esc(t('stormButton'))}</span></button>
      ${host.openStory ? `<button class="book" data-story aria-label="${esc(t('story'))}">${esc(t('story'))}</button>` : ''}
      ${host.toggleMute ? `<button class="book" data-mute aria-label="${esc(t('mute'))}, ${esc(t('unmuted'))}" aria-pressed="false">🔊</button>` : ''}`;
    root.el.classList.add('md-game');
    root.el.prepend(this.status);
    this.rail = new MeaningRail(root.el, root.el, t('missile'), 0.8, 40);
    this.resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            this.arrange();
          });
    this.resizeObserver?.observe(root.el);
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

  setCastles(castles: readonly number[], max: number): void {
    this.status.querySelector('[data-castles]')!.innerHTML = castles
      .map((h) => `<i>${'❤'.repeat(h)}${'♡'.repeat(Math.max(0, max - h))}</i>`)
      .join('');
  }

  setMana(value: number, max: number): void {
    this.stormReady = value >= max;
    this.status.querySelector('[data-mana]')!.textContent = `${value}/${max}`;
    const b = this.status.querySelector<HTMLButtonElement>('[data-storm]')!;
    b.disabled = !this.stormReady || this.paused;
    b.classList.toggle('ready', this.stormReady);
  }

  /** Paused input stops. The rail stays visible and stable under the turn cover. */
  setPaused = (paused: boolean): void => {
    this.paused = paused;
    if (!paused) this.answerLocked = false;
    for (const badge of this.badges.values()) badge.style.display = paused ? 'none' : '';
    this.rail.el.style.pointerEvents = paused ? 'none' : '';
    if (!paused) this.dirty = true;
    const card = this.root.card;
    card.el.style.pointerEvents = paused ? 'none' : '';
    for (const b of card.el.querySelectorAll<HTMLButtonElement>('[data-choice]')) {
      b.disabled = paused || b.classList.contains('blocked');
    }
    for (const b of this.status.querySelectorAll<HTMLButtonElement>('button')) {
      b.disabled = paused || (b.classList.contains('md-storm') && !this.stormReady);
    }
  };

  // ---------------------------------------------------------------- held missiles

  /** Adds one rail meaning and a badge at the missile screen point. */
  addMissile(
    key: string,
    prompt: string,
    where: () => TagPoint,
    freeArea: () => FreeRect = () => [0, 0, 1, 1],
    missileId = key,
  ): void {
    this.removeMissile(key);
    const badge = this.rail.add(key, prompt, missileId);
    if (this.paused) badge.style.display = 'none';
    this.badges.set(key, badge);
    this.points.set(key, where);
    void freeArea; // the shared layout now frames the scene; the hook stays for callers
    this.dirty = true;
    // where().keepOut lists mage rectangles. The shared layout keeps badges over the scene.
    this.arrange();
    this.root.anchor(badge, () => this.spotOf(key), { spread: false });
  }

  /** The first badge of a frame measures once for every held missile. */
  private spotOf(key: string): TagPoint {
    // A badge can grow after text scaling or a font load. Its old placement then
    // clears the mages at the old size but overlaps them at the new one, so a
    // size change must re-measure before the frame writes the anchor.
    const sizeSignature = [...this.badges]
      .map(([id, el]) => `${id}:${el.offsetWidth}x${el.offsetHeight}`)
      .join('|');
    if (sizeSignature !== this.badgeSizeSignature) {
      this.badgeSizeSignature = sizeSignature;
      this.dirty = true;
    }
    const first = this.points.keys().next().value as string | undefined;
    if (this.dirty || key === first) {
      this.arrange();
      this.dirty = false;
    }
    const spot = this.placements.get(key);
    const at = this.wanted.get(key) ?? { x: 0, y: 0, visible: false };
    return spot ? { x: spot.x, y: spot.y, visible: true } : { x: at.x, y: at.y, visible: false };
  }

  /** Measures the shared layout once, places the rail, then writes one placement per badge. */
  private arrange(): void {
    const rootEl = this.root.el;
    const rootBox = rootEl.getBoundingClientRect();
    const viewport = { width: rootEl.clientWidth, height: rootEl.clientHeight };
    const status = this.status.getBoundingClientRect();
    const hudBottom = Math.max(0, status.bottom - rootBox.top);
    const cardViewport = this.cardViewportRect(rootBox);
    const meaningNodes =
      typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll<HTMLElement>('.md-rail-item .md-meaning')
        : [];
    const fonts = [...meaningNodes]
      .map((el) => Number.parseFloat(getComputedStyle(el).fontSize) || 0)
      .filter((px) => px > 0);
    const textScale = fonts.length > 0 ? Math.max(1, Math.min(2, fonts[0]! / 18)) : 1;
    const measured = this.rail.contentHeights();
    if (measured.maxItemHeight > 0) this.lastContent = measured;
    // The cover hides the rail, so offsetHeight reads zero on the first frame back.
    // Reuse the last real content: a zero here would allocate the maximum rail
    // height and move every held meaning up until the next arrange.
    const content =
      measured.maxItemHeight > 0 || measured.count === 0 ? measured : (this.lastContent ?? measured);
    const input: LayoutInput = {
      viewport,
      hud: { left: 0, top: 0, right: viewport.width, bottom: hudBottom },
      card: cardViewport,
      content,
      textScale,
    };
    const layout = computeLayout(input);
    this.latest = layout;
    this.rail.place(layout, { left: rootBox.left, top: rootBox.top });
    // The camera and mage fit only need to move when the rectangles move.
    // Recomputing them every frame would cancel the pending mage-fit frame.
    const signature = `${layout.screenClass}|${Math.round(layout.scene.top)}|${Math.round(
      layout.scene.bottom,
    )}|${Math.round(layout.scene.left)}|${Math.round(layout.scene.right)}|${Math.round(
      layout.rail.top,
    )}|${Math.round(layout.rail.bottom)}`;
    if (signature !== this.layoutSignature) {
      this.layoutSignature = signature;
      this.onLayout?.(layout);
    }
    const scene: Box = {
      left: layout.scene.left - rootBox.left,
      top: layout.scene.top - rootBox.top,
      right: layout.scene.right - rootBox.left,
      bottom: layout.scene.bottom - rootBox.top,
    };
    const controls = this.statusRects(rootBox);
    const card = this.cardRect();
    const solid = [...controls, ...(card ? [card] : [])];
    const requests: BadgeRequest[] = [];
    this.wanted.clear();
    this.placements.clear();
    for (const [key, where] of this.points) {
      const at = where();
      this.wanted.set(key, at);
    }
    const anchors = [...this.wanted.entries()].filter(([, at]) => at.visible);
    for (const [key, at] of anchors) {
      const badge = this.badges.get(key);
      if (!badge) continue;
      requests.push({
        key,
        x: at.x,
        y: at.y,
        width: badge.offsetWidth,
        height: badge.offsetHeight,
        keepOut: at.keepOut ?? [],
        rivals: anchors.filter(([other]) => other !== key).map(([, point]) => point),
      });
    }
    const placed: Box[] = [];
    for (const request of requests) {
      // Mage rectangles are a hard keep-out, not a preference: a fallback that
      // only clears controls can still land an enlarged Thai tag on a mage.
      const placement = layoutBadge(request, scene, [...solid, ...placed, ...request.keepOut]);
      this.placements.set(request.key, placement);
      placed.push({
        left: placement.x - request.width / 2,
        top: placement.y - request.height,
        right: placement.x + request.width / 2,
        bottom: placement.y,
      });
    }
  }

  /** Recomputes the reserve after the game measures its projected actors. */
  refresh(): void {
    this.arrange();
  }

  /** The rendered card in viewport CSS px, for the shared layout input. */
  private cardViewportRect(rootBox: DOMRect): Box | null {
    const card = this.root.card.el;
    if (card.offsetParent !== this.root.el || card.offsetWidth <= 0 || card.offsetHeight <= 0) return null;
    const r = card.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }

  /** The displayed status controls are solid badge zones. */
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

  /** The answer card layout box, or null while it has no box. */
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
    const badge = this.badges.get(key);
    if (!badge) return;
    this.root.unanchor(badge);
    this.badges.delete(key);
    this.points.delete(key);
    this.placements.delete(key);
    this.rail.remove(key);
    this.dirty = true;
    this.arrange();
  }

  /** The active rail item keeps a visible text mark in addition to its frame. */
  setActive(key: string | null): void {
    this.activeKey = key;
    this.rail.setActive(key);
    const mark = key ? this.rail.item(key)?.querySelector<HTMLElement>('.md-active-mark') : null;
    if (mark) mark.textContent = '★';
    this.dirty = true;
    if (this.points.size > 0) this.arrange();
  }

  clearMissiles(): void {
    for (const badge of this.badges.values()) this.root.unanchor(badge);
    this.badges.clear();
    this.points.clear();
    this.placements.clear();
    this.wanted.clear();
    this.rail.clear();
    this.activeKey = null;
    this.dirty = true;
    this.latest = null;
    this.layoutSignature = '';
  }

  // ---------------------------------------------------------------- card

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

  /** Marks the chosen spell on the card and on the active rail item. */
  async markCast(choice: number, correct: boolean): Promise<void> {
    const card = this.root.card;
    card.el
      .querySelector<HTMLElement>(`[data-choice="${choice}"]`)
      ?.classList.add(correct ? 'right' : 'wrong');
    const active = this.activeKey ? this.rail.item(this.activeKey) : undefined;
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
    this.resizeObserver?.disconnect();
    this.clearMissiles();
    this.rail.dispose();
    this.status.remove();
    this.root.card.hide();
  }
}
