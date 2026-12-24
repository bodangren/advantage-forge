import { defineAsset, mixRgb, noise, rgb, sdf, type Sdf, type Vec3 } from '../../../src/index.js';

/**
 * Design note - Riven Lands dead tree, from mockups/game-set/dead-tree.jpg (fix round 2).
 *
 * Role: background mood accent that reads as a stark bare tree against the leafy border trees.
 *   Seen at sprite size (128 px), so the silhouette does the work.
 * Kept from the first Riven build: the gnarled trunk with flared roots, the progressive fork
 *   rhythm, the grey-brown bark language, the one dull moss patch, and the body names `wood`
 *   and `moss`.
 * Round-2 fixes (review-batch12, 5.6 -> bar 7.0): the first build read as a pruned stump —
 *   five short branches with flat yellow saw cuts. Now the trunk is thinner and curved, every
 *   branch runs a tapered chain that bends twice and forks into two or three thin twigs, and
 *   all tips taper to points. One broken stub keeps a small splintered end in grey-brown; the
 *   bark sits toward grey like the reference snag.
 * Rig/animation: none.
 */

const bark = rgb('#575046');
const barkDark = rgb('#3f3a33');
const barkDeep = rgb('#2b2723');
const barkLight = rgb('#6e6759');
const splinter = rgb('#8a7a5c');
const splinterDark = rgb('#6a5f4c');
const mossMid = rgb('#5a6b45');
const mossDeep = rgb('#39483a');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** One tapered chain as a limb; the small final radius closes every tip to a point. */
type P4 = readonly [number, number, number, number];

const limb = (pts: readonly (readonly [number, number, number, number])[], k = 0.05): Sdf =>
  sdf.chain(pts as [number, number, number, number][], k);

// ---------------------------------------------------------------- trunk and roots
// Thinner than the first build, with a slight S curve.
const trunkPts: readonly P4[] = [
  [0, -0.06, 0, 0.26],
  [0.05, 0.45, 0.02, 0.21],
  [-0.05, 0.9, 0.0, 0.17],
  [0.04, 1.3, 0.0, 0.13],
];

// ---------------------------------------------------------------- branches and twigs
// Every branch bends twice and forks into two or three thin twigs that taper to points.
interface Branch {
  readonly main: readonly P4[];
  readonly twigs: readonly (readonly P4[])[];
}

const branches: readonly Branch[] = [
  {
    // Leader: tallest, near-upright with an S twist, forked crown.
    main: [
      [0.04, 1.3, 0.0, 0.13],
      [0.1, 1.72, 0.02, 0.095],
      [-0.03, 2.12, -0.01, 0.07],
      [0.05, 2.5, 0.02, 0.048],
    ],
    twigs: [
      [
        [0.05, 2.5, 0.02, 0.048],
        [0.14, 2.8, 0.07, 0.026],
        [0.18, 3.02, 0.1, 0.011],
      ],
      [
        [0.05, 2.5, 0.02, 0.048],
        [-0.07, 2.76, -0.05, 0.023],
        [-0.14, 2.95, -0.1, 0.01],
      ],
      [
        [0.05, 2.5, 0.02, 0.048],
        [0.02, 2.74, 0.16, 0.02],
        [0.03, 2.9, 0.23, 0.009],
      ],
    ],
  },
  {
    // Big left limb, low fork: sweeps out and up.
    main: [
      [0.04, 1.3, 0.0, 0.13],
      [-0.36, 1.68, 0.11, 0.085],
      [-0.7, 2.02, 0.25, 0.055],
    ],
    twigs: [
      [
        [-0.7, 2.02, 0.25, 0.055],
        [-0.98, 2.26, 0.35, 0.028],
        [-1.16, 2.46, 0.42, 0.012],
      ],
      [
        [-0.7, 2.02, 0.25, 0.055],
        [-0.84, 2.32, 0.08, 0.024],
        [-0.96, 2.52, -0.04, 0.01],
      ],
    ],
  },
  {
    // Short back stub off the left limb: one fork, adds depth.
    main: [
      [-0.36, 1.68, 0.11, 0.085],
      [-0.52, 1.95, -0.12, 0.05],
      [-0.58, 2.16, -0.24, 0.022],
    ],
    twigs: [
      [
        [-0.58, 2.16, -0.24, 0.022],
        [-0.66, 2.36, -0.34, 0.012],
        [-0.7, 2.5, -0.4, 0.008],
      ],
    ],
  },
  {
    // Right limb from the upper trunk.
    main: [
      [0.05, 1.72, 0.01, 0.095],
      [0.44, 2.02, -0.14, 0.06],
      [0.68, 2.32, -0.22, 0.035],
    ],
    twigs: [
      [
        [0.68, 2.32, -0.22, 0.035],
        [0.9, 2.52, -0.3, 0.017],
        [1.04, 2.68, -0.36, 0.008],
      ],
      [
        [0.68, 2.32, -0.22, 0.035],
        [0.78, 2.56, -0.05, 0.015],
        [0.86, 2.72, 0.02, 0.008],
      ],
    ],
  },
  {
    // Front limb from the upper trunk, reaching toward the camera.
    main: [
      [0.05, 1.72, 0.01, 0.095],
      [0.32, 2.05, 0.4, 0.055],
      [0.4, 2.34, 0.6, 0.03],
    ],
    twigs: [
      [
        [0.4, 2.34, 0.6, 0.03],
        [0.44, 2.56, 0.76, 0.015],
        [0.47, 2.72, 0.88, 0.008],
      ],
      [
        [0.4, 2.34, 0.6, 0.03],
        [0.24, 2.52, 0.7, 0.014],
        [0.17, 2.66, 0.78, 0.008],
      ],
    ],
  },
];

// The one broken stub: a snapped tip on the big left limb, kept small and grey.
const stubTip: P4 = [-1.02, 2.3, 0.37, 0.028];
const stubDir: Vec3 = [-0.62, 0.62, 0.36];
const norm = (u: Vec3): Vec3 => {
  const l = Math.hypot(u[0], u[1], u[2]) || 1;
  return [u[0] / l, u[1] / l, u[2] / l];
};
const stubN = norm(stubDir);
const stubOff = stubN[0] * stubTip[0] + stubN[1] * stubTip[1] + stubN[2] * stubTip[2] - 0.015;

/** How strongly a point sits on the stub's splintered end face. */
const stubWeight = (x: number, y: number, z: number): number => {
  const plane = stubN[0]! * x + stubN[1]! * y + stubN[2]! * z - stubOff;
  const face = clamp01((0.018 - Math.abs(plane)) / 0.018);
  const d = Math.hypot(x - stubTip[0], y - stubTip[1], z - stubTip[2]);
  return face * clamp01((0.075 - d) / 0.03);
};

// The one moss patch lives low on the north (-Z) side of the trunk.
const mossC: Vec3 = [-0.02, 0.55, -0.18];
const mossW = (x: number, y: number, z: number): number => {
  const d = Math.hypot((x - mossC[0]) / 0.3, (y - mossC[1]) / 0.38, (z - mossC[2]) / 0.28);
  return clamp01((1 - d) / 0.45) * clamp01((-z - 0.05) / 0.12);
};

// Vertical bark ridges: the same function drives paint grooves and the normal-map bump.
const ridges = (x: number, y: number, z: number): number => noise.fbm(x * 16, y * 2.6, z * 16, 3, 41);
const gnarl = (x: number, y: number, z: number): number => noise.fbm(x * 7, y * 2.2, z * 7, 2, 31);

export default defineAsset({
  name: 'dead-tree',
  description:
    'Riven Lands bare dead standing tree, 3 m tall: thin curved trunk, five forking branches with thin pointed twigs, grey-brown bark, one dull moss patch, one small splintered stub.',
  reference: 'packs/riven-lands/mockups/game-set/dead-tree.jpg',
  detail: 0.02,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ trunk and roots
    const roots = sdf.union(
      ...Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 + 0.6 + noise.random(i, 3, 1) * 0.3;
        const len = 0.4 + noise.random(i, 7, 2) * 0.1;
        const tipR = 0.05 + noise.random(i, 11, 3) * 0.02;
        return sdf.cone([0, 0.4, 0], [Math.cos(a) * len, 0.03, Math.sin(a) * len], 0.22, tipR);
      }),
    );
    const trunkShape = sdf.smoothUnion(0.08, limb(trunkPts, 0.08), roots).displace(0.01, gnarl);

    // ------------------------------------------------------------------ branches and twigs
    const limbs: Sdf[] = branches.flatMap((b) => [
      limb(b.main).displace(0.01, gnarl),
      ...b.twigs.map((t) => limb(t, 0.03)),
    ]);
    const stub = limb(
      [
        [-0.7, 2.02, 0.25, 0.055],
        [-0.88, 2.18, 0.33, 0.038],
        [-1.02, 2.3, 0.37, 0.028],
      ],
      0.04,
    ).intersect(sdf.halfSpace(stubN, stubOff));

    const wood = sdf
      .smoothUnion(0.045, trunkShape, ...limbs, stub)
      .intersect(sdf.halfSpace([0, -1, 0], 0));

    k.body(
      'wood',
      wood.paintFn((x, y, z, base) => {
        const g = ridges(x, y, z);
        let c = mixRgb(base, barkDark, 0.35);
        // Deep dark furrows, then muted grey lifts on the ridges.
        c = mixRgb(c, barkDeep, clamp01((-g - 0.005) * 3.2) * 0.85);
        const sun = clamp01(0.35 + 0.4 * (x * 0.5 + z * 0.7 + 0.35));
        c = mixRgb(c, barkLight, clamp01((g - 0.05) * 3) * (0.1 + 0.2 * sun));
        // A few dark gnarl swirls so the flat bark is not one value.
        const knot = clamp01(noise.fbm(x * 3.4, y * 3.4, z * 3.4, 3, 13) * 1.5 - 0.35);
        c = mixRgb(c, barkDeep, knot * 0.3);
        // Dead wood bleaches grey toward the sky, not yellow.
        c = mixRgb(c, mixRgb(barkLight, rgb('#8a8272'), 0.5), clamp01((y - 1.6) / 1.4) * 0.18);
        // Vertical ambient gradient: shaded near the ground.
        c = mixRgb(c, barkDeep, clamp01((0.85 - y) / 1.05) * 0.28);
        // Strong ground contact shading.
        c = mixRgb(c, barkDeep, clamp01((0.2 - y) / 0.26) * 0.45);
        // The one splintered stub, small and grey-brown.
        const sw = stubWeight(x, y, z);
        if (sw > 0.003) {
          const d = Math.hypot(x - stubTip[0], y - stubTip[1], z - stubTip[2]);
          const ring = clamp01((d - 0.02) / 0.03);
          c = mixRgb(c, mixRgb(splinter, splinterDark, ring * 0.6), sw * 0.8);
        }
        // One small moss patch on the north side, tinted by noise.
        const mw = mossW(x, y, z);
        if (mw > 0.003) {
          const v = noise.fbm(x * 9, y * 7, z * 9, 2, 23);
          c = mixRgb(c, mixRgb(mossDeep, mossMid, clamp01(0.1 + v * 0.5) * 0.55), mw * 0.8);
        }
        return c;
      }),
      {
        color: bark,
        roughness: 0.92,
        metalness: 0,
        detail: 0.024,
        maxError: 0.02,
        paintWeight: 2,
        bump: (x, y, z): number => 0.005 * ridges(x, y, z),
      },
    );

    // ------------------------------------------------------------------ moss patch
    const moss = sdf
      .ellipsoid([0.13, 0.2, 0.06])
      .at(mossC[0], mossC[1], mossC[2] - 0.01)
      .smoothUnion(0.04, sdf.ellipsoid([0.08, 0.11, 0.05]).at(0.12, 0.38, -0.12))
      .displace(0.012, (x, y, z) => noise.fbm(x * 9, y * 9, z * 9, 2, 5))
      .paintFn((x, y, z) => {
        const v = noise.fbm(x * 10, y * 8, z * 10, 3, 23);
        let c = mixRgb(mossDeep, mossMid, clamp01(0.1 + v * 0.5) * 0.55);
        c = mixRgb(c, mossDeep, clamp01((0.35 - y) / 0.22) * 0.5);
        return c;
      });

    k.body('moss', moss, {
      color: mossMid,
      roughness: 0.95,
      metalness: 0,
      detail: 0.02,
      maxTriangles: 400,
      paintWeight: 2,
      bump: (x, y, z): number => 0.0016 * noise.fbm(x * 42, y * 42, z * 42, 2, 9),
    });
  },
});
