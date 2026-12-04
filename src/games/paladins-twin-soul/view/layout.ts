/**
 * The one layout function of Paladin's Twin Soul (test-strategy.md sections 13 and 14).
 *
 * The 3D view and the 2D view both read it. It is pure geometry: it reads no DOM and starts no loop.
 * One column serves every playable class: the HUD band on top, the scene band in the middle, and the
 * prompt card at the bottom. A landscape viewport below `COVER_BELOW` px high shows the turn cover.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type TextScale = 100 | 150;

export interface LayoutInput {
  width: number;
  height: number;
  textScale: TextScale;
  /** The measured natural height of the prompt card, in CSS px. */
  cardHeight: number;
}

export type Layout = { kind: 'cover' } | { kind: 'play'; hud: Rect; scene: Rect; card: Rect };

/** A landscape viewport (width above height) below this height shows the cover. */
export const COVER_BELOW = 480;
/** The HUD band height: two rows fit at 150 percent. */
export const HUD_PX: Readonly<Record<TextScale, number>> = { 100: 56, 150: 100 };
/** The card holds at most this share of the height below the HUD. */
export const CARD_MAX_SHARE = 0.45;
/** The card is at least this tall, in CSS px, so a one-line meaning still reads as a card. */
export const CARD_MIN_PX = 64;
export const CARD_MARGIN_PX = 16;
export const CARD_MAX_WIDTH = 560;
/** Every control and every shade button is this big, in CSS px. */
export const TARGET_PX = 44;

/** The text scale of a root font size: 24 px (150 percent) and up counts as 150. */
export function textScaleOf(rootFontPx: number): TextScale {
  return rootFontPx >= 20 ? 150 : 100;
}

export function computeLayout(input: LayoutInput): Layout {
  const { width, height, textScale } = input;
  if (width > height && height < COVER_BELOW) return { kind: 'cover' };
  const hudHeight = HUD_PX[textScale];
  const playHeight = Math.max(1, height - hudHeight);
  const cardCap = Math.floor(playHeight * CARD_MAX_SHARE);
  const wanted = Number.isFinite(input.cardHeight) ? Math.round(input.cardHeight) : CARD_MIN_PX;
  const cardHeight = Math.max(Math.min(CARD_MIN_PX, cardCap), Math.min(wanted, cardCap));
  const cardWidth = Math.min(width - CARD_MARGIN_PX, CARD_MAX_WIDTH);
  const sceneHeight = playHeight - cardHeight;
  return {
    kind: 'play',
    hud: { x: 0, y: 0, width, height: hudHeight },
    scene: { x: 0, y: hudHeight, width, height: sceneHeight },
    card: { x: (width - cardWidth) / 2, y: height - cardHeight, width: cardWidth, height: cardHeight },
  };
}
