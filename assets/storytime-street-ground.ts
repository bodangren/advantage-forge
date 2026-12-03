import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — one soft ground slab for wide Sprouts street sets.
 *
 * Role: a seamless lawn with a pale sand path to the gate and along the bus road. No tile seams.
 * Size: 26 m wide by 22 m deep, centred on z = 2, top at y = 0. It reaches past the camera crop.
 * One idea: one pastel green lawn with two flat pale sand strips laid on the surface. The strips
 *   are geometry, not paint, so they keep a crisp edge with a very small mesh.
 * Palette: lawn #a9d68a, path #eadfc6. Materials: matte vertex colours, no texture.
 * Rig/animation: none.
 */

const LAWN = '#a9d68a';
const SAND = '#eadfc6';

export default defineAsset({
  name: 'storytime-street-ground',
  description: 'One seamless pastel lawn with a pale sand path to the school gate and along the road.',
  detail: 0.05,
  texture: false,

  build(k) {
    const slab = sdf.box([26, 0.3, 22], 0.05).at(0, -0.15, 2);
    k.body('lawn', slab, {
      color: LAWN, roughness: 1, metalness: 0, detail: 0.05, maxTriangles: 2000,
    });

    // The strips are thick enough for the mesher and sink into the lawn; only their top shows.
    const gatePath = sdf.box([1.5, 0.06, 13], 0.02).at(-3.6, -0.02, -0.5);
    const road = sdf.box([24, 0.06, 1.5], 0.02).at(0, -0.02, 6);
    k.body('path', sdf.union(gatePath, road), {
      color: SAND, roughness: 1, metalness: 0, detail: 0.03, maxTriangles: 4000,
    });
  },
});
