import { defineAsset, mixRgb, noise, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — round shield, ported from the Chibi Quest round-shield for Riven Lands.
 *
 * Role: off-hand shield of the Riven avatar and a pickup. Display 0.60 m across, worn 0.43 m
 *   (the hand fit 1/0.72 of `packs/riven-lands/fit.md`).
 * One idea: a weathered plank shield — upright dark oak boards, a faded slate-blue ring with
 *   worn paint, a riveted iron rim, and a high iron boss.
 * Frame: the face toward +Z, the back plane of the boards at z = -0.025, the centre at y = 0.3.
 *   The offset moves the shield back to the built forearm of the sculpted body. The lower grip
 *   runs through the hollow of the built fist, so it stands off the boards at a slant.
 */

const CY = 0.3;
const R_DISC = 0.3;
const THICK = 0.05;
const BACK = -THICK / 2;
const PLANK = 0.1;
const GRIP_R = 0.0145;
const GRIP_ENDS = [
  [0.0732, 0.1198, -0.08],
  [-0.0738, 0.0978, -0.019],
] as const;

const OAK = rgb('#77593c');
const OAK_DARK = rgb('#4e3826');
const OAK_PALE = rgb('#98795a');
const SEAM = rgb('#261a10');
const PAINT = rgb('#4d6672');
const IRON = rgb('#4a4d51');
const IRON_DARK = rgb('#2f3236');
const IRON_HI = rgb('#94979a');

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export default defineAsset({
  name: 'round-shield',
  description:
    'Weathered round plank shield for Riven Lands: upright oak boards, a faded blue ring, a riveted iron rim, a high iron boss, and leather straps on the back.',
  detail: 0.005,
  reference: 'docs/item-mockups/round-shield-mock.jpg',
  texture: { size: 1024 },
  equip: { slot: 'offhand', hold: 'shield', fitScale: 1 / 0.72, origin: [0, CY, BACK], offset: [0, 0, -0.062] },

  build(k) {
    const disc = sdf.cylinder(R_DISC, THICK, 0.006).rotateX(90).at(0, CY, 0);
    const column = (x: number) => (x + PLANK / 2) / PLANK;
    const seam = (x: number) => {
      const f = column(x) - Math.floor(column(x));
      return clamp01((0.055 - Math.min(f, 1 - f)) / 0.035);
    };
    const boardPaint = (x: number, y: number, z: number) => {
      const i = Math.floor(column(x));
      const r = Math.hypot(x, y - CY);
      const grain = 0.5 + 0.5 * noise.fbm(x * 70 + i * 9, y * 7, z * 40, 3);
      let c = mixRgb(OAK, OAK_PALE, 0.6 * noise.random(i, 3, 1));
      c = mixRgb(c, OAK_DARK, 0.6 * grain);
      const wear = 0.5 + 0.5 * noise.fbm(x * 15 + 4, y * 15, z * 15, 3);
      const ring = z > 0 ? clamp01((0.042 - Math.abs(r - 0.172)) / 0.008) : 0;
      c = mixRgb(c, PAINT, ring * clamp01((wear - 0.27) / 0.18));
      c = mixRgb(c, OAK_DARK, 0.55 * clamp01((r - 0.23) / 0.05));
      return mixRgb(c, SEAM, 0.9 * seam(x));
    };
    k.body('wood', disc.paintFn(boardPaint), {
      color: '#77593c',
      roughness: 0.85,
      metalness: 0,
      detail: 0.006,
      textureDensity: 2,
      paintWeight: 2,
      bump: (x, y, z) => -0.0025 * seam(x) + 0.0012 * noise.fbm(x * 70, y * 8, z * 40, 2),
      maxTriangles: 2900,
    });

    const boss = sdf.smoothUnion(
      0.012,
      sdf.cylinder(0.09, 0.022, 0.008).rotateX(90).at(0, CY, 0.028),
      sdf.sphere(0.062).at(0, CY, 0.026),
      sdf.cone([0, CY, 0.07], [0, CY, 0.108], 0.03, 0.008),
    ).intersect(sdf.halfSpace([0, 0, -1], -0.014));
    const rim = sdf.torus(0.292, 0.022).rotateX(90).at(0, CY, 0);
    const rivets = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
      rivets.push(sdf.sphere(0.012).at(Math.cos(a) * 0.256, CY + Math.sin(a) * 0.256, 0.026));
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      rivets.push(sdf.sphere(0.008).at(Math.cos(a) * 0.076, CY + Math.sin(a) * 0.076, 0.042));
    }
    const ironPaint = (x: number, y: number, z: number) => {
      const rust = 0.5 + 0.5 * noise.fbm(x * 30, y * 30, z * 30, 3);
      let c = mixRgb(IRON, IRON_DARK, 0.7 * rust);
      const top = clamp01((y - CY) / 0.2);
      c = mixRgb(c, IRON_HI, 0.35 * top);
      return mixRgb(c, IRON_HI, 0.6 * clamp01((z - 0.082) / 0.02));
    };
    k.body('iron', sdf.union(boss, rim, ...rivets).paintFn(ironPaint), {
      color: '#4a4d51',
      roughness: 0.55,
      metalness: 0.75,
      detail: 0.005,
      maxTriangles: 2900,
      bump: (x, y, z) => 0.0007 * noise.fbm(x * 50, y * 50, z * 50, 2),
    });

    const handle = sdf.union(
      sdf.box([0.2, 0.036, 0.03], 0.012).at(0, CY, BACK - 0.034),
      sdf.box([0.036, 0.046, 0.05], 0.008).at(-0.092, CY, BACK - 0.014),
      sdf.box([0.036, 0.046, 0.05], 0.008).at(0.092, CY, BACK - 0.014),
    );
    const [little, index] = GRIP_ENDS;
    const post = ([x, y, z]: (typeof GRIP_ENDS)[number]) =>
      sdf.capsule([x, y, z], [x, y, BACK], 0.012).union(sdf.box([0.036, 0.046, 0.012], 0.005).at(x, y, BACK - 0.002));
    const fistGrip = sdf.capsule(little, index, GRIP_R).union(post(little), post(index));
    k.body('grip', sdf.union(handle, fistGrip), {
      color: '#4f3524',
      roughness: 0.75,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 600,
      bump: (x, y, z) => 0.0009 * noise.fbm(x * 70, y * 70, z * 70, 2),
    });
  },
});
