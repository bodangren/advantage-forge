import type { Place } from '../../scenes/chibi-quest.js';
import { MAP_ORIGINS } from './timeline.js';

const OUTDOOR_SETS = new Set(['meadow', 'grassland', 'lake-shore']);
const FANTASY_CAST = new Set(['farmer', 'villager', 'guard', 'student', 'teacher']);
const CORRIDOR_BLOCKERS = new Set([
  'boulder', 'bush', 'rock-cluster', 'tree-stump', 'stump', 'barrel', 'crate',
  'campfire', 'fallen-log', 'fence', 'tall-grass',
]);

/** Keep the Sprouts camera corridor clear without changing the shared Quest maps. */
export function songRoomPlaces(map: string, places: readonly Place[]): Place[] {
  if (!OUTDOOR_SETS.has(map)) return [...places];
  const frame = MAP_ORIGINS[map] ?? { origin: [0, 0, 0] as const, heading: 0 };
  const angle = (frame.heading * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return places.filter((place) => {
    if (FANTASY_CAST.has(place.asset)) return false;
    if (!CORRIDOR_BLOCKERS.has(place.asset)) return true;
    const dx = place.at[0] - frame.origin[0];
    const dz = place.at[2] - frame.origin[2];
    const x = dx * cos - dz * sin;
    const z = dx * sin + dz * cos;
    return !(Math.abs(x) < 3 && z > -0.5 && z < 7);
  });
}
