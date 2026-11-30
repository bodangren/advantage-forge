import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — child-height hand-washing basin (Chibi Sprouts).
 *
 * Role: the named basin in the daily-routine wash corner. No face, no text.
 * Size: 0.68 m wide, 0.76 m tall, 0.5 m deep, standing on y = 0 and facing +Z.
 * One idea: a rounded cream pedestal holding a pale blue bowl with a still water disc.
 * Shape language: round bowl and soft pedestal, no sharp edge and no metal plumbing.
 * Palette: pedestal #f5efe1, bowl #cfe6f2, water #a9d8ef.
 * Materials: matte painted plaster. Rig/animation: none.
 */

const CREAM = '#f5efe1';
const BOWL = '#cfe6f2';
const WATER = '#a9d8ef';

export default defineAsset({
  name: 'storytime-handwash-basin',
  description: 'A child-height cream pedestal basin with a pale blue bowl and a still water disc.',
  detail: 0.008,
  texture: false,

  build(k) {
    const pedestal = sdf.box([0.34, 0.62, 0.3], 0.08).at(0, 0.31, -0.06);
    const rim = sdf.cylinder(0.34, 0.14, 0.05).at(0, 0.69, 0);
    const hollow = sdf.cylinder(0.27, 0.16, 0.04).at(0, 0.71, 0);
    const bowl = rim.subtract(hollow);
    const water = sdf.cylinder(0.255, 0.012, 0.005).at(0, 0.66, 0).paint(WATER);

    k.body('pedestal', pedestal, {
      color: CREAM, roughness: 1, metalness: 0, detail: 0.008, maxTriangles: 4000,
    });
    k.body('bowl', bowl, {
      color: BOWL, roughness: 0.9, metalness: 0, detail: 0.008, maxTriangles: 4000,
    });
    k.body('water', water, {
      color: WATER, roughness: 0.35, metalness: 0, detail: 0.01, maxTriangles: 1500,
    });
  },
});
