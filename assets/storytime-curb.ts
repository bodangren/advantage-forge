import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — pale school-street curb (Chibi Sprouts school gate and bus stop).
 *
 * Role: a raised edge beside the bus bay. It marks where the children wait. No text or face.
 * Size: 2 m long, 0.16 m tall, 0.34 m deep, flat on y = 0. Joins its neighbours on a 2 m grid.
 * One idea: one pale stone block with a rounded top and a soft warm cap strip.
 * Shape language: a low rounded bar. Palette: stone #e8e2d4, warm cap #f3dca8.
 * Materials: matte plaster. Rig/animation: none.
 */

const STONE = '#e8e2d4';
const CAP = '#f3dca8';

export default defineAsset({
  name: 'storytime-curb',
  description: 'A low pale stone curb block, 2 m long, with a rounded warm cap.',
  detail: 0.03,
  texture: false,

  build(k) {
    const body = sdf.box([2, 0.16, 0.34], 0.05).at(0, 0.08, 0);
    const cap = sdf.box([1.98, 0.04, 0.3], 0.015).at(0, 0.16, 0).paint(CAP);
    k.body('curb', body.union(cap), {
      color: STONE, roughness: 1, metalness: 0, detail: 0.03, maxTriangles: 3000,
    });
  },
});
