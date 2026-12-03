import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../src/index.js';

/**
 * Real-time village well (Chibi Quest).
 *
 * Role: a light stand-in for the 19,366-triangle `well` in phone maps. The close-shot source
 * stays unchanged. Size matches: 2.06 m across, 2.67 m tall, on y = 0. The stone ring's fine
 * joints are baked into the shared 512 px colour map; the ring mesh keeps only its profile.
 */
const stone = rgb('#9c988d');
const stoneDark = rgb('#67645c');
const mortar = rgb('#b3a892');

export default defineAsset({
  name: 'well-lite',
  description: 'Real-time well: low-profile stone ring with baked joints, timber posts and roof.',
  detail: 0.024,
  texture: { size: 512 },

  build(k) {
    const ringProfile = profile.polygon(
      [
        [0.5, 0.04],
        [0.7, 0],
        [0.72, 0.08],
        [0.7, 0.66],
        [0.66, 0.78],
        [0.52, 0.74],
        [0.5, 0.6],
      ],
      { smooth: true },
    );
    const ring = sdf.revolve(ringProfile).paintFn((x, y, z) => {
      const cells = noise.worley(x * 7, y * 10, z * 7);
      const tint = (cells.id % 1000) / 1000;
      const base = mixRgb(stone, stoneDark, 0.2 + 0.55 * tint);
      const joint = cells.f2 - cells.f1 < 0.08;
      const damp = y < 0.22 ? 0.4 * (1 - y / 0.22) : 0;
      return joint ? mortar : mixRgb(base, rgb('#4c4a42'), damp);
    });
    k.body('ring', ring, { color: '#8d8a82', roughness: 0.9, detail: 0.024, paintWeight: 2, maxTriangles: 2200 });

    const water = sdf.cylinder(0.5, 0.04).at(0, 0.52, 0);
    k.body('water', water, { color: '#0e2129', roughness: 0.2, detail: 0.03, maxTriangles: 200 });

    const posts = sdf.union(
      sdf.box([0.14, 1.35, 0.14], 0.018).at(0.6, 1.39, 0),
      sdf.box([0.14, 1.35, 0.14], 0.018).at(-0.6, 1.39, 0),
      sdf.box([1.36, 0.1, 0.12], 0.014).at(0, 2.02, 0),
    );
    k.body('timber', posts, { color: '#4a3322', roughness: 0.85, detail: 0.028, maxTriangles: 900 });

    // A solid gable prism: cross-section in local XY, extruded along local Z, then turned
    // so the ridge runs along the world X axis as in the close-shot well.
    const gable = profile.polygon([
      [-0.92, 1.9],
      [0, 2.58],
      [0.92, 1.9],
    ]);
    const roof = sdf.union(
      sdf.extrude(gable, 2.0, 0.02).rotateY(90),
      sdf.box([2.0, 0.08, 0.14], 0.015).at(0, 2.6, 0),
    );
    k.body('roof', roof.paintFn((x, y, z) => mixRgb(rgb('#c26042'), rgb('#7a3522'), 0.35 + 0.3 * noise.fbm(x * 12, y * 8, z * 12, 2))), {
      color: '#c26042',
      roughness: 0.86,
      detail: 0.028,
      paintWeight: 2,
      maxTriangles: 900,
    });

    const bucket = sdf.union(
      sdf.cylinder(0.14, 0.26, 0.02).at(0, 1.12, 0),
      sdf.cylinder(0.15, 0.03, 0.01).at(0, 1.24, 0),
    );
    k.body('bucket', bucket, { color: '#6b4226', roughness: 0.8, detail: 0.03, maxTriangles: 500 });
  },
});
