import { defineAsset, mixRgb, noise, rgb, sdf } from '../../../src/index.js';
import { clamp01, crownCore, crownLeaves, smoothstep, type Clump } from './parts/foliage.js';

/**
 * Design note - Riven Lands oak tree, from mockups/game-set/oak-tree.jpg.
 *
 * Role: hamlet landmark tree seen at sprite size; the silhouette must read at 128 px.
 * Same footprint, build and body names as the Chibi Quest source: about 4.5 m tall, standing
 * on y = 0, facing +Z; a wide domed crown of overlapping leaf clumps on a thick Y-forked
 * trunk with flared roots.
 * Riven treatment: the fresh green crown mutes into deep forest (#39483a) shadow under
 * moss-green (#5a6b45) walls, with muted olive (#6b6b45) sunlit tops and a few rust
 * (#7a4a34) autumn flecks; the bark darkens to weathered timber (#4e3826) with grey-brown
 * ridges and a mossy damp back side.
 * Foliage rule: fifteen flattened clumps make a wide uneven dome; a dark deep-forest core
 * sits behind solid lobed leaves (hand-built, 8 triangles each) on the outer faces, so only
 * leaves form the outline.
 * Rig/animation: none (matches the Chibi Quest source).
 */

const bark = rgb('#4a4036');
const barkLight = rgb('#6e6354');
const barkDark = rgb('#25201a');
const moss = rgb('#4c5c3b');
const gap = rgb('#1f281c');
const deepForest = rgb('#334132');
const olive = rgb('#5f6642');
const oliveLight = rgb('#73744a');
const leafRust = rgb('#7a4a34');

const clumps: readonly Clump[] = [
  { x: 0.0, y: 3.9, z: 0.0, r: 0.68 },
  { x: 0.52, y: 3.71, z: 0.34, r: 0.55 },
  { x: -0.55, y: 3.67, z: -0.26, r: 0.58 },
  { x: -0.35, y: 3.75, z: 0.45, r: 0.5 },
  { x: 0.41, y: 3.77, z: -0.47, r: 0.5 },
  { x: 1.01, y: 3.38, z: 0.13, r: 0.54 },
  { x: -1.03, y: 3.28, z: 0.18, r: 0.55 },
  { x: 0.57, y: 3.24, z: 0.86, r: 0.5 },
  { x: -0.55, y: 3.4, z: 0.84, r: 0.48 },
  { x: 0.53, y: 3.44, z: -0.88, r: 0.5 },
  { x: -0.57, y: 3.22, z: -0.86, r: 0.5 },
  { x: -1.13, y: 2.92, z: -0.35, r: 0.36 },
  { x: 1.15, y: 3.0, z: -0.33, r: 0.38 },
  { x: 0.04, y: 3.1, z: 0.99, r: 0.4 },
  { x: 0.0, y: 3.45, z: -0.05, r: 0.82 },
];

export default defineAsset({
  name: 'oak-tree',
  description: 'Riven Lands oak, 4.5 m tall: gnarled forked trunk, flared roots, broad dome crown in deep forest and moss green.',
  reference: 'packs/riven-lands/mockups/game-set/oak-tree.jpg',
  detail: 0.02,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ bark
    // Thick tapering trunk that stops at the fork; three heavy limbs spread from it.
    const trunk = sdf.chain(
      [
        [0, -0.05, 0, 0.46],
        [0.03, 0.4, 0.02, 0.37],
        [0.05, 0.9, 0.03, 0.31],
        [0.04, 1.4, 0.0, 0.28],
        [0.03, 1.7, 0.0, 0.26],
      ],
      0.12,
    );
    const branch = (mid: [number, number, number], end: [number, number, number], r = 0.19): ReturnType<typeof sdf.chain> =>
      sdf.chain(
        [
          [0.03, 1.5, 0, 0.26],
          [...mid, r],
          [...end, 0.07],
        ],
        0.1,
      );
    const limbs = sdf.union(
      branch([-0.46, 2.12, 0.1], [-1.2, 3.0, 0.2]),
      branch([0.52, 2.08, -0.06], [1.2, 3.02, -0.14]),
      branch([-0.04, 2.2, -0.42], [-0.45, 3.05, -0.9], 0.16),
      branch([0.14, 2.25, 0.34], [0.55, 3.02, 0.82], 0.15),
      branch([-0.1, 2.5, 0.12], [-0.35, 3.45, 0.35], 0.14),
      sdf.chain([[-0.46, 2.12, 0.1, 0.13], [-0.95, 2.45, -0.2, 0.08], [-1.35, 2.75, -0.38, 0.05]], 0.05),
      sdf.chain([[0.52, 2.08, -0.06, 0.13], [0.98, 2.42, 0.28, 0.08], [1.4, 2.8, 0.34, 0.05]], 0.05),
    );
    const roots = sdf.union(
      ...Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 + 0.7;
        const len = 0.62 + noise.random(i, 5, 2) * 0.16;
        return sdf.cone([0, 0.6, 0], [Math.cos(a) * len, 0.04, Math.sin(a) * len], 0.4, 0.13);
      }),
    );
    // Vertical bark ridges that twist slowly around the trunk.
    const ridges = (x: number, y: number, z: number): number =>
      Math.cos((Math.atan2(z, x) + y * 0.7) * 13 + 3 * noise.fbm(x * 3, y * 2, z * 3, 2, 41)) * 0.7;
    const wood = sdf
      .smoothUnion(0.1, trunk, limbs, roots)
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .displace(0.022, ridges)
      .paintFn((x, y, z) => {
        // Positive displacement presses in, so positive ridge values are the grooves.
        const groove = Math.max(0, ridges(x, y, z)) * 0.6;
        const base = mixRgb(bark, barkDark, Math.min(1, groove * 1.7));
        const flare = clamp01(1 - y / 0.8) * (0.4 + 0.45 * noise.fbm(x * 3, y * 3, z * 3, 2, 9));
        const lit = mixRgb(base, barkLight, flare * 0.8);
        // A little moss on the shaded back side, low on the trunk.
        const damp = clamp01(-z * 1.4) * clamp01(1 - y / 0.7) * (0.35 + 0.4 * noise.fbm(x * 5, y * 5, z * 5, 2, 17));
        return mixRgb(lit, moss, damp * 0.55);
      });
    k.body('trunk', wood, {
      color: '#4a4036',
      roughness: 0.92,
      detail: 0.035,
      maxTriangles: 3400,
      paintWeight: 2,
      bump: (x, y, z) => -0.012 * ridges(x, y, z),
    });

    // ------------------------------------------------------------------ crown
    k.body(
      'crown',
      crownCore(clumps, 0.84, 0.09).paintFn((x, y, z) =>
        mixRgb(gap, deepForest, clamp01(0.45 + 0.7 * noise.fbm(x * 6, y * 6, z * 6, 2, 3))),
      ),
      {
        color: '#39483a',
        roughness: 0.9,
        detail: 0.05,
        maxTriangles: 1800,
        paintWeight: 2,
        bump: (x, y, z) => 0.015 * noise.fbm(x * 14, y * 14, z * 14, 2, 3),
      },
    );
    k.add(
      'leaves',
      crownLeaves({
        clumps,
        leaves: 1045,
        size: 0.175,
        vein: gap,
        color: (p, up, vary) => {
          const light = clamp01(0.5 + 0.35 * up + (p[1] - 3.3) * 0.28 + (vary - 0.5) * 0.45);
          let c = mixRgb(deepForest, moss, smoothstep(0.2, 0.62, light));
          c = mixRgb(c, olive, smoothstep(0.62, 0.82, light));
          c = mixRgb(c, oliveLight, smoothstep(0.82, 1, light));
          return vary > 0.975 ? mixRgb(c, leafRust, 0.45) : c;
        },
      }),
    );
  },
});
