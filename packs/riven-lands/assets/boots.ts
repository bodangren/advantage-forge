import { defineAsset, mixRgb, noise, rgb, sdf, type Sdf } from '../../../src/index.js';

/**
 * Design note — leather boots, ported from the Chibi Quest boots for Riven Lands.
 *
 * Role: feet armor of the Riven avatar and a pickup pair; display size = 1.25 x worn size.
 * One idea: tall travel boots — a fitted shaft to below the knee, a turned-down cuff, a long
 *   rounded foot on a thick dark sole, and one buckled strap over each ankle.
 * Fit: the foot covers the bare foot of the frozen body, turned out 20 degrees at x 0.168. The
 *   shaft follows the shin and takes in the trouser ends at y 0.32.
 * Frame: the left boot is written in worn character meters, moved to `X0`, scaled, and mirrored.
 */

const FIT = 1.25;
const ANKLE = [0.156, 0.08, 0] as const;
const FOOT_X = 0.168;
const TOE_OUT = 20;
const X0 = 0.115;

const LEATHER = rgb('#53392a');
const LIGHT = rgb('#76563b');
const DARK = rgb('#36251a');
const DEEP = rgb('#20160f');
const SOLE = rgb('#2a1e16');
const LACE = rgb('#a8916f');

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const show = (s: Sdf) => s.at(-ANKLE[0], 0, 0).scale(FIT).at(X0, 0, 0);
const pair = (s: Sdf) => show(s).mirror('x', 0);
const turned = (s: Sdf) => s.rotateY(TOE_OUT).at(FOOT_X, 0, 0);

function hide(x: number, y: number, z: number) {
  const patch = 0.5 + 0.5 * noise.fbm(x * 16 + 3, y * 16, z * 16, 3);
  const grain = 0.5 + 0.5 * noise.fbm(x * 90, y * 60, z * 90, 2);
  return mixRgb(mixRgb(LEATHER, LIGHT, 0.35 * patch), DARK, 0.35 * grain);
}

export default defineAsset({
  name: 'boots',
  description:
    'A pair of tall brown travel boots for Riven Lands with turned-down cuffs, dark thick soles, and a buckled strap over each ankle.',
  detail: 0.005,
  reference: 'docs/item-mockups/boots-mock.jpg',
  texture: { size: 1024 },
  equip: { slot: 'feet', fitScale: FIT, origin: [X0, ANKLE[1] * FIT, 0], hides: ['shoes'] },

  build(k) {
    const foot = turned(
      sdf.smoothUnion(
        0.018,
        sdf.ellipsoid([0.042, 0.047, 0.049]).at(0, 0.048, -0.012),
        sdf.ellipsoid([0.046, 0.033, 0.07]).at(0.002, 0.042, 0.046),
        sdf.ellipsoid([0.048, 0.03, 0.051]).at(0.003, 0.034, 0.112),
      ).intersect(sdf.halfSpace([0, -1, 0], -0.01)),
    );
    const shaft = sdf.chain(
      [
        [FOOT_X, 0.065, -0.006, 0.04],
        [0.161, 0.15, -0.005, 0.042],
        [0.152, 0.245, -0.002, 0.052],
        [0.146, 0.318, 0, 0.0555],
      ],
      0.012,
    );
    const cuff = sdf.cylinder(0.064, 0.05, 0.014).rotateZ(6).at(0.146, 0.322, 0)
      .displace(0.0022, (x, y, z) => noise.fbm(x * 30, y * 30, z * 30, 2));
    const open = sdf.cylinder(0.052, 0.08).rotateZ(6).at(0.145, 0.37, 0);
    const boot = sdf.smoothUnion(0.014, foot, shaft).smoothUnion(0.005, cuff).subtract(open);
    const paint = (x: number, y: number, z: number) => {
      const wx = (x - X0) / FIT + ANKLE[0];
      const wy = y / FIT;
      const wz = z / FIT;
      let c = hide(x, y, z);
      if (wy > 0.292) c = mixRgb(c, LIGHT, 0.55);
      c = mixRgb(c, DEEP, 0.8 * clamp01(1 - Math.abs(wy - 0.292) / 0.006));
      const crease = Math.sin(wy * 420 + 2.4 * Math.atan2(wx - FOOT_X, wz));
      c = mixRgb(c, DARK, 0.5 * clamp01((crease - 0.55) / 0.45) * clamp01((0.17 - wy) / 0.03) * clamp01((wy - 0.075) / 0.02));
      const dx = wx - (FOOT_X - 0.022 * clamp01((wy - 0.08) / 0.23));
      if (wz > 0 && wy > 0.132 && wy < 0.236 && Math.abs(dx) < 0.017) {
        const t = (wy - 0.132) / 0.026;
        const zig = Math.abs((t - Math.floor(t)) * 2 - 1);
        c = mixRgb(c, DEEP, 0.45);
        if (Math.abs(Math.abs(dx) / 0.014 - zig) < 0.24) c = mixRgb(c, LACE, 0.8);
      }
      const along = wz * Math.cos((TOE_OUT * Math.PI) / 180) + (wx - FOOT_X) * Math.sin((TOE_OUT * Math.PI) / 180);
      if (wy < 0.08 && along > 0.088) c = mixRgb(c, DARK, 0.45);
      return mixRgb(c, DEEP, 0.8 * clamp01(1 - Math.abs(along - 0.088) / 0.004) * clamp01((0.075 - wy) / 0.01));
    };
    k.body('leather', pair(boot).paintFn((x, y, z) => paint(Math.abs(x), y, z)), {
      color: '#53392a',
      roughness: 0.7,
      metalness: 0,
      detail: 0.005,
      textureDensity: 1.5,
      paintWeight: 1.5,
      maxTriangles: 2700,
      bump: (x, y, z) => 0.0009 * noise.fbm(x * 60, y * 45, z * 60, 2),
    });

    const sole = turned(
      sdf.smoothUnion(
        0.016,
        sdf.cylinder(0.046, 0.026, 0.006).at(0, 0.013, -0.015),
        sdf.cylinder(0.052, 0.02, 0.006).at(0.003, 0.01, 0.052),
        sdf.cylinder(0.049, 0.02, 0.006).at(0.003, 0.01, 0.115),
      ),
    ).intersect(sdf.halfSpace([0, -1, 0], 0));
    k.body('sole', pair(sole), {
      color: SOLE,
      roughness: 0.82,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 550,
      bump: (x, y, z) => 0.001 * noise.fbm(x * 45, y * 45, z * 45, 2),
    });

    const skin = boot.round(0.0045);
    const slab = (y: number, x: number, tilt: number) => sdf.box([0.2, 0.022, 0.24], 0.003).rotateX(tilt).at(x, y, 0);
    const straps = skin.subtract(boot.round(-0.003)).intersect(sdf.union(slab(0.112, 0.166, 10), slab(0.254, 0.152, -5)));
    k.body('strap', pair(straps), {
      color: '#2e1f15',
      roughness: 0.62,
      metalness: 0,
      detail: 0.004,
      maxTriangles: 600,
    });

    const frame = sdf.box([0.026, 0.03, 0.009], 0.003).subtract(sdf.box([0.015, 0.018, 0.03], 0.002));
    const a = (24 * Math.PI) / 180;
    const height = 0.105;
    const at = sdf.raycast(skin, [0.166 + 0.3 * Math.sin(a), height, -0.005 + 0.3 * Math.cos(a)], [-Math.sin(a), 0, -Math.cos(a)])!;
    const buckle = sdf.union(frame, sdf.box([0.018, 0.004, 0.006], 0.0015).at(0.003, 0, 0.002))
      .rotateX(10)
      .rotateY(24)
      .at(at[0], at[1], at[2]);
    k.body('buckle', pair(buckle), {
      color: '#96783f',
      roughness: 0.4,
      metalness: 0.9,
      detail: 0.003,
      maxTriangles: 300,
    });
  },
});
