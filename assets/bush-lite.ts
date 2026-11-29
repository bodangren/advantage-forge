import { defineAsset, mixRgb, noise, rgb, sdf } from '../src/index.js';

/**
 * Real-time bush (Chibi Quest nature prop).
 *
 * Role: a light stand-in for the 25,618-triangle `bush` in phone maps. The close-shot source
 * stays unchanged. Size and silhouette match the original: 0.94 m wide, 0.7 m tall, on y = 0.
 * One idea: keep the rounded clover silhouette with a few large clumps; bake the small leaf
 * variation into one 512 px colour map instead of thousands of leaf plates.
 * Materials: matte foliage, roughness 0.78, no metal.
 */
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const dark = rgb('#2e6b3c');
const mid = rgb('#56a854');
const lime = rgb('#8ede4f');

const clumps = [
  [-0.28, 0.36, 0.02, 0.24],
  [0.27, 0.34, 0.05, 0.23],
  [0, 0.47, -0.22, 0.22],
  [0.04, 0.44, 0.24, 0.24],
  [-0.16, 0.55, -0.02, 0.19],
  [0.18, 0.57, -0.06, 0.18],
  [0, 0.63, 0.02, 0.16],
  [-0.31, 0.23, -0.19, 0.17],
  [0.32, 0.24, -0.14, 0.17],
  [0, 0.24, 0.34, 0.18],
] as const;

export default defineAsset({
  name: 'bush-lite',
  description: 'Real-time bush: ten rounded clumps with leaf variation baked into one colour map.',
  detail: 0.024,
  texture: { size: 512 },

  build(k) {
    const mound = sdf
      .union(
        sdf.ellipsoid([0.4, 0.3, 0.37]).at(0, 0.32, 0),
        sdf.ellipsoid([0.32, 0.14, 0.3]).at(0, 0.12, 0),
      )
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .paintFn((x, y, z) => mixRgb(dark, mid, clamp01(y / 0.5 + 0.2 * noise.fbm(x * 8, y * 8, z * 8, 2))));
    k.body('mound', mound.scale(0.88), { color: '#2e6b3c', roughness: 0.85, detail: 0.028, paintWeight: 2 });

    const leaves = sdf.union(...clumps.map(([x, y, z, r]) => sdf.ellipsoid([r * 1.1, r, r * 1.05]).at(x, y, z)));
    k.body('clumps', leaves.scale(0.88).paintFn((x, y, z) => {
      const t = clamp01((y - 0.28) / 0.32);
      const patch = 0.5 + 0.5 * noise.fbm(x * 13, y * 13, z * 13, 2);
      return mixRgb(mid, lime, clamp01(t * 0.75 + (patch - 0.5) * 0.5));
    }), { color: '#56a854', roughness: 0.76, detail: 0.024, paintWeight: 2, maxTriangles: 2600 });

    const sprigs = sdf.union(
      sdf.ellipsoid([0.09, 0.07, 0.04]).at(-0.24, 0.62, 0.14),
      sdf.ellipsoid([0.08, 0.06, 0.04]).at(0.26, 0.56, 0.1),
    );
    k.body('sprigs', sprigs.scale(0.88), { color: '#b6ef7e', roughness: 0.72, detail: 0.03, maxTriangles: 300 });
  },
});
