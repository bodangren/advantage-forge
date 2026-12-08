import { defineAsset, sdf } from '../../../src/index.js';

/**
 * Design note: the smoke source of the Riven Lands source pack (docs/pack-layout.md).
 * Role: proves that the loader, the build, and the output path work for a non-default pack.
 * Size: 0.4 x 0.4 x 0.4 m (X, Y, Z), stands on y = 0, faces +Z.
 * One idea: one plain box. No skeleton, no animation, no texture.
 */
export default defineAsset({
  name: 'pack-smoke',
  description: 'Smoke source of the Riven Lands source pack: one plain box on the ground.',
  texture: false,
  build(k) {
    k.body('box', sdf.box([0.4, 0.4, 0.4]).at(0, 0.2, 0), { color: '#8a8a8a' });
  },
});
