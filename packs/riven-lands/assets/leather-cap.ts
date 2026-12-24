import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — leather cap, ported from the Chibi Quest leather-cap for Riven Lands.
 *
 * Role: head armor of the Riven avatar; `head` socket at fit scale 1, the same size as the pickup.
 * One idea: a snug hardened-leather skull cap — six stitched panels, a thick riveted brow band,
 *   a short stiff peak, two ear flaps, and a tarnished brass button.
 * Fit: the dome is a closed shell round the built hair of the frozen body
 *   (`packs/riven-lands/fit.md`, Frozen body): the hair keeps its full form under the cap. The rim
 *   plane stands at y 1.52 over the brow and 1.44 at the nape, above the eyes and the ears.
 * Frame: the lowest point stands on y = 0; the head socket point sits at `HC`.
 */

const LEATHER = rgb('#62452f');
const DARK = rgb('#3c291b');
const LIGHT = rgb('#836247');
const STITCH = rgb('#a8916f');

const DOME = { y: 1.494, z: -0.007, rx: 0.11, ry: 0.1225, rz: 0.135 };
const RIM = { y0: 1.484, slope: 0.3 };
const BOTTOM = RIM.y0 + RIM.slope * (DOME.z - DOME.rz * 0.94);
const HC = 1.44 - BOTTOM;
const P = (wornY: number) => wornY - BOTTOM;

const above = (up: number) => {
  const n = Math.hypot(1, RIM.slope);
  return sdf.halfSpace([0, -1 / n, RIM.slope / n], -(P(RIM.y0) + up) / n);
};

export default defineAsset({
  name: 'leather-cap',
  description:
    'Snug hardened-leather skull cap for Riven Lands: six stitched panels, a riveted brow band, a short stiff peak, and a brass button.',
  detail: 0.004,
  reference: 'docs/item-mockups/leather-cap-mock.jpg',
  texture: { size: 1024 },
  equip: { slot: 'head', origin: [0, HC, 0] },

  build(k) {
    const dome = sdf.ellipsoid([DOME.rx, DOME.ry, DOME.rz]).at(0, P(DOME.y), DOME.z);
    const inside = sdf.ellipsoid([DOME.rx - 0.0065, DOME.ry - 0.0065, DOME.rz - 0.0065]).at(0, P(DOME.y), DOME.z);
    const panel = (x: number, z: number) => {
      const a = Math.atan2(x, z - DOME.z) * (3 / Math.PI);
      return Math.abs(a - Math.round(a)) * (Math.PI / 3) * Math.hypot(x, z - DOME.z);
    };
    const crown = dome.subtract(inside).intersect(above(0)).paintFn((x, y, z) => {
      const n = 0.5 + 0.5 * noise.fbm(x * 40, y * 40, z * 40, 3);
      let c = mixRgb(LEATHER, DARK, 0.45 * n);
      c = mixRgb(c, LIGHT, 0.5 * Math.min(1, Math.max(0, (y - P(1.56)) / 0.05)));
      const d = panel(x, z);
      if (d < 0.0028) return DARK;
      if (d > 0.0052 && d < 0.0075 && Math.sin(y * 900) > 0.1) return STITCH;
      return c;
    });
    k.body('crown', crown, {
      color: '#62452f',
      roughness: 0.68,
      metalness: 0,
      detail: 0.004,
      textureDensity: 2,
      paintWeight: 2,
      maxTriangles: 4600,
      bump: (x, y, z) =>
        -0.0012 * Math.max(0, 1 - panel(x, z) / 0.004) + 0.0004 * noise.fbm(x * 120, y * 120, z * 120, 2),
    });

    const ring = dome.round(0.0045).subtract(dome.round(-0.005)).intersect(above(0)).subtract(above(0.024));
    const peak = sdf
      .ellipsoid([0.072, 0.0075, 0.042])
      .rotateX(12)
      .at(0, P(RIM.y0 + RIM.slope * 0.12 + 0.003), 0.126)
      .subtract(inside)
      .intersect(sdf.halfSpace([0, 0, -1], -0.09));
    const flaps = sdf
      .extrude(
        profile.polygon(
          [
            [-0.04, P(1.492)],
            [0.034, P(1.494)],
            [0.028, P(1.45)],
            [0.012, P(1.42)],
            [-0.01, P(1.417)],
            [-0.033, P(1.437)],
          ],
          { smooth: true, samples: 6 },
        ),
        0.0085,
        0.0038,
      )
      .rotateY(90)
      .at(0.1135, 0, 0)
      .mirror('x');
    k.body('band', sdf.smoothUnion(0.005, ring, peak, flaps).paintFn((x, y, z) => {
      const n = 0.5 + 0.5 * noise.fbm(x * 50, y * 50, z * 50, 3);
      let c = mixRgb(DARK, LEATHER, 0.45 * n);
      const h = y - RIM.slope * z - P(RIM.y0);
      if (Math.abs(h - 0.0035) < 0.0013 || Math.abs(h - 0.0205) < 0.0013) c = mixRgb(c, STITCH, Math.sin(Math.atan2(x, z) * 90) > 0 ? 0.7 : 0);
      return c;
    }), {
      color: '#3c291b',
      roughness: 0.62,
      metalness: 0,
      detail: 0.004,
      textureDensity: 2,
      paintWeight: 2,
      maxTriangles: 3200,
      bump: (x, y, z) => 0.0006 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });

    const rivets = [-140, -92, -52, 52, 92, 140].flatMap((deg) => {
      const a = (deg * Math.PI) / 180;
      const y = P(RIM.y0) + 0.012 + RIM.slope * (DOME.z + Math.cos(a) * DOME.rz);
      const at = sdf.raycast(dome.round(0.0045), [Math.sin(a) * 0.4, y, DOME.z + Math.cos(a) * 0.4], [-Math.sin(a), 0, -Math.cos(a)]);
      return at ? [sdf.sphere(0.0048).at(at[0], at[1], at[2])] : [];
    });
    const button = sdf.ellipsoid([0.015, 0.008, 0.015]).at(0, P(DOME.y + DOME.ry) + 0.0015, DOME.z);
    k.body('button', sdf.union(button, ...rivets), {
      color: '#927640',
      roughness: 0.42,
      metalness: 0.85,
      detail: 0.003,
      maxTriangles: 700,
    });
  },
});
