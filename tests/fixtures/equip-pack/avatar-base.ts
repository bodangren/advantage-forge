import { defineAsset, sdf } from '../../../src/index.js';

/**
 * The fixture base of tests/equip-pack.test.ts: a rigged base with the bones hips, chest, and head
 * at the joints of the Chibi Quest base. It is the `avatar-base` of a temporary pack tree, and the
 * base that the in-process rows dress. No pack file is imported here.
 */
export default defineAsset({
  name: 'avatar-base',
  detail: 0.02,
  texture: false,
  build(k) {
    k.skeleton({
      hips: { at: [0, 0.2, 0] },
      chest: { parent: 'hips', at: [0, 0.33, 0] },
      head: { parent: 'chest', at: [0, 0.48, -0.01] },
    });
    k.body('skin', sdf.sphere(0.2).at(0, 0.675, 0).bone('head'));
    k.body('hair', sdf.sphere(0.22).at(0, 0.7, 0), { bone: 'head' });
    k.body('torso', sdf.ellipsoid([0.14, 0.18, 0.1]).at(0, 0.3, 0).bone('chest'));
  },
});
