import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — rain (Chibi Sprouts weather set).
 *
 * Role: a still rain shaft for the rainy sky shot. No face, no character, no text.
 * Size: about 0.8 m wide and 1.3 m tall, standing with the lowest drop tip on y = 0. The shot
 *   places copies high in the sky and scales them up.
 * One idea: a small cluster of thin, slightly slanted streaks, thicker at the bottom than the top.
 * Shape language: straight rounded streaks, soft pale blue, no hard spikes.
 * Palette: #a9c8de for most drops, #dcecf6 for the lighter ones.
 * Materials: matte, faintly glowing so the streaks read against the overcast dome.
 * Rig/animation: none. A still is enough for a picture book and a song cut.
 */

const DROP = '#a9c8de';
const DROP_LIGHT = '#dcecf6';

/** [bottom x, bottom y, bottom z, length, lighter] */
const DROPS: ReadonlyArray<readonly [number, number, number, number, boolean]> = [
  [-0.32, 0.03, 0.00, 0.72, false],
  [-0.20, 0.18, 0.06, 0.98, true],
  [-0.08, 0.02, -0.04, 0.62, false],
  [0.02, 0.30, 0.02, 1.00, false],
  [0.13, 0.09, -0.03, 0.78, true],
  [0.24, 0.20, 0.05, 0.92, false],
  [0.34, 0.04, -0.02, 0.66, false],
  [-0.26, 0.46, -0.05, 0.80, false],
  [-0.12, 0.62, 0.03, 0.64, true],
  [0.09, 0.54, -0.04, 0.76, false],
  [0.20, 0.68, 0.02, 0.58, true],
  [-0.02, 0.02, 0.05, 0.54, false],
];

export default defineAsset({
  name: 'storytime-rain',
  description: 'A small cluster of pale blue rain streaks, thicker at the bottom, for a still sky shot.',
  detail: 0.006,
  texture: false,

  build(k) {
    const streaks = DROPS.map(([x, y, z, len, light]) => {
      const bottom: [number, number, number] = [x, y, z];
      const top: [number, number, number] = [x - 0.07, y + len, z];
      return sdf.cone(bottom, top, 0.012, 0.003).paint(light ? rgb(DROP_LIGHT) : rgb(DROP));
    });
    k.body('rain', sdf.union(...streaks), {
      color: DROP,
      roughness: 0.45,
      emissive: '#cfe3f2',
      emissiveIntensity: 0.18,
      metalness: 0,
      detail: 0.006,
      maxTriangles: 5000,
    });
  },
});
