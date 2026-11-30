import type { Place } from '../../scenes/chibi-quest.js';

/** Arrival framing and one small dressing piece per scene that needs it. */
export interface Arrival {
  readonly az: number;
  readonly el: number;
  readonly dist: number;
  readonly target: readonly [number, number, number];
}

export function arrivalFor(sceneName: string, hamletArrival: boolean): Arrival {
  // The vault gate is at (1, 0, 8). Arrive close enough to read the threshold and the warm room
  // beyond it, instead of the full-map view that makes the entrance a floor tile.
  if (sceneName === 'vault') return { az: 0, el: 20, dist: 14, target: [1, 0.5, 5] };
  return {
    az: hamletArrival ? 22 : 32,
    el: 50,
    dist: 46,
    target: [hamletArrival ? -1.2 : 0, 0.2, hamletArrival ? 3 : 1],
  };
}

/** A broad pale sill in front of the vault gate; no existing scene is changed. */
export function arrivalDressing(sceneName: string, places: readonly Place[]): Place[] {
  if (sceneName !== 'vault') return [...places];
  return [...places, ...[0, 1, 2].map((x) => ({ asset: 'stone-ground', at: [x, 0, 7] as const }))];
}
