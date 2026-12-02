/**
 * Shared layout numbers for Paladin's Twin Soul Phase 2 (test-strategy.md section 13).
 *
 * Every view test imports its numbers from this module. No test holds a private copy.
 * Sizes are CSS px viewports. Text scale 100 and 150 percent apply where listed. One
 * column serves every playable class: the HUD on top, the scene in the middle, the
 * prompt card at the bottom. There is no side rail and no side column.
 *
 * Look (mockup c2, read by the Red role on 2026-12-03 with the Read tool, from
 * `out/a28-mockups/2-paladins-twin-soul-c2.png`, 1280 x 720):
 *
 * - Chapel: the inside of a gothic chapel. Tall arched stained-glass windows in teal
 *   and gold fill the back wall and the side walls. Stone columns with capitals stand
 *   between the windows, under arches. A dark ribbed vault closes the top, with a
 *   round medallion at the top centre. Wall sconces hold lit candles on both sides.
 *   Dark wooden pews stand at the lower left and the lower right. The floor is warm
 *   and wooden.
 * - Camera: raised above the hero's head and looking slightly down. The paladin stands
 *   at the bottom centre, in the foreground. The shades float above him, in the upper
 *   half of the frame, and one large face sits at the top centre.
 * - Models: the paladin is the student's own avatar. The shades are rounded, pale
 *   translucent bodies with dark eyes and small frills. The chapel gives the walls,
 *   the floor, the columns, the arches, the windows, the sconces, the candles, and the
 *   altar platform.
 *
 * The camera rule (Q-V6) stays the written one: above the head, looking down, 0 to 35
 * degrees of pitch. `PALADIN_HEAD_M` is the Red contract number for the head height in
 * world meters. A chibi character is about 1 m tall, so the camera must stand higher
 * than 1 m above the floor.
 */

/** Viewport height minus the rendered HUD height. */
export const PLAY_HEIGHT_OF = (viewportHeight: number, hudHeight: number): number =>
  viewportHeight - hudHeight;

/** Scene height is at least this share of `PLAY_HEIGHT`. */
export const SCENE_SHARE = 0.55;

/** HUD cap: 56 px at 100 percent, 100 px at 150 percent (two rows allowed). */
export const HUD_MAX_PX = 56;
export const HUD_MAX_PX_AT_150 = 100;

/** Rendered card height is at most this share of `PLAY_HEIGHT`. */
export const CARD_MAX_SHARE = 0.45;

/** Card width: min(viewport width minus 16, 560), centered. */
export const CARD_MARGIN_PX = 16;
export const CARD_MAX_WIDTH = 560;

/** 44 by 44 px for every control and every shade button; tolerance 0.5. */
export const TARGET_PX = 44;
export const TARGET_TOL_PX = 0.5;

/** Visible short side of a shade sprite: at least 40 px. */
export const SHADE_MIN_PX = 40;

/** Visible paladin height: at least 56 px. */
export const PALADIN_MIN_PX = 56;

/**
 * The paladin's head height in world meters (the Red contract number, Q-V6).
 * A chibi character is about 1 m tall, so the chapel camera stands higher than this.
 */
export const PALADIN_HEAD_M = 1;

/**
 * Visible soul height: at least 20 px. Capacity N is the largest vocabulary of the
 * eight demo stories: `pip-sees-colors` with 15 words (computed 2026-12-03).
 */
export const SOUL_MIN_PX = 20;
export const SOUL_CAPACITY_N = 15;

/** English tag floor: 14 px at 100 percent, never below 12 at any scale. */
export const TAG_FONT_PX = 14;
export const TAG_FONT_MIN_PX = 12;

/** Thai meaning floor: 16 px at 100 percent, never below 11 at any scale. */
export const THAI_FONT_PX = 16;
export const THAI_FONT_MIN_PX = 11;

/** HUD floor: at least 12 px. */
export const HUD_FONT_PX = 12;

/** A shade button covers at least 0.70 of the smaller of its own box and sprite box. */
export const ASSOC_OVERLAP = 0.7;

/** 2D canvas CSS aspect equals the rendering aspect within 0.01. */
export const ASPECT_DRIFT = 0.01;

/** A landscape viewport (width above height) below 480 px high shows the cover. */
export const COVER_BELOW = 480;

/**
 * Review A F2 spec amendment (fix round 1): at the soul capacity, every pair of
 * soul boxes stays visibly separate by at least this gap, in CSS px, in both
 * renderers at every playable size including 320 px wide.
 */
export const SOUL_MIN_GAP_PX = 4;

/** Review C F3 tolerance: the paladin world-box bottom sits at or above the floor within this, in CSS px. */
export const FLOOR_TOL_PX = 2;

/**
 * Review A F9 = Review C F3 spec amendment (fix round 2): the rendered chapel
 * walking surface in world meters. The floor tile tops are flush at TOP 0.08
 * (`assets/floor.ts`) and the chapel lays each tile at scale 2 at y = 0
 * (`src/games/paladins-twin-soul/view/scene.ts`), so the visible surface is
 * 0.08 x 2 = 0.16 m, not y = 0.
 */
export const FLOOR_SURFACE_Y = 0.16;

/** World-side tolerance for the paladin feet against the rendered surface, in meters. */
export const FLOOR_TOL_M = 0.02;

/**
 * Review A F12 = Review C F3 remainder spec amendment (fix round 3): the
 * projected paladin bottom stays above the live question card top by at least
 * this clearance, in CSS px, at every playable size in the 3D renderer. The
 * center-depth projection in `live-geometry.ts` omits the near side of the
 * shoes, so the clearance is measured on the full-box extent.
 */
export const CARD_CLEARANCE_PX = 4;

/** Rendered rect against the `computeLayout` rect: within 1 px. */
export const RECT_TOL_PX = 1;

export interface MatrixSize {
  width: number;
  height: number;
  textScale: 100 | 150;
  helper: boolean;
}

/** Every playable size of the section 13 matrix. No other size is in scope. */
export const PLAYABLE_SIZES: readonly MatrixSize[] = [
  { width: 320, height: 568, textScale: 100, helper: false },
  { width: 320, height: 568, textScale: 150, helper: false },
  { width: 360, height: 640, textScale: 100, helper: false },
  { width: 390, height: 844, textScale: 100, helper: false },
  { width: 390, height: 844, textScale: 150, helper: false },
  { width: 768, height: 1024, textScale: 100, helper: false },
  { width: 800, height: 480, textScale: 100, helper: false },
  { width: 1024, height: 768, textScale: 100, helper: false },
  { width: 1280, height: 720, textScale: 100, helper: false },
  { width: 1280, height: 720, textScale: 150, helper: false },
  { width: 320, height: 568, textScale: 150, helper: true },
  { width: 1280, height: 720, textScale: 100, helper: true },
];

/** Cover sizes: landscape viewports below 480 px high. */
export const COVER_SIZES: readonly { width: number; height: number }[] = [
  { width: 568, height: 320 },
  { width: 844, height: 390 },
  { width: 932, height: 430 },
  { width: 800, height: 479 },
];

/** The boundary pair: 800x479 shows the cover and 800x480 plays. */
export const COVER_BOUNDARY = { cover: { width: 800, height: 479 }, play: { width: 800, height: 480 } };

/** The 3D models of the picked look, from the Red c2 read of the mockup. */
export const C2_MODELS_3D: readonly string[] = [
  // The actors: the student's own avatar is the paladin, and the three shade kinds.
  'avatar-base',
  'specter',
  'wraith',
  'ghost',
  // The chapel: the walls, the floor, the columns, the arches, and the tall windows.
  'wall',
  'floor',
  'pillar',
  'arch',
  'stained-glass-window',
  // The candlelight and the altar platform.
  'torch-sconce',
  'candle-cluster',
  'altar',
];

/** The shade kinds of the default contract (test-strategy.md section 5). */
export const SHADE_KINDS: readonly string[] = ['specter', 'wraith', 'ghost'];

/** The baked 2D background of this game. Green bakes it, as Magic Defense did. */
export const BACKGROUND_2D = 'background.paladins-twin-soul';

/** Monster names that must leave the manifest, the views, and the packs. */
export const BANNED_MODELS: readonly string[] = [
  'dragon-fire',
  'mimic',
  'skeleton',
  'giant-bat',
  'knight',
  'wizard',
  'cleric',
  'background.monster-encounters',
];
