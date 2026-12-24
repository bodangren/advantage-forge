import { defineAsset, mixRgb, noise, rgb, sdf, Sdf } from '../../../src/index.js';
import { RIVEN } from './parts/humanoid-kind.js';

/**
 * Design note — steel pauldron, the Riven Lands port of equipment/armor/shoulder-armor.
 * Role: the `shoulders` piece; the socket copies it to the other arm. Read at 128 px and 51 px.
 * One idea: a domed cap over three overlapping lames that step down the upper arm, each with a
 *   pale rolled rim and brass rivets, held by one leather arm strap.
 * Fit: built round the upper arm of the frozen body, on the line from the shoulder to the end of
 *   the tunic sleeve. The inner face stands clear of the arm and the sleeve; the side that faces the
 *   trunk is cut away. It moves with the upper arm.
 * Palette: steel #8a9098 / #5f656d, rim #b8bdc3, rivets #a98d52, strap #4a3220.
 */
const STEEL = rgb('#8a9098');
const DARK = rgb('#5f656d');

const S = 1.25;
/** The part point that lies on the shoulder joint; the strap then stands on y = 0 in the display. */
const ORIGIN = 0.182;
const J = RIVEN.shoulder;
/** A point on the built upper arm: the middle of the tunic sleeve end, which hangs almost straight. */
const SLEEVE_END = [0.173, 1.12, -0.008] as const;
const len = Math.hypot(SLEEVE_END[0] - J[0], SLEEVE_END[1] - J[1], SLEEVE_END[2] - J[2]);
const AXIS = [(SLEEVE_END[0] - J[0]) / len, (SLEEVE_END[1] - J[1]) / len, (SLEEVE_END[2] - J[2]) / len] as const;
/** A point `t` meters down the arm axis from the joint, as an offset from the joint. */
const along = (t: number): [number, number, number] => [AXIS[0] * t, AXIS[1] * t, AXIS[2] * t];
/** The half-space at or below `t` meters down the arm. */
const above = (t: number) => sdf.halfSpace([AXIS[0], AXIS[1], AXIS[2]], t);
const below = (t: number) => sdf.halfSpace([-AXIS[0], -AXIS[1], -AXIS[2]], -t);
/** A worn shape, given as offsets from the joint, in the part frame. */
const part = (s: Sdf) => s.scale(S).at(0, ORIGIN, 0);

/** A round tube of radius `r0` to `r1` along the arm, from `t0` to `t1`. */
const tube = (t0: number, t1: number, r0: number, r1: number) => sdf.cone(along(t0), along(t1), r0, r1);
/** One lame: a wall of a tube, cut square to the arm at both ends. */
const lame = (t0: number, t1: number, r0: number, r1: number, wall = 0.006) =>
  tube(t0 - 0.03, t1 + 0.03, r0, r1)
    .subtract(tube(t0 - 0.06, t1 + 0.06, r0 - wall, r1 - wall))
    .intersect(above(t1))
    .intersect(below(t0));
/** The cut on the trunk side: the plates keep the part of each ring that faces away. */
const outward = (limit: number) => sdf.halfSpace([-1, -0.25, 0], limit);

const LAMES = [
  [0.03, 0.067, 0.064, 0.064],
  [0.057, 0.094, 0.061, 0.061],
  [0.084, 0.122, 0.058, 0.057],
] as const;

export default defineAsset({
  name: 'shoulder-armor',
  description: 'A steel pauldron: a domed shoulder cap over three overlapping lames with pale rims, brass rivets, and a leather arm strap.',
  detail: 0.003,
  texture: { size: 1024 },
  equip: { slot: 'shoulders', fitScale: S, origin: [0, ORIGIN, 0] },

  build(k) {
    // The domed cap: a shell of an ellipsoid on the shoulder, open below.
    const dome = (grow: number) => sdf.ellipsoid([0.066 + grow, 0.068 + grow, 0.072 + grow]).at(0.004, -0.008, -0.004);
    const cap = dome(0.004).subtract(dome(-0.004)).intersect(above(0.042)).intersect(outward(0.026));
    const lames = LAMES.map(([t0, t1, r0, r1]) => lame(t0, t1, r0, r1).intersect(outward(0.016)));
    const plates = sdf.union(cap, ...lames);
    const paint = (x: number, y: number, z: number) => mixRgb(STEEL, DARK, 0.15 + 0.4 * (0.5 + 0.5 * noise.fbm(x * 24, y * 24, z * 24, 2)));
    k.body('plates', part(plates).paintFn(paint), {
      color: '#8a9098',
      roughness: 0.38,
      metalness: 0.8,
      detail: 0.0038,
      maxTriangles: 6000,
      bump: (x, y, z) => 0.0005 * noise.fbm(x * 60, y * 60, z * 60, 2),
    });

    // Pale rolled rims on the lower edge of each plate.
    const rims = [
      dome(0.0065).subtract(dome(-0.004)).intersect(above(0.044)).intersect(below(0.033)).intersect(outward(0.026)),
      ...LAMES.map(([, t1, , r1]) => lame(t1 - 0.009, t1 + 0.002, r1 + 0.0025, r1 + 0.0025, 0.007).intersect(outward(0.016))),
    ];
    k.body('rims', part(sdf.union(...rims)), { color: '#b8bdc3', roughness: 0.3, metalness: 0.9, detail: 0.0038, maxTriangles: 2800 });

    // Rivets: three on the cap and two on each lame, probed on the plate faces.
    const rivets: Sdf[] = [];
    const rivet = (t: number, angle: number) => {
      const c = along(t);
      const d: [number, number, number] = [Math.cos(angle), 0, Math.sin(angle)];
      const hit = sdf.raycast(plates, [c[0] + d[0] * 0.2, c[1], c[2] + d[2] * 0.2], [-d[0], 0, -d[2]]);
      if (hit) rivets.push(sdf.sphere(0.0062).at(hit[0], hit[1], hit[2]));
    };
    for (const a of [-0.75, 0, 0.75]) rivet(0.015, a);
    for (const [t0] of LAMES) for (const a of [-0.9, 0.9]) rivet(t0 + 0.02, a);
    k.body('rivets', part(sdf.union(...rivets)), { color: '#a98d52', roughness: 0.38, metalness: 1, detail: 0.003, maxTriangles: 900 });

    // One strap round the upper arm below the last lame, with a small buckle plate.
    const strap = lame(0.122, 0.14, 0.0545, 0.054, 0.007).intersect(outward(0.03));
    const buckle = sdf.box([0.012, 0.022, 0.024], 0.004).at(...along(0.131)).at(0.053, 0, 0.012);
    k.body('strap', part(sdf.union(strap, buckle)), { color: '#4a3220', roughness: 0.7, metalness: 0, detail: 0.0035, maxTriangles: 1400 });
  },
});
