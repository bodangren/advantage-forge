import { defineAsset, mixRgb, noise, profile, rgb, sdf, Sdf } from '../../../src/index.js';
import { drape, foldAt, type DrapeRow } from './parts/drape.js';

/**
 * Design note — crimson cape, the Riven Lands port of equipment/armor/cape.
 * Role: `back` piece on the 1.6 m avatar, read at 128 px and 51 px.
 * One idea: a long muted crimson cape that hangs from a rolled collar with a dull gold clasp, in
 *   deep vertical folds that end in points at mid-calf.
 * Fit: rigid on the cloak bone. It hangs behind the arms and the legs, so a walk swings in front of
 *   it. The hem stands at mid-calf and does not drag.
 * Palette: crimson #8c352d, deep #5c211d, light #a8493c, gold #ab8e4f.
 */
const RED = rgb('#8c352d');
const DEEP = rgb('#5c211d');
const LIGHT = rgb('#a8493c');
const GOLD = '#ab8e4f';

const S = 1.25;
/** Worn height of the back socket (the neck opening of the torso). */
const NECK = 1.275;
const HEM = 0.27;
/** The display y of the socket point: the hem stands on y = 0. */
const ORIGIN = (NECK - HEM) * S;
const part = (s: Sdf) => s.at(0, -NECK, 0).scale(S).at(0, ORIGIN, 0);
const FOLDS = 11;

const ROWS: readonly DrapeRow[] = [
  [HEM, 0.285, 0.27, 0.005],
  [0.5, 0.245, 0.24, -0.015],
  [0.75, 0.2, 0.195, -0.05],
  [1, 0.17, 0.152, -0.078],
  [1.18, 0.162, 0.134, -0.072],
  [1.25, 0.148, 0.118, -0.045],
  [1.3, 0.12, 0.1, -0.025],
  [1.325, 0.09, 0.084, -0.02],
];

export default defineAsset({
  name: 'cape',
  description: 'Long muted crimson cape that hangs from a rolled collar with a dull gold clasp, in vertical folds with a pointed hem.',
  detail: 0.006,
  texture: { size: 1024 },
  equip: { slot: 'back', fitScale: S, origin: [0, ORIGIN, 0] },

  build(k) {
    const paint = (x: number, y: number, z: number) => {
      const wx = x / S;
      const wy = (y - ORIGIN) / S + NECK;
      const wz = z / S;
      let c = mixRgb(RED, DEEP, 0.45 * Math.max(0, Math.min(1, (0.75 - wy) / 0.45)));
      const f = foldAt(wx, wz, FOLDS);
      c = f > 0 ? mixRgb(c, LIGHT, 0.55 * f) : mixRgb(c, DEEP, 0.55 * -f);
      return mixRgb(c, DEEP, 0.15 * (0.5 + 0.5 * noise.fbm(x * 5, y * 5, z * 5, 2)));
    };
    k.body('cloth', part(drape(ROWS, { folds: FOLDS, fold: 0.014, wave: 0.035 })).paintFn(paint), {
      color: '#8c352d',
      roughness: 0.88,
      metalness: 0,
      detail: 0.0055,
      textureDensity: 1,
      maxTriangles: 8200,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 60, y * 60, z * 60, 2),
    });

    // The rolled collar rests on the shoulders, the front lower than the back.
    const collar = sdf.torus(0.091, 0.0185).scale([1, 1, 0.98]).rotateX(15).at(0, 1.314, -0.008);
    k.body('collar', part(collar).paintFn((x, y, z) => mixRgb(RED, LIGHT, 0.25 + 0.2 * noise.fbm(x * 9, y * 9, z * 9, 2))), {
      color: '#8c352d',
      roughness: 0.88,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 1300,
    });

    // The clasp: a diamond at the throat between two round bosses on the collar. No bar crosses it.
    const zAt = (x: number) => sdf.raycast(collar, [x, 1.29, 0.4], [0, 0, -1])?.[2] ?? 0.09;
    const diamond = sdf
      .extrude(profile.polygon([[0, 0.022], [0.017, 0], [0, -0.03], [-0.017, 0]]), 0.012, 0.003)
      .at(0, 1.284, zAt(0) + 0.004);
    const boss = (x: number) => sdf.sphere(0.012).scale([1, 1, 0.6]).at(x, 1.294, zAt(x));
    k.body('clasp', part(sdf.union(diamond, boss(0.036), boss(-0.036))), {
      color: GOLD,
      roughness: 0.35,
      metalness: 1,
      detail: 0.003,
      maxTriangles: 800,
    });
  },
});
