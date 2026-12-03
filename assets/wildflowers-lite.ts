import { defineAsset, mixRgb, rgb, sdf } from '../src/index.js';

/**
 * Real-time wildflower patch (Chibi Quest meadow dressing).
 *
 * Role: a light stand-in for the 28,780-triangle `wildflowers` in phone maps. The close-shot
 * source stays unchanged. Size matches the original: 0.7 m across, 0.49 m tall, on y = 0.
 * One idea: seven round heads on thin stems; bake the petal and centre colours into the shared
 * 512 px atlas instead of modelling every petal and blade.
 */
const green = rgb('#4d8f42');
const greenDark = rgb('#2f6b35');

const heads = [
  { p: [-0.06, 0.44, -0.13], c: '#f7d060', k: '#d94a2e' },
  { p: [-0.18, 0.38, -0.06], c: '#f0a83a', k: '#f7efdc' },
  { p: [-0.24, 0.26, 0.07], c: '#e2503c', k: '#f6c33c' },
  { p: [0, 0.31, 0.13], c: '#f5f0e2', k: '#f2a63a' },
  { p: [0.13, 0.4, -0.03], c: '#e2503c', k: '#f6c33c' },
  { p: [0.26, 0.38, -0.1], c: '#f7d060', k: '#f7efdc' },
  { p: [0.23, 0.27, 0.08], c: '#f0a83a', k: '#d94a2e' },
] as const;

export default defineAsset({
  name: 'wildflowers-lite',
  description: 'Real-time wildflower patch with seven painted heads and a baked colour atlas.',
  detail: 0.026,
  texture: { size: 512 },

  build(k) {
    const mound = sdf.ellipsoid([0.34, 0.09, 0.27]).at(0, 0.08, 0)
      .paintFn((x, y, z) => mixRgb(greenDark, rgb('#8ab52c'), Math.min(1, Math.max(0, y * 5 + 0.2 * Math.sin(x * 20) * Math.cos(z * 20)))));
    k.body('mound', mound, { color: '#6e9a24', roughness: 0.85, detail: 0.03, paintWeight: 2 });

    const stems = sdf.union(...heads.map((h) => sdf.capsule([h.p[0] * 0.4, 0.08, h.p[2] * 0.4], h.p, 0.016)));
    k.body('stems', stems, { color: '#2c5f33', roughness: 0.86, detail: 0.014, maxTriangles: 900 });

    const leaves = sdf.union(...heads.map((h) => sdf.ellipsoid([0.055, 0.022, 0.028]).at(h.p[0] * 0.65, 0.16, h.p[2] * 0.65)));
    k.body('leaves', leaves, { color: green, roughness: 0.82, detail: 0.018, maxTriangles: 700 });

    for (const [i, h] of heads.entries()) {
      const head = sdf.smoothUnion(
        0.01,
        sdf.ellipsoid([0.052, 0.052, 0.02]).at(h.p[0], h.p[1], h.p[2]).paint(h.c),
        sdf.ellipsoid([0.02, 0.02, 0.022]).at(h.p[0], h.p[1], h.p[2] + 0.014).paint(h.k),
      );
      k.body(`head-${i}`, head, { color: h.c, roughness: 0.72, detail: 0.026, maxTriangles: 320 });
    }
  },
});
