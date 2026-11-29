import { defineAsset, mixRgb, rgb, sdf } from '../src/index.js';

/**
 * Design note — pastel classroom wall (Chibi Sprouts).
 * Role: a 2 m wall module for the bright Thai primary classroom.
 * Size: 2.0 m wide, 3.0 m tall, 0.12 m deep. It stands on y = 0 and faces +Z.
 * One idea: a cream upper wall with a calm pale-blue lower band.
 * Shape language: broad square mass with soft bevels.
 * Palette: cream #f7f3e8, blue #cfe3e4, trim #fffdf6.
 * Materials: matte plaster and painted trim.
 * Detail: two painted fields and one low baseboard.
 * Rig/animation: none.
 */
const CREAM = rgb('#f7f3e8');
const BLUE = rgb('#cfe3e4');
const TRIM = rgb('#fffdf6');

export default defineAsset({
  name: 'storytime-pastel-wall',
  description: 'A 2 m pastel classroom wall module with a cream upper field and pale-blue lower band.',
  detail: 0.016,
  texture: false,
  build(k) {
    const wall = sdf.box([2, 3, 0.12], 0.025).at(0, 1.5, 0);
    k.body('wall', wall.paintFn((_x, y) => (y < 1.05 ? BLUE : CREAM)), {
      color: CREAM,
      roughness: 0.95,
      detail: 0.02,
      maxTriangles: 500,
    });
    k.body('baseboard', sdf.box([2, 0.09, 0.16], 0.012).at(0, 0.045, 0.02), {
      color: TRIM,
      roughness: 0.8,
      detail: 0.012,
      maxTriangles: 180,
    });
  },
});
