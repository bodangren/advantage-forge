/**
 * The picked look "c2" of Paladin's Twin Soul (out/a28-mockups/2-paladins-twin-soul-c2.png): the inside
 * of a gothic chapel seen from above the paladin's head. This module is pure data, so the 3D view,
 * the 2D bake, and the 2D view read the same numbers without loading three.js.
 *
 * Slots are fractions of the scene rect; y grows downward. The camera is in world meters: +Y up,
 * +Z toward the camera. It stands higher than the paladin's head (1 m) and looks 10 to 20 degrees down.
 */

export type V3 = readonly [number, number, number];
export type Slot = readonly [number, number];

export const SCENE_LAYOUT = {
  /** Six shades in two rows of three (the Helper formation uses four). */
  formation6: [
    [0.2, 0.19],
    [0.5, 0.19],
    [0.8, 0.19],
    [0.2, 0.44],
    [0.5, 0.44],
    [0.8, 0.44],
  ] as readonly Slot[],
  formation4: [
    [0.3, 0.19],
    [0.7, 0.19],
    [0.3, 0.44],
    [0.7, 0.44],
  ] as readonly Slot[],
  /** The paladin stands at the bottom center, in the foreground. */
  paladin: [0.5, 0.82] as Slot,
  /** The raised camera: above the head of the paladin, looking slightly down. */
  camera: { position: [0, 2.7, 6.0] as V3, target: [0, 1.1, 0] as V3, fov: 42 },
} as const;

/** The formation of a wave: slots in formation order, for `count` shades. */
export function formationOf(count: number): readonly Slot[] {
  return count <= SCENE_LAYOUT.formation4.length
    ? SCENE_LAYOUT.formation4.slice(0, count)
    : SCENE_LAYOUT.formation6.slice(0, count);
}
