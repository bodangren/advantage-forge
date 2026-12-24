import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — iron helmet, ported from the Chibi Quest iron-helmet (equipment/armor/
 * iron-helmet) as the Riven fit proof.
 *
 * Role: head armor for the Riven Lands avatar; worn in the `head` socket at fit scale 1
 *   (`packs/riven-lands/sockets.ts`), and shown as a pickup at the same size.
 * Fit rule (docs/equipment-fit.md, Rules that the reworks found): the worn piece is built around
 *   the built head that it covers (`packs/riven-lands/fit.md`, Frozen body), not around the head
 *   envelope of the table. The dome is a closed shell over the skull with a straight skirt down to
 *   the rim, so the ears stay inside. The outer crown is at y 1.603 (the fit proof pins the worn top
 *   within 0.005 m of the crown 1.60).
 * The rim is tilted: it lies on the brow at the front (above the eye line at y 1.458) and covers
 *   the nape at the back. A brow band rides the rim, a nasal plate hangs from it over the nose bridge, and a
 *   tapered cheek guard hangs in front of each ear.
 * Piece frame: the lowest point (the cheek guards) stands on y = 0 and the head socket point sits
 *   at `HC`, so the display stands on the ground and `equip.origin` is the socket point. Worn, `HC`
 *   lands on (0, 1.44, 0).
 * Palette: one iron family — body #4a4f55, shadow #363a3f inside, worn highlight #a8acb1 scuffed
 *   on the crown and on every rivet.
 */

const IRON = rgb('#4a4f55');
const IRON_DARK = rgb('#363a3f');
const IRON_HI = rgb('#a8acb1');

/** The head socket point in the piece frame: 0.055 m above the ground (worn y 1.385). */
const HC = 0.055;
/** The dome: a shell over the built skull, crown at worn y 1.604. */
const DOME = { y: HC + 0.057, rx: 0.122, ry: 0.106, rz: 0.128 };
/** The cavity: the built head room. */
const CAV = { y: HC + 0.057, rx: 0.111, ry: 0.099, rz: 0.118 };
/** The piece-frame y of a worn y. */
const P = (wornY: number) => wornY - 1.44 + HC;
/** The rim: a plane that stands at worn y 1.505 over the brow (z 0.11) and at 1.39 at the nape. */
const RIM = { y0: P(1.456), slope: 0.45 };
/** Solid above the rim plane, raised by `up` meters. */
const above = (up: number) => {
  const n = Math.hypot(1, RIM.slope);
  return sdf.halfSpace([0, -1 / n, RIM.slope / n], -(RIM.y0 + up) / n);
};

export default defineAsset({
  name: 'iron-helmet',
  description:
    'Open iron nasal helm for the Riven Lands avatar: a round riveted brow band, a crest ridge over the crown, a ridged nasal plate, and two cheek guards, built around the Riven head.',
  detail: 0.004,
  texture: { size: 1024 },
  equip: { slot: 'head', origin: [0, HC, 0], hides: ['hair'] },

  build(k) {
    // An ellipsoid above its centre, and an elliptic skirt below it. A tilted plane draws the back
    // of the skirt in to the nape.
    const nape = (back: number) => {
      const k = 0.6;
      const n = Math.hypot(k, 1);
      return sdf.halfSpace([0, -k / n, -1 / n], (back - k * P(1.46)) / n);
    };
    const skirted = (d: { y: number; rx: number; ry: number; rz: number }) =>
      sdf.union(
        sdf.ellipsoid([d.rx, d.ry, d.rz]).at(0, d.y, 0),
        sdf.cylinder(0.12, 0.16).scale([d.rx / 0.12, 1, d.rz / 0.12]).at(0, d.y - 0.08, 0),
      );
    const outer = skirted(DOME).intersect(nape(0.124));
    const cavity = skirted(CAV).intersect(nape(0.114));
    const dome = outer.subtract(cavity).intersect(above(0));

    // Face opening: an arch pushed through the front, up to the brow.
    const opening = sdf
      .extrude(
        profile.polygon(
          [
            [-0.092, P(1.36)],
            [0.092, P(1.36)],
            [0.09, P(1.46)],
            [0.074, P(1.49)],
            [0.035, P(1.508)],
            [0, P(1.502)],
            [-0.035, P(1.508)],
            [-0.074, P(1.49)],
            [-0.09, P(1.46)],
          ],
          { smooth: true, samples: 6 },
        ),
        0.3,
        0.006,
      )
      .at(0, 0, 0.19);
    const shell = dome.smoothSubtract(0.006, opening);

    // Brow band: a ring of the dome surface along the tilted rim, bridging over the face opening.
    const band = outer
      .round(0.004)
      .subtract(outer.round(-0.006))
      .intersect(above(0.002))
      .subtract(above(0.03));

    // Nasal guard: a narrow plate from the brow band down the nose bridge, above the nose tip.
    const front = sdf.surfacePoint(outer, [0, P(1.515), 0.5], 0);
    const nasalPlate = sdf
      .extrude(
        profile.polygon(
          [
            [-0.017, P(1.522)],
            [0.017, P(1.522)],
            [0.011, P(1.49)],
            [0.008, P(1.458)],
            [0, P(1.45)],
            [-0.008, P(1.458)],
            [-0.011, P(1.49)],
          ],
          { smooth: true, samples: 6 },
        ),
        0.01,
        0.004,
      )
      .at(0, 0, front[2] + 0.001);

    // Cheek guards: a tapered flap of the skirt surface on each side, in front of the ear.
    const flapOutline = sdf
      .extrude(
        profile.polygon(
          [
            // (-z, y) before the turn to the side view
            [-0.092, P(1.49)],
            [-0.014, P(1.49)],
            [-0.012, P(1.44)],
            [-0.034, P(1.397)],
            [-0.056, P(1.385)],
            [-0.076, P(1.402)],
            [-0.094, P(1.455)],
          ],
          { smooth: true, samples: 6 },
        ),
        0.4,
        0.006,
      )
      .rotateY(90);
    const guards = outer.round(0.002).subtract(cavity).smoothIntersect(0.004, flapOutline);

    // Crest: a raised ridge over the crown from the brow band to the nape.
    const crest = outer
      .round(0.008)
      .subtract(outer.round(-0.003))
      .smoothIntersect(0.004, sdf.box([0.022, 0.22, 0.5], 0.007).at(0, P(1.62), 0))
      .intersect(sdf.halfSpace([0, 1, 0], DOME.y + DOME.ry - 0.002))
      .intersect(above(0.01));

    // Six rivets across the front of the band, probed on the dome surface.
    const bandRivets = [];
    for (const deg of [-66, -44, -22, 22, 44, 66]) {
      const a = (deg * Math.PI) / 180;
      const y = RIM.y0 + 0.016 + RIM.slope * Math.cos(a) * DOME.rz;
      const at = sdf.surfacePoint(outer, [Math.sin(a) * 0.5, y, Math.cos(a) * 0.5], 0.003);
      bandRivets.push(sdf.sphere(0.0065).at(at[0], at[1], at[2]));
    }
    const rivets = sdf.union(...bandRivets);

    // ------------------------------------------------------------------ combine + paint
    const helmet = shell
      .smoothUnion(0.005, band)
      .smoothUnion(0.004, nasalPlate)
      .smoothUnion(0.005, crest)
      .smoothUnion(0.005, guards)
      .smoothUnion(0.005, rivets)
      .paintFn((x, y, z, base) => {
        let c = base;
        // Worn scuffs on the crown only; the shell stays one iron family.
        const crown = Math.min(1, Math.max(0, (y - DOME.y) / 0.09));
        const wear = 0.5 + 0.5 * noise.fbm(x * 26 + 7, y * 26, z * 26 - 3, 3);
        c = mixRgb(c, IRON_HI, 0.45 * crown * crown * Math.max(0, (wear - 0.38) / 0.62));
        return c;
      })
      .paintWhere(cavity.round(0.002), IRON_DARK, 0.004)
      .paintWhere(rivets.round(0.002), IRON_HI, 0.005);

    k.body('iron', helmet, {
      color: '#4a4f55',
      roughness: 0.5,
      metalness: 0.7,
      detail: 0.004,
      textureDensity: 2,
      paintWeight: 2,
      maxTriangles: 8000,
      bump: (x, y, z) => 0.0004 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });
  },
});
