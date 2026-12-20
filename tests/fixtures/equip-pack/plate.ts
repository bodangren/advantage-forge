import { defineAsset, sdf } from '../../../src/index.js';

/** A chest piece with the fit scale 1.25: the fixture table allows it, and the Chibi Quest table does not. */
export default defineAsset({
  name: 'plate',
  detail: 0.01,
  texture: false,
  equip: { slot: 'chest', fitScale: 1.25, hides: ['undershirt'] },
  build(k) {
    k.body('plate', sdf.box([0.5, 0.6, 0.3], 0.04).at(0, 0.3, 0));
  },
});
