import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — pastel school gate (Chibi Sprouts school gate and bus stop).
 *
 * Role: the school entrance in a street shot. No face, no text, no flag.
 * Size: 3.2 m wide, 2.4 m tall, 0.35 m deep, with the foot on y = 0 and the front toward +Z.
 * One idea: two rounded cream posts, a soft teal top beam, and a small round yellow name plate with
 *   no writing on it. An open, friendly gate: no bars, spikes, or ironwork.
 * Shape language: round posts and round plate against a straight beam.
 * Palette: cream #f5efe1, mint teal #7fbfae, soft yellow #f6cf6a, pale stone #e8e2d4.
 * Materials: matte painted wood and plaster. No metal, no torch, no weapon.
 * Rig/animation: none.
 */

const CREAM = '#f5efe1';
const TEAL = '#7fbfae';
const YELLOW = '#f6cf6a';
const STONE = '#e8e2d4';

export default defineAsset({
  name: 'storytime-school-gate',
  description: 'An open pastel school gate with two rounded cream posts, a teal beam, and a blank round plate.',
  detail: 0.008,
  texture: false,

  build(k) {
    const posts = [-1.42, 1.42].map((x) =>
      sdf.box([0.26, 2.12, 0.26], 0.09).at(x, 1.06, 0),
    );
    const feet = [-1.42, 1.42].map((x) => sdf.box([0.42, 0.18, 0.38], 0.07).at(x, 0.09, 0));
    const beam = sdf.box([3.05, 0.24, 0.28], 0.08).at(0, 2.18, 0);
    const cap = sdf.box([3.24, 0.08, 0.34], 0.04).at(0, 2.34, 0);
    const plate = sdf
      .cylinder(0.33, 0.06, 0.02)
      .rotateX(90)
      .at(0, 2.16, 0.17);
    const disc = sdf.sphere(0.22).scale([1, 1, 0.35]).at(0, 2.16, 0.21).paint(YELLOW);

    k.body('cream', sdf.union(...posts, ...feet).paint(CREAM), {
      color: CREAM, roughness: 0.9, metalness: 0, detail: 0.008, maxTriangles: 5000,
    });
    k.body('beam', sdf.union(beam, cap, plate).paint(TEAL), {
      color: TEAL, roughness: 0.9, metalness: 0, detail: 0.008, maxTriangles: 5000,
    });
    k.body('plate', disc, {
      color: YELLOW, roughness: 0.85, metalness: 0, detail: 0.006, maxTriangles: 3000,
    });
    // A pale threshold strip under the open gate.
    k.body('threshold', sdf.box([3.0, 0.04, 0.6], 0.02).at(0, 0.02, 0), {
      color: STONE, roughness: 1, metalness: 0, detail: 0.01, maxTriangles: 2000,
    });
  },
});
