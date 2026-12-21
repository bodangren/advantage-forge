import { mixRgb, profile, rgb, sdf, type Part, type PartTint, type Vec3 } from '../../../../src/index.js';
// Fit the original crest and cheek guards to the Riven head in the local frame.

const C = {
  steel: '#bcc2cb',
  steelDark: '#8e959f',
  gold: '#c69a4e',
  plume: '#c8423e',
  plumeDark: '#8e2a2b',
};

const local = (s: sdf.Shape) => s.at(0, -0.675, 0).scale([0.69, 0.73, 0.76]);

const hard = (s: sdf.Shape) => s.mirror('x', 0);
const PLUME_AT: Vec3 = [0, 0.985, -0.012];

export function knightHelm(tint: PartTint): Part {
  const T = {
    plume: tint('plume', { color: C.plume, follow: 1 }),
    plumeDark: tint('plume', { color: C.plumeDark, follow: 1 }),
    clothBlack: tint('plume', -1), // black in the default look, full in the slot: for paintFn shades
  };

  const helmOuter = sdf.ellipsoid([0.246, 0.275, 0.246]).at(0, 0.69, -0.012);
  const helmInner = sdf.ellipsoid([0.226, 0.255, 0.226]).at(0, 0.69, -0.012);
  const shellOf2 = (s: sdf.Shape) => s.round(0.011).subtract(s.round(-0.01));
  // The face opening: straight across under the brow band, down between the cheek guards,
  // which close in toward the chin. It is wide and high, so the face reads at 128 px.
  const BROW_Y = 0.755;
  const openingProfile = profile.polygon(
    [
      [-0.192, BROW_Y],
      [0.192, BROW_Y],
      [0.2, 0.68],
      [0.184, 0.59],
      [0.148, 0.52],
      [0.122, 0.39],
      [-0.122, 0.39],
      [-0.148, 0.52],
      [-0.184, 0.59],
      [-0.2, 0.68],
    ],
    { smooth: true, samples: 6 },
  );
  const opening = sdf.extrude(openingProfile, 0.5, 0.01).at(0, 0, 0.27);
  // A notch behind each cheek guard separates it from the neck guard.
  const notch = hard(sdf.capsule([0.25, 0.46, -0.045], [0.25, 0.575, -0.045], 0.016));
  // A low comb over the crown, from the crest plate back to the nape.
  const comb = shellOf2(helmOuter)
    .smoothIntersect(0.006, sdf.box([0.024, 0.5, 0.7], 0.01).at(0, 0.9, -0.1))
    .smoothIntersect(0.01, sdf.halfSpace([0, 0, 1], 0.12));
  // The cheek guards: a rolled rim follows the face opening down each cheek to the jaw, and a
  // plate of the helm shell behind it frames the face instead of reading as the back of the dome.
  const rimPoint = (x: number, y: number): Vec3 => {
    // Start near the surface: a far start point slides the projection toward the front pole.
    const p = sdf.surfacePoint(helmOuter, [x, y, 0.2], 0.002);
    return [p[0], p[1], p[2] + 0.008];
  };
  const rimAt = (x: number, y: number, r: number): readonly [number, number, number, number] => {
    const p = rimPoint(x, y);
    return [p[0], p[1], p[2], r];
  };
  // The cheek guards: a rolled rim follows the face opening down each cheek to the jaw, and a
  // plate of the helm shell behind it frames the face instead of reading as the back of the dome.
  const rim = hard(
    sdf.chain(
      [
        rimAt(0.185, 0.73, 0.017),
        rimAt(0.19, 0.68, 0.019),
        rimAt(0.183, 0.63, 0.019),
        rimAt(0.172, 0.575, 0.018),
        rimAt(0.14, 0.52, 0.016),
        rimAt(0.126, 0.46, 0.015),
        rimAt(0.118, 0.41, 0.012),
      ],
      0.006,
    ),
  );
  const guardPlate = sdf
    .extrude(profile.offsetProfile(openingProfile, 0.062), 0.5, 0.014)
    .subtract(sdf.extrude(openingProfile, 0.5, 0.014))
    .at(0, 0, 0.27)
    .smoothIntersect(0.008, helmOuter.round(0.024).subtract(helmOuter.round(-0.016)))
    .intersect(sdf.halfSpace([0, -1, 0], -0.44))
    .round(0.005);
  const guardBand = guardPlate.smoothUnion(0.008, rim);
  const helm = helmOuter
    .smoothUnion(0.008, comb)
    .subtract(helmInner)
    .smoothSubtract(0.006, opening, notch)
    .intersect(sdf.halfSpace([0, -1, 0], -0.49))
    .paintWhere(helmInner.round(0.005), C.steelDark, 0.01);

  // Gold: the wide brow band, the pointed crest plate over it, ear discs, and the finial.
  const shellOf = (s: sdf.Shape, out: number, inn: number) => s.round(out).subtract(s.round(-inn));
  // Smooth intersections: hard cuts leave crumpled side walls that metal highlights exaggerate.
  const band = shellOf(helmOuter, 0.014, 0.018)
    .smoothIntersect(0.006, sdf.box([0.9, 0.06, 0.9], 0.012).at(0, BROW_Y + 0.008, 0))
    .smoothSubtract(0.004, opening);
  // The crest plate: a pentagon that points down between the brows, as the identity reference shows.
  const crest = shellOf(helmOuter, 0.018, 0.018).smoothIntersect(
    0.004,
    sdf
      .extrude(
        profile.polygon([
          [0, BROW_Y - 0.088],
          [0.062, BROW_Y - 0.012],
          [0.056, BROW_Y + 0.105],
          [-0.056, BROW_Y + 0.105],
          [-0.062, BROW_Y - 0.012],
        ]),
        0.4,
        0.006,
      )
      .at(0, 0, 0.3),
  );
  const earAt = sdf.surfacePoint(helmOuter, [0.3, 0.635, 0.02], 0.004);
  const earDisc = hard(
    sdf
      .cylinder(0.052, 0.024, 0.01)
      .union(sdf.sphere(0.017).at(0, 0.014, 0))
      .rotateZ(-90)
      .at(...earAt),
  );
  const crownAt = sdf.surfacePoint(helmOuter, [0, 1.1, -0.012], 0);
  const finial = sdf
    .union(sdf.cylinder(0.034, 0.03, 0.008).at(0, 0.01, 0), sdf.cylinder(0.024, 0.02, 0.006).at(0, 0.03, 0))
    .at(...crownAt);

  // Plume: a fan of separate feather tufts in bright livery red. Each tuft rises from the
  // finial, sweeps back and to the right (-X), and droops at its tip. The tufts meet only at
  // their roots, so the fan reads as feathers and not as one blob.
  const feather = (dx: number, dz: number, h: number, r: number) =>
    sdf.chain(
      [
        [PLUME_AT[0], PLUME_AT[1], PLUME_AT[2], r * 0.5],
        [PLUME_AT[0] + dx * 0.26, PLUME_AT[1] + h * 0.6, PLUME_AT[2] + dz * 0.3, r * 0.8],
        [PLUME_AT[0] + dx * 0.7, PLUME_AT[1] + h * 0.98, PLUME_AT[2] + dz * 0.75, r],
        [PLUME_AT[0] + dx * 1.1, PLUME_AT[1] + h * 0.88, PLUME_AT[2] + dz * 1.05, r * 0.55],
        [PLUME_AT[0] + dx * 1.3, PLUME_AT[1] + h * 0.66, PLUME_AT[2] + dz * 1.25, r * 0.14],
      ],
      0.009,
    );
  const feathers = sdf
    .smoothUnion(
      0.006,
      feather(-0.2, -0.02, 0.2, 0.026),
      feather(-0.19, -0.07, 0.24, 0.028),
      feather(-0.16, -0.11, 0.27, 0.029),
      feather(-0.11, -0.13, 0.29, 0.03),
      feather(-0.06, -0.1, 0.3, 0.031),
      feather(-0.02, -0.06, 0.28, 0.03),
      feather(0.02, -0.02, 0.25, 0.028),
      feather(0.05, 0.02, 0.21, 0.026),
      feather(0.08, 0.06, 0.17, 0.022),
      feather(-0.22, 0.03, 0.17, 0.022),
      feather(-0.17, 0.07, 0.2, 0.024),
      feather(-0.12, 0.1, 0.22, 0.026),
      feather(-0.06, 0.12, 0.21, 0.024),
      feather(0.0, 0.1, 0.18, 0.022),
      feather(-0.1, 0.0, 0.32, 0.032),
      feather(-0.04, 0.03, 0.34, 0.033),
      feather(0.02, 0.06, 0.3, 0.03),
      feather(-0.08, 0.05, 0.26, 0.028),
      feather(0.04, -0.04, 0.26, 0.028),
      feather(-0.14, -0.04, 0.27, 0.029),
    )
    .paintWhere(sdf.sphere(0.075).at(...PLUME_AT), T.plumeDark, 0.05)
    .paintFn((x, y, z, base) =>
      Math.sin(Math.atan2(x - PLUME_AT[0], z - PLUME_AT[2]) * 30 + y * 44) > 0.7 ? mixRgb(base, rgb(T.clothBlack), 0.18) : base,
    );

  // Under the helm: the inside of the shell and the face opening, for hair.
  const inside = helmInner.round(-0.003).union(opening.round(-0.008).intersect(helmOuter.round(-0.002)));

  return {
    name: 'knight-helm',
    bodies: [
      { name: 'helm', shape: local(helm.union(guardBand)), options: { color: C.steel, roughness: 0.4, metalness: 0.8 }, bone: 'head' },
      {
        name: 'helm-gold',
        shape: local(sdf.union(band, crest, earDisc, finial)),
        options: { color: C.gold, roughness: 0.3, metalness: 0.9, detail: 0.0035 },
        bone: 'head',
      },
      { name: 'feathers', shape: local(feathers), options: { color: T.plume, roughness: 0.8, detail: 0.004 }, bone: 'head' },
    ],
    regions: { inside: local(inside) },
  };
}
