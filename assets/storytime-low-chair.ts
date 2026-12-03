import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — low classroom chair (Chibi Sprouts).
 * Role: one chair sized to the November child base.
 * Size: 0.44 m wide, 0.56 m tall, 0.42 m deep. It stands on y = 0 and faces +Z.
 * One idea: a low rounded seat with a small rounded back.
 * Shape language: soft rectangles and short legs.
 * Palette: seat #e6bd7d, frame #d8a95f, back #efd09a.
 * Materials: matte painted wood.
 * Detail: seat, four legs, two back posts, and one back panel.
 * Rig/animation: none.
 */
const SEAT = rgb('#e6bd7d');
const FRAME = rgb('#d8a95f');
const BACK = rgb('#efd09a');

export default defineAsset({
  name: 'storytime-low-chair',
  description: 'A low child classroom chair with a 0.26 m seat and rounded back.',
  detail: 0.008,
  texture: false,
  build(k) {
    k.body('seat', sdf.box([0.44, 0.06, 0.4], 0.025).at(0, 0.23, 0), {
      color: SEAT,
      roughness: 0.8,
      detail: 0.01,
      maxTriangles: 350,
    });
    const leg = sdf.box([0.045, 0.22, 0.045], 0.012).at(0.17, 0.11, 0.15);
    k.body('legs', sdf.union(leg, leg.mirror('x', 0), leg.mirror('z', 0), leg.mirror('x', 0).mirror('z', 0)), {
      color: FRAME,
      roughness: 0.82,
      detail: 0.008,
      maxTriangles: 400,
    });
    const post = sdf.box([0.045, 0.34, 0.045], 0.012).at(0.17, 0.38, -0.16);
    k.body('back-posts', sdf.union(post, post.mirror('x', 0)), {
      color: FRAME,
      roughness: 0.82,
      detail: 0.008,
      maxTriangles: 240,
    });
    k.body('back', sdf.box([0.4, 0.22, 0.055], 0.025).at(0, 0.445, -0.16), {
      color: BACK,
      roughness: 0.82,
      detail: 0.01,
      maxTriangles: 300,
    });
  },
});
