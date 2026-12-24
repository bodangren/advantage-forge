import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands fern, from mockups/game-set/fern.jpg (fix round 3).
 *
 * Role: forest-floor set dressing; must read as a fern at the 128 px sprite size, also from above.
 * Round-3 fixes (review-batch12-r2, 6.6 -> bar 7.0): rounds 1-2 read as a leafy vegetable —
 * the leaflets touched and merged into broad solid leaves, and the plant stood on a smooth
 * brown lump. The reference is a comb of narrow leaflets with clear gaps along each rachis,
 * tapering evenly to a thin point, with a tight green crown at the base.
 * Build: eight arching outer fronds plus four upright inner fronds; every frond carries narrow
 * leaflets (length proportional to the frond, a third of the earlier width) with half-leaflet
 * gaps, shrinking evenly to a pointed tip. The brown soil is hidden under a low crown of short
 * dark-green fronds.
 * Rig/animation: none.
 */

const DEG0 = Math.PI / 180;
type P3 = [number, number, number];

const FROND_DARK = rgb('#39483a');
const FROND_MID = rgb('#5a6b45');
const FROND_TIP = rgb('#7a8a55');
const CROWN_DARK = rgb('#2f3a28');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * One frond: the rachis arcs out (+X) and up (+Y); narrow leaflets on both sides shrink evenly
 * toward a thin pointed tip, with a clear gap along the stem. Scaled by the frond length.
 */
const buildFrond = (len: number, start: number, end: number, az: number, pw: number): Sdf => {
  const N = 40;
  const pts: { p: P3; h: number }[] = [];
  let x = 0.035;
  let y = 0.04;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const h = (start + (end - start) * Math.pow(s, pw)) * DEG0;
    pts.push({ p: [x, y, 0], h });
    x += Math.cos(h) * (len / N);
    y += Math.sin(h) * (len / N);
  }
  const at = (s: number) => pts[Math.min(N, Math.round(s * N))]!;
  const rach = sdf.chain(
    [0, 0.25, 0.5, 0.75, 1].map((s, i) => {
      const q = at(s).p;
      return [q[0], q[1], 0, 0.009 - i * 0.0012] as [number, number, number, number];
    }),
    0.01,
  );
  const leaves: Sdf[] = [];
  const PAIRS = 12;
  for (let i = 0; i < PAIRS; i++) {
    const u = i / (PAIRS - 1);
    const s = 0.14 + 0.82 * (1 - Math.pow(1 - u, 1.3)); // even spacing with a clear gap
    const { p, h } = at(s);
    // Long leaflets, a third of the earlier width, shrinking evenly to the tip.
    const L = len * (0.21 - 0.15 * Math.pow(u, 1.05));
    const wd = Math.max(0.0045, L / 9);
    for (const side of [1, -1]) {
      const yaw = 48 * side;
      const dx = Math.cos(yaw * DEG0);
      const dz = -Math.sin(yaw * DEG0);
      leaves.push(
        sdf
          .ellipsoid([L / 2, 0.005, wd])
          .rotateY(yaw)
          .rotateZ(h / DEG0 - 12)
          .at(p[0] + dx * L * 0.48 * Math.cos(h), p[1] + dx * L * 0.48 * Math.sin(h) - 0.003, p[2] + dz * L * 0.48),
      );
    }
  }
  // Thin pointed terminal leaflet.
  const tip = at(1);
  leaves.push(
    sdf
      .ellipsoid([0.03, 0.005, 0.0055])
      .rotateZ(tip.h / DEG0)
      .at(tip.p[0] + 0.02 * Math.cos(tip.h), tip.p[1] + 0.02 * Math.sin(tip.h), 0),
  );
  return sdf.smoothUnion(0.006, rach, ...leaves).rotateY(az - 90);
};

export default defineAsset({
  name: 'fern',
  description:
    'Riven Lands forest fern: arching fronds of narrow gap-separated leaflets tapering to thin points, over a low dark-green crown.',
  reference: 'packs/riven-lands/mockups/game-set/fern.jpg',
  detail: 0.006,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ soil (hidden) and crown
    const soil = sdf
      .ellipsoid([0.07, 0.035, 0.07])
      .at(0, 0.015, 0)
      .intersect(sdf.halfSpace([0, -1, 0], 0));
    k.body('soil', soil, { color: '#2a211a', roughness: 0.95, detail: 0.012, maxTriangles: 200 });

    // A low crown of short dark-green fronds covers the base: the base reads as the plant.
    const crownSpecs: [number, number, number, number, number][] = [
      [0.12, 70, -24, 20, 2.2],
      [0.11, 68, -28, 90, 2],
      [0.12, 70, -24, 160, 2.2],
      [0.11, 68, -28, 230, 2],
      [0.12, 70, -24, 300, 2.2],
      [0.11, 68, -28, 340, 2],
    ];
    const crown = sdf.union(...crownSpecs.map(([l, a, b, az, pw]) => buildFrond(l, a, b, az, pw)));
    k.body(
      'crown',
      crown.paintFn((x, y, z) => {
        const v = 0.5 + 0.5 * noise.fbm(x * 14, y * 14, z * 14, 2);
        return mixRgb(CROWN_DARK, FROND_MID, 0.25 + 0.45 * v);
      }),
      { color: CROWN_DARK, roughness: 0.85, detail: 0.009, maxTriangles: 2000, paintWeight: 2 },
    );

    // ------------------------------------------------------------------ fronds
    const specs: [number, number, number, number, number][] = [
      [0.46, 68, -34, 10, 3.2],
      [0.42, 66, -40, 55, 2.8],
      [0.42, 64, -40, 100, 2.6],
      [0.45, 68, -34, 150, 3.2],
      [0.42, 66, -40, 200, 2.8],
      [0.34, 56, -36, 250, 2],
      [0.42, 64, -40, 300, 2.6],
      [0.33, 54, -34, 345, 2],
      // Inner ring of shorter upright fronds, so the plant reads full from the side.
      [0.3, 74, -14, 30, 2.4],
      [0.28, 72, -18, 130, 2.2],
      [0.3, 74, -14, 230, 2.4],
      [0.27, 70, -20, 320, 2.2],
    ];
    const fronds = sdf.union(...specs.map(([l, a, b, az, pw]) => buildFrond(l, a, b, az, pw)));
    const paint = (x: number, y: number, z: number, _b: Rgb): Rgb => {
      const r = Math.hypot(x, z);
      const t = Math.min(1, Math.max(0, (r - 0.06) / 0.28));
      const v = 0.5 + 0.5 * noise.fbm(x * 12, y * 12, z * 12, 2);
      let c = mixRgb(FROND_DARK, FROND_MID, 0.35 + 0.65 * v);
      // Fresh green tips; one low frond keeps a dried-gold read.
      const lowGold = clamp01((0.14 - y) / 0.1) * clamp01((z + 0.2) / 0.4);
      const tip = mixRgb(FROND_TIP, rgb('#8a7a4a'), clamp01(lowGold));
      c = mixRgb(c, tip, Math.pow(t, 1.5) * 0.85);
      return c;
    };
    k.body('fronds', fronds.paintFn(paint), {
      color: FROND_MID,
      roughness: 0.78,
      detail: 0.006,
      paintWeight: 2,
      maxTriangles: 10200,
      bump: (x, y, z) => 0.0015 * noise.noise3(x * 90, y * 40, z * 90),
    });
  },
});
