import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — steel helm, ported from the Chibi Quest steel-helmet for Riven Lands.
 *
 * Role: head armor of the Riven avatar; `head` socket at fit scale 1, the same size as the pickup.
 * One idea: a bright forged sallet-barbute — a smooth steel bowl that flares over the nape, a tall
 *   comb crest, a brow band with a short nasal point, a raised bar that frames the open face and
 *   curls outward at the temples, and a rolled lower rim. Smooth and bright where the iron helm is
 *   dark and riveted.
 * Fit: a closed shell over the built head of the frozen body (`packs/riven-lands/fit.md`, Frozen
 *   body); it hides the hair. The face opening shows the eyes, the nose, and the mouth.
 * Frame: the lowest point stands on y = 0; the head socket point sits at `HC`.
 */

const STEEL = rgb('#78808a');
const STEEL_DARK = rgb('#454b54');
const STEEL_HI = rgb('#b4bcc4');
const EDGE = rgb('#bfc4c9');
const EDGE_DARK = rgb('#80868e');
const LINING = rgb('#2a2e34');

/** The lowest worn point: the underside of the lower rim. */
const BOTTOM = 1.38;
const HC = 1.44 - BOTTOM;
const P = (wornY: number) => wornY - BOTTOM;
const RIM_Y = 1.386;
const DOME = { y: P(1.497), rx: 0.126, ry: 0.12, rz: 0.134 };
const CAV = { y: P(1.497), rx: 0.11, ry: 0.105, rz: 0.118 };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export default defineAsset({
  name: 'steel-helmet',
  description:
    'Bright forged steel helm for Riven Lands: a smooth bowl with a flared nape, a comb crest, a brow band with a nasal point, a raised bar curling round the open face, and a rolled rim.',
  detail: 0.004,
  reference: 'docs/item-mockups/steel-helmet-mock.jpg',
  texture: { size: 1024 },
  equip: { slot: 'head', origin: [0, HC, 0], hides: ['hair'] },

  build(k) {
    // ------------------------------------------------------------------ shell
    // One revolved profile for the bowl and its skirt: a union of two solids gives wrong depths
    // inside, and the band and rim cut from those depths tear.
    const bowl = (d: { y: number; rx: number; ry: number; rz: number }, skirt: readonly (readonly [number, number])[]) =>
      sdf
        .revolve(
          profile.polygon([
            ...Array.from({ length: 17 }, (_, i) => {
              const a = ((16 - i) / 16) * (Math.PI / 2);
              return [i === 0 ? 0 : d.rx * Math.cos(a), d.y + d.ry * Math.sin(a)] as [number, number];
            }),
            ...skirt.map(([u, y]) => [u, P(y)] as [number, number]),
            // Past the axis, so that no edge of the outline lies on the axis inside the solid.
            [-d.rx, P(1.33)],
            [-d.rx, d.y + d.ry],
          ]),
        )
        .scale([1, 1, d.rz / d.rx]);
    const outer = bowl(DOME, [[0.121, 1.45], [0.123, 1.418], [0.137, RIM_Y], [0.158, 1.33]]);
    const cavity = bowl(CAV, [[0.108, 1.45], [0.11, 1.418], [0.122, RIM_Y], [0.141, 1.33]]);
    const floor = sdf.halfSpace([0, -1, 0], -P(RIM_Y));

    // Face opening: the brow dips to a point over the nose, and the cheek edges draw in to the chin.
    const half: [number, number][] = [
      [0.066, 1.36],
      [0.069, 1.405],
      [0.082, 1.442],
      [0.086, 1.47],
      [0.074, 1.498],
      [0.034, 1.508],
    ];
    const opening = sdf
      .extrude(
        profile.polygon(
          [
            ...half.map(([x, y]) => [x, P(y)] as [number, number]),
            [0, P(1.496)],
            ...[...half].reverse().map(([x, y]) => [-x, P(y)] as [number, number]),
          ],
          { smooth: true, samples: 6 },
        ),
        0.3,
        0.006,
      )
      .at(0, 0, 0.19);

    // Three upright breathing slits on each cheek, the middle one longest.
    const holes = sdf
      .union(
        ...[
          [60, 0.022],
          [69, 0.03],
          [78, 0.022],
        ].map(([deg, length]) => sdf.box([0.0065, length!, 0.1], 0.0032).at(0, P(1.428), 0.14).rotateY(deg!)),
      )
      .mirror('x', 0);

    const shellShape = outer.subtract(cavity).intersect(floor).smoothSubtract(0.005, opening).subtract(holes);
    // The comb is raised from the bowl itself (a crest forged in one with it) and polished bright.
    const comb = outer
      .round(0.02)
      .subtract(outer.round(-0.006))
      .smoothIntersect(0.006, sdf.box([0.0125, 0.4, 0.5], 0.004).at(0, P(1.517) + 0.2, 0));
    const shell = shellShape
      .smoothUnion(0.004, comb)
      .paintFn((x, y, z) => {
        const n = noise.fbm(x * 14, y * 10, z * 14, 3);
        let c = mixRgb(STEEL_DARK, STEEL, clamp01(0.6 + (y - P(1.4)) / 0.2 + n * 0.8));
        c = mixRgb(c, STEEL_HI, 0.7 * clamp01((y - P(1.53)) / 0.08 + n * 0.5 - 0.1));
        return c;
      })
      .paintWhere(comb.round(0.001), EDGE, 0.002)
      .paintWhere(cavity.round(0.0015), LINING, 0.002)
      .paintWhere(holes.round(0.0025), LINING, 0.001);
    k.body('shell', shell, {
      color: '#78808a',
      roughness: 0.36,
      metalness: 0.85,
      detail: 0.0036,
      textureDensity: 1.6,
      paintWeight: 1.5,
      maxTriangles: 2500,
      maxError: 0.0009,
      bump: (x, y, z) => 0.00035 * noise.fbm(x * 75, y * 75, z * 75, 2),
    });

    // ------------------------------------------------------------------ bright trim
    const skin = (lift: number) => outer.round(lift).subtract(outer.round(-0.006));
    const slab = (y0: number, y1: number) => sdf.box([0.5, y1 - y0, 0.5]).at(0, (P(y0) + P(y1)) / 2, 0);

    // The brow band bridges the whole head just above the face opening.
    const band = skin(0.0055).intersect(slab(1.507, 1.53));
    const rim = skin(0.0055).intersect(slab(RIM_Y, 1.401)).smoothSubtract(0.005, opening.round(-0.004));

    const front = sdf.surfacePoint(outer, [0, P(1.518), 0.5], 0);
    const nasal = sdf
      .extrude(
        profile.polygon(
          [
            [-0.022, P(1.522)],
            [0.022, P(1.522)],
            [0.008, P(1.49)],
            [0, P(1.464)],
            [-0.008, P(1.49)],
          ],
          { samples: 4 },
        ),
        0.011,
        0.0035,
      )
      .at(0, 0, front[2] + 0.001);

    // The frame bar: up each side of the face from the rim, then curling out and down at the temple.
    const onFront = (x: number, y: number): [number, number, number] => {
      const at = sdf.raycast(outer, [x, P(y), 0.5], [0, 0, -1]) ?? [x, P(y), 0.1];
      return [at[0], at[1], at[2] + 0.002];
    };
    const barPath: readonly (readonly [number, number, number])[] = [
      [0.076, 1.392, 0.0075],
      [0.079, 1.416, 0.0075],
      [0.089, 1.44, 0.0076],
      [0.093, 1.462, 0.0076],
      [0.09, 1.48, 0.0074],
      [0.101, 1.488, 0.0068],
      [0.11, 1.478, 0.006],
      [0.107, 1.465, 0.0048],
    ];
    const bar = sdf.chain(barPath.map(([x, y, r]) => [...onFront(x, y), r] as const), 0.006).mirror('x', 0);

    const trimShape = sdf.smoothUnion(0.004, band, nasal, bar, rim);
    k.body(
      'trim',
      trimShape.paintFn((x, y, z) => {
        const n = noise.fbm(x * 28, y * 28, z * 28, 3);
        return mixRgb(EDGE, EDGE_DARK, clamp01(0.15 + 1.1 * n));
      }),
      {
        color: '#bfc4c9',
        roughness: 0.3,
        metalness: 0.92,
        detail: 0.0034,
        textureDensity: 1.4,
        maxTriangles: 3000,
        maxError: 0.0012,
        bump: (x, y, z) => 0.0002 * noise.fbm(x * 90, y * 90, z * 90, 2),
      },
    );

    // ------------------------------------------------------------------ studs
    // Brass pegs: at the foot of the frame bar, and three to a side along the brow band.
    const lifted = outer.round(0.0055);
    const studAt = (deg: number, y: number) => {
      const a = (deg * Math.PI) / 180;
      const at = sdf.raycast(lifted, [Math.sin(a) * 0.4, P(y), Math.cos(a) * 0.4], [-Math.sin(a), 0, -Math.cos(a)]);
      return at ? [sdf.sphere(0.0058).at(at[0], at[1], at[2])] : [];
    };
    const foot = onFront(0.076, 1.397);
    const studs = sdf.union(
      sdf.sphere(0.0062).at(foot[0], foot[1], foot[2] + 0.0062),
      ...[30, 62, 100].flatMap((deg) => studAt(deg, 1.5185)),
    );
    k.body('studs', studs.mirror('x', 0), {
      color: '#8a6b34',
      roughness: 0.38,
      metalness: 0.85,
      detail: 0.0024,
      maxTriangles: 300,
    });
  },
});
