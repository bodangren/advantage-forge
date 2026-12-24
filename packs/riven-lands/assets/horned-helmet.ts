import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — horned helmet, ported from the Chibi Quest horned-helmet for Riven Lands.
 *
 * Role: head armor of the Riven avatar; `head` socket at fit scale 1, the same size as the pickup.
 * One idea: a dark iron strap helm with a low peak — four riveted pale straps, a nasal plate, a
 *   face-framing cheek plate on each side, and two ringed ox horns in iron sockets that
 *   sweep out and curl up. The horns are the silhouette.
 * Fit: a closed shell over the built head of the frozen body (`packs/riven-lands/fit.md`, Frozen
 *   body); it hides the hair. The tilted rim lies on the brow at the front (above the eyes at
 *   y 1.458) and covers the nape at the back.
 * Frame: the lowest point stands on y = 0; the head socket point sits at `HC`.
 */

const STRAP = rgb('#7d776b');
const IRON_DARK = rgb('#2b2e32');
const IRON_HI = rgb('#a9a8a0');
const HORN = rgb('#cbbd96');
const HORN_DARK = rgb('#4b3b2a');
const HORN_MID = rgb('#97805a');

/** The lowest worn point: the bottom of the cheek plates. */
const BOTTOM = 1.381;
const HC = 1.44 - BOTTOM;
const P = (wornY: number) => wornY - BOTTOM;
// A 15 mm wall: the reduced outer mesh must stay nearer the outside than the inside when it bakes.
const DOME = { y: P(1.497), rx: 0.125, ry: 0.119, rz: 0.132 };
const CAV = { y: P(1.497), rx: 0.11, ry: 0.104, rz: 0.117 };
/** The rim: a plane through worn y 1.458 at z 0, higher over the brow and lower at the nape. */
const RIM = { y0: P(1.458), slope: 0.45 };
const above = (up: number) => {
  const n = Math.hypot(1, RIM.slope);
  return sdf.halfSpace([0, -1 / n, RIM.slope / n], -(RIM.y0 + up) / n);
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** The horn on the left side (+x): worn height, and a radius that tapers to the tip. */
const HORN_PATH = [
  [0.092, P(1.53), -0.006, 0.03],
  [0.158, P(1.534), -0.004, 0.027],
  [0.204, P(1.568), 0.002, 0.021],
  [0.224, P(1.622), 0.012, 0.0135],
  [0.214, P(1.678), 0.028, 0.0035],
] as const;

/** The share of the horn length (0 root, 1 tip) of the path point nearest to (x, y, z). */
const along = (x: number, y: number, z: number) => {
  let best = Infinity;
  let at = 0;
  for (let i = 0; i < HORN_PATH.length - 1; i += 1) {
    const [a, b] = [HORN_PATH[i]!, HORN_PATH[i + 1]!];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const t = clamp01(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2));
    const q = Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t);
    if (q < best) {
      best = q;
      at = (i + t) / (HORN_PATH.length - 1);
    }
  }
  return at;
};

export default defineAsset({
  name: 'horned-helmet',
  description:
    'Dark iron strap helm for Riven Lands with two ringed ox horns in iron sockets, riveted pale straps, a nasal plate, and cheek plates.',
  detail: 0.004,
  reference: 'docs/item-mockups/horned-helmet-mock.jpg',
  texture: { size: 1024 },
  equip: { slot: 'head', origin: [0, HC, 0], hides: ['hair'] },

  build(k) {
    // ------------------------------------------------------------------ shell
    const nape = (back: number) => {
      const s = 0.6;
      const n = Math.hypot(s, 1);
      return sdf.halfSpace([0, -s / n, -1 / n], (back - s * P(1.46)) / n);
    };
    // One revolved profile, not a union of two solids: a union gives wrong depths inside, and the
    // bands and straps cut from those depths tear.
    const skirted = (d: { y: number; rx: number; ry: number; rz: number }) =>
      sdf
        .revolve(
          profile.polygon(
            [
              ...Array.from({ length: 17 }, (_, i) => {
                const a = ((16 - i) / 16) * (Math.PI / 2);
                return [i === 0 ? 0 : d.rx * Math.cos(a), d.y + d.ry * Math.sin(a)] as [number, number];
              }),
              [d.rx, d.y - 0.16],
              // Past the axis, so that no edge of the outline lies on the axis inside the solid.
              [-d.rx, d.y - 0.16],
              [-d.rx, d.y + d.ry],
            ],
          ),
        )
        .scale([1, 1, d.rz / d.rx]);
    const peak = sdf.cone([0, DOME.y + 0.082, -0.004], [0, DOME.y + 0.14, -0.006], 0.05, 0.007);
    const outer = sdf.smoothUnion(0.03, skirted(DOME), peak).smoothIntersect(0.02, nape(0.129));
    const cavity = skirted(CAV).smoothIntersect(0.02, nape(0.114));
    const opening = sdf
      .extrude(
        profile.polygon(
          [
            [-0.092, P(1.36)],
            [0.092, P(1.36)],
            [0.09, P(1.462)],
            [0.074, P(1.494)],
            [0.035, P(1.51)],
            [0, P(1.504)],
            [-0.035, P(1.51)],
            [-0.074, P(1.494)],
            [-0.09, P(1.462)],
          ],
          { smooth: true, samples: 6 },
        ),
        0.3,
        0.006,
      )
      .at(0, 0, 0.19);
    const shell = outer.subtract(cavity).intersect(above(0)).smoothSubtract(0.006, opening);

    // ------------------------------------------------------------------ straps, band, nasal
    const skin = outer.round(0.0055).subtract(outer.round(-0.006));
    const band = skin.intersect(above(0.002)).subtract(above(0.031));
    const straps = skin
      .intersect(
        sdf.union(
          sdf.box([0.026, 0.4, 0.5], 0.004).at(0, DOME.y + 0.1, 0),
          sdf.box([0.5, 0.4, 0.024], 0.004).at(0, DOME.y + 0.1, -0.004),
        ),
      )
      .intersect(above(0.012));
    const front = sdf.surfacePoint(outer, [0, P(1.517), 0.5], 0);
    const nasal = sdf
      .extrude(
        profile.polygon(
          [
            [-0.018, P(1.53)],
            [0.018, P(1.53)],
            [0.0095, P(1.49)],
            [0.0075, P(1.464)],
            [0.015, P(1.447)],
            [0, P(1.429)],
            [-0.015, P(1.447)],
            [-0.0075, P(1.464)],
            [-0.0095, P(1.49)],
          ],
          { samples: 4 },
        ),
        0.01,
        0.0035,
      )
      .at(0, 0, front[2] + 0.002);

    // Cheek plates in front of the ears. The tilted band itself closes the nape.
    const flapOutline = sdf
      .extrude(
        profile.polygon(
          [
            // (-z, y) before the turn to the side view
            [-0.09, P(1.49)],
            [-0.012, P(1.49)],
            [-0.016, P(1.44)],
            [-0.042, P(1.39)],
            [-0.062, P(1.382)],
            [-0.07, P(1.42)],
            [-0.094, P(1.46)],
          ],
          { samples: 4 },
        ),
        0.4,
        0.005,
      )
      .rotateY(90);
    const cheeks = outer.round(0.003).subtract(cavity).smoothIntersect(0.004, flapOutline);

    // ------------------------------------------------------------------ horn sockets and rivets
    const socket = sdf
      .union(
        sdf.cone([0.096, P(1.53), -0.006], [0.147, P(1.533), -0.004], 0.0385, 0.033),
        sdf.torus(0.029, 0.0075).rotateZ(-86).at(0.147, P(1.533), -0.004),
      )
      .subtract(cavity)
      .mirror('x');

    const rivetAt = (from: [number, number, number]) => {
      const at = sdf.raycast(outer.round(0.0055), from, [-from[0], DOME.y - from[1], -from[2]]);
      return at ? [sdf.sphere(0.0068).at(at[0], at[1], at[2])] : [];
    };
    const bandRivets = [-150, -112, -68, -44, -22, 22, 44, 68, 112, 150].flatMap((deg) => {
      const a = (deg * Math.PI) / 180;
      const y = RIM.y0 + 0.0165 + RIM.slope * Math.cos(a) * DOME.rz;
      const reach = 0.4;
      const at = sdf.raycast(outer.round(0.0055), [Math.sin(a) * reach, y, Math.cos(a) * reach], [-Math.sin(a), 0, -Math.cos(a)]);
      return at ? [sdf.sphere(0.0068).at(at[0], at[1], at[2])] : [];
    });
    const strapRivets = [35, 65].flatMap((deg) => {
      const e = (deg * Math.PI) / 180;
      const c = Math.cos(e) * 0.4;
      const h = DOME.y + Math.sin(e) * 0.4;
      return [...rivetAt([0, h, c]), ...rivetAt([0, h, -c])];
    });
    const rivets = sdf.union(...bandRivets, ...strapRivets);

    const raised = sdf.union(band, straps);
    const helmet = shell
      .smoothUnion(0.003, band)
      .smoothUnion(0.003, straps)
      .smoothUnion(0.004, nasal)
      .smoothUnion(0.004, cheeks)
      .smoothUnion(0.004, socket)
      .smoothUnion(0.003, rivets)
      .paintFn((x, y, z, base) => {
        const wear = 0.5 + 0.5 * noise.fbm(x * 30 + 7, y * 30, z * 30 - 3, 3);
        let c = mixRgb(IRON_DARK, base, clamp01(wear * 1.5 - 0.1));
        c = mixRgb(c, IRON_HI, 0.35 * clamp01((y - DOME.y - 0.05) / 0.08) * clamp01(wear * 2 - 0.9));
        return c;
      })
      .paintWhere(raised.round(0.0008), STRAP, 0.0015)
      .paintWhere(socket.round(0.001), STRAP, 0.0015)
      .paintWhere(rivets.round(0.0012), IRON_HI, 0.0015)
      .paintWhere(cavity.round(0.0015), IRON_DARK, 0.002);
    k.body('iron', helmet, {
      color: '#474b50',
      roughness: 0.48,
      metalness: 0.75,
      detail: 0.004,
      textureDensity: 2,
      paintWeight: 2,
      maxTriangles: 3660,
      bump: (x, y, z) => 0.0005 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });

    // ------------------------------------------------------------------ horns
    const horns = sdf
      .chain(HORN_PATH.map((p) => [...p] as [number, number, number, number]), 0.012)
      .subtract(cavity)
      .mirror('x')
      .paintFn((x, y, z) => {
        const s = along(Math.abs(x), y, z);
        const grain = noise.fbm(x * 35, y * 35, z * 35, 2);
        let c = mixRgb(HORN, HORN_MID, clamp01(0.25 + grain + 0.6 * (0.35 - s)));
        c = mixRgb(c, HORN_DARK, clamp01((s - 0.62) / 0.25));
        // Three growth rings near the root.
        if (s < 0.5 && Math.sin(s * 70) > 0.8) c = mixRgb(c, HORN_DARK, 0.4);
        return c;
      });
    k.body('horn', horns, {
      color: '#cbbd96',
      roughness: 0.45,
      metalness: 0,
      detail: 0.0038,
      textureDensity: 1.6,
      paintWeight: 1,
      maxTriangles: 900,
      bump: (x, y, z) => 0.0006 * Math.sin(along(Math.abs(x), y, z) * 70) + 0.0002 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });
  },
});
