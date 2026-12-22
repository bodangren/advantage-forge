import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands chandelier, from mockups/game-set/chandelier.jpg.
 *
 * Role: the hanging candle ring of the hall; the overhead warm anchor. It reads at 128 px as six
 *   tall bone candles with pale flames above a thin dark hoop.
 * Footprint: the Chibi Quest source's. The band centre is the origin (y = 0), the six candles sit
 *   at radius 0.27 (0, 60, ... 300), the pans reach x +-0.306, the six empty scrolls between the
 *   arms reach z +-0.291, the drop finial ends at y -0.082 and the hang ball tops at y 0.534.
 * One idea: tall slender candles carried by hooked scroll arms around a light forged hoop.
 * Shape language: round and forged — thin flat band, S hooks with curled tips, turned baluster
 *   with a saucer collar, a drop finial, and a ball, link and ring above.
 * Palette: charcoal and dark slate iron with worn edges and a little rust, bone candles with
 *   per-candle tone, cream flame cores inside a thin amber glow.
 * Rig/animation: none (a static hanging prop).
 */

const IRON_DARK = '#343333';
const IRON = '#4b4e52';
const IRON_WORN = '#67665f';
const RUST = '#63453a';
const GRIME = '#322c26';
const BONE = '#c2b596';
const LINEN = '#ab9b80';
const FLAME_CORE = '#fffbea';
const FLAME_MID = '#f7b44c';
const FLAME_TIP = '#e0782a';

const R_CANDLE = 0.27;
const CUP_Y = 0.056;
const CANDLE_BOT = 0.08;
const CANDLE_TOP = 0.183;
const ANGLES = [0, 60, 120, 180, 240, 300];
const BETWEEN = [30, 90, 150, 210, 270, 330];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const at = (deg: number, r: number, y: number): [number, number, number] => {
  const a = (deg * Math.PI) / 180;
  return [r * Math.cos(a), y, r * Math.sin(a)];
};

type Knot = readonly [number, number, number, number];

// Catmull-Rom through the knots, so the forged curves stay round after triangle reduction.
const curve = (knots: readonly Knot[], steps = 3): Knot[] => {
  const get = (i: number) => knots[Math.max(0, Math.min(knots.length - 1, i))] as Knot;
  const out: Knot[] = [];
  for (let i = 0; i < knots.length - 1; i++) {
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const mix = (n: 0 | 1 | 2 | 3) => {
        const [a, b, c, d] = [get(i - 1)[n], get(i)[n], get(i + 1)[n], get(i + 2)[n]];
        return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      };
      out.push([mix(0), mix(1), mix(2), mix(3)]);
    }
  }
  out.push(get(knots.length - 1));
  return out;
};

export default defineAsset({
  name: 'chandelier',
  description:
    'Riven Lands hanging chandelier: a thin forged iron hoop on a turned iron column, six hooked scroll arms carrying tall bone candles, and a ball, link and ring above.',
  detail: 0.006,
  reference: 'packs/riven-lands/mockups/game-set/chandelier.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ iron hoop
    const bandProfile = profile.polygon([
      [0.188, -0.017],
      [0.2, -0.017],
      [0.203, -0.014],
      [0.203, 0.014],
      [0.2, 0.017],
      [0.188, 0.017],
      [0.186, 0.014],
      [0.186, -0.014],
    ]);
    const band = sdf.revolve(bandProfile);

    const spokeAt = (deg: number) => sdf.capsule(at(deg, 0.02, 0.002), at(deg, 0.19, 0.002), 0.0058);

    // ------------------------------------------------------------------ hooked arms
    // The arm leaves the hoop, swings down and out, and hooks up into the pan.
    const armPoints: readonly (readonly [number, number, number, number])[] = [
      [0.199, 0.0, 0, 0.0072],
      [0.214, -0.026, 0, 0.0072],
      [0.24, -0.038, 0, 0.0072],
      [0.27, -0.028, 0, 0.007],
      [0.29, -0.004, 0, 0.0068],
      [0.291, 0.024, 0, 0.0065],
      [0.278, 0.044, 0, 0.0065],
      [0.27, 0.058, 0, 0.0068],
    ];
    const armCurlPoints: readonly (readonly [number, number, number, number])[] = [
      [0.291, 0.016, 0, 0.0062],
      [0.272, 0.033, 0, 0.0058],
      [0.251, 0.027, 0, 0.0055],
      [0.249, 0.009, 0, 0.0055],
      [0.263, 0.006, 0, 0.0062],
    ];
    const armAt = (deg: number) =>
      sdf.union(sdf.chain(curve(armPoints), 0.003), sdf.chain(curve(armCurlPoints), 0.003)).rotateY(-deg);

    // Empty scroll hooks between the arms. They carry the source's depth at 90 and 270 degrees.
    const scrollPoints: readonly (readonly [number, number, number, number])[] = [
      [0.199, -0.002, 0, 0.0068],
      [0.217, -0.026, 0, 0.0068],
      [0.245, -0.032, 0, 0.0065],
      [0.272, -0.017, 0, 0.0065],
      [0.2842, 0.012, 0, 0.0062],
      [0.275, 0.037, 0, 0.0058],
      [0.254, 0.043, 0, 0.0058],
      [0.243, 0.029, 0, 0.0055],
      [0.255, 0.02, 0, 0.0062],
    ];
    const scrollAt = (deg: number) => sdf.chain(curve(scrollPoints), 0.003).rotateY(-deg);

    // ------------------------------------------------------------------ candle pans
    const cupProfile = profile.polygon([
      [0, -0.004],
      [0.012, -0.002],
      [0.018, 0.004],
      [0.034, 0.006],
      [0.036, 0.009],
      [0.036, 0.013],
      [0.022, 0.014],
      [0.019, 0.018],
      [0.0195, 0.032],
      [0.0165, 0.034],
      [0.013, 0.028],
      [0, 0.028],
    ]);
    const cupAt = (deg: number) => sdf.revolve(cupProfile).at(...at(deg, R_CANDLE, CUP_Y));

    // ------------------------------------------------------------------ ball, link, ring
    const ball = sdf.sphere(0.021).at(0, 0.513, 0);
    const eye = sdf.torus(0.01, 0.0055).rotateX(90).at(0, 0.486, 0);
    const link = sdf.chain(
      [
        [0.002, 0.48, 0, 0.0058],
        [0.014, 0.462, 0, 0.0058],
        [0.011, 0.425, 0, 0.0058],
        [0.003, 0.402, 0, 0.0058],
        [-0.009, 0.411, 0, 0.0058],
        [-0.012, 0.455, 0, 0.0058],
        [0.002, 0.48, 0, 0.0058],
      ],
      0.004,
    );
    const ring = sdf.torus(0.03, 0.0075).rotateX(90).at(0, 0.372, 0);

    const ironPaint = (x: number, y: number, z: number) => {
      const broad = noise.fbm(x * 6 + 2, y * 5, z * 6 - 1, 3);
      const mid = noise.fbm(x * 24, y * 20 + 4, z * 24, 2);
      let c = rgb(IRON_DARK);
      c = mixRgb(c, rgb(IRON), 0.45 * smooth(-0.15, 0.55, broad));
      c = mixRgb(c, rgb(IRON_WORN), 0.35 * smooth(0.35, 0.8, mid));
      c = mixRgb(c, rgb(GRIME), 0.35 * smooth(0.25, 0.75, -broad));
      c = mixRgb(c, rgb(RUST), 0.35 * smooth(0.5, 0.85, mid) * smooth(0.1, 0.55, broad));
      return c;
    };

    const hooks = sdf.union(...ANGLES.map(armAt), ...BETWEEN.map(scrollAt)).paintFn(ironPaint);
    k.body('hooks', hooks, {
      color: IRON,
      roughness: 0.5,
      metalness: 0.7,
      detail: 0.0035,
      textureDensity: 1.4,
      paintWeight: 1,
      maxTriangles: 3450,
      bump: (x, y, z) => 0.0006 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });

    const frame = sdf
      .union(band, ...ANGLES.map(spokeAt), ...ANGLES.map(cupAt), ball, eye, link, ring)
      .paintFn(ironPaint);
    k.body('iron', frame, {
      color: IRON,
      roughness: 0.5,
      metalness: 0.7,
      detail: 0.0035,
      textureDensity: 1.6,
      paintWeight: 1,
      maxTriangles: 1790,
      bump: (x, y, z) => 0.0006 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });

    // ------------------------------------------------------------------ turned column
    const columnProfile = profile.polygon([
      [0, 0.345],
      [0.012, 0.344],
      [0.014, 0.338],
      [0.01, 0.33],
      [0.012, 0.32],
      [0.018, 0.306],
      [0.018, 0.288],
      [0.012, 0.272],
      [0.012, 0.262],
      [0.019, 0.253],
      [0.019, 0.242],
      [0.012, 0.233],
      [0.012, 0.225],
      [0.033, 0.215],
      [0.033, 0.209],
      [0.016, 0.201],
      [0.011, 0.19],
      [0.011, 0.085],
      [0.018, 0.074],
      [0.014, 0.062],
      [0.022, 0.052],
      [0.029, 0.036],
      [0.029, 0.022],
      [0.022, 0.006],
      [0.025, -0.002],
      [0.018, -0.012],
      [0.012, -0.022],
      [0.019, -0.033],
      [0.012, -0.04],
      [0.033, -0.048],
      [0.033, -0.053],
      [0.015, -0.058],
      [0.01, -0.063],
      [0.017, -0.071],
      [0.009, -0.078],
      [0, -0.082],
    ]);

    k.body('column', sdf.revolve(columnProfile).paintFn(ironPaint), {
      color: IRON,
      roughness: 0.5,
      metalness: 0.7,
      detail: 0.004,
      textureDensity: 1.6,
      paintWeight: 1,
      maxTriangles: 640,
      bump: (x, y, z) => 0.0006 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });

    // ------------------------------------------------------------------ candles
    // Six tall bone candles: each one takes its own tone, wax streaks, and a base stain.
    const candleTone = [0.05, 0.4, 0.2, 0.55, 0.3, 0.48];
    const candles = ANGLES.map((deg) =>
      sdf.cylinder(0.0142, CANDLE_TOP - CANDLE_BOT, 0.003).at(...at(deg, R_CANDLE, (CANDLE_BOT + CANDLE_TOP) / 2)),
    );
    const candlePaint = (x: number, y: number, z: number) => {
      const idx = Math.round((((Math.atan2(z, x) * 180) / Math.PI + 360) % 360) / 60) % 6;
      const streak = noise.fbm(x * 45, y * 12, z * 45, 2);
      let c = mixRgb(rgb(BONE), rgb(LINEN), candleTone[idx] ?? 0.2);
      c = mixRgb(c, rgb(LINEN), 0.5 * smooth(0.3, 0.8, -streak));
      c = mixRgb(c, rgb(GRIME), 0.3 * smooth(0.1, 0.078, y));
      return c;
    };
    k.body('candles', sdf.union(...candles).paintFn(candlePaint), {
      color: BONE,
      roughness: 0.62,
      detail: 0.004,
      textureDensity: 2,
      paintWeight: 1,
      maxTriangles: 330,
    });

    // ------------------------------------------------------------------ flames
    // A pointed pale core inside a thin see-through amber glow.
    const glowProfile = profile.polygon(
      [
        [0, 0],
        [0.0075, 0.002],
        [0.012, 0.011],
        [0.0108, 0.022],
        [0.0062, 0.033],
        [0.0022, 0.043],
        [0, 0.05],
      ],
      { smooth: true, samples: 3 },
    );
    const coreProfile = profile.polygon(
      [
        [0, 0.002],
        [0.0058, 0.005],
        [0.0076, 0.013],
        [0.0056, 0.023],
        [0.0022, 0.033],
        [0, 0.039],
      ],
      { smooth: true, samples: 3 },
    );
    const flameAt = (p: typeof glowProfile) =>
      sdf.union(...ANGLES.map((deg) => sdf.revolve(p).at(...at(deg, R_CANDLE, CANDLE_TOP + 0.001))));
    const glowPaint = (_x: number, y: number, _z: number) =>
      mixRgb(rgb(FLAME_MID), rgb(FLAME_TIP), smooth(0.35, 1, clamp01((y - CANDLE_TOP) / 0.05)));
    k.body('flames', flameAt(glowProfile).paintFn(glowPaint), {
      color: FLAME_MID,
      roughness: 0.4,
      opacity: 0.42,
      emissive: FLAME_MID,
      emissiveIntensity: 0.9,
      detail: 0.0028,
      textureDensity: 2,
      maxTriangles: 384,
    });
    k.body('flame-cores', flameAt(coreProfile), {
      color: FLAME_CORE,
      roughness: 0.4,
      emissive: FLAME_CORE,
      emissiveIntensity: 1.6,
      detail: 0.0024,
      textureDensity: 2,
      maxTriangles: 288,
    });
  },
});
