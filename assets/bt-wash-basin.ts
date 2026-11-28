import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../src/index.js';
import type { Rgb } from '../src/index.js';

/**
 * Design note — wide shallow staved wash basin (blender-trial arm A, from the brief).
 *
 * 10 staves in a shallow taper, a flat rim ring with no proud knobs, 2 iron hoops hugging
 * the body, a distinct foot ring, still water 3 cm below the rim, and a chunky dipper
 * resting across the rim on the +Z side. 0.42 across, 0.17 tall.
 */

const HONEY = rgb('#b5814a');
const WALNUT = rgb('#6b4226');
const PALE = rgb('#c9a06a');
const IRON = rgb('#4a4f55');
const IRON_DK = rgb('#363a3f');
const WATER = rgb('#3fa8c8');
const WATER_HI = rgb('#7fd6e8');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** 10-fold stave rhythm around Y. Range roughly [-1, 1]. */
const staveWave = (x: number, z: number): number => Math.cos(10 * Math.atan2(z, x));

/** Stave relief: 2 mm swell per stave, plus a whisper of grain. */
const staveRelief = (x: number, y: number, z: number): number =>
  0.002 * staveWave(x, z) + 0.0006 * noise.fbm(x * 40, y * 12, z * 40, 2);

/** Wood: honey base, walnut seams between staves, grain streaks. */
const woodPaint = (x: number, y: number, z: number): Rgb => {
  const grain = 0.5 + 0.5 * noise.fbm(x * 22, y * 60, z * 22, 2);
  let c = mixRgb(HONEY, rgb('#9a6a3e'), 0.35 * grain);
  const seam = clamp01((-staveWave(x, z) - 0.35) / 0.65);
  c = mixRgb(c, WALNUT, 0.75 * seam * seam);
  return c;
};

/** Pale cut wood of the rim, with faint sawn arcs. */
const rimPaint = (x: number, y: number, z: number): Rgb => {
  const arcs = 0.5 + 0.5 * noise.fbm(Math.hypot(x, z) * 90, 1.7, 8.4, 2);
  return mixRgb(PALE, rgb('#b78d58'), 0.3 * arcs);
};

export default defineAsset({
  name: 'bt-wash-basin',
  description:
    'Trial staved wash basin: shallow tapered bowl, flat rim ring, 2 iron hoops, foot ring, still water, and a dipper across the rim.',
  detail: 0.006,
  reference: 'docs/bathhouse-mockups/wash-basin-mock.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ staves
    const outer = sdf.revolve(
      profile.polygon(
        [
          [0.001, 0.03],
          [0.105, 0.03],
          [0.13, 0.053],
          [0.174, 0.097],
          [0.2, 0.123],
        ],
        { smooth: true },
      ),
    );
    const inner = sdf.revolve(
      profile.polygon(
        [
          [0.001, 0.05],
          [0.088, 0.05],
          [0.138, 0.078],
          [0.172, 0.128],
        ],
        { smooth: true },
      ),
    );
    const bowl = outer
      .subtract(inner)
      .displace(0.0026, staveRelief)
      .paintFn(woodPaint);
    k.body('basin-bowl', bowl, {
      color: '#b5814a',
      roughness: 0.82,
      metalness: 0,
      detail: 0.006,
      paintWeight: 2,
      maxError: 0.002,
      maxTriangles: 2600,
      bump: (x, y, z) => 0.0009 * noise.fbm(x * 55, y * 20, z * 55, 3),
    });

    // ---------------------------------------------------------------- rim ring
    // Flat and smooth on top: the stave tops stay hidden under the ring.
    const rim = sdf
      .torus(0.19, 0.02)
      .at(0, 0.143, 0)
      .paintFn(rimPaint);
    k.body('basin-rim', rim, {
      color: '#c9a06a',
      roughness: 0.82,
      metalness: 0,
      detail: 0.005,
      textureDensity: 2,
      maxError: 0.002,
      maxTriangles: 1400,
    });

    // -------------------------------------------------------------- iron hoops
    const hoopLo = sdf.torus(0.131, 0.0085).at(0, 0.053, 0);
    const hoopHi = sdf.torus(0.1765, 0.0085).at(0, 0.097, 0);
    k.body('basin-hoop-low', hoopLo.paintFn(() => IRON), {
      color: '#4a4f55',
      roughness: 0.5,
      metalness: 0.7,
      detail: 0.004,
      maxTriangles: 900,
    });
    k.body('basin-hoop-high', hoopHi.paintFn(() => IRON_DK), {
      color: '#363a3f',
      roughness: 0.5,
      metalness: 0.7,
      detail: 0.004,
      maxTriangles: 900,
    });

    // --------------------------------------------------------------- foot ring
    const foot = sdf.torus(0.105, 0.018).at(0, 0.018, 0);
    k.body('basin-foot', foot.paintFn(() => WALNUT), {
      color: '#6b4226',
      roughness: 0.82,
      metalness: 0,
      detail: 0.004,
      maxTriangles: 700,
    });

    // ------------------------------------------------------------------- water
    const water = sdf.cylinder(0.16, 0.008, 0.001).at(0, 0.123, 0);
    k.body(
      'basin-water',
      water.paintFn((x, y, z) => {
        const hi = 0.5 + 0.5 * noise.fbm(x * 30 + 5, 0.5, z * 30, 2);
        return mixRgb(WATER, WATER_HI, 0.3 * hi);
      }),
      {
        color: '#3fa8c8',
        roughness: 0.1,
        metalness: 0,
        detail: 0.004,
        maxTriangles: 500,
      },
    );

    // ------------------------------------------------------------------ dipper
    const cupOuter = sdf.sphere(0.036).scale([1, 0.75, 1]);
    const cupInner = sdf.sphere(0.028).scale([1, 0.75, 1]).at(0, 0.011, 0);
    const cup = cupOuter
      .subtract(cupInner)
      .rotateX(12)
      .at(0.055, 0.162, 0.095)
      .paintFn(woodPaint);
    k.body('dipper-cup', cup, {
      color: '#b5814a',
      roughness: 0.82,
      metalness: 0,
      detail: 0.004,
      maxTriangles: 600,
    });
    const handle = sdf
      .capsule([0.055, 0.162, 0.097], [0.062, 0.172, 0.225], 0.013)
      .paintFn(woodPaint);
    k.body('dipper-handle', handle, {
      color: '#b5814a',
      roughness: 0.82,
      metalness: 0,
      detail: 0.004,
      maxTriangles: 600,
    });
    const knob = sdf.sphere(0.017).at(0.062, 0.172, 0.225);
    k.body('dipper-knob', knob.paintFn(() => rgb('#8a5a35')), {
      color: '#8a5a35',
      roughness: 0.82,
      metalness: 0,
      detail: 0.004,
      maxTriangles: 400,
    });
  },
});
