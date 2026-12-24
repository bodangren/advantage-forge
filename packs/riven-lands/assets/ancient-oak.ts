import { defineAsset, mixRgb, noise, rgb, sdf } from '../../../src/index.js';
import type { Sdf } from '../../../src/index.js';
import { clamp01, crownCore, crownLeaves, smoothstep, type Clump } from './parts/foliage.js';

/**
 * Design note - Riven Lands ancient oak, from mockups/game-set/ancient-oak.jpg.
 *
 * Role: forest landmark seen at sprite size, so the silhouette must read at 128 px. Same
 * footprint and body names as the Chibi Quest source: about 5.4 m tall with a 5 m canopy
 * spread, standing on y = 0, facing +Z; a massive twisted trunk that splits into five thick
 * bent limbs under a broad crown of eighteen small clumps.
 * Riven treatment: deep forest (#39483a) shadow under moss-green (#5a6b45) masses with a soft
 * bronze (#8a6a3a) tint on the upper leaves; grey weathered bark with ridges that twist around
 * the trunk and run into six gnarled roots, and moss on the damp side.
 * Foliage rule: a dark core sits behind solid lobed leaves (hand-built, 8 triangles each) on
 * the outer faces of the clumps, so only leaves form the ragged outline.
 * Rig/animation: none (matches the Chibi Quest source).
 */

const bark = rgb('#666055');
const barkLight = rgb('#8a8272');
const barkDark = rgb('#332e27');
const moss = rgb('#5a6b45');
const mossDeep = rgb('#39483a');

const gap = rgb('#1f271b');
const deepForest = rgb('#323f2f');
const leaf = rgb('#4b5a39');
const olive = rgb('#626440');
const bronze = rgb('#80683b');
const leafClay = rgb('#8a5a44');

const clumps: readonly Clump[] = [
  { x: 0.0, y: 4.49, z: 0.0, r: 0.9 },
  { x: 0.96, y: 4.17, z: 0.39, r: 0.72 },
  { x: -1.0, y: 4.13, z: -0.21, r: 0.76 },
  { x: -0.32, y: 4.25, z: 0.94, r: 0.7 },
  { x: 0.34, y: 4.23, z: -0.96, r: 0.7 },
  { x: 1.75, y: 3.55, z: -0.09, r: 0.62 },
  { x: -1.73, y: 3.45, z: 0.19, r: 0.66 },
  { x: 1.13, y: 3.49, z: 1.17, r: 0.62 },
  { x: -1.11, y: 3.63, z: 1.07, r: 0.6 },
  { x: 1.07, y: 3.61, z: -1.13, r: 0.6 },
  { x: -1.15, y: 3.47, z: -1.07, r: 0.64 },
  { x: -0.04, y: 3.43, z: 1.58, r: 0.6 },
  { x: 0.09, y: 3.55, z: -1.52, r: 0.6 },
  { x: 1.99, y: 3.03, z: 0.62, r: 0.4 },
  { x: -1.96, y: 2.97, z: -0.53, r: 0.44 },
  { x: 0.62, y: 3.19, z: 1.75, r: 0.38 },
  { x: -0.56, y: 3.11, z: -1.69, r: 0.4 },
  { x: 0.0, y: 3.75, z: 0.0, r: 1.15 },
];

type P3 = [number, number, number];

/** A thick bent limb from the fork into the crown, with one side branch. */
function limb(elbow: P3, bend: P3, end: P3, side: P3): Sdf {
  return sdf.union(
    sdf.chain(
      [
        [0.04, 1.35, 0, 0.5],
        [...elbow, 0.3],
        [...bend, 0.22],
        [...end, 0.11],
      ],
      0.14,
    ),
    sdf.chain(
      [
        [...bend, 0.15],
        [...side, 0.06],
      ],
      0.05,
    ),
  );
}

/** One gnarled root: it leaves the trunk low, kinks sideways and dives into the ground. */
function gnarl(i: number): Sdf {
  const a = (i / 6) * Math.PI * 2 + 0.45 + (noise.random(i, 3, 1) - 0.5) * 0.35;
  const len = 1.75 + noise.random(i, 7, 2) * 0.22;
  const at = (d: number, turn: number, y: number, r: number): [number, number, number, number] => [
    Math.cos(a + turn) * d,
    y,
    Math.sin(a + turn) * d,
    r,
  ];
  return sdf.chain(
    [at(0.3, -0.2, 1.25, 0.42), at(0.85, 0.04, 0.45, 0.27), at(1.3, 0.2, 0.17, 0.17), at(len, 0.06, 0.02, 0.09)],
    0.12,
  );
}

export default defineAsset({
  name: 'ancient-oak',
  description:
    'Riven Lands ancient oak, 5.4 m tall: six gnarled roots and five bent limbs on a twisted grey trunk, broad leafy deep-forest crown with bronze upper leaves.',
  reference: 'packs/riven-lands/mockups/game-set/ancient-oak.jpg',
  detail: 0.02,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ bark
    // A short, massive trunk that splits low into five thick, bent limbs.
    const trunk = sdf.chain(
      [
        [0, -0.05, 0, 0.92],
        [0.05, 0.45, 0.02, 0.72],
        [0.09, 0.95, 0.03, 0.65],
        [0.04, 1.55, 0.0, 0.68],
      ],
      0.16,
    );
    const limbs = sdf.union(
      limb([-0.82, 2.1, 0.2], [-1.12, 2.82, 0.14], [-1.82, 3.46, 0.24], [-2.0, 3.0, -0.4]),
      limb([0.86, 2.15, -0.16], [1.16, 2.74, -0.06], [1.86, 3.54, -0.14], [2.04, 3.02, 0.54]),
      limb([-0.2, 2.2, -0.74], [-0.06, 2.8, -1.1], [-0.48, 3.46, -1.62], [0.6, 3.2, -1.4]),
      limb([0.26, 2.12, 0.8], [0.02, 2.76, 1.12], [0.34, 3.42, 1.72], [-0.7, 3.2, 1.3]),
      limb([0.02, 2.4, 0.06], [-0.26, 3.1, -0.04], [0.14, 4.2, 0.06], [-0.8, 3.7, 0.4]),
    );
    const roots = sdf.union(...Array.from({ length: 6 }, (_, i) => gnarl(i)));

    // Deep bark ridges that twist around the trunk and run out along the roots.
    const ridges = (x: number, y: number, z: number): number =>
      Math.cos((Math.atan2(z, x) + y * 0.95) * 11 + 2.5 * noise.fbm(x * 2.5, y * 2, z * 2.5, 2, 41)) * 0.8 +
      noise.fbm(x * 8, y * 3, z * 8, 2, 31) * 0.3;

    const wood = sdf
      .smoothUnion(0.08, trunk, limbs, roots)
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .displace(0.034, ridges)
      .paintFn((x, y, z) => {
        const r = ridges(x, y, z);
        // Positive displacement presses in, so positive ridge values are the grooves.
        const groove = Math.max(0, r);
        const ridged = mixRgb(bark, barkLight, Math.max(0, -r) * 0.6);
        const base = mixRgb(ridged, barkDark, Math.min(1, groove * 1.4));
        // A little moss on the shaded back side, low on the trunk and roots.
        const damp =
          clamp01(-z * 1.4) * clamp01(1 - y / 1.0) * (0.3 + 0.5 * noise.fbm(x * 5, y * 5, z * 5, 2, 17));
        return mixRgb(base, mixRgb(moss, mossDeep, groove), damp * 0.6);
      });
    k.body('trunk', wood, {
      color: '#5a5348',
      roughness: 0.92,
      detail: 0.045,
      maxTriangles: 4600,
      bump: (x, y, z) => -0.02 * ridges(x, y, z),
    });

    // ------------------------------------------------------------------ crown
    k.body(
      'crown',
      crownCore(clumps, 0.8, 0.14).paintFn((x, y, z) =>
        mixRgb(gap, deepForest, clamp01(0.45 + 0.7 * noise.fbm(x * 4, y * 4, z * 4, 2, 3))),
      ),
      {
        color: '#39483a',
        roughness: 0.9,
        detail: 0.07,
        maxTriangles: 1400,
        paintWeight: 2,
        bump: (x, y, z) => 0.022 * noise.fbm(x * 10, y * 10, z * 10, 2, 3),
      },
    );
    k.add(
      'leaves',
      crownLeaves({
        clumps,
        leaves: 770,
        size: 0.235,
        vein: gap,
        color: (p, up, vary) => {
          const light = clamp01(0.48 + 0.35 * up + (p[1] - 3.9) * 0.2 + (vary - 0.5) * 0.45);
          let c = mixRgb(deepForest, leaf, smoothstep(0.2, 0.62, light));
          c = mixRgb(c, olive, smoothstep(0.62, 0.82, light));
          c = mixRgb(c, bronze, smoothstep(0.78, 1, light) * 0.65);
          return vary > 0.97 ? mixRgb(c, leafClay, 0.45) : c;
        },
      }),
    );
  },
});
