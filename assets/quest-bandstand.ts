import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — village green bandstand (Chibi Quest).
 *
 * Role: the focal landmark of the village green. No figure, no face, no text, no emblem.
 * Size: 4.2 m wide, 3.2 m deep, 3.8 m tall, standing on y = 0 with the front toward +Z.
 * One idea: a low wooden platform, four pale posts, and a simple warm red pitched roof.
 * Shape language: square platform and posts under one pointed roof; no gold and no filigree.
 * Palette: deck #a97648, posts #efe4cd, roof #c65a4a, trim #7d4a32.
 * Materials: matte painted wood. Rig/animation: none.
 */

const DECK = '#a97648';
const POST = '#efe4cd';
const ROOF = '#c65a4a';
const TRIM = '#7d4a32';

export default defineAsset({
  name: 'quest-bandstand',
  description: 'A simple village bandstand with a wooden deck, four pale posts, and a warm red pitched roof.',
  detail: 0.03,
  texture: false,

  build(k) {
    const platform = sdf.box([4.2, 0.28, 3.2], 0.06).at(0, 0.14, 0);
    const step = sdf.box([1.8, 0.12, 0.5], 0.05).at(0, 0.06, 1.75);
    const posts = [-1.7, 1.7].flatMap((x) => [-1.2, 1.2].map((z) => sdf.cylinder(0.09, 2.1, 0.03).at(x, 1.33, z)));
    const beam = sdf.box([3.7, 0.14, 0.14], 0.05).at(0, 2.4, -1.2)
      .union(sdf.box([3.7, 0.14, 0.14], 0.05).at(0, 2.4, 1.2));
    // A soft domed roof: an ellipsoid reads as a rounded pavilion roof with no mesh artefacts.
    const roof = sdf.ellipsoid([2.5, 0.78, 2.0]).at(0, 2.72, 0);
    const rim = sdf.box([3.9, 0.1, 2.9], 0.05).at(0, 2.46, 0).paint(TRIM);

    k.body('deck', sdf.union(platform, step).paint(DECK), {
      color: DECK, roughness: 0.9, metalness: 0, detail: 0.03, maxTriangles: 5000,
    });
    k.body('posts', sdf.union(...posts, beam).paint(POST), {
      color: POST, roughness: 0.9, metalness: 0, detail: 0.02, maxTriangles: 6000,
    });
    k.body('roof', sdf.union(roof, rim).paint(ROOF), {
      color: ROOF, roughness: 0.9, metalness: 0, detail: 0.03, maxTriangles: 6000,
    });
  },
});
