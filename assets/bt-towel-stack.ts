import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../src/index.js';
import type { Rgb } from '../src/index.js';

/**
 * Design note — stack of three folded bath towels (blender-trial arm A, from the brief).
 *
 * Bottom: cream slab 0.30 x 0.24 with two rolled folds at the front edge. Middle: teal
 * slab, narrower, turned 8 degrees, seated flat on the bottom towel. Top: small terracotta
 * towel turned the other way, one folded corner hanging over the stack edge, stitch band
 * across the top, soft press dent in the middle.
 */

const CREAM = rgb('#efe6d2');
const CREAM_SHADE = rgb('#d8ccb2');
const TEAL = rgb('#4f8f8a');
const TEAL_SHADE = rgb('#3d6f6b');
const TERRA = rgb('#b5654a');
const TERRA_SHADE = rgb('#8e4a36');
const STITCH = rgb('#f3ead8');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Soft cloth undulation, at most 3 mm per the brief. */
const wrinkle = (x: number, y: number, z: number): number =>
  0.003 * noise.fbm(x * 9 + 3.1, y * 5, z * 9, 2);

/** Fine weave kept in the normal map only. */
const weave = (x: number, y: number, z: number): number =>
  0.0008 * noise.fbm(x * 110, y * 110, z * 110, 2);

/** Cloth shading: speckle, one soft crease field, darker toward the slab base. */
const clothShade = (base: Rgb, shade: Rgb, yLo: number, yHi: number) =>
  (x: number, y: number, z: number): Rgb => {
    const grain = 0.5 + 0.5 * noise.fbm(x * 70, y * 70, z * 70, 2);
    let c = mixRgb(base, shade, 0.18 * (1 - grain));
    const crease = 0.5 + 0.5 * noise.fbm(x * 6 + 11, y * 4, z * 6, 2);
    c = mixRgb(c, shade, 0.2 * (1 - crease));
    const t = clamp01((y - yLo) / Math.max(1e-6, yHi - yLo));
    return mixRgb(c, shade, 0.42 * (1 - t) * (1 - t));
  };

const MID_ROT = 8;
const TOP_ROT = -11;

export default defineAsset({
  name: 'bt-towel-stack',
  description:
    'Trial stack of three folded bath towels: cream slab with two rolled front folds, teal middle towel turned 8 degrees, terracotta top towel with a folded corner over the edge.',
  detail: 0.011,
  reference: 'docs/bathhouse-mockups/towel-stack-mock.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------ bottom towel
    const foldBig = sdf.cylinder(0.017, 0.27, 0.006).rotateZ(90).at(0, 0.026, 0.1);
    const foldSmall = sdf.cylinder(0.013, 0.25, 0.005).rotateZ(90).at(0, 0.062, 0.098);
    const bottom = sdf
      .union(sdf.box([0.3, 0.08, 0.22], 0.02), foldBig, foldSmall)
      .displace(0.003, wrinkle)
      .at(0, 0.04, -0.01)
      .paintFn(clothShade(CREAM, CREAM_SHADE, 0, 0.08));
    k.body('towel-bottom', bottom, {
      color: '#efe6d2',
      roughness: 0.9,
      metalness: 0,
      detail: 0.011,
      paintWeight: 2,
      maxError: 0.003,
      maxTriangles: 2600,
      bump: weave,
    });

    // ------------------------------------------------------------ middle towel
    const midY = 0.084 + 0.036;
    const midFold = sdf.cylinder(0.016, 0.24, 0.005).rotateZ(90).at(0, -0.012, 0.086);
    const middle = sdf
      .union(sdf.box([0.27, 0.072, 0.185], 0.018), midFold)
      .displace(0.003, wrinkle)
      .rotateY(MID_ROT)
      .at(0.004, midY, -0.01)
      .paintFn(clothShade(TEAL, TEAL_SHADE, 0.08, 0.152));
    const seamAt = (lx: number) =>
      sdf.box([0.006, 0.1, 0.4], 0).at(lx, 0, 0).rotateY(MID_ROT).at(0.004, midY, -0.01);
    k.body(
      'towel-middle',
      middle.paintWhere(seamAt(-0.07), TEAL_SHADE, 0.002).paintWhere(seamAt(0.07), TEAL_SHADE, 0.002),
      {
        color: '#4f8f8a',
        roughness: 0.9,
        metalness: 0,
        detail: 0.011,
        paintWeight: 2,
        maxError: 0.003,
        maxTriangles: 2000,
        bump: weave,
      },
    );

    // --------------------------------------------------------------- top towel
    const topY = 0.152 + 0.031;
    // Folded corner: a flat flap on the top surface plus a short tab hugging the face.
    const flapOnTop = sdf.box([0.06, 0.01, 0.065], 0.004).at(0.075, 0.033, 0.05);
    const flapHang = sdf
      .extrude(
        profile.polygon(
          [
            [-0.016, 0.033],
            [0.016, 0.033],
            [0.012, -0.005],
            [-0.012, -0.005],
          ],
          { smooth: false },
        ),
        0.012,
        0.004,
      )
      .at(0.078, 0, 0.07);
    const top = sdf
      .union(sdf.box([0.212, 0.062, 0.148], 0.016), sdf.smoothUnion(0.006, flapOnTop, flapHang))
      .displace(0.003, wrinkle)
      .rotateY(TOP_ROT)
      .at(-0.006, topY, -0.002);
    const dent = sdf.sphere(0.15).at(-0.006, topY + 0.175, -0.002);
    const band = sdf
      .box([0.022, 0.12, 0.15], 0)
      .at(0.055, 0, 0)
      .rotateY(TOP_ROT)
      .at(-0.006, topY, -0.002);
    const topPaint = (x: number, y: number, z: number): Rgb => {
      const c = clothShade(TERRA, TERRA_SHADE, 0.152, 0.214)(x, y, z);
      const press = clamp01((0.075 - Math.hypot(x + 0.006, z + 0.002)) / 0.05);
      return mixRgb(c, TERRA_SHADE, 0.22 * press);
    };
    k.body(
      'towel-top',
      top.subtract(dent).paintFn(topPaint).paintWhere(band, STITCH, 0.005),
      {
        color: '#b5654a',
        roughness: 0.9,
        metalness: 0,
        detail: 0.011,
        paintWeight: 2,
        maxError: 0.003,
        maxTriangles: 1800,
        bump: weave,
      },
    );
  },
});
