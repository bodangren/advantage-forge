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
import './magic-defense.css';

/** A screen rectangle to keep a held tag clear of (a projected mage actor). */
interface KeepOut {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A screen point of a held missile tag, with the actors the tag must avoid. */
interface TagPoint {
  x: number;
  y: number;
  visible: boolean;
  keepOut?: readonly KeepOut[];
}

/** The free scene rectangle as fractions of the HUD: left, top, right, bottom. */
type FreeRect = readonly [number, number, number, number];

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
  /** The last placed rectangle of every tag, so one tag never covers another one. */
  private readonly placedTags = new Map<string, KeepOut>();
  /** The size of the HUD when the tags were last placed. */
  private placedSize = '';
  private paused = false;
  private answerLocked = false;
  private stormReady = false;
  readonly t: ScopedI18n['t'];
  /** Called when the student taps the storm button. */
  onStorm: (() => void) | null = null;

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
    this.tags.set(key, el);
    /** The displayed status controls and progress panel are excluded tag zones. */
    const statusRects = (): KeepOut[] => {
      const root = this.root.el.getBoundingClientRect();
      const zones: KeepOut[] = [];
      for (const selector of ['.place', '.md-castles', '[data-storm]', '[data-story]', '[data-mute]']) {
        for (const control of this.status.querySelectorAll(selector)) {
          const r = control.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) continue;
          zones.push({
            left: r.left - root.left,
            top: r.top - root.top,
            right: r.right - root.left,
            bottom: r.bottom - root.top,
          });
        }
      }
      return zones;
    };
    /** Clamp the tag to the free scene, not the whole root or the answer card. */
    const freePoint = (): TagPoint => {
      const p = where();
      const box = this.root.el.getBoundingClientRect();
      const [leftF, topF, rightF, bottomF] = freeArea();
      const freeRect = {
        left: box.width * leftF,
        top: box.height * topF,
        right: box.width * rightF,
        bottom: box.height * bottomF,
      };
      const freeWidth = freeRect.right - freeRect.left;
      const freeHeight = freeRect.bottom - freeRect.top;
      // The card margin keeps the whole tag clear of the answer card at either orientation.
      const cardMargin = 10;
      const halfWidth = el.offsetWidth / 2;
      const minX = freeRect.left + halfWidth + cardMargin;
      const maxX = freeRect.right - halfWidth - cardMargin;
      const height = el.offsetHeight;
      const minY = freeRect.top + height + cardMargin;
      const maxY = freeRect.bottom - cardMargin;
      let tagX = minX <= maxX ? Math.max(minX, Math.min(maxX, p.x)) : freeRect.left + freeWidth / 2;
      let tagY =
        minY <= maxY ? Math.max(minY, Math.min(maxY, p.y)) : freeRect.top + freeHeight / 2 + height / 2;
      // A tag never covers a status control, a projected mage, or another tag.
      const hard = [...statusRects(), ...(p.keepOut ?? [])];
      const rootWidth = this.root.el.clientWidth;
      const rootHeight = this.root.el.clientHeight;
      // A new screen size starts a fresh placement: the rectangles of the other tags describe
      // a layout the screen no longer has, so after a resize or a rotation they would hold a
      // tag in a spot a fresh mount would not pick.
      const size = `${rootWidth}x${rootHeight}`;
      if (size !== this.placedSize) {
        this.placedSize = size;
        this.placedTags.clear();
      }
      const soft = [...this.placedTags.entries()].filter(([other]) => other !== key).map(([, rect]) => rect);
      const clampX = (x: number): number => (minX <= maxX ? Math.max(minX, Math.min(maxX, x)) : tagX);
      const edge = Math.min(rootWidth / 2, el.offsetWidth / 2 + 8);
      const finalX = (x: number): number => Math.min(rootWidth - edge, Math.max(edge, x));
      /** A zone hit by a tag box `drawn` tall (a scale shrinks the drawn height, not the kept x span). */
      const hits = (rx: number, ry: number, drawn: number, keep: KeepOut): boolean =>
        rx - halfWidth < keep.right &&
        rx + halfWidth > keep.left &&
        ry - drawn < keep.bottom &&
        ry > keep.top;
      /**
       * The clear-spot search at one drawn height: `scale` renders the tag smaller when no spot
       * fits at its own size. The kept x span stays the full width, so a scaled tag is kept
       * clearer than it is drawn, never the other way round.
       */
      const search = (
        scale: number,
      ): { spot: { x: number; y: number } | null; hardOnly: { x: number; y: number } | null } => {
        const drawn = height * scale;
        const clampY = (y: number): number => {
          const minY = freeRect.top + drawn + cardMargin;
          const maxY = freeRect.bottom - cardMargin;
          return minY <= maxY ? Math.max(minY, Math.min(maxY, y)) : freeRect.top + freeHeight / 2 + drawn / 2;
        };
        const clear = (x: number, y: number, zones: readonly KeepOut[]): boolean =>
          zones.every((zone) => !hits(finalX(x), y, drawn, zone));
        const zones = [...hard, ...soft];
        const wanted = clampY(tagY);
        if (clear(tagX, wanted, zones)) return { spot: { x: tagX, y: wanted }, hardOnly: null };
        const belowAll = Math.max(0, ...hard.map((zone) => zone.bottom)) + drawn + cardMargin;
        const guesses = [
          { x: tagX, y: belowAll },
          { x: tagX, y: freeRect.top + drawn + cardMargin },
          { x: freeRect.left + halfWidth + cardMargin, y: wanted },
          { x: freeRect.right - halfWidth - cardMargin, y: wanted },
        ];
        for (const zone of zones) {
          guesses.push(
            { x: tagX, y: zone.top - cardMargin },
            { x: tagX, y: zone.bottom + drawn + cardMargin },
            { x: zone.left - halfWidth - cardMargin, y: wanted },
            { x: zone.right + halfWidth + cardMargin, y: wanted },
          );
        }
        for (const fy of [0.25, 0.5, 0.75])
          for (const fx of [0.2, 0.5, 0.8])
            guesses.push({ x: freeRect.left + freeWidth * fx, y: freeRect.top + freeHeight * fy });
        // A dense grid over the free rect, bottom rows first: when the guessed spots are all
        // taken at this text size, a systematic scan must still find a free spot before the
        // tag renders smaller.
        const gridMinY = freeRect.top + drawn + cardMargin;
        const gridMaxY = freeRect.bottom - cardMargin;
        if (gridMinY <= gridMaxY && minX <= maxX) {
          for (let row = 0; row < 6; row++) {
            const y = gridMaxY - ((gridMaxY - gridMinY) * row) / 5;
            for (let col = 0; col <= 8; col++) {
              const x = minX + ((maxX - minX) * col) / 8;
              if (clear(x, y, zones)) return { spot: { x, y }, hardOnly: null };
            }
          }
        }
        return {
          spot: null,
          hardOnly: guesses.find((guess) => clear(clampX(guess.x), clampY(guess.y), hard)) ?? null,
        };
      };
      // Another held meaning is a hard keep-out at every drawn size: the search first steps
      // through a dense grid of spots, then renders the tag smaller (the meaning stays whole
      // and readable down to 0.55, about 15 px at 150% text), and only when no drawn size fits
      // anywhere does the old last resort apply (a spot clear of the controls and the mages).
      let spot: { x: number; y: number } | null = null;
      let hardOnly: { x: number; y: number } | null = null;
      let scale = 1;
      for (const step of [1, 0.85, 0.7, 0.55]) {
        const found = search(step);
        if (step === 1) hardOnly = found.hardOnly;
        if (found.spot) {
          spot = found.spot;
          scale = step;
          break;
        }
      }
      if (spot) {
        tagX = finalX(clampX(spot.x));
        tagY = spot.y;
      } else if (hardOnly) {
        tagX = finalX(clampX(hardOnly.x));
        tagY = hardOnly.y;
        scale = 1;
      }
      // The drawn size lives on the element. The origin moves to the bottom edge, so the box
      // still hangs above its anchor point when it is scaled.
      const transform = scale === 1 ? '' : `translate(-50%, -100%) scale(${scale})`;
      if (el.style.transform !== transform) el.style.transform = transform;
      const origin = scale === 1 ? '' : '50% 100%';
      if (el.style.transformOrigin !== origin) el.style.transformOrigin = origin;
      el.style.maxWidth = `${Math.max(80, freeWidth - 2 * cardMargin)}px`;
      // The next tag avoids this one.
      this.placedTags.set(key, {
        left: tagX - halfWidth,
        top: tagY - height,
        right: tagX + halfWidth,
        bottom: tagY,
      });
      return { x: tagX, y: tagY, visible: p.visible };
    };
    this.root.anchor(el, freePoint, { spread: false, keepX: true });
  }

  removeMissile(key: string): void {
    const el = this.tags.get(key);
    if (!el) return;
    this.root.unanchor(el);
    this.tags.delete(key);
    this.placedTags.delete(key);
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
    this.placedTags.clear();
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
