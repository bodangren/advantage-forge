import { defineAsset, sdf } from '../../../src/index.js';

/** An asset with no equip block (a prop): a build of it must not load a socket table. */
export default defineAsset({
  name: 'crate',
  detail: 0.02,
  texture: false,
  build(k) {
    k.body('crate', sdf.box([0.3, 0.3, 0.3]).at(0, 0.15, 0));
  },
});
