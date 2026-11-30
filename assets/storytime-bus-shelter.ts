import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — bus shelter (Chibi Sprouts school gate and bus stop).
 *
 * Role: the covered waiting place beside the bus door. No face, no text, no flag.
 * Size: 3.0 m wide, 1.7 m deep, 2.4 m tall, standing on y = 0 and open toward +Z.
 * One idea: a soft yellow pitched roof on four cream posts, a pale blue back panel, and a low
 *   wooden bench under the roof.
 * Shape language: straight posts and one sloped roof slab, with a round bench seat.
 * Palette: roof #f6cf6a, posts #f5efe1, back panel #cfe6f2, bench #c89a63.
 * Materials: matte painted wood and plaster. No metal, no weapon, no torch.
 * Rig/animation: none.
 */

const ROOF = '#f6cf6a';
const CREAM = '#f5efe1';
const PANEL = '#cfe6f2';
const WOOD = '#c89a63';

export default defineAsset({
  name: 'storytime-bus-shelter',
  description: 'A pastel bus shelter with a soft yellow roof, four cream posts, a pale blue back panel, and a low bench.',
  detail: 0.008,
  texture: false,

  build(k) {
    const posts = [-1.34, 1.34].flatMap((x) =>
      [-0.7, 0.7].map((z) => sdf.cylinder(0.075, 2.15, 0.03).at(x, 1.075, z)),
    );
    const roof = sdf.box([3.05, 0.16, 1.75], 0.06).rotateX(-6).at(0, 2.26, 0);
    const lip = sdf.box([3.14, 0.1, 0.12], 0.035).at(0, 2.13, 0.83);
    const panel = sdf.box([2.62, 1.15, 0.1], 0.04).at(0, 0.92, -0.72);
    const seat = sdf.box([2.3, 0.09, 0.36], 0.035).at(0, 0.47, -0.38);
    const legs = [-0.92, 0.92].map((x) => sdf.box([0.12, 0.42, 0.3], 0.035).at(x, 0.21, -0.38));

    k.body('roof', sdf.union(roof, lip).paint(ROOF), {
      color: ROOF, roughness: 0.9, metalness: 0, detail: 0.008, maxTriangles: 5000,
    });
    k.body('posts', sdf.union(...posts).paint(CREAM), {
      color: CREAM, roughness: 0.9, metalness: 0, detail: 0.008, maxTriangles: 5000,
    });
    k.body('panel', panel, {
      color: PANEL, roughness: 0.9, metalness: 0, detail: 0.01, maxTriangles: 3000,
    });
    k.body('bench', sdf.union(seat, ...legs).paint(WOOD), {
      color: WOOD, roughness: 0.9, metalness: 0, detail: 0.008, maxTriangles: 4000,
    });
  },
});
