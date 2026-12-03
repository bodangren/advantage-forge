import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — dress-up corner frame (Chibi Sprouts kindergarten zones).
 *
 * Role: a soft frame that marks the dress-up corner. The built `mirror` stands inside it.
 *   No face, no text, no costume figure.
 * Size: 2.1 m wide, 2.2 m tall, 0.55 m deep, standing on y = 0 and open toward +Z.
 * One idea: a cream frame with two soft pink curtain panels and a low rail for dress-up clothes.
 * Shape language: rounded posts and gently folded cloth, no sharp corner.
 * Palette: frame #f5efe1, curtain #f2c6d0, rail #c9e6d6.
 * Materials: matte painted wood and soft fabric. Rig/animation: none.
 */

const FRAME = '#f5efe1';
const CURTAIN = '#f2c6d0';
const RAIL = '#c9e6d6';

export default defineAsset({
  name: 'storytime-dressup-corner',
  description: 'A pastel dress-up corner frame with soft pink curtains and a low mint rail.',
  detail: 0.008,
  texture: false,

  build(k) {
    const posts = [-0.94, 0.94].map((x) => sdf.box([0.14, 2.14, 0.14], 0.05).at(x, 1.07, 0.18));
    const top = sdf.box([2.05, 0.14, 0.18], 0.05).at(0, 2.14, 0.18);
    const curtainL = sdf.box([0.42, 1.8, 0.1], 0.05).at(-0.72, 1.0, 0.22);
    const curtainR = sdf.box([0.42, 1.8, 0.1], 0.05).at(0.72, 1.0, 0.22);
    const rail = sdf.box([1.8, 0.08, 0.1], 0.035).at(0, 1.42, 0.18);

    k.body('frame', sdf.union(...posts, top).paint(FRAME), {
      color: FRAME, roughness: 0.9, metalness: 0, detail: 0.008, maxTriangles: 5000,
    });
    k.body('curtain', sdf.union(curtainL, curtainR).paint(CURTAIN), {
      color: CURTAIN, roughness: 1, metalness: 0, detail: 0.008, maxTriangles: 4000,
    });
    k.body('rail', rail, {
      color: RAIL, roughness: 0.9, metalness: 0, detail: 0.01, maxTriangles: 2000,
    });
  },
});
