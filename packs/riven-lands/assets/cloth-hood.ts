import { defineAsset, mixRgb, noise, profile, rgb, sdf, Sdf } from '../../../src/index.js';

/**
 * Design note — cloth hood, ported from the Chibi Quest cloth-hood for Riven Lands.
 *
 * Role: head wear of the Riven avatar; `head` socket at fit scale 1, the same size as the pickup.
 * One idea: a weathered forest-wool travelling hood — a deep soft hood with a short drooping
 *   point, a rolled face edge, and a short shoulder mantle that drops to a point front and back,
 *   closed by a leather cord at the throat.
 * Fit: the cavity takes the full built hair (x 0.11, crown y 1.61, gather z -0.14), which the Riven
 *   base keeps under a tucking piece. The mantle lies outside the collar and the tunic shoulders.
 * Palette: forest wool #4c5a38 with a darker hem band, near-black lining, brown leather cord.
 * Frame: the lowest point stands on y = 0; the head socket point sits at `HC`.
 */

const WOOL = rgb('#4c5a38');
const WOOL_DARK = rgb('#303a24');
const WOOL_LIGHT = rgb('#727d50');
const LINING = rgb('#22261a');
const STITCH = rgb('#a39467');

/** The lowest worn point: the front and back points of the mantle hem. */
const BOTTOM = 1.168;
const HC = 1.44 - BOTTOM;
const P = (wornY: number) => wornY - BOTTOM;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** The worn y of the hem at the heading of (x, z): low at the front and the back, high at the sides. */
const hemY = (x: number, z: number) => {
  const side = Math.abs(x) / (Math.hypot(x, z / 0.68) || 1);
  return 1.176 + 0.068 * Math.pow(side, 1.3);
};

export default defineAsset({
  name: 'cloth-hood',
  description:
    'Weathered forest-wool travelling hood for Riven Lands: a deep hood with a drooping point, a rolled face edge, a short pointed shoulder mantle, and a leather throat cord.',
  detail: 0.004,
  reference: 'docs/item-mockups/cloth-hood-mock.jpg',
  texture: { size: 1024 },
  equip: { slot: 'head', origin: [0, HC, 0], tuckHair: true },

  build(k) {
    // ------------------------------------------------------------- hood and mantle masses
    const crownMass = sdf.ellipsoid([0.132, 0.15, 0.158]).at(0, P(1.49), -0.018);
    const point = sdf.chain(
      [
        [0, P(1.562), -0.1, 0.064],
        [0, P(1.515), -0.163, 0.033],
        [0, P(1.438), -0.18, 0.011],
      ],
      0.02,
    );
    // The back of the hood hangs full over the gathered hair at the nape.
    const napeMass = sdf.ellipsoid([0.108, 0.098, 0.094]).at(0.006, P(1.415), -0.075);
    const hoodMass = sdf.smoothUnion(0.045, crownMass, point, napeMass);

    const mantle = sdf
      .revolve(
        profile.polygon(
          [
            [0, P(1.4)],
            [0.098, P(1.392)],
            [0.128, P(1.35)],
            [0.152, P(1.316)],
            [0.19, P(1.292)],
            [0.214, P(1.252)],
            [0.224, P(1.19)],
            [0.228, P(1.13)],
            [0, P(1.13)],
          ],
          { smooth: true, samples: 8 },
        ),
      )
      .scale([1, 1, 0.68]);
    const folds = (x: number, y: number, z: number) => {
      const t = clamp01((P(1.34) - y) / 0.13);
      return Math.sin(Math.atan2(x, z) * 9 + 0.6) * t;
    };
    const hem = new Sdf(
      (x, y, z) => (P(hemY(x, z)) - y) * 0.9,
      { min: [-0.3, 0, -0.3], max: [0.3, 0.6, 0.3] },
    );
    const cloak = mantle.displace(0.0055, folds);
    const outer = sdf.smoothUnion(0.03, hoodMass, cloak);

    // ------------------------------------------------------------- hollow, face opening, rim
    // The hollow takes the same folds as the outside, so the wool keeps one thickness.
    const cavity = sdf.smoothUnion(
      0.03,
      sdf.ellipsoid([0.116, 0.134, 0.142]).at(0, P(1.49), -0.016),
      sdf.ellipsoid([0.095, 0.085, 0.082]).at(0.006, P(1.415), -0.075),
      cloak.round(-0.01),
    );
    const opening = sdf.ellipsoid([0.087, 0.128, 0.13]).at(0, P(1.458), 0.152);
    const shell = outer.subtract(cavity).smoothIntersect(0.004, hem).smoothSubtract(0.008, opening);
    const rim = outer
      .round(0.0065)
      .subtract(cavity)
      .smoothIntersect(0.006, opening.round(0.018))
      .smoothSubtract(0.004, opening);

    const cloth = sdf.smoothUnion(0.006, shell, rim).paintFn((x, y, z) => {
      let c = mixRgb(WOOL, WOOL_DARK, 0.55 * clamp01(0.5 + 1.2 * noise.fbm(x * 26, y * 26, z * 26, 3)));
      c = mixRgb(c, WOOL_LIGHT, 0.55 * clamp01((y - P(1.54)) / 0.09));
      c = mixRgb(c, WOOL_DARK, 0.4 * clamp01(-folds(x, y, z)));
      const above = y - P(hemY(x, z));
      if (above < 0.017) c = mixRgb(WOOL_DARK, LINING, 0.25);
      if (Math.abs(above - 0.02) < 0.0026) c = mixRgb(c, STITCH, Math.sin(Math.atan2(x, z) * 80) > 0 ? 0.8 : 0);
      if (opening.dist(x, y, z) < 0.015) c = mixRgb(WOOL_DARK, LINING, 0.2);
      return c;
    }).paintWhere(cavity.round(0.0015), LINING, 0.002);
    k.body('cloth', cloth, {
      color: '#4c5a38',
      roughness: 0.92,
      metalness: 0,
      detail: 0.0042,
      textureDensity: 1.6,
      paintWeight: 2,
      maxTriangles: 3100,
      maxError: 0.0022,
      bump: (x, y, z) => 0.0007 * noise.fbm(x * 130, y * 130, z * 130, 2),
    });

    // ------------------------------------------------------------- throat cord
    const onFront = (x: number, wornY: number, lift: number): [number, number, number] => {
      const at = sdf.raycast(cloth, [x, P(wornY), 0.5], [0, 0, -1]) ?? [x, P(wornY), 0.11];
      return [at[0], at[1], at[2] + lift];
    };
    const cord = (points: readonly (readonly [number, number])[], r: number): Sdf =>
      sdf.chain(
        points.map(([x, y]) => {
          const at = onFront(x, y, r * 0.6);
          return [at[0], at[1], at[2], r] as const;
        }),
        0.003,
      );
    const knot = onFront(0, 1.306, 0.004);
    const tie = sdf.smoothUnion(
      0.003,
      sdf.sphere(0.0095).at(...knot),
      cord([[-0.043, 1.318], [-0.022, 1.311], [0, 1.306], [0.022, 1.311], [0.043, 1.318]], 0.0046),
      cord([[0, 1.306], [-0.01, 1.28], [-0.017, 1.25], [-0.021, 1.228]], 0.0044),
      cord([[0, 1.306], [0.011, 1.282], [0.015, 1.256], [0.02, 1.238]], 0.0044),
    );
    k.body('tie', tie, { color: '#63472e', roughness: 0.7, metalness: 0, detail: 0.003, maxTriangles: 340 });
  },
});
