import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — soap pump (Chibi Sprouts hand-washing area).
 *
 * Role: a separate prop so a child can point to the soap. No face, no text, no label.
 * Size: 0.12 m wide, 0.18 m tall, standing on y = 0.
 * One idea: a pale green rounded bottle with a soft cream pump.
 * Shape language: round bottle and short pump, no sharp edge.
 * Palette: bottle #b9dfc4, pump #f5efe1. Materials: matte painted plastic.
 * Rig/animation: none.
 */

const BOTTLE = '#b9dfc4';
const PUMP = '#f5efe1';

export default defineAsset({
  name: 'storytime-soap',
  description: 'A plain pale green soap pump with a cream top and no label or text.',
  detail: 0.006,
  texture: false,

  build(k) {
    const body = sdf.box([0.11, 0.14, 0.08], 0.035).at(0, 0.07, 0);
    const neck = sdf.cylinder(0.022, 0.03, 0.008).at(0, 0.155, 0);
    const head = sdf.box([0.075, 0.025, 0.055], 0.01).at(0.01, 0.175, 0);

    k.body('bottle', body, {
      color: BOTTLE, roughness: 0.8, metalness: 0, detail: 0.006, maxTriangles: 2500,
    });
    k.body('pump', sdf.union(neck, head).paint(PUMP), {
      color: PUMP, roughness: 0.8, metalness: 0, detail: 0.006, maxTriangles: 2000,
    });
  },
});
