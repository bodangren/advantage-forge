/**
 * HUD pieces drawn in Phaser for 2D views, in the look of the HTML HUD of the 3D views (the theme
 * colors, Fredoka for Latin and Mitr for Thai): word tags, popups, a banner, a status bar, and
 * round buttons. Every text comes from the caller (the game's catalog), as in the 3D HUD.
 */
import type * as Phaser from 'phaser';
import { blankOf, spreadBoxes } from '../sim/index.js';

export const FONT = "'Fredoka', 'Mitr', 'Noto Sans Thai', system-ui, sans-serif";
export const COLORS = { ink: '#2b1d3a', paper: 0xfffdf7, night: 0x121a2c, gold: 0xffd84a, green: 0x2fa84f, red: 0xe0452f, purple: 0x6a3fd1, tagFill: 0x2b1d3a };

const thai = (s: string): boolean => /[฀-๿]/.test(s);

/** Text in the theme font (Thai gets a slightly larger size). */
export function text(scene: Phaser.Scene, x: number, y: number, value: string, size: number, color = '#ffffff', bold = true): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, value, { fontFamily: FONT, fontSize: `${thai(value) ? Math.round(size * 1.1) : size}px`, fontStyle: bold ? '700' : '500', color, align: 'center' })
    .setResolution(2);
}

/**
 * Tags that move apart where they overlap (see sim/spread.ts). The game keeps placing each tag
 * where it wants it; after the scene's update, the spread shifts it up or down (eased). `base` is
 * the y the game gave, `set` the y the spread wrote last.
 */
/** The drop shadow of a tag reaches this far below its box, in tag pixels. */
const TAG_SHADOW = 4;

const spreading = new WeakMap<Phaser.Scene, Map<Phaser.GameObjects.Container, { base: number; set: number; shift: number }>>();

function spreadTags(scene: Phaser.Scene): void {
  const tags = spreading.get(scene);
  if (!tags) return;
  const live: { c: Phaser.GameObjects.Container; s: { base: number; set: number; shift: number } }[] = [];
  for (const [c, s] of tags) {
    if (!c.scene) {
      tags.delete(c);
      continue;
    }
    if (c.y !== s.set) s.base = c.y;
    // A hidden tag, a tag in a container, and the tag the student drags keep the game's place.
    if (!c.visible || c.alpha === 0 || c.parentContainer || (c.input?.dragState ?? 0) > 0) {
      s.shift = 0;
      c.y = s.set = s.base;
      continue;
    }
    live.push({ c, s });
  }
  if (live.length === 0) return;
  const view = scene.cameras.main.worldView;
  const boxes = live.map(({ c, s }) => {
    const w = c.width * c.scaleX;
    // The box includes the drop shadow, so two stacked tags never touch (Griffin Sky-Joust, 2026-10-20).
    const h = (c.height + TAG_SHADOW) * c.scaleY;
    return { x: c.x, y: s.base + (c.height / 2 + TAG_SHADOW) * c.scaleY, w, h, minY: view.y + h + 4, maxY: view.bottom - 4 };
  });
  const ys = live.length > 1 ? spreadBoxes(boxes) : boxes.map((b) => b.y);
  live.forEach(({ c, s }, i) => {
    const target = ys[i]! - boxes[i]!.y;
    s.shift = Math.abs(target - s.shift) < 0.5 ? target : s.shift + (target - s.shift) * 0.3;
    c.y = s.set = s.base + s.shift;
  });
}

/**
 * A rounded tag with text (a word on an item, a meaning on a gate); centered on its container.
 * Tags of one scene move apart where they overlap (`spread`, on by default).
 */
export function tag(scene: Phaser.Scene, value: string, size = 20, fill = COLORS.tagFill, border = 0xffffff, spread = true, wrapWidth = 0): Phaser.GameObjects.Container {
  const label = text(scene, 0, 0, value, size).setOrigin(0.5);
  // A long Thai meaning wraps inside the battle area instead of running off the phone.
  if (wrapWidth > 0) label.setWordWrapWidth(wrapWidth, true);
  const w = Math.max(44, label.width + 24);
  const h = Math.max(38, label.height + 12);
  const box = scene.add.graphics();
  box.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2, -h / 2 + TAG_SHADOW, w, h, 12);
  box.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 12);
  box.lineStyle(3, border, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
  const c = scene.add.container(0, 0, [box, label]);
  c.setSize(w, h);
  if (spread) {
    let tags = spreading.get(scene);
    if (!tags) {
      const made = new Map<Phaser.GameObjects.Container, { base: number; set: number; shift: number }>();
      spreading.set(scene, (tags = made));
      const run = (): void => spreadTags(scene);
      scene.events.on('postupdate', run);
      scene.events.once('shutdown', () => {
        scene.events.off('postupdate', run);
        made.clear();
        spreading.delete(scene);
      });
    }
    tags.set(c, { base: 0, set: 0, shift: 0 });
  }
  return c;
}

/** Redraws a tag's box in new colors (right, wrong, held). */
export function recolorTag(t: Phaser.GameObjects.Container, fill: number, border: number): void {
  const box = t.list[0] as Phaser.GameObjects.Graphics;
  const w = t.width;
  const h = t.height;
  box.clear();
  box.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2, -h / 2 + TAG_SHADOW, w, h, 12);
  box.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 12);
  box.lineStyle(3, border, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
}

/** A short floating text that rises and fades ("+10", "Yum!"). */
export function popup(scene: Phaser.Scene, x: number, y: number, value: string, kind: '' | 'good' | 'miss' = '', depth = 10_000): void {
  const color = kind === 'good' ? '#ffd84a' : kind === 'miss' ? '#cfd8ff' : '#ffffff';
  const t = text(scene, x, y, value, 26, color).setOrigin(0.5, 1).setStroke('#3a1f5c', 6).setDepth(depth);
  scene.tweens.add({ targets: t, y: y - 60, alpha: { from: 1, to: 0 }, scale: { from: 0.7, to: 1.05 }, duration: 1000, ease: 'Cubic.Out', onComplete: () => t.destroy() });
}

/** The screen y under the word panel that a scene shows now. */
const panelBottoms = new WeakMap<Phaser.Scene, number>();

/** The sentence panel that a scene shows now, in screen px. */
const sentencePanels = new WeakMap<Phaser.Scene, { left: number; right: number; top: number; bottom: number }>();

/** True for a screen point on the sentence panel: a touch that starts there moves no joystick. */
export function onSentencePanel(scene: Phaser.Scene, x: number, y: number): boolean {
  const box = sentencePanels.get(scene);
  return !!box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

/**
 * A message across the top ("Rush hour!", "Shop closed!"); resolves after it fades. It stays under
 * the word panel, and under `below` (the screen y of a badge the game shows there).
 */
export function banner(scene: Phaser.Scene, title: string, body: string, seconds = 2.2, below = 0): Promise<void> {
  const { width } = scene.scale;
  const w = Math.min(width - 32, 480);
  const box = scene.add.graphics().setScrollFactor(0);
  box.fillStyle(COLORS.paper, 0.97).fillRoundedRect(-w / 2, -44, w, body ? 88 : 60, 20);
  const t1 = text(scene, 0, body ? -22 : -14, title, 26, '#6a3fd1').setOrigin(0.5);
  const t2 = text(scene, 0, 16, body, 16, COLORS.ink, false).setOrigin(0.5);
  // Under the status bar and a word panel (a tall screen has room for it lower down).
  const under = Math.max(below, panelBottoms.get(scene) ?? 0);
  const y = Math.max(150, scene.scale.height * 0.3, under ? under + 52 : 0);
  const c = scene.add.container(width / 2, y, [box, t1, t2]).setDepth(20_000).setScrollFactor(0).setAlpha(0);
  return new Promise((resolve) => {
    scene.tweens.add({ targets: c, alpha: 1, duration: 300, hold: seconds * 1000, yoyo: true, onComplete: () => (c.destroy(), resolve()) });
  });
}

/**
 * The smallest tap area of a round button, in game px: a 390 px phone shows the 480 px game, so
 * 55 game px are 44 px on its screen. The drawn button can be smaller than its tap area.
 */
export const TAP_MIN = 55;

type TapBox = { x: number; y: number; width: number; height: number };

/** Makes a box in the local coordinates of an object its tap area. */
function tapArea(target: Phaser.GameObjects.GameObject, box: TapBox): void {
  target.setInteractive({
    hitArea: box,
    hitAreaCallback: (a: TapBox, x: number, y: number) => x >= a.x && x <= a.x + a.width && y >= a.y && y <= a.y + a.height,
    useHandCursor: true,
  });
}

/** A round button with a label (Serve!, Blast) in screen space; `onTap` on click or tap. */
export function button(scene: Phaser.Scene, x: number, y: number, value: string, onTap: () => void, fill = COLORS.gold, color = COLORS.ink): Phaser.GameObjects.Container {
  const label = text(scene, 0, 0, value, 20, color).setOrigin(0.5);
  const w = Math.max(80, label.width + 30);
  const h = 48;
  const box = scene.add.graphics();
  box.fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 24);
  box.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
  const c = scene.add.container(x, y, [box, label]).setSize(w, h).setScrollFactor(0);
  tapArea(c, { x: 0, y: (h - TAP_MIN) / 2, width: w, height: TAP_MIN });
  c.on('pointerup', onTap);
  return c;
}

/** The status bar: a place line and a value on the left, extra text and icon buttons on the right. */
export class StatusBar2D {
  private readonly place: Phaser.GameObjects.Text;
  private readonly value: Phaser.GameObjects.Text;
  private readonly right: Phaser.GameObjects.Text;
  /** The x where the next icon ends (icons fill from the right edge). */
  private edge: number;
  /** The left end of the last tap area: the next one ends there, so two never overlap. */
  private tapEdge = Number.POSITIVE_INFINITY;

  constructor(private readonly scene: Phaser.Scene, placeLabel: string) {
    const { width } = scene.scale;
    const bg = scene.add.graphics().setScrollFactor(0).setDepth(19_000);
    bg.fillStyle(COLORS.night, 0.82).fillRoundedRect(10, 8, width - 20, 52, 14);
    this.place = text(scene, 24, 13, placeLabel, 13, '#ffd84a').setScrollFactor(0).setDepth(19_001);
    this.value = text(scene, 24, 30, '', 20).setScrollFactor(0).setDepth(19_001);
    this.edge = width - 16;
    this.right = text(scene, this.edge - 8, 20, '', 22).setOrigin(1, 0).setScrollFactor(0).setDepth(19_001);
  }

  set(value: string, right: string): void {
    this.value.setText(value).setScale(1);
    this.place.setScale(1);
    this.right.setText(right);
    // A long value (a phone, many meters) or place name shrinks into the room left of the right text.
    const room = this.right.x - this.right.width - 12 - this.value.x;
    for (const line of [this.value, this.place]) if (room > 0 && line.width > room) line.setScale(room / line.width);
  }

  /**
   * A round button at the right end (the story book, the sound); returns its label object.
   * `label` is the accessible name from the game's catalog; `glyph` is the visible character.
   * `radius` lets a view meet its composition's minimum touch target; the default draws a disc
   * of 44 game px. The tap area is `TAP_MIN` or the disc, whichever is larger.
   */
  icon(label: string, onTap: () => void, options: { glyph?: string; radius?: number } = {}): Phaser.GameObjects.Text {
    const r = options.radius ?? 22;
    const tap = Math.max(TAP_MIN, 2 * r);
    const x = Math.min(this.edge - r, this.tapEdge - tap / 2);
    const disc = this.scene.add.circle(x, 34, r, 0xffffff, 0.14).setScrollFactor(0).setDepth(19_001).setName(label);
    const t = text(this.scene, x, 34, options.glyph ?? label, 18).setOrigin(0.5).setScrollFactor(0).setDepth(19_002).setName(label);
    // The hit box is in the local coordinates of the disc: its center is at (r, r).
    tapArea(disc, { x: r - tap / 2, y: r - tap / 2, width: tap, height: tap });
    disc.on('pointerup', onTap);
    this.tapEdge = x - tap / 2;
    this.edge = x - r - 6;
    this.right.setX(this.edge - 8);
    return t;
  }
}

type ThaiSegmenter = { segment(input: string): Iterable<{ segment: string }> };
const Segmenter = (Intl as unknown as { Segmenter?: new (locale: string, options: { granularity: 'word' }) => ThaiSegmenter }).Segmenter;

/** Breaks a too wide Thai line between words: Thai has no spaces, so Phaser would break inside a word. */
function wrapThai(label: Phaser.GameObjects.Text, value: string, maxWidth: number): void {
  if (!Segmenter || !thai(value) || label.width <= maxWidth) return;
  const lines = [''];
  for (const { segment } of new Segmenter('th', { granularity: 'word' }).segment(value)) {
    const line = lines[lines.length - 1]!;
    label.setText(line + segment);
    if (line && label.width > maxWidth) lines.push(segment);
    else lines[lines.length - 1] = line + segment;
  }
  label.setText(lines.join('\n'));
}

/**
 * The content of the sentence panel (the 2D twin of `sentenceBar`): the meaning of the sentence
 * on top, then the words as blanks that fill in word by word. The first `found` words show, the
 * others are blanks; `helper` marks the next blank. An empty or missing `meaning` leaves the
 * meaning line out; `words = []` gives the meaning only.
 *
 * `box` is centered on its x = 0 and starts at its y = 0. It has no background: the caller puts
 * it on its own paper (a card, an order card) and places it. `WordPanel2D.sentence` and
 * `Card2D.sentence` draw it for you.
 */
export function sentenceBlock(
  scene: Phaser.Scene,
  words: readonly string[],
  found: number,
  helper: boolean,
  meaning: string | undefined,
  maxWidth: number,
  size = 20,
): { box: Phaser.GameObjects.Container; width: number; height: number } {
  const children: Phaser.GameObjects.Text[] = [];
  let width = 0;
  let height = 0;
  if (meaning) {
    const top = text(scene, 0, 0, meaning, size, COLORS.ink).setOrigin(0.5, 0).setPadding(2, 2, 2, 1).setName('sentence-meaning');
    wrapThai(top, meaning, maxWidth);
    top.setWordWrapWidth(maxWidth, true);
    children.push(top);
    width = top.width;
    height = top.height;
  }
  const labels = words.map((w, k) => {
    const done = k < found;
    const t = text(scene, 0, 0, done ? w : blankOf(w), size, done ? '#2fa84f' : '#b9a9cc').setOrigin(0, 0).setPadding(3, 1, 3, 1);
    if (!done && k === found && helper) t.setBackgroundColor('#ffe98a');
    return t;
  });
  // Lines of words, each line centered.
  const lines: Phaser.GameObjects.Text[][] = [];
  let x = 0;
  for (const t of labels) {
    if (!lines.length || (x + t.width > maxWidth && lines[lines.length - 1]!.length)) {
      lines.push([]);
      x = 0;
    }
    lines[lines.length - 1]!.push(t);
    x += t.width + 6;
  }
  if (height && lines.length) height += 2;
  for (const line of lines) {
    const lineW = line.reduce((sum, t) => sum + t.width + 6, -6);
    width = Math.max(width, lineW);
    let lx = -lineW / 2;
    for (const t of line) {
      t.setPosition(lx, height);
      lx += t.width + 6;
    }
    height += size + 10;
  }
  children.push(...labels);
  return { box: scene.add.container(0, 0, children).setName('sentence-panel'), width, height };
}

/**
 * A word panel under the status bar, in screen space: the sentence panel (the meaning over a
 * sentence to build) or a label over one big word ("Find the meaning of" / "brave"). `bottom` is
 * the screen y under the panel, for the arena's free area.
 */
export class WordPanel2D {
  private box: Phaser.GameObjects.Container | null = null;
  bottom: number;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly y = 66,
  ) {
    this.bottom = y;
  }

  /** The sentence panel: see `sentenceBlock` for the arguments. Nothing to show hides the panel. */
  sentence(words: readonly string[], found: number, helper: boolean, meaning?: string): void {
    if (!meaning && !words.length) return this.hide();
    const block = sentenceBlock(this.scene, words, found, helper, meaning, Math.min(this.scene.scale.width - 40, 640));
    block.box.setPosition(0, 8);
    const w = block.width + 28;
    const h = block.height + 14;
    this.show([block.box], w, h);
    const x = this.scene.scale.width / 2;
    // The shadow under the paper is 4 px deep.
    sentencePanels.set(this.scene, { left: x - w / 2, right: x + w / 2, top: this.y, bottom: this.y + h + 4 });
  }

  target(label: string, value: string): void {
    const small = text(this.scene, 0, 8, label, 14, '#6a3fd1').setOrigin(0.5, 0);
    const big = text(this.scene, 0, 28, value, 26, COLORS.ink).setOrigin(0.5, 0);
    this.show([small, big], Math.max(small.width, big.width) + 40, 68);
  }

  hide(): void {
    this.box?.destroy();
    this.box = null;
    this.bottom = this.y;
    panelBottoms.delete(this.scene);
    sentencePanels.delete(this.scene);
  }

  private show(children: Phaser.GameObjects.GameObject[], width: number, height: number): void {
    this.box?.destroy();
    sentencePanels.delete(this.scene);
    const bg = this.scene.add.graphics();
    bg.fillStyle(0x000000, 0.3).fillRoundedRect(-width / 2, 4, width, height, 14);
    bg.fillStyle(COLORS.paper, 0.97).fillRoundedRect(-width / 2, 0, width, height, 14);
    this.box = this.scene.add.container(this.scene.scale.width / 2, this.y, [bg, ...children]).setScrollFactor(0).setDepth(18_500);
    this.bottom = this.y + height + 8;
    panelBottoms.set(this.scene, this.bottom);
  }
}
