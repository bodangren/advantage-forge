/** The Paladin's Twin Soul cartridge: what the host loads (lazily) to play the game, in 3D or in 2D. */
import type { Cartridge } from '../../apk3d/factory/index.js';
import { briefing } from './briefing.js';
import { manifest } from './manifest.js';
import strings from './strings.en.js';
import { createGame } from './view/game.js';
import { COVER_BELOW } from './view/layout.js';
import { createGameConfig } from './view2d/game.js';

/**
 * A landscape viewport under 480 CSS px high shows the kit turn cover in both renderers: the layout
 * (HUD, scene, card) needs the height of a portrait screen or a larger landscape one.
 */
export const cartridge: Cartridge = {
  manifest,
  strings,
  briefing,
  createGame,
  createGameConfig,
  turnCoverBelow: COVER_BELOW,
};
