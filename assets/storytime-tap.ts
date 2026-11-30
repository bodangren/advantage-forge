import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — wash-basin tap (Chibi Sprouts hand-washing area).
 *
 * Role: a separate prop so a child can point to the tap. No face, no text.
 * Size: 0.22 m tall, 0.16 m deep, standing on y = 0 and pouring toward +Z.
 * One idea: a soft mint upright with a short curved spout and a round cream handle.
 * Shape language: rounded post and spout, no chrome edge.
 * Palette: mint #9fd3c2, cream #f5efe1. Materials: matte painted metal, no sharp spike.
 * Rig/animation: none.
 */

const MINT = '#9fd3c2';
const CREAM = '#f5efe1';

export default defineAsset({
  name: 'storytime-tap',
  description: 'A soft mint hand-washing tap with a curved spout and a round cream handle.',
  detail: 0.006,
  texture: false,

  build(k) {
    const post = sdf.cylinder(0.035, 0.19, 0.012).at(0, 0.095, -0.05);
    const spout = sdf.cylinder(0.028, 0.12, 0.01).rotateX(72).at(0, 0.18, 0.0);
    const handle = sdf.sphere(0.045).scale([1, 0.45, 1]).at(0, 0.195, -0.05).paint(CREAM);
    const base = sdf.cylinder(0.06, 0.025, 0.008).at(0, 0.012, -0.05);

    k.body('tap', sdf.union(post, spout, base).paint(MINT), {
      color: MINT, roughness: 0.75, metalness: 0, detail: 0.006, maxTriangles: 3000,
    });
    k.body('handle', handle, {
      color: CREAM, roughness: 0.8, metalness: 0, detail: 0.006, maxTriangles: 1500,
    });
  },
});
