import type { Place } from '../../scenes/chibi-quest.js';
import { MAP_ORIGINS } from './timeline.js';

const OUTDOOR_SETS = new Set(['meadow', 'grassland', 'lake-shore']);
const FANTASY_CAST = new Set(['farmer', 'villager', 'guard', 'student', 'teacher']);
const CORRIDOR_BLOCKERS = new Set([
  'boulder', 'bush', 'rock-cluster', 'tree-stump', 'stump', 'barrel', 'crate',
  'campfire', 'fallen-log', 'fence', 'tall-grass',
]);

// Standing props that would block the classroom song aisle or double the built kit.
const CLASSROOM_FLOOR_BLOCKERS = new Set([
  'notice-board', 'storytime-cork-board', 'table', 'desk', 'chair', 'bookcase', 'bookshelf', 'cupboard', 'rug',
]);

/** The prop fields the aisle check reads. The caller's prop type is preserved. */
interface StagePropShape {
  asset: string;
  x?: number;
  z?: number;
  held?: unknown;
}

/** Keep the classroom middle aisle open. Held lesson props stay with the child. */
export function songStageProps<T extends StagePropShape>(map: string, props: readonly T[]): T[] {
  if (map !== 'classroom') return [...props];
  return props.filter((p) => {
    if (p.held !== undefined || !CLASSROOM_FLOOR_BLOCKERS.has(p.asset)) return true;
    const x = p.x ?? 0;
    const z = p.z ?? 0;
    return !(Math.abs(x) < 0.9 && z > -3 && z < 0.8);
  });
}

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
