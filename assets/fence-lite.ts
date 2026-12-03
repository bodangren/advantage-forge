import { defineAsset, mixRgb, noise, rgb, sdf } from '../src/index.js';

/**
 * Real-time yard fence segment (Chibi Quest).
 *
 * Role: a light stand-in for the 5,072-triangle `fence` in phone maps. The close-shot source
 * stays unchanged. Size and tiling match: 1.93 m long, 1.1 m tall, posts at x = +/-0.9.
 * One idea: the same rounded posts, rails and three-picket rhythm; bake grain and sun-fade
 * into one 512 px colour map instead of a fine normal-only bump.
 */
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mid = rgb('#8a5a30');
const light = rgb('#d6a561');
const dark = rgb('#3a2210');

/** Vertical grain and a sun-faded top, evaluated per texel and baked into the atlas. */
const wood = (x: number, y: number, z: number) => {
  const grain = 0.5 + 0.5 * noise.fbm(x * 14, y * 4, z * 14, 2);
  const base = mixRgb(mid, light, 0.35 * grain);
  const shade = mixRgb(base, dark, clamp01(0.4 - 0.35 * y));
  return mixRgb(shade, light, clamp01((y - 0.7) / 0.4) * 0.55);
};

export default defineAsset({
  name: 'fence-lite',
  description: 'Real-time fence segment with two posts, two rails, three pickets and baked grain.',
  detail: 0.026,
  texture: { size: 512 },

  build(k) {
    const post = (x: number) =>
      sdf.capsule([x, 0.07, 0], [x, 1.03, 0], 0.066).intersect(sdf.halfSpace([0, -1, 0], 0));
    const rail = (y: number) => sdf.cylinder(0.043, 1.9, 0.014).rotateZ(90).at(0, y, 0);
    const picket = (x: number) => sdf.box([0.1, 0.84, 0.06], 0.022).at(x, 0.58, 0.045);
    const shape = sdf.union(post(-0.9), post(0.9), rail(0.34), rail(0.8), ...[-0.45, 0, 0.45].map(picket));
    k.body('wood', shape.paintFn((x, y, z) => wood(x, y, z)), {
      color: '#8a5a30',
      roughness: 0.82,
      metalness: 0,
      detail: 0.026,
      paintWeight: 2,
      maxTriangles: 1200,
    });
  },
});
