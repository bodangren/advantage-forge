/**
 * One layout spec for Magic Defense, shared by the three.js view and the Phaser view.
 *
 * This module is pure geometry. It reads no DOM and starts no game loop. Both renderers
 * feed it the same four facts (viewport, top HUD band, rendered card, rail content) and
 * use the returned scene and rail rectangles. The plan section
 * "Layout spec (orchestrator decision 2026-11-30)" owns the contract; a single switch
 * over the screen classes replaces the round-by-round split logic.
 */

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export type ScreenClass = 'cover' | 'portrait' | 'wide';
export type RailOrientation = 'strip' | 'column';

/** The scene keeps at least this share of the free height before the rail grows. */
export const SCENE_SHARE = 0.55;
/** Mages draw at least this many CSS px in both renderers. */
export const MIN_MAGE_PX = 24;
/** Thai rail text never draws below this CSS px size. */
export const MIN_TEXT_PX = 11;
/** A landscape viewport shorter than this shows the kit turn cover instead of play. */
export const COVER_MAX_HEIGHT = 380;
/** The wide rail column starts at or right of this fraction of the viewport width. */
export const RAIL_COLUMN_FRACTION = 0.56;
/** Clearance between the rail and the card or HUD, in CSS px. */
export const RAIL_GUTTER = 6;
/** Room for a rail border and padding around the tallest item. */
export const ITEM_GUTTER = 16;
/** Smallest useful rail strip, in CSS px. */
export const MIN_RAIL_HEIGHT = 40;
/** Smallest useful scene strip, in CSS px. */
export const MIN_SCENE_HEIGHT = 32;
/**
 * Camera clearance above the HUD. The side camera frames the mage ridge inside the
 * free area; without this inset the ridge projects over the status row on the
 * shortest portrait phone.
 */
export const CAMERA_CLEARANCE = 12;

export interface RailContent {
  /** Height of the tallest whole rail item at the current text scale, in CSS px. */
  maxItemHeight: number;
  /** Sum of the whole item heights, in CSS px. */
  totalHeight: number;
  /** Number of held meanings. */
  count: number;
}

export interface LayoutInput {
  /** CSS px viewport of the game layer. */
  viewport: Viewport;
  /** The top HUD band (status row or control row), in viewport CSS px. */
  hud: Box;
  /** The rendered card rectangle, in viewport CSS px; null while the card is hidden. */
  card: Box | null;
  /** Measured rail content at the current text scale. */
  content: RailContent;
  /** 1 for 100% text, 1.5 for 150% text. */
  textScale: number;
}

export interface LayoutResult {
  screenClass: ScreenClass;
  orientation: 'portrait' | 'wide';
  railOrientation: RailOrientation;
  /** The scene rectangle, in viewport CSS px. */
  scene: Box;
  /** The rail rectangle, in viewport CSS px. */
  rail: Box;
  /** Every rail item is one full-width row; the rail always scrolls vertically. */
  railScroll: 'vertical';
  railHeight: number;
}

/** The empty rail of the cover class. It is a real box so callers need no null check. */
const NO_RAIL: Box = { left: 0, top: 0, right: 0, bottom: 0 };

/** Maps a viewport to exactly one screen class. The switch below owns each class. */
export function screenClassOf(viewport: Viewport): ScreenClass {
  if (viewport.height < COVER_MAX_HEIGHT && viewport.width > viewport.height) return 'cover';
  return viewport.width <= viewport.height ? 'portrait' : 'wide';
}

/**
 * The one layout function. Input is the four measured facts; output is the scene and
 * rail rectangles plus the rail orientation. There is no DOM access, so a unit test
 * can walk every screen class without a browser.
 */
export function computeLayout(input: LayoutInput): LayoutResult {
  const { viewport, hud, card, content } = input;
  switch (screenClassOf(viewport)) {
    case 'cover': {
      const scene: Box = { left: 0, top: 0, right: viewport.width, bottom: viewport.height };
      return {
        screenClass: 'cover',
        orientation: 'wide',
        railOrientation: 'strip',
        railScroll: 'vertical',
        scene,
        rail: { ...NO_RAIL },
        railHeight: 0,
      };
    }
    case 'portrait': {
      const freeTop = Math.max(0, hud.bottom);
      const freeBottom = card ? Math.max(freeTop + 1, card.top) : viewport.height;
      const freeHeight = Math.max(1, freeBottom - freeTop);
      // The scene takes its 55% floor first. The rail may only use what is left.
      const maxRail = Math.max(0, freeHeight * (1 - SCENE_SHARE) - RAIL_GUTTER);
      const wanted = content.maxItemHeight > 0 ? content.maxItemHeight + ITEM_GUTTER : maxRail;
      const railHeight = Math.max(0, Math.min(maxRail, Math.max(MIN_RAIL_HEIGHT, wanted)));
      const railTop = freeBottom - railHeight;
      return {
        screenClass: 'portrait',
        orientation: 'portrait',
        railOrientation: 'strip',
        railScroll: 'vertical',
        scene: {
          left: 0,
          top: Math.min(railTop, freeTop + CAMERA_CLEARANCE),
          right: viewport.width,
          bottom: railTop,
        },
        rail: { left: 0, top: railTop, right: viewport.width, bottom: freeBottom },
        railHeight,
      };
    }
    case 'wide': {
      const freeTop = Math.max(0, hud.bottom);
      // The column starts at the class floor or just right of the rendered card
      // keep-out, whichever is further. The 2D view includes its native answers in
      // that keep-out, so a FIT canvas can never leave a button under the column.
      const keepOutRight = card ? card.right : 0;
      const railLeft = Math.max(viewport.width * RAIL_COLUMN_FRACTION, keepOutRight + RAIL_GUTTER);
      const railRight = Math.max(railLeft + 1, viewport.width - RAIL_GUTTER);
      const rail: Box = { left: railLeft, top: freeTop, right: railRight, bottom: viewport.height };
      // The card is a bottom-left panel here, clear of the right rail column. The
      // scene is the left region from the HUD down to the rendered card top.
      const cardBottomInScene = card && card.left < railLeft ? card.top : viewport.height;
      const sceneBottom = Math.max(freeTop + MIN_SCENE_HEIGHT, cardBottomInScene - RAIL_GUTTER);
      return {
        screenClass: 'wide',
        orientation: 'wide',
        railOrientation: 'column',
        railScroll: 'vertical',
        scene: { left: 0, top: freeTop, right: railLeft - RAIL_GUTTER, bottom: sceneBottom },
        rail,
        railHeight: rail.bottom - rail.top,
      };
    }
  }
}

/**
 * The rendered paper in a wide viewport: a bottom-left panel. Both renderers place
 * the answer card here so the side rail column and the left scene keep clear of it.
 */
export function wideCardRect(viewport: Viewport, nominalHeight: number): Box {
  const width = Math.min(viewport.width * 0.44, 460);
  const height = Math.max(1, Math.min(nominalHeight, viewport.height * 0.5));
  return {
    left: 8,
    top: Math.max(8, viewport.height - height - 8),
    right: 8 + width,
    bottom: viewport.height - 8,
  };
}
