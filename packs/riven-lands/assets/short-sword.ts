import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — short sword, ported from the Chibi Quest short-sword for Riven Lands.
 *
 * Role: main-hand weapon of the Riven avatar and a shop pickup. Display 0.70 m, worn 0.50 m
 *   (the hand fit 1/0.72 of `packs/riven-lands/fit.md`).
 * One idea: a plain soldier's sword — a slim leaf-waisted blade with a dark fuller, a straight
 *   iron crossguard with flared ends, a leather-wrapped grip, and a heavy round pommel.
 * Palette: dull steel #a7abae / #6b7076, dark iron #44484d, dark leather #4a3325.
 * Frame: point up, the flat toward +Z, the pommel on y = 0. The grip centre is at `GRIP_Y`.
 *   The offset seats the grip in the built fingers of the sculpted hand.
 */

const STEEL = rgb('#a7abae');
const STEEL_DEEP = rgb('#6b7076');
const STEEL_EDGE = rgb('#d3d5d4');
const IRON = rgb('#44484d');
const IRON_DEEP = rgb('#2c2f33');
const IRON_LIGHT = rgb('#85888a');
const LEATHER = rgb('#4a3325');
const LEATHER_DEEP = rgb('#2b1d15');

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const POMMEL_Y = 0.027;
const GRIP_LO = 0.046;
const GRIP_HI = 0.172;
const GRIP_Y = 0.108;
const GUARD_Y = 0.184;
const BLADE_BASE = 0.19;
const BLADE_LEN = 0.51;
const BLADE_HALF = 0.034;
const BLADE_T = 0.017;

const outline = profile.polygon([
  [-BLADE_HALF, 0],
  [BLADE_HALF, 0],
  [BLADE_HALF * 0.82, BLADE_LEN * 0.3],
  [BLADE_HALF * 0.98, BLADE_LEN * 0.68],
  [BLADE_HALF * 0.72, BLADE_LEN * 0.85],
  [0, BLADE_LEN],
  [-BLADE_HALF * 0.72, BLADE_LEN * 0.85],
  [-BLADE_HALF * 0.98, BLADE_LEN * 0.68],
  [-BLADE_HALF * 0.82, BLADE_LEN * 0.3],
]);

const bladePaint = (x: number, y: number, z: number) => {
  const sheen = 0.5 + 0.5 * noise.fbm(x * 30, y * 14, z * 30, 2);
  let c = mixRgb(STEEL, STEEL_DEEP, 0.28 * sheen);
  const h = y - BLADE_BASE;
  const fuller = clamp01((0.0085 - Math.abs(x)) / 0.004) * clamp01((BLADE_LEN * 0.74 - h) / 0.04);
  c = mixRgb(c, STEEL_DEEP, 0.85 * fuller);
  const edge = clamp01((Math.abs(x) - BLADE_HALF * 0.55) / 0.01);
  return mixRgb(c, STEEL_EDGE, 0.55 * edge);
};

const ironPaint = (x: number, y: number, z: number) => {
  const tarnish = 0.5 + 0.5 * noise.fbm(x * 40 + 3, y * 40, z * 40, 2);
  let c = mixRgb(IRON, IRON_DEEP, 0.5 * tarnish);
  c = mixRgb(c, IRON_LIGHT, 0.45 * clamp01((y - GUARD_Y) / 0.016));
  return mixRgb(c, IRON_LIGHT, 0.3 * clamp01((0.02 - Math.hypot(x, y - POMMEL_Y)) / 0.012));
};

export default defineAsset({
  name: 'short-sword',
  description:
    'Plain short sword for Riven Lands: a slim steel blade with a dark fuller, a straight iron crossguard, a leather-wrapped grip, and a round pommel.',
  detail: 0.0035,
  reference: 'docs/item-mockups/short-sword-mock.jpg',
  texture: { size: 1024 },
  equip: { slot: 'mainhand', fitScale: 1 / 0.72, origin: [0, GRIP_Y, 0], offset: [0.012, 0, 0.008] },

  build(k) {
    const R = (BLADE_HALF ** 2 + (BLADE_T / 2) ** 2) / BLADE_T;
    const lens = sdf.intersect(
      sdf.cylinder(R, BLADE_LEN * 1.6).at(0, BLADE_LEN / 2, R - BLADE_T / 2),
      sdf.cylinder(R, BLADE_LEN * 1.6).at(0, BLADE_LEN / 2, -(R - BLADE_T / 2)),
    );
    const blade = sdf
      .extrude(outline, BLADE_T - 0.002, 0.003)
      .intersect(lens)
      .at(0, BLADE_BASE, 0)
      .paintFn(bladePaint);
    k.body('blade', blade, {
      color: '#a7abae',
      roughness: 0.36,
      metalness: 0.85,
      detail: 0.003,
      paintWeight: 2,
      bump: (x, y, z) => 0.0003 * noise.fbm(x * 320, y * 30, z * 320, 2),
      maxTriangles: 1400,
    });

    const guard = sdf
      .union(
        sdf.box([0.15, 0.022, 0.028], 0.008),
        sdf.cone([0.055, 0, 0], [0.086, 0.004, 0], 0.011, 0.015).mirror('x', 0),
        sdf.box([0.042, 0.038, 0.032], 0.009),
      )
      .at(0, GUARD_Y, 0);
    const pommel = sdf.smoothUnion(
      0.005,
      sdf.cylinder(0.03, 0.026, 0.01).rotateX(90).at(0, POMMEL_Y + 0.003, 0),
      sdf.ellipsoid([0.012, 0.012, 0.019]).at(0, POMMEL_Y + 0.003, 0),
      sdf.cylinder(0.014, 0.024, 0.005).at(0, POMMEL_Y + 0.034, 0),
    );
    k.body('iron', sdf.union(guard, pommel).paintFn(ironPaint), {
      color: '#44484d',
      roughness: 0.55,
      metalness: 0.75,
      detail: 0.0035,
      paintWeight: 2,
      bump: (x, y, z) => 0.0006 * noise.fbm(x * 60, y * 60, z * 60, 2),
      maxTriangles: 1000,
    });

    const core = sdf.cylinder(0.0145, GRIP_HI - GRIP_LO, 0.006).at(0, (GRIP_LO + GRIP_HI) / 2, 0);
    const bands = [0.062, 0.154].map((y) => sdf.torus(0.0145, 0.0045).at(0, y, 0));
    const wrap = (x: number, y: number, z: number) => Math.abs(Math.sin(Math.atan2(z, x) + y * 190));
    const grip = sdf
      .smoothUnion(0.002, core, ...bands)
      .paintFn((x, y, z) => mixRgb(LEATHER, LEATHER_DEEP, 0.85 * (1 - wrap(x, y, z))));
    k.body('grip', grip, {
      color: '#4a3325',
      roughness: 0.75,
      metalness: 0,
      detail: 0.0035,
      paintWeight: 2,
      bump: (x, y, z) => 0.001 * wrap(x, y, z),
      maxTriangles: 650,
    });
  },
});
