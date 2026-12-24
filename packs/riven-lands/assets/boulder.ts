import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb, type Sdf, type Vec3 } from '../../../src/index.js';

/**
 * Design note - Riven Lands boulder, from mockups/game-set/boulder.jpg (fix round 2).
 *
 * Role: background terrain prop the player walks past; must read at the 128 px sprite size.
 * Kept from the first Riven build: the three-stone cluster (big with a leaning companion on
 *   +X, small at front -X), faceted planar cuts, and the body name `stone`.
 * Round-2 fixes (review-batch12, 6.7 -> bar 7.0): the first build was round and smooth with a
 *   flat top and a thick green icing cap. Now the main rock rises to an off-center peak cut by
 *   seven tilted planes, the palette is a cooler blue-grey, and the moss is paint only — two
 *   or three thin, muted olive patches with soft edges on the top and one side, no raised body.
 * Rig/animation: none.
 */

const STONE = rgb('#6d7480');
const STONE_DARK = rgb('#454a52');
const STONE_DEEP = rgb('#2e3238');
const STONE_LIGHT = rgb('#9aa2ab');
const BONE = rgb('#b0b2ac');
const MOSS = rgb('#5a6b45');
const MOSS_DARK = rgb('#39483a');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const norm = (u: Vec3): Vec3 => {
  const l = Math.hypot(u[0], u[1], u[2]) || 1;
  return [u[0] / l, u[1] / l, u[2] / l];
};

export default defineAsset({
  name: 'boulder',
  description:
    'Riven Lands weathered boulder cluster: a tall angular main rock with an off-center peak, two smaller companion stones, cool blue-grey facets, and thin muted moss patches; 1.2 m wide.',
  reference: 'packs/riven-lands/mockups/game-set/boulder.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    // A faceted stone: base mass cut by tilted planes (normal, distance from center).
    const cuts = (base: Sdf, list: [Vec3, number][]): Sdf =>
      list.reduce((s, [n, d]) => s.smoothIntersect(0.012, sdf.halfSpace(norm(n), d)), base);

    // Main rock: a broad base plus a rising shoulder that leaves an off-center peak.
    const bigMass = sdf
      .smoothUnion(
        0.05,
        sdf.ellipsoid([0.42, 0.34, 0.37]).at(-0.08, 0.3, -0.06),
        sdf.ellipsoid([0.26, 0.3, 0.24]).rotateZ(-14).at(-0.2, 0.52, -0.02),
      )
      .displace(0.005, (x, y, z) => noise.fbm(x * 6, y * 6, z * 6, 2, 4));
    // The peak: a short crag leaning to -X, roughened so it reads as broken rock.
    const peak = sdf
      .cone([-0.08, 0.5, -0.04], [-0.22, 0.94, 0.01], 0.15, 0.012)
      .displace(0.012, (x, y, z) => noise.fbm(x * 9 + 3, y * 7, z * 9, 2, 19));
    const big = cuts(sdf.smoothUnion(0.035, bigMass, peak), [
      [[0, 1, 0.05], 0.9], // keep below the peak tip
      [[0.75, 0.7, 0.2], 0.4],
      [[-0.75, 0.65, 0.25], 0.38],
      [[0.95, 0.15, 0.3], 0.33],
      [[-0.95, 0.05, 0.3], 0.35],
      [[0.1, 0.25, 1], 0.29],
      [[0.15, 0.3, -1], 0.31],
      [[-0.6, 0.2, -0.8], 0.34],
      [[0.6, 0.15, -0.8], 0.34],
      [[0.55, 0.85, -0.35], 0.5],
      [[-0.45, 0.9, 0.3], 0.48],
    ]);
    const med = cuts(sdf.ellipsoid([0.26, 0.24, 0.27]), [
      [[0.2, 1, 0.1], 0.19],
      [[0.8, 0.7, 0], 0.21],
      [[1, 0.1, 0.2], 0.19],
      [[0.2, 0.4, 1], 0.19],
      [[-0.3, 0.6, -1], 0.19],
    ]).rotateZ(12).rotateY(25).at(0.38, 0.17, 0.06);
    const small = cuts(sdf.ellipsoid([0.2, 0.15, 0.18]), [
      [[0, 1, 0.2], 0.12],
      [[-1, 0.6, 0.2], 0.14],
      [[-1, 0, 0.3], 0.15],
      [[0.3, 0.3, 1], 0.13],
    ]).rotateY(-20).at(-0.4, 0.1, 0.27);
    const ground = sdf.halfSpace([0, -1, 0], 0);
    const stone = sdf
      .union(big, med, small)
      .round(0.006)
      .intersect(ground);

    // Moss is paint only: thin muted olive patches with soft edges on the top and one side.
    const mossPaint = (x: number, y: number, z: number, base: Rgb): Rgb => {
      let c = base;
      const topPatch = (cx: number, cz: number, r: number, seed: number): number => {
        const d = Math.hypot(x - cx, z - cz) / r;
        const n = noise.fbm(x * 14 + seed, y * 10, z * 14, 2, seed);
        return clamp01((1 - d) * 1.6 + n * 0.5) * clamp01((y - 0.55) / 0.1);
      };
      const sidePatch = clamp01(
        (1 - Math.hypot((x + 0.42) / 0.2, (z - 0.14) / 0.16)) * 1.4 +
          noise.fbm(x * 12, y * 12 + 5, z * 12, 2, 8) * 0.5,
      ) * clamp01((0.5 - y) / 0.2);
      const p = Math.max(topPatch(-0.18, 0.02, 0.24, 3), topPatch(-0.02, -0.14, 0.16, 7) * 0.85, sidePatch);
      if (p <= 0.003) return c;
      const v = noise.fbm(x * 22, y * 22, z * 22, 2, 11);
      const moss = mixRgb(MOSS_DARK, MOSS, clamp01(0.3 + v * 0.6));
      return mixRgb(c, moss, clamp01(p) * 0.75);
    };

    const stonePaint = (x: number, y: number, z: number, base: Rgb): Rgb => {
      const t = clamp01(y / 0.95);
      let c = mixRgb(STONE_DARK, STONE, clamp01(t * 2.2));
      c = mixRgb(c, STONE_LIGHT, clamp01((t - 0.75) / 0.25) * 0.55);
      // Broad cool stains, dark in the crevices.
      const patch = noise.fbm(x * 3.4, y * 3.4, z * 3.4, 3, 2);
      c = mixRgb(c, STONE_DARK, clamp01(-patch) * 0.4);
      c = mixRgb(c, STONE_DEEP, clamp01((-patch - 0.3) * 2) * 0.45);
      // Pale worn crowns on the top faces only.
      c = mixRgb(c, BONE, clamp01((t - 0.9) / 0.1) * 0.3);
      // Fine grain and light speckle.
      const d1 = noise.fbm(x * 60, y * 60, z * 60, 2, 27);
      c = mixRgb(c, STONE_DEEP, clamp01((d1 - 0.25) * 4) * 0.7);
      const d2 = noise.fbm(x * 75, y * 75, z * 75, 2, 31);
      c = mixRgb(c, rgb('#b9bec4'), clamp01((d2 - 0.35) * 4) * 0.4);
      c = mossPaint(x, y, z, c);
      return c;
    };

    k.body('stone', stone.paintFn(stonePaint), {
      color: STONE,
      roughness: 0.9,
      metalness: 0,
      detail: 0.008,
      maxTriangles: 6400,
      bump: (x, y, z) =>
        0.0024 * noise.fbm(x * 36, y * 36, z * 36, 3, 11) +
        0.0008 * noise.noise3(x * 95, y * 95, z * 95, 5),
    });
  },
});
