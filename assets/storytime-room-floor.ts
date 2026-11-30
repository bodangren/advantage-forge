import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — one pale floor for Sprouts rooms.
 *
 * Role: a seamless light floor for the health room, the kindergarten zone, and the wash corner.
 *   The built `tile-floor` is terracotta and its grid fights the pastel cast.
 * Size: 11 m by 11 m, centred on the origin, top at y = 0.
 * One idea: a soft cream floor with a pale mint border strip. No tile seams.
 * Palette: cream #f3efe3, mint #c9e6d6. Materials: matte vertex colours, no texture.
 * Rig/animation: none.
 */

const CREAM = '#f3efe3';
const MINT = '#c9e6d6';

export default defineAsset({
  name: 'storytime-room-floor',
  description: 'One seamless pale cream Sprouts room floor with a soft mint border.',
  detail: 0.05,
  texture: false,

  build(k) {
    const slab = sdf.box([11, 0.3, 11], 0.04).at(0, -0.15, 0);
    k.body('floor', slab, {
      color: CREAM, roughness: 1, metalness: 0, detail: 0.05, maxTriangles: 1500,
    });
    const border = sdf
      .box([11, 0.06, 0.22], 0.03)
      .at(0, -0.02, -5.2)
      .union(sdf.box([0.22, 0.06, 11], 0.03).at(-5.2, -0.02, 0))
      .union(sdf.box([0.22, 0.06, 11], 0.03).at(5.2, -0.02, 0));
    k.body('border', border, {
      color: MINT, roughness: 1, metalness: 0, detail: 0.05, maxTriangles: 1500,
    });
  },
});
