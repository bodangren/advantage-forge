import { defineAsset, mixRgb, noise, profile, rgb, sdf, Sdf } from '../../../src/index.js';

/**
 * Design note — fur-collared mantle, the Riven Lands port of equipment/armor/mantle.
 * Role: tier 2 `back` piece on the 1.6 m avatar, read at 128 px and 51 px.
 * One idea: a short wine-red shoulder capelet to the upper arm under a thick grey-tan fur collar,
 *   with a dull gold clasp over the front slit.
 * Fit: rigid on the cloak bone. It is a wide bell, so the upper arms swing inside it and the
 *   forearms come out below the hem.
 * Palette: wine #6f2c30, deep #47191d, light #8c3e40, fur #b7a78b / #857660, gold #ab8e4f.
 */
const RED = rgb('#6f2c30');
const DEEP = rgb('#47191d');
const LIGHT = rgb('#8c3e40');
const FUR = rgb('#b7a78b');
const FUR_DARK = rgb('#857660');
const GOLD = '#ab8e4f';

const S = 1.25;
const NECK = 1.275;
/** The worn hem of the bell; it stands on y = 0 in the display. */
const HEM = 1.08;
const ORIGIN = (NECK - HEM) * S;
const part = (s: Sdf) => s.at(0, -NECK, 0).scale(S).at(0, ORIGIN, 0);
/** The bell is an oval: depth per width, and the z of its axis. */
const DEPTH = 0.6;
const AXIS_Z = -0.024;
const FOLDS = 9;

// The outer face of the bell and its inner face, each closed at the axis into a solid. The same
// fold moves both, so the wall keeps its depth.
const OUTER: [number, number][] = [
  [0, 1.34], [0.075, 1.34], [0.13, 1.336], [0.185, 1.323], [0.228, 1.293], [0.258, 1.24], [0.276, 1.165], [0.287, HEM], [0, HEM],
];
const INNER: [number, number][] = [
  [0, 1.325], [0.075, 1.325], [0.128, 1.322], [0.181, 1.308], [0.218, 1.281], [0.243, 1.234], [0.261, 1.162], [0.272, HEM - 0.04],
  [0, HEM - 0.04],
];

export default defineAsset({
  name: 'mantle',
  description: 'Short wine-red shoulder capelet with a thick fur collar and a dull gold clasp.',
  detail: 0.005,
  texture: { size: 1024 },
  equip: { slot: 'back', fitScale: S, origin: [0, ORIGIN, 0] },

  build(k) {
    const fold = (x: number, y: number, z: number) => {
      const a = Math.atan2(z - AXIS_Z, x);
      const lower = Math.max(0, Math.min(1, (1.28 - y) / 0.2));
      return Math.cos(a * FOLDS + Math.PI / 2) * lower;
    };
    // The front slit: a narrow V from the clasp down to the hem.
    const slit = sdf.extrude(profile.polygon([[0, 1.245], [0.04, 1.06], [-0.04, 1.06]]), 0.4, 0.004).at(0, 0, 0.2);
    const face = (rows: [number, number][]) =>
      sdf.revolve(profile.polygon(rows)).scale([1, 1, DEPTH]).at(0, 0, AXIS_Z).displace(0.006, fold, 1.4);
    const neck = sdf.cylinder(0.075, 0.2).at(0, 1.38, -0.012);
    const bell = face(OUTER).subtract(face(INNER), neck, slit);
    k.body(
      'cloth',
      part(bell).paintFn((x, y, z) => {
        const wx = x / S;
        const wy = (y - ORIGIN) / S + NECK;
        const wz = z / S;
        const f = fold(wx, wy, wz);
        let c = f > 0 ? mixRgb(RED, LIGHT, 0.55 * f) : mixRgb(RED, DEEP, 0.6 * -f);
        c = mixRgb(c, DEEP, 0.8 * Math.max(0, Math.min(1, (HEM + 0.022 - wy) / 0.006)));
        return mixRgb(c, DEEP, 0.15 * (0.5 + 0.5 * noise.fbm(x * 5, y * 5, z * 5, 2)));
      }),
      {
        color: '#6f2c30',
        roughness: 0.9,
        metalness: 0,
        detail: 0.005,
        maxTriangles: 2500,
        bump: (x, y, z) => 0.001 * noise.fbm(x * 60, y * 60, z * 60, 2),
      },
    );

    const fur = sdf
      .torus(0.103, 0.033)
      .scale([1.05, 0.95, 0.95])
      .rotateX(23)
      .at(0, 1.345, -0.012)
      .displace(0.007, (x, y, z) => noise.fbm(x * 55, y * 55, z * 55, 2), 1.6);
    k.body('fur', part(fur).paintFn((x, y, z) => mixRgb(FUR, FUR_DARK, 0.5 + 0.8 * noise.fbm(x * 30, y * 30, z * 30, 2))), {
      color: '#b7a78b',
      roughness: 1,
      metalness: 0,
      detail: 0.0042,
      maxTriangles: 1350,
      bump: (x, y, z) => 0.003 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });

    // The clasp: two round discs joined by a short bar across the top of the slit.
    const zAt = (x: number, y: number) => sdf.raycast(bell, [x, y, 0.5], [0, 0, -1])?.[2] ?? 0.14;
    const disc = (x: number) => sdf.sphere(0.017).scale([1, 1, 0.45]).at(x, 1.252, zAt(x, 1.252) + 0.002);
    const bar = sdf.capsule([-0.026, 1.252, zAt(0.026, 1.252) + 0.004], [0.026, 1.252, zAt(0.026, 1.252) + 0.004], 0.0048);
    k.body('clasp', part(sdf.union(disc(0.028), disc(-0.028), bar)), {
      color: GOLD,
      roughness: 0.35,
      metalness: 1,
      detail: 0.0028,
      maxTriangles: 420,
    });
  },
});
