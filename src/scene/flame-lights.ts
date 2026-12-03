/** Four live flame lights at most: the four nearest the hero. The rest become glow sprites. */
import type { Place } from '../../scenes/chibi-quest.js';

export const LIVE_FLAME_LIMIT = 4;

export interface FlamePlacement {
  place: Place;
  /** Height of the flame above the placement origin, in metres. */
  top: number;
}

function distanceSquared(place: Place, hero: readonly [number, number, number]): number {
  const dx = place.at[0] - hero[0];
  const dy = place.at[1] - hero[1];
  const dz = place.at[2] - hero[2];
  return dx * dx + dy * dy + dz * dz;
}

/** The live lights, nearest first. A tie keeps the original map order. */
export function pickFlameLights(
  flames: readonly FlamePlacement[],
  hero: readonly [number, number, number],
  limit = LIVE_FLAME_LIMIT,
): FlamePlacement[] {
  return flames
    .map((flame, index) => ({ flame, index, distance: distanceSquared(flame.place, hero) }))
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
    .slice(0, limit)
    .map(({ flame }) => flame);
}
