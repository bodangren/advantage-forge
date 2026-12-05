import type { Place } from '../../scenes/chibi-quest.js';

/**
 * One sign language for every scene map.
 *
 * A signpost marks a road exit. A door, gate, or arch marks a room exit. Each map gets one tall
 * landmark that reads in a 360 px view. A room with a fireplace keeps the fireplace as its
 * landmark, so it gets no banner. The map sources stay untouched: the transform runs where
 * the viewer reads them, so a generated map can be rebuilt without losing its signs. Sprouts sets
 * from this card already carry their own doors and signs and are left alone.
 */

const ROOMS = new Set([
  'crypt', 'crystal-cave', 'labyrinth', 'mine', 'boss-arena', 'treasure-vault', 'catacombs', 'tomb',
  'sewer', 'ice-cave', 'lava-cave', 'mausoleum', 'prison', 'cave', 'underground-city',
  'library', 'alchemy-lab', 'inn', 'tavern', 'arcane-sanctum', 'wizard-tower', 'throne-room', 'portal-chamber',
  'apothecary', 'armory', 'temple', 'guild-hall', 'bakery', 'general-store', 'warehouse', 'school',
  'cathedral', 'archive', 'bank', 'bathhouse', 'courthouse', 'theater', 'classroom',
]);

const DOORS = new Set(['door', 'wood-door', 'arch', 'archway', 'gate', 'wall-gate', 'double-door', 'trapdoor', 'plaster-wall-door', 'iron-door']);
const LANDMARKS = new Set([
  'tower', 'lighthouse', 'windmill', 'obelisk', 'statue', 'ruined-house', 'watchtower', 'temple',
  'castle', 'keep', 'spire', 'banner', 'signpost', 'fountain', 'well', 'tower-ruin', 'portal-frame',
]);

/**
 * A fireplace stands against the wall of a room and reads like the banner it replaces, so a room
 * that holds one needs no banner. A road scene keeps the obelisk.
 */
const ROOM_LANDMARKS = new Set([...LANDMARKS, 'fireplace']);

export function withSignLanguage(sceneName: string, places: readonly Place[]): Place[] {
  const out = [...places];
  if (sceneName.startsWith('storytime-')) return out;
  const has = (name: string): boolean => out.some((p) => p.asset === name);
  const room = ROOMS.has(sceneName);

  if (room) {
    if (![...DOORS].some(has)) out.push({ asset: 'wood-door', at: [0, 0, -3.85] });
    if (![...ROOM_LANDMARKS].some(has)) out.push({ asset: 'banner', at: [-3, 0, -3.4] });
  } else {
    if (!has('signpost')) out.push({ asset: 'signpost', at: [0, 0, 6] });
    if (![...LANDMARKS].some(has)) out.push({ asset: 'obelisk', at: [-4, 0, -4] });
  }
  return out;
}
