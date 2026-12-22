import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands chandelier, from mockups/game-set/chandelier.jpg.
 *
 * Role: the hanging candle ring of the hall; the overhead warm anchor. It reads at 128 px as a
 *   dark flat hoop with six warm dots above it.
 * Footprint: the Chibi Quest source's. The band centre is the origin (y = 0), the radius is
 *   0.306 m, the drop finial ends at y -0.081, the hang ball tops at y 0.530, and the six
 *   candles sit at radius 0.27 (0, 60, ... 300) with their tops at y 0.124.
 * One idea: a heavy chipped iron band carried on a turned dark-timber column, with six S-scroll
 *   arms that dive under the band and rise outside it to the candles.
 * Shape language: round and forged — flat band, scroll arms, turned baluster with a saucer
 *   collar, a diamond drop finial, and a ball, link and ring above.
 * Palette: charcoal and dark slate iron with worn iron edges and rust, dark timber column,
 *   bone candles with per-candle tone, muted amber flames.
 * Surface: broad mottling and rust stains on the iron, grain and dark stains on the timber,
 *   chipped band edges, dents in the band face, and chipped cup lips.
 * Rig/animation: none (a static hanging prop).
 */

const IRON_DARK = '#262626';
const IRON = '#3c4248';
const IRON_WORN = '#5a5a5c';
const RUST = '#7a4a34';
const GRIME = '#4a3b2c';
const TIMBER = '#4e3826';
const TIMBER_LIGHT = '#7a5a3a';
const BONE = '#b5a98a';
const LINEN = '#a89a80';
const FLAME_CORE = '#ffe0a8';
const FLAME_MID = '#f0a63f';
const FLAME_TIP = '#d97a30';

const R_CANDLE = 0.27;
const CUP_Y = 0.03;
const CANDLE_BOT = 0.064;
const CANDLE_TOP = 0.124;
const ANGLES = [0, 60, 120, 180, 240, 300];
const BAND_OUT = 0.198;
const BAND_IN = 0.165;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const at = (deg: number, r: number, y: number): [number, number, number] => {
  const a = (deg * Math.PI) / 180;
  return [r * Math.cos(a), y, r * Math.sin(a)];
};

export default defineAsset({
  name: 'chandelier',
  description:
    'Riven Lands hanging chandelier: a chipped flat iron band on a turned dark-timber column, six scroll arms carrying bone candles, and a ball, link and ring above.',
  detail: 0.006,
  reference: 'packs/riven-lands/mockups/game-set/chandelier.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ iron band
    // A flat forged band: crisp 2 to 4 mm edge chamfers, chipped top and bottom rims, dents in
    // the outer face, and broad mottling with rust stains.
    const bandProfile = profile.polygon(
      [
        [BAND_IN, -0.025],
        [0.19, -0.025],
        [0.196, -0.023],
        [0.198, -0.019],
        [0.198, 0.019],
        [0.196, 0.023],
        [0.19, 0.025],
        [BAND_IN, 0.025],
        [0.162, 0.021],
        [0.161, 0],
        [0.162, -0.021],
      ],
      { smooth: true, samples: 4 },
    );
    const bandChips: ReturnType<typeof sdf.sphere>[] = [];
    for (let i = 0; i < 9; i++) bandChips.push(sdf.sphere(0.011).at(...at(18 + i * 40, 0.197, 0.024)));
    for (let i = 0; i < 7; i++) bandChips.push(sdf.sphere(0.009).at(...at(44 + i * 51, 0.197, -0.024)));
    const bandDents: ReturnType<typeof sdf.sphere>[] = [];
    for (let i = 0; i < 6; i++) bandDents.push(sdf.sphere(0.023).at(...at(31 + i * 59, 0.207, 0.004 * ((i % 3) - 1))));
    const band = sdf.revolve(bandProfile).subtract(...bandChips, ...bandDents);

    // ------------------------------------------------------------------ scroll arms
    // The arm leaves the boss, dives under the band, clips the band's outer face, and rises
    // outside it to the cup. The clip joins the arm to the band, so the ring hangs on the arms.
    const armPoints: readonly (readonly [number, number, number, number])[] = [
      [0.03, 0.01, 0, 0.011],
      [0.07, -0.014, 0, 0.0105],
      [0.115, -0.036, 0, 0.01],
      [0.155, -0.048, 0, 0.0095],
      [0.19, -0.034, 0, 0.009],
      [0.203, -0.014, 0, 0.0085],
      [0.235, 0.002, 0, 0.008],
      [0.258, 0.016, 0, 0.0075],
      [0.27, 0.03, 0, 0.0075],
    ];
    const armAt = (deg: number) => sdf.chain(armPoints, 0.018).rotateY(-deg);

    // A scroll ornament stands in the band top at each arm station and curls inward.
    const curlPoints: readonly (readonly [number, number, number, number])[] = [
      [0.17, 0.02, 0, 0.008],
      [0.184, 0.042, 0, 0.0075],
      [0.184, 0.062, 0, 0.007],
      [0.173, 0.074, 0, 0.0065],
      [0.159, 0.072, 0, 0.006],
    ];
    const curlAt = (deg: number) => sdf.chain(curlPoints, 0.012).rotateY(-deg);

    // ------------------------------------------------------------------ candle cups
    // A crisp drip pan with a chipped lip and a solid socket the candle plants into. The pan
    // radius keeps the source's depth (z extent within 5 percent of the Chibi Quest source).
    const cupProfile = profile.polygon(
      [
        [0, 0],
        [0.026, 0.001],
        [0.037, 0.005],
        [0.045, 0.011],
        [0.045, 0.016],
        [0.033, 0.019],
        [0.025, 0.023],
        [0.023, 0.033],
        [0.026, 0.037],
        [0.026, 0.042],
        [0.019, 0.043],
        [0.015, 0.038],
        [0, 0.038],
      ],
      { smooth: true, samples: 3 },
    );
    const cupAt = (deg: number) => sdf.revolve(cupProfile).at(...at(deg, R_CANDLE, CUP_Y));
    const cupChips: ReturnType<typeof sdf.sphere>[] = [];
    for (const deg of ANGLES) {
      cupChips.push(sdf.sphere(0.008).at(...at(deg + 21, R_CANDLE + 0.045, CUP_Y + 0.043)));
      cupChips.push(sdf.sphere(0.007).at(...at(deg - 26, R_CANDLE + 0.045, CUP_Y + 0.042)));
    }

    // ------------------------------------------------------------------ ball, link, ring
    const ball = sdf.sphere(0.02).at(0, 0.514, 0);
    const eye = sdf.torus(0.01, 0.006).rotateX(90).at(0, 0.492, 0);
    const link = sdf.union(
      sdf.capsule([-0.013, 0.412, 0], [-0.013, 0.476, 0], 0.006),
      sdf.capsule([0.013, 0.412, 0], [0.013, 0.476, 0], 0.006),
      sdf.capsule([-0.013, 0.482, 0], [0.013, 0.482, 0], 0.006),
      sdf.capsule([-0.013, 0.406, 0], [0.013, 0.406, 0], 0.006),
    );
    const ring = sdf.torus(0.026, 0.008).rotateX(90).at(0, 0.37, 0);

    const ironPaint = (x: number, y: number, z: number) => {
      const broad = noise.fbm(x * 6 + 2, y * 5, z * 6 - 1, 3);
      const mid = noise.fbm(x * 24, y * 20 + 4, z * 24, 2);
      const rXZ = Math.hypot(x, z);
      let c = rgb(IRON_DARK);
      c = mixRgb(c, rgb(IRON), 0.55 * smooth(-0.15, 0.55, broad));
      if (rXZ > 0.24) {
        c = mixRgb(c, rgb(RUST), 0.22 + 0.2 * smooth(0.2, 0.7, mid));
      } else {
        c = mixRgb(c, rgb(IRON_WORN), 0.4 * smooth(0.3, 0.8, mid));
      }
      c = mixRgb(c, rgb(GRIME), 0.45 * smooth(0.25, 0.75, -broad));
      c = mixRgb(c, rgb(RUST), 0.5 * smooth(0.5, 0.85, mid) * smooth(0.1, 0.55, broad));
      return c;
    };

    const iron = sdf
      .union(band, ...ANGLES.map(armAt), ...ANGLES.map(curlAt), ...ANGLES.map(cupAt), ball, eye, link, ring)
      .subtract(...cupChips)
      .paintFn(ironPaint);

    k.body('iron', iron, {
      color: IRON,
      roughness: 0.52,
      metalness: 0.72,
      detail: 0.005,
      textureDensity: 1.6,
      paintWeight: 2,
      maxTriangles: 3800,
      bump: (x, y, z) => 0.0007 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });

    // ------------------------------------------------------------------ turned column
    // Ball knob, vase baluster, ball, saucer collar, long neck, boss, then below the band a
    // ribbed collar, a wafer disc and a diamond drop finial.
    const columnProfile = profile.polygon(
      [
        [0, 0.341],
        [0.01, 0.34],
        [0.013, 0.336],
        [0.013, 0.331],
        [0.009, 0.327],
        [0.008, 0.321],
        [0.008, 0.316],
        [0.012, 0.311],
        [0.016, 0.304],
        [0.0175, 0.296],
        [0.0175, 0.288],
        [0.015, 0.28],
        [0.011, 0.272],
        [0.01, 0.265],
        [0.01, 0.258],
        [0.014, 0.253],
        [0.018, 0.247],
        [0.018, 0.24],
        [0.014, 0.235],
        [0.01, 0.231],
        [0.009, 0.226],
        [0.011, 0.221],
        [0.026, 0.216],
        [0.037, 0.209],
        [0.037, 0.204],
        [0.027, 0.2],
        [0.013, 0.197],
        [0.01, 0.192],
        [0.008, 0.186],
        [0.007, 0.13],
        [0.008, 0.08],
        [0.011, 0.066],
        [0.02, 0.058],
        [0.02, 0.049],
        [0.013, 0.043],
        [0.011, 0.036],
        [0.02, 0.028],
        [0.031, 0.018],
        [0.034, 0.006],
        [0.031, -0.006],
        [0.018, -0.014],
        [0.011, -0.021],
        [0.01, -0.03],
        [0.012, -0.037],
        [0.019, -0.044],
        [0.019, -0.051],
        [0.011, -0.055],
        [0.024, -0.058],
        [0.034, -0.062],
        [0.034, -0.066],
        [0.02, -0.069],
        [0.013, -0.071],
        [0.017, -0.074],
        [0.013, -0.078],
        [0.005, -0.08],
        [0, -0.081],
      ],
      { smooth: true, samples: 4 },
    );
    const saucerChips = [0, 1, 2, 3].map((i) => sdf.sphere(0.009).at(...at(24 + i * 91, 0.037, 0.207)));
    const dropChips = [0, 1, 2].map((i) => sdf.sphere(0.008).at(...at(60 + i * 120, 0.034, -0.065)));
    // The closed Catmull-Rom profile overshoots past both axis ends; the clip box restores the
    // source's height (top y 0.344, tip y -0.084).
    const column = sdf
      .revolve(columnProfile)
      .subtract(...saucerChips, ...dropChips)
      .intersect(sdf.box([0.12, 0.428, 0.12]).at(0, 0.13, 0));

    const columnPaint = (x: number, y: number, z: number) => {
      const grain = noise.fbm(x * 30, y * 3 + 5, z * 30, 3);
      const broad = noise.fbm(x * 5, y * 2.5, z * 5 + 3, 3);
      const split = smooth(0.46, 0.5, noise.fbm(x * 7 + 9, y * 0.7, z * 7, 2)) * smooth(0.34, 0.44, noise.fbm(x * 7 + 9, y * 0.7, z * 7, 2));
      let c = rgb(TIMBER);
      c = mixRgb(c, rgb(TIMBER_LIGHT), 0.4 * smooth(0.1, 0.65, grain));
      c = mixRgb(c, rgb(GRIME), 0.55 * smooth(0.25, 0.8, -grain));
      c = mixRgb(c, rgb(IRON_DARK), 0.45 * smooth(0.2, 0.7, -broad));
      c = mixRgb(c, rgb(IRON_DARK), 0.7 * split);
      return c;
    };

    k.body('column', column.paintFn(columnPaint), {
      color: TIMBER,
      roughness: 0.72,
      metalness: 0.05,
      detail: 0.005,
      textureDensity: 1.6,
      paintWeight: 2,
      maxTriangles: 1600,
      bump: (x, y, z) => 0.0006 * noise.fbm(x * 70, y * 14, z * 70, 2),
    });

    // ------------------------------------------------------------------ candles
    // Six bone candles: each one takes its own tone, grime streaks, and a dark base stain.
    const candleTone = [0.05, 0.4, 0.2, 0.55, 0.3, 0.48];
    const candles = ANGLES.map((deg) =>
      sdf.cylinder(0.015, CANDLE_TOP - CANDLE_BOT, 0.005).at(...at(deg, R_CANDLE, (CANDLE_BOT + CANDLE_TOP) / 2)),
    );
    const candlePaint = (x: number, y: number, z: number) => {
      const idx = Math.round((((Math.atan2(z, x) * 180) / Math.PI + 360) % 360) / 60) % 6;
      const streak = noise.fbm(x * 45, y * 12, z * 45, 2);
      let c = mixRgb(rgb(BONE), rgb(LINEN), candleTone[idx] ?? 0.2);
      c = mixRgb(c, rgb(GRIME), 0.4 * smooth(0.3, 0.8, -streak));
      c = mixRgb(c, rgb(GRIME), 0.55 * smooth(0.1, 0.066, y));
      return c;
    };
    k.body('candles', sdf.union(...candles).paintFn(candlePaint), {
      color: BONE,
      roughness: 0.62,
      detail: 0.005,
      textureDensity: 2,
      paintWeight: 2,
      maxTriangles: 700,
    });

    // ------------------------------------------------------------------ flames
    // A small thin teardrop over the wick: narrower than the candle, so the candle reads.
    const flameOne = sdf.smoothUnion(
      0.004,
      sdf.sphere(0.009).scale([1, 1.4, 1]).at(0, 0.008, 0),
      sdf.sphere(0.005).at(0, 0.019, 0),
    );
    const flames = ANGLES.map((deg) => flameOne.at(...at(deg, R_CANDLE, CANDLE_TOP + 0.001)));
    const flamePaint = (_x: number, y: number, _z: number) => {
      const t = clamp01((y - CANDLE_TOP) / 0.045);
      let c = mixRgb(rgb(FLAME_CORE), rgb(FLAME_MID), smooth(0, 0.4, t));
      c = mixRgb(c, rgb(FLAME_TIP), smooth(0.4, 1, t));
      return c;
    };
    k.body('flames', sdf.union(...flames).paintFn(flamePaint), {
      color: FLAME_MID,
      roughness: 0.4,
      emissive: FLAME_MID,
      emissiveIntensity: 1.1,
      detail: 0.004,
      textureDensity: 2,
      paintWeight: 2,
      maxTriangles: 600,
    });
  },
});
