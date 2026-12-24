import { defineAsset, sdf, Sdf } from '../../../src/index.js';
import { SLAB, TILE, sideColor, sideHeight, smooth, topColor, topHeight } from './parts/riven-turf.js';

/**
 * Riven Lands grass ground tile: the same 2 m slab and body name as Chibi Quest.
 *
 * - Look: rough meadow turf, moss green going to straw, worn earth patches and small grey stones;
 *   a ragged turf lip over dark stony soil on the sides.
 * - The source is one flat body of 28 triangles, so tufts and stones are paint and normal map.
 * - Repeats: every top-face value has a period of one tile (2 m), so copies join with no seam.
 */

/** It divides 2 m and 0.3 m, so grid points lie on the box faces and the corners stay square. */
const CELL = 0.025;
const SKIN = 1e-6;

const box = sdf.box([TILE, SLAB, TILE]).at(0, -SLAB / 2, 0);

/** The same box (±1 m, top at y = 0), side walls weighted down near the rims to lean the corner normals. */
function slabField(x: number, y: number, z: number): number {
  const w = 0.7 + 0.3 * smooth(0.016, 0.048, Math.min(Math.abs(y), Math.abs(y + SLAB)));
  const qx = w * (Math.abs(x) - 1 - SKIN);
  const qy = Math.max(y, -SLAB - y) - SKIN;
  const qz = w * (Math.abs(z) - 1 - SKIN);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
}

export default defineAsset({
  name: 'grass-ground',
  description: 'Modular 2 m square grass ground tile, a 0.3 m slab with its top at y = 0: rough meadow turf with worn earth and small stones; a ragged turf lip over stony soil.',
  detail: CELL,
  reference: 'packs/riven-lands/mockups/game-set/grass-ground.jpg',
  texture: { size: 1024 },

  build(k) {
    const slab = new Sdf(slabField, box.bounds);
    const painted = slab.paintFn((x, y, z) => (y > -0.007 ? topColor(x, z) : sideColor(x, y, z)));

    // The bake reads `shape - bump`: a level height field on top, so the joint carries no tilted
    // normals, and the true box with its stones on the side walls.
    const bump = (x: number, y: number, z: number) => {
      if (y > -0.0045) return slabField(x, y, z) - (y - topHeight(x, z));
      return slabField(x, y, z) - (box.dist(x, y, z) - sideHeight(x, y, z));
    };

    k.body('grass', painted, { color: '#5a6540', roughness: 0.95, metalness: 0, bump, maxTriangles: 32 });
  },
});
