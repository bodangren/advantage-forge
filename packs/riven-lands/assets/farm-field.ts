import { defineAsset, mixRgb, noise, rgb, sdf } from '../../../src/index.js';

/**
 * Design note: Riven Lands farm field, from mockups/game-set/farm-field.jpg.
 *
 * Same footprint as Chibi Quest: 4.28 x 0.23 x 3.28 m on y = 0, the same 7 ridges and 63 plants.
 * One idea: a dark tilled bed in a low weathered timber frame, striped by deep furrows.
 * Detail: ridges and furrows in geometry, two-plank frame with cut joints, split corner posts,
 *   upright leafy seedlings, and a few field stones turned up by the plough.
 */

const W = 4.0;
const D = 3.0;
const FW = 0.14; // beam thickness
const FH = 0.19; // beam height
const PH = 0.23; // post height
const SOIL_TOP = 0.06;
const RIDGES = 7;
const RZ = 0.4; // ridge spacing
const COLS = 9;
const LX = W + FW * 2;
const LZ = D + FW * 2;
const BZ = D / 2 + FW / 2;
const BX = W / 2 + FW / 2;
const PX = LX / 2 - 0.09;
const PZ = LZ / 2 - 0.09;
const JOINT_Y = 0.092;

const SOIL = rgb('#35261d');
const SOIL_DEEP = rgb('#150e09');
const SOIL_DRY = rgb('#604b39');
const CRUMB = rgb('#6e5843');
const WOOD = rgb('#776652');
const WOOD_WARM = rgb('#715641');
const WOOD_DEEP = rgb('#33261c');
const WORN = rgb('#a8977c');
const EARTH = rgb('#4d3a2b');
const LEAF_DEEP = rgb('#374a27');
const LEAF = rgb('#5c763a');
const LEAF_TIP = rgb('#98aa5c');
const STONE = rgb('#867d6f');
const STONE_DEEP = rgb('#565047');

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const ridgeZ = (i: number) => (i - (RIDGES - 1) / 2) * RZ;

/** Value follows height, dark in the furrows and dry on the crests; no hard steps, so no mesh seams. */
const soilPaint = (x: number, y: number, z: number) => {
  const t = clamp01((y - 0.028) / 0.1);
  const c = mixRgb(mixRgb(SOIL_DEEP, SOIL, t), SOIL_DRY, t * t);
  const shade = mixRgb(c, SOIL_DEEP, 0.12 + 0.12 * noise.fbm(x * 2.2, 1.3, z * 7, 2));
  return mixRgb(shade, CRUMB, 0.14 + 0.14 * noise.noise3(x * 13, y * 13, z * 13));
};

/** Weathered grain; `along` is the coordinate that follows the fibres. */
const timber = (along: number, a: number, b: number, y: number, tone: number) => {
  const streak = noise.fbm(along * 3 + tone * 7, a * 46, b * 46, 3);
  let c = mixRgb(WOOD, WOOD_WARM, tone);
  c = mixRgb(c, WOOD_DEEP, 0.7 * smooth(0.02, 0.45, streak));
  c = mixRgb(c, WORN, 0.55 * smooth(0.12, 0.5, -streak));
  c = mixRgb(c, WORN, 0.3 * smooth(0.165, 0.19, y));
  const dirt = 0.055 + 0.03 * noise.fbm(along * 6, a * 3, b * 3, 2);
  c = mixRgb(c, EARTH, 0.85 * (1 - smooth(dirt - 0.02, dirt + 0.02, y)));
  return mixRgb(c, WOOD_DEEP, 0.75 * (1 - smooth(0.006, 0.016, Math.abs(y - JOINT_Y))));
};

export default defineAsset({
  name: 'farm-field',
  description:
    'A 4 m x 3 m framed farm field: low weathered timber border with split corner posts, dark tilled soil with seven ridges and deep furrows, rows of leafy seedlings.',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    // soil bed, with a furrow cut between each pair of ridges
    const furrows = [];
    for (let i = 0; i < RIDGES - 1; i++) {
      furrows.push(
        sdf
          .capsule([-1.9, 0, 0], [1.9, 0, 0], 0.07)
          .scale([1, 0.45, 1])
          .at(0, SOIL_TOP + 0.004, ridgeZ(i) + RZ / 2),
      );
    }
    const bed = sdf
      .box([W + 0.02, SOIL_TOP, D + 0.02], 0.01)
      .at(0, SOIL_TOP / 2, 0)
      .subtract(...furrows)
      .paintFn(soilPaint);
    k.body('soil', bed, {
      color: '#2c1f16',
      roughness: 0.95,
      detail: 0.014,
      maxTriangles: 420,
      textureDensity: 1.2,
      bump: (x, y, z) => 0.006 * noise.fbm(x * 18, y * 18, z * 18, 3),
    });

    // ridges: heaped, cloddy rows with a level crest
    const rows = [];
    for (let i = 0; i < RIDGES; i++) {
      rows.push(
        sdf
          .capsule([-1.84, 0, 0], [1.84, 0, 0], 0.125)
          .scale([1, 0.48, 1])
          .at(0, SOIL_TOP + 0.006, ridgeZ(i)),
      );
    }
    const ridges = sdf
      .union(...rows)
      .displace(0.008, (x, y, z) => noise.fbm(x * 8, y * 8, z * 8, 2), 1.8)
      .paintFn(soilPaint);
    k.body('ridges', ridges, {
      color: '#46342a',
      roughness: 0.95,
      detail: 0.016,
      maxTriangles: 2700,
      textureDensity: 1.2,
      bump: (x, y, z) => 0.007 * noise.fbm(x * 20, y * 20, z * 20, 3),
    });

    // wooden frame: two planks high, one butt joint on each side
    const beam = (alongX: boolean, side: number, tone: number, butt: number) => {
      const len = (alongX ? LX : LZ) - 0.2;
      const size: [number, number, number] = alongX ? [len, FH, FW] : [FW, FH, len];
      const at: [number, number, number] = alongX ? [0, FH / 2, side * BZ] : [side * BX, FH / 2, 0];
      const outer = (alongX ? LZ : LX) / 2;
      const slot = (s: [number, number, number], p: [number, number, number]) => sdf.box(s).at(...p);
      const groove = alongX
        ? [
            slot([len, 0.016, 0.044], [0, JOINT_Y, side * outer]),
            slot([0.018, FH - 0.035, 0.044], [butt, (FH - 0.035) / 2, side * outer]),
            slot([0.018, 0.04, 0.1], [butt, FH, side * (BZ - 0.03)]),
          ]
        : [
            slot([0.044, 0.016, len], [side * outer, JOINT_Y, 0]),
            slot([0.044, FH - 0.035, 0.018], [side * outer, (FH - 0.035) / 2, butt]),
            slot([0.1, 0.04, 0.018], [side * (BX - 0.03), FH, butt]),
          ];
      return sdf
        .box(size, 0.022)
        .at(...at)
        .subtract(...groove)
        .paintFn((x, y, z) => {
          const c = alongX ? timber(x, y, z, y, tone) : timber(z, x, y, y, tone);
          const u = alongX ? x : z;
          return mixRgb(c, WOOD_DEEP, 0.8 * (1 - smooth(0.008, 0.018, Math.abs(u - butt))));
        });
    };
    const beams = sdf.union(beam(true, 1, 0.2, 0.34), beam(true, -1, 0.7, -0.5), beam(false, 1, 0.5, -0.28), beam(false, -1, 0.0, 0.22));
    k.body('frame', beams, {
      color: '#776652',
      roughness: 0.87,
      detail: 0.008,
      maxTriangles: 1300,
      bump: (x, y, z) => 0.003 * noise.fbm(x * 9, y * 40, z * 40, 2) + 0.003 * noise.fbm(x * 40, y * 40, z * 9, 2),
    });

    // corner posts: hewn stakes with a split end
    const posts = [];
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x0 = sx * PX;
        const z0 = sz * PZ;
        const turn = (noise.random(sx + 2, sz + 2, 9) - 0.5) * 50 + 45;
        posts.push(
          sdf
            .box([0.18, PH, 0.18], 0.016)
            .at(x0, PH / 2, z0)
            .subtract(sdf.box([0.13, 0.05, 0.016]).rotateY(turn).at(x0, PH, z0))
            .paintFn((x, y, z) => {
              const top = smooth(PH - 0.012, PH - 0.004, y);
              let c = timber(y, x, z, y, 0.4);
              const ring = Math.sin(Math.hypot(x - x0 - 0.02, z - z0 + 0.015) * 230);
              c = mixRgb(c, mixRgb(WORN, WOOD_DEEP, 0.3 * smooth(0.2, 0.9, ring)), top);
              const a = (turn * Math.PI) / 180;
              const off = Math.abs((x - x0) * Math.sin(a) + (z - z0) * Math.cos(a));
              return mixRgb(c, WOOD_DEEP, (1 - smooth(0.007, 0.016, off)) * smooth(PH - 0.05, PH - 0.02, y));
            }),
        );
      }
    k.body('posts', sdf.union(...posts), {
      color: '#776652',
      roughness: 0.87,
      detail: 0.008,
      maxTriangles: 800,
      bump: (x, y, z) => 0.003 * noise.fbm(x * 36, y * 7, z * 36, 2),
    });

    // field stones in the furrows and along the headlands
    const stoneAt: [number, number, number][] = [
      [-1.9, -1.38, 0.07],
      [-1.78, -1.43, 0.045],
      [1.91, 1.37, 0.065],
      [1.9, -0.62, 0.05],
      [-1.91, 0.59, 0.055],
      [0.72, 1.41, 0.05],
      [-0.55, -1.42, 0.055],
      [1.12, -0.2, 0.04],
      [-0.93, 0.21, 0.042],
      [0.12, 0.99, 0.036],
    ];
    const stones = sdf.union(
      ...stoneAt.map(([x, z, r], i) =>
        sdf
          .box([r * 1.5, r, r * 1.2], r * 0.3)
          .rotate((noise.random(i, 1, 4) - 0.5) * 30, noise.random(i, 2, 4) * 180, (noise.random(i, 3, 4) - 0.5) * 30)
          .at(x, SOIL_TOP + r * 0.22, z),
      ),
    );
    k.body(
      'stones',
      stones.paintFn((x, y, z) => mixRgb(STONE_DEEP, STONE, smooth(SOIL_TOP, SOIL_TOP + 0.045, y) + 0.3 * noise.noise3(x * 30, y * 30, z * 30))),
      { color: '#867d6f', roughness: 0.92, detail: 0.008, maxTriangles: 320, textureDensity: 0.7 },
    );

    // seedlings: the same 63 places as the source rows
    const plants = [];
    const span = 3.3;
    for (let i = 0; i < RIDGES; i++) {
      for (let c = 0; c < COLS; c++) {
        const x = -span / 2 + (c / (COLS - 1)) * span + (noise.random(c, i, 1) - 0.5) * 0.06;
        const z = ridgeZ(i) + (noise.random(c, i, 2) - 0.5) * 0.03;
        const base = SOIL_TOP + 0.038;
        const n = 4 + ((c + i) % 2);
        const size = 0.9 + 0.12 * noise.random(c, i, 9);
        const leaves = [];
        for (let l = 0; l < n; l++) {
          const a = (l / n) * 360 + noise.random(c, i, 3 + l) * 40;
          const lift = 26 + 16 * noise.random(c, i, 11 + l);
          const rad = (lift * Math.PI) / 180;
          leaves.push(
            sdf
              .ellipsoid([0.088 * size, 0.02, 0.042 * size])
              .rotateZ(lift)
              .at(0.075 * size * Math.cos(rad), 0.02 + 0.075 * size * Math.sin(rad), 0)
              .rotateY(a),
          );
        }
        const heart = sdf.ellipsoid([0.032, 0.062, 0.032]).at(0, 0.04, 0);
        plants.push(sdf.union(...leaves, heart).at(x, base, z));
      }
    }
    const crops = sdf.union(...plants).paintFn((x, y, z) => {
      const h = clamp01((y - SOIL_TOP - 0.04) / 0.11);
      const n = noise.noise3(x * 3, 0.5, z * 3);
      let c = mixRgb(LEAF_DEEP, LEAF, smooth(0.0, 0.5, h));
      c = mixRgb(c, LEAF_TIP, 0.9 * smooth(0.45, 0.95, h));
      return mixRgb(c, LEAF_DEEP, 0.25 * smooth(0.1, 0.6, n));
    });
    k.body('crops', crops, {
      color: '#66853a',
      roughness: 0.78,
      detail: 0.01,
      maxTriangles: 7600,
      bump: (x, y, z) => 0.0015 * noise.fbm(x * 50, y * 50, z * 50, 2),
    });
  },
});
