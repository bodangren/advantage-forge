import { defineAsset, sdf } from '../../../src/index.js';

/** A head piece that rests on y = 0 with its head center 0.2 m up. It hides the base hair. */
export default defineAsset({
  name: 'helm',
  detail: 0.01,
  texture: false,
  equip: { slot: 'head', origin: [0, 0.2, 0], hides: ['hair'] },
  build(k) {
    k.body('shell', sdf.ellipsoid([0.23, 0.22, 0.21]).at(0, 0.2, 0).subtract(sdf.ellipsoid([0.215, 0.21, 0.2]).at(0, 0.2, 0)).intersect(sdf.box([1, 0.3, 1]).at(0, 0.35, 0)));
  },
});
