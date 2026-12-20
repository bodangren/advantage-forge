import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — iron helmet, ported from the Chibi Quest iron-helmet (equipment/armor/
 * iron-helmet) as the Riven fit proof.
 *
 * Role: head armor for the Riven Lands avatar; worn in the `head` socket at fit scale 1
 *   (`packs/riven-lands/sockets.ts`), and shown as a pickup at the same size.
 * Fit rule (docs/equipment-fit.md, Rules that the reworks found): the worn piece is built around
 *   the Riven body that it covers. The dome follows the Riven head ellipsoid
 *   (`packs/riven-lands/fit.md`, `head center` y 1.44, radii 0.13, 0.16, 0.15) grown outward, with
 *   the outer crown at y 1.601 (the fit proof pins the worn top within 0.005 m of the crown 1.60)
 *   and the rim 0.10 m below the head center (worn y 1.34). The dome is a closed ellipsoid shell:
 *   a bowl open at the rim, with a wall of 0.014 to 0.022 m.
 * The face is open below the brow band: the Riven nose (a grown tip at z 0.204) and the carved jaw
 *   go beyond the head ellipsoid, so a face opening cut from the rim to the brow band keeps them
 *   outside the shell. A brow band ring bridges over the opening, a nasal plate hangs from it
 *   above the nose, and two shell guards ride the dome at 60 degrees over the cheeks and ears.
 * Piece frame: the rim stands on y = 0 and the head center sits at `HC` (0.10 m above the rim), so
 *   the display stands on the ground and `equip.origin` is the head center. Worn, the head center
 *   lands on the head socket point (0, 1.44, 0).
 * Palette: one iron family — body #4a4f55, shadow #363a3f inside, worn highlight #a8acb1 scuffed
 *   on the crown and on every rivet.
 */

const IRON = rgb('#4a4f55');
const IRON_DARK = rgb('#363a3f');
const IRON_HI = rgb('#a8acb1');

/** The Riven head center in the piece frame: 0.10 m above the rim (worn y 1.34). */
const HC = 0.10;
/** The dome: an ellipsoid shell around the head, grown outward, crown at y 0.261 (worn 1.601). */
const DOME = { y: HC - 0.0005, rx: 0.16, ry: 0.1615, rz: 0.17 };
/** The cavity: the head room, 0.006 to 0.022 m clear of the skin everywhere but the crown cap. */
const CAV = { y: HC - 0.0005, rx: 0.138, ry: 0.152, rz: 0.156 };
const BAND_Y = HC + 0.06; // brow band center, worn y 1.50 (above the eyes at 1.43)

export default defineAsset({
  name: 'iron-helmet',
  description:
    'Open iron nasal helm for the Riven Lands avatar: a round riveted brow band, a crest ridge over the crown, a ridged nasal plate, and two cheek guards, built around the Riven head.',
  detail: 0.004,
  texture: { size: 1024 },
  equip: { slot: 'head', origin: [0, HC, 0], hides: ['hair'] },

  build(k) {
    const outer = sdf.ellipsoid([DOME.rx, DOME.ry, DOME.rz]).at(0, DOME.y, 0);
    const cavity = sdf.ellipsoid([CAV.rx, CAV.ry, CAV.rz]).at(0, CAV.y, 0);

    // The dome: a closed ellipsoid wall, open at the rim (y = 0, worn 1.34).
    const dome = outer.subtract(cavity).intersect(sdf.halfSpace([0, -1, 0], 0));

    // Face opening: a smooth stencil pushed through the front, from the rim up to the brow band.
    // It keeps the nose (tip z 0.204), the carved jaw, and the chin outside the shell.
    const opening = sdf
      .extrude(
        profile.polygon(
          [
            [-0.085, -0.04],
            [0.085, -0.04],
            [0.085, 0.02],
            [0.075, 0.09],
            [0.05, 0.145],
            [0, 0.16],
            [-0.05, 0.145],
            [-0.075, 0.09],
            [-0.085, 0.02],
          ],
          { smooth: true, samples: 6 },
        ),
        0.5,
        0.01,
      )
      .at(0, 0, 0.27);
    const shell = dome.smoothSubtract(0.008, opening);

    // Brow band: a ring of the dome surface grown 0.006, bridging over the face opening.
    const band = outer
      .round(0.006)
      .subtract(outer.round(-0.005))
      .smoothIntersect(0.005, sdf.box([0.5, 0.042, 0.5], 0.01).at(0, BAND_Y, 0));

    // Nasal guard: a short shield plate riding the dome front, ending above the nose tip.
    const front = sdf.surfacePoint(outer, [0, HC + 0.02, 0.5], 0);
    const nasalPlate = sdf
      .extrude(
        profile.polygon(
          [
            [-0.034, BAND_Y - 0.005],
            [0.034, BAND_Y - 0.005],
            [0.03, HC + 0.02],
            [0.02, HC + 0.0],
            [0, HC - 0.01],
            [-0.02, HC + 0.0],
            [-0.03, HC + 0.02],
          ],
          { smooth: true, samples: 6 },
        ),
        0.024,
        0.006,
      )
      .at(0, 0, front[2]);

    // Cheek guards: shell segments of the dome at 60 degrees, riding the surface down past the rim.
    const guard = (side: 1 | -1): sdf.Shape => {
      const a = (side * 60 * Math.PI) / 180;
      const p = sdf.surfacePoint(outer, [Math.sin(a) * 0.5, HC - 0.05, Math.cos(a) * 0.5], 0);
      return outer
        .round(0.028)
        .subtract(outer)
        .smoothIntersect(0.006, sdf.box([0.1, 0.2, 0.3], 0.02).rotateY(side * 60).at(p[0], p[1], p[2]));
    };
    const guards = sdf.union(guard(1), guard(-1));

    // Crest: a raised ridge from the brow band over the crown, capped below the dome top so the
    // worn crown stays at 1.601.
    const crest = outer
      .round(0.014)
      .subtract(outer.round(-0.002))
      .smoothIntersect(0.005, sdf.box([0.026, 0.26, 0.5], 0.008).at(0, HC + 0.17, 0))
      .intersect(sdf.halfSpace([0, 1, 0], HC + 0.157));

    // Six rivets across the front of the band, probed on the dome surface.
    const bandRivets = [];
    for (const deg of [-70, -45, -20, 20, 45, 70]) {
      const a = (deg * Math.PI) / 180;
      const at = sdf.surfacePoint(outer, [Math.sin(a) * 0.5, BAND_Y, Math.cos(a) * 0.5], 0.004);
      bandRivets.push(sdf.sphere(0.009).at(at[0], at[1], at[2]));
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
        const crown = Math.min(1, Math.max(0, (y - HC + 0.03) / 0.09));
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
