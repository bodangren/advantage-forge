import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — low examination couch (Chibi Sprouts school health room).
 *
 * Role: a child-height couch for "My arm hurts" and simple body words. No face, no text.
 * Size: 1.6 m long along Z, 0.66 m wide, 0.55 m high, standing on y = 0 with the head at -Z.
 * One idea: a soft mint couch with a rounded cream mattress and a small pale blue pillow.
 * Shape language: rounded bars and a soft slab, no metal frame and no sharp corner.
 * Palette: frame #9fd3c2, mattress #f5efe1, pillow #cfe6f2.
 * Materials: matte painted wood and soft fabric. Rig/animation: none.
 */

const FRAME = '#9fd3c2';
const MATTRESS = '#f5efe1';
const PILLOW = '#cfe6f2';

export default defineAsset({
  name: 'storytime-exam-couch',
  description: 'A low mint examination couch with a cream mattress and a pale blue pillow.',
  detail: 0.008,
  texture: false,

  build(k) {
    const rails = [-0.28, 0.28].map((x) => sdf.box([0.1, 0.42, 1.5], 0.04).at(x, 0.21, 0));
    const ends = [-0.7, 0.7].map((z) => sdf.box([0.66, 0.12, 0.1], 0.04).at(0, 0.06, z));
    const mattress = sdf.box([0.62, 0.12, 1.5], 0.05).at(0, 0.48, 0);
    const pillow = sdf.box([0.46, 0.09, 0.34], 0.04).at(0, 0.58, -0.55);

    k.body('frame', sdf.union(...rails, ...ends).paint(FRAME), {
      color: FRAME, roughness: 0.9, metalness: 0, detail: 0.008, maxTriangles: 5000,
    });
    k.body('mattress', mattress, {
      color: MATTRESS, roughness: 1, metalness: 0, detail: 0.008, maxTriangles: 3000,
    });
    k.body('pillow', pillow, {
      color: PILLOW, roughness: 1, metalness: 0, detail: 0.008, maxTriangles: 2000,
    });
  },
});
