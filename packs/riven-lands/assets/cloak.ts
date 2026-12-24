import { defineAsset, mixRgb, noise, profile, rgb, sdf, Sdf } from '../../../src/index.js';
import { drape, foldAt, type DrapeRow } from './parts/drape.js';

/**
 * Design note — travelling cloak, the Riven Lands port of equipment/armor/cloak.
 * Role: tier 2 `back` piece on the 1.6 m avatar, read at 128 px and 51 px.
 * One idea: a heavy moss-green cloak to the shin, wider than the cape, with a thick shoulder cowl,
 *   the hood slumped down the back, and a bronze brooch at the throat. On display the hood is up
 *   and a peg stand holds it (`displayOnly`, as in the source).
 * Fit: rigid on the cloak bone. It hangs behind the arms and the legs; the hem does not drag.
 * Palette: wool #48563c, deep #2c3626, light #616f4e, hood #3e4b34, oak #7a5a3a, bronze #9c7c4a.
 */
const WOOL = rgb('#48563c');
const DEEP = rgb('#2c3626');
const LIGHT = rgb('#616f4e');
const HOOD = rgb('#3e4b34');
const OAK = rgb('#7a5a3a');
const BRONZE = '#9c7c4a';

const S = 1.25;
const NECK = 1.275;
/** The worn height that stands on y = 0 in the display: the stand base. */
const FLOOR = 0.12;
const ORIGIN = (NECK - FLOOR) * S;
const part = (s: Sdf) => s.at(0, -NECK, 0).scale(S).at(0, ORIGIN, 0);
const FOLDS = 8;

const ROWS: readonly DrapeRow[] = [
  [0.2, 0.315, 0.29, 0.045],
  [0.5, 0.265, 0.252, 0.012],
  [0.75, 0.218, 0.205, -0.03],
  [1, 0.176, 0.162, -0.072],
  [1.18, 0.17, 0.142, -0.068],
  [1.25, 0.162, 0.128, -0.03],
  [1.3, 0.13, 0.108, 0.012],
  [1.325, 0.095, 0.09, 0.012],
];

const toWorn = (x: number, y: number, z: number): [number, number, number] => [x / S, (y - ORIGIN) / S + NECK, z / S];

export default defineAsset({
  name: 'cloak',
  description: 'Heavy moss-green travelling cloak with a shoulder cowl, a slumped hood, and a bronze brooch.',
  detail: 0.006,
  texture: { size: 1024 },
  equip: { slot: 'back', fitScale: S, origin: [0, ORIGIN, 0], displayOnly: ['stand', 'hoodUp'] },

  build(k) {
    // The display stand: a turned oak peg inside the cloak.
    const stand = sdf.revolve(
      profile.polygon([
        [0, 0.12], [0.09, 0.12], [0.115, 0.132], [0.105, 0.15], [0.05, 0.168], [0.022, 0.2], [0.02, 1.22], [0.012, 1.245], [0, 1.25],
      ]),
    );
    k.body('stand', part(stand).intersect(sdf.halfSpace([0, -1, 0], 0)).paintFn((x, y, z) => mixRgb(OAK, DEEP, 0.2 * (0.5 + 0.5 * noise.fbm(x * 24, y * 5, z * 24, 2)))), {
      color: '#7a5a3a',
      roughness: 0.8,
      metalness: 0,
      detail: 0.006,
      maxTriangles: 450,
    });

    const paint = (x: number, y: number, z: number) => {
      const [wx, wy, wz] = toWorn(x, y, z);
      let c = mixRgb(WOOL, DEEP, 0.55 * Math.max(0, Math.min(1, (0.7 - wy) / 0.5)));
      const f = foldAt(wx, wz, FOLDS);
      c = f > 0 ? mixRgb(c, LIGHT, 0.45 * f) : mixRgb(c, DEEP, 0.55 * -f);
      // A darker stitched border along the hem.
      c = mixRgb(c, DEEP, 0.7 * Math.max(0, Math.min(1, (0.3 - wy) / 0.04)));
      return mixRgb(c, DEEP, 0.18 * (0.5 + 0.5 * noise.fbm(x * 5, y * 5, z * 5, 2)));
    };
    // The cowl: a thick flat roll that covers the top of the shoulders.
    const cowl = sdf.torus(0.097, 0.028).scale([1.1, 0.8, 1]).rotateX(15).at(0, 1.318, -0.01);
    const cloth = sdf.union(drape(ROWS, { folds: FOLDS, fold: 0.018, wave: 0.03, wall: 0.011 }), cowl);
    k.body('cloak', part(cloth).paintFn(paint), {
      color: '#48563c',
      roughness: 0.92,
      metalness: 0,
      detail: 0.0055,
      maxTriangles: 2900,
      bump: (x, y, z) => 0.0016 * noise.fbm(x * 45, y * 45, z * 45, 2) + 0.0008 * noise.fbm(x * 100, y * 100, z * 100, 1),
    });

    const hoodPaint = (x: number, y: number, z: number) => mixRgb(HOOD, DEEP, 0.3 * (0.5 + 0.5 * noise.fbm(x * 8, y * 8, z * 8, 2)));
    // The hood, slumped from the neck down the back.
    const hood = sdf.chain(
      [
        [0, 1.275, -0.105, 0.046],
        [0, 1.19, -0.155, 0.058],
        [0, 1.1, -0.17, 0.042],
        [0, 1.02, -0.172, 0.012],
      ],
      0.03,
    );
    k.body('hood', part(sdf.union(hood, hood.at(0.045, 0.01, 0.006), hood.at(-0.045, 0.01, 0.006))).paintFn(hoodPaint), {
      color: '#3e4b34',
      roughness: 0.92,
      metalness: 0,
      detail: 0.0055,
      maxTriangles: 700,
      bump: (x, y, z) => 0.0016 * noise.fbm(x * 45, y * 45, z * 45, 2),
    });

    // Display only: the hood up, with a peak that leans back.
    const hoodUp = sdf.chain(
      [
        [0, 1.3, -0.03, 0.11],
        [0, 1.38, -0.045, 0.1],
        [0, 1.47, -0.08, 0.065],
        [0, 1.54, -0.14, 0.012],
      ],
      0.04,
    );
    const open = sdf.ellipsoid([0.082, 0.105, 0.12]).at(0, 1.37, 0.06);
    k.body('hoodUp', part(hoodUp.subtract(open)).paintFn(hoodPaint).paintWhere(part(open.round(0.012)), DEEP, 0.01), {
      color: '#3e4b34',
      roughness: 0.92,
      metalness: 0,
      detail: 0.0055,
      maxTriangles: 800,
    });

    // The brooch on the cowl below the chin: a ring, a boss, and a hanging drop.
    const hit = sdf.raycast(cowl, [0, 1.292, 0.4], [0, 0, -1]);
    const z = (hit ? hit[2] : 0.105) + 0.004;
    const brooch = sdf.union(
      sdf.sphere(0.014).scale([1, 1, 0.55]).at(0, 1.29, z + 0.002),
      sdf.torus(0.021, 0.0055).rotateX(90).at(0, 1.29, z),
      sdf.sphere(0.008).at(0, 1.262, z - 0.003),
    );
    k.body('clasp', part(brooch), { color: BRONZE, roughness: 0.35, metalness: 1, detail: 0.0028, maxTriangles: 420 });
  },
});
