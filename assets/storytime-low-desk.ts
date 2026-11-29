import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — low classroom desk (Chibi Sprouts).
 * Role: one child-height desk for the Thai primary classroom.
 * Size: 1.0 m wide, 0.5 m tall, 0.6 m deep. It stands on y = 0 and faces +Z.
 * One idea: a broad rounded top on four short legs.
 * Shape language: soft rectangle with chunky rounded legs.
 * Palette: top #e6bd7d, legs #d8a95f, brace #c99551.
 * Materials: matte painted wood.
 * Detail: top, four legs, and one low crossbar.
 * Rig/animation: none.
 */
const TOP = rgb('#e6bd7d');
const LEG = rgb('#d8a95f');
const BRACE = rgb('#c99551');

export default defineAsset({
  name: 'storytime-low-desk',
  description: 'A 1.0 m low classroom desk with a rounded top and four short legs.',
  detail: 0.01,
  texture: false,
  build(k) {
    k.body('top', sdf.box([1, 0.065, 0.6], 0.025).at(0, 0.4675, 0), {
      color: TOP,
      roughness: 0.78,
      detail: 0.012,
      maxTriangles: 500,
    });
    const leg = sdf.box([0.065, 0.44, 0.065], 0.018).at(0.43, 0.22, 0.24);
    k.body('legs', sdf.union(leg, leg.mirror('x', 0), leg.mirror('z', 0), leg.mirror('x', 0).mirror('z', 0)), {
      color: LEG,
      roughness: 0.8,
      detail: 0.01,
      maxTriangles: 500,
    });
    k.body('brace', sdf.box([0.86, 0.045, 0.045], 0.01).at(0, 0.18, -0.24), {
      color: BRACE,
      roughness: 0.82,
      detail: 0.008,
      maxTriangles: 160,
    });
  },
});
