/** The Magic Defense cartridge: what the host loads (lazily) to play the game, in 3D or in 2D. */
import type { Cartridge } from '../../apk3d/factory/index.js';
import { briefing } from './briefing.js';
import { manifest } from './manifest.js';
import strings from './strings.en.js';
import { createGame } from './view/game.js';
import { createGameConfig } from './view2d/game.js';

/**
 * A phone on its side (landscape under 380 CSS px high) shows the kit turn cover, as Rune Match does:
 * the layout needs the height of a portrait screen or a larger landscape one. The 3D view keeps this
 * threshold. The 2D view raises it to 480 CSS px in `view2d/turn-cover.ts`, on the same kit cover.
 */
export const cartridge: Cartridge = {
  manifest,
  strings,
  briefing,
  createGame,
  createGameConfig,
  turnCoverBelow: 380,
};
