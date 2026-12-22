import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands brazier, from mockups/game-set/brazier.jpg.
 *
 * Role: the standing fire bowl that lights the halls and the vault; the warm anchor of a room.
 * Footprint: the same as the Chibi Quest source (assets/brazier.ts): 0.584 m wide, 0.463 m deep,
 *   0.86 m to the flame tip, on y = 0 with the pivot at the ground centre. The rim is at y = 0.566
 *   and the fire stays above the bowl centre. The light point above it (y = 1.1) is unchanged.
 * One idea: a hand-hammered iron bowl on four forged scroll legs, heaped with broken coal.
 * Shape language: a round bowl with a wide notched and dented lip, flat S-shaped straps with open
 *   curls, angular coal slabs, and thin separate flame tongues that leave the coal in view.
 * Palette: dark slate iron with rust and soot, worn grey metal on the rim crest, charcoal coal
 *   with warm umber faces, and a muted amber flame. No bright toy orange.
 * Surface: hammer dents on the bowl and straps, a chipped rim, rust patches, and deep seams
 *   between the coal slabs.
 * Rig/animation: none (a static light prop).
 */

const IRON = '#454b52';
const IRON_DARK = '#24262a';
const IRON_WORN = '#8a877f';
const RUST = '#8a4f30';
const RUST_DEEP = '#54301f';
const FIRELIGHT = '#b8621f';

const COAL_DARK = '#1b1714';
const COAL_WARM = '#6e5038';
const COAL_LIT = '#c9762f';

const FLAME_CORE = '#ffe27a';
const FLAME_MID = '#ff9a1f';
const FLAME_TIP = '#d9500c';

const RIM_Y = 0.566;
// Four legs, closer to the X axis than to the Z axis: this keeps the source width and depth.
const LEG_ANGLES = [37.6, 142.4, 217.6, 322.4];
const LEG_WIDTH = 0.044;

const rad = (deg: number) => (deg * Math.PI) / 180;
const sat = (t: number) => Math.min(1, Math.max(0, t));

type P2 = [number, number];

/** Closed outline of a band around a polyline: left side, then the right side back. */
function ribbon(center: readonly P2[], half: (t: number) => number): P2[] {
  const left: P2[] = [];
  const right: P2[] = [];
  const last = center.length - 1;
  const at = (i: number): P2 => center[i] as P2;
  for (let i = 0; i <= last; i++) {
    const p = at(i);
    const before = at(i > 0 ? i - 1 : 0);
    const after = at(i < last ? i + 1 : last);
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const w = half(i / last);
    left.push([p[0] + nx * w, p[1] + ny * w]);
    right.push([p[0] - nx * w, p[1] - ny * w]);
  }
  return [...left, ...right.reverse()];
}

/** The open curl at a foot: it starts on the inner side and turns under, out, and back over. */
function curl(center: P2, r0: number, r1: number, turns: number, steps: number): P2[] {
  return Array.from({ length: steps }, (_, i): P2 => {
    const t = (i + 1) / steps;
    const ang = Math.PI + t * turns * Math.PI * 2;
    const r = r0 + (r1 - r0) * t;
    return [center[0] + Math.cos(ang) * r, center[1] + Math.sin(ang) * r];
  });
}

export default defineAsset({
  name: 'brazier',
  description:
    'Riven Lands standing brazier: a hand-hammered iron bowl with a notched rim on four forged scroll legs, heaped with broken coal under thin flame tongues.',
  detail: 0.009,
  reference: 'packs/riven-lands/mockups/game-set/brazier.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ bowl
    const outer = sdf.revolve(
      profile.polygon(
        [
          [0, 0.405],
          [0.07, 0.408],
          [0.13, 0.422],
          [0.176, 0.45],
          [0.203, 0.49],
          [0.213, 0.53],
          [0.212, 0.562],
          [0, 0.562],
        ],
        { smooth: true, samples: 10 },
      ),
    );
    const cavity = sdf.revolve(
      profile.polygon(
        [
          [0, 0.452],
          [0.08, 0.455],
          [0.14, 0.47],
          [0.172, 0.498],
          [0.186, 0.538],
          [0.188, 0.6],
          [0, 0.6],
        ],
        { smooth: true, samples: 10 },
      ),
    );
    // Hammer dents: broad shallow flats of uneven size on the outer wall.
    const dents = sdf.union(
      ...Array.from({ length: 11 }, (_, i) => {
        const a = i * 98 + 34 * noise.random(i, 2, 9);
        const y = 0.452 + 0.07 * noise.random(i, 4, 1);
        const wall = y < 0.49 ? 0.176 + (y - 0.45) * 0.68 : 0.204 + (y - 0.49) * 0.22;
        const wide = 0.03 + 0.02 * noise.random(i, 6, 3);
        return sdf
          .ellipsoid([0.02, wide * 0.6, wide])
          .rotateZ(-22)
          .at(wall + 0.02 - 0.0045, y, 0)
          .rotateY(-a);
      }),
    );

    // A wide hammered lip: a flat ring, cut by cross notches and by chips on the outer edge.
    const lip = sdf.revolve(
      profile.polygon([
        [0.181, 0.546],
        [0.186, 0.578],
        [0.205, 0.582],
        [0.226, 0.57],
        [0.229, 0.558],
        [0.208, 0.542],
      ]),
    );
    const notches = sdf.union(
      ...Array.from({ length: 18 }, (_, i) => {
        const a = i * 20 + 9 * (noise.random(i, 1, 5) - 0.5);
        return sdf
          .box([0.06, 0.018, 0.009], 0.002)
          .rotateZ(-14)
          .at(0.212, 0.582, 0)
          .rotateY(-a);
      }),
    );
    const chips = sdf.union(
      ...[18, 71, 118, 176, 249, 303, 344].map((deg, i) => {
        const r = 0.014 + 0.008 * noise.random(i, 3, 8);
        const out = 0.229 + r - 0.011;
        return sdf.sphere(r).at(Math.cos(rad(deg)) * out, 0.572, Math.sin(rad(deg)) * out);
      }),
    );
    const rim = lip.subtract(notches, chips);
    const dish = outer.subtract(cavity, dents);

    // ------------------------------------------------------------------ legs
    // One flat strap per leg: an S bend from under the lip down into an open curl.
    const foot: P2 = [0.31, 0.056];
    const strapCenter: P2[] = [
      [0.2, 0.522],
      [0.232, 0.522],
      [0.256, 0.494],
      [0.261, 0.452],
      [0.248, 0.392],
      [0.228, 0.322],
      [0.218, 0.25],
      [0.222, 0.18],
      [0.234, 0.12],
      [0.243, 0.085],
      [foot[0] - 0.052, foot[1]],
      ...curl(foot, 0.052, 0.019, 1.3, 30),
    ];
    const strapProfile = profile.polygon(ribbon(strapCenter, (t) => 0.0095 - 0.002 * t));
    const strap = sdf
      .extrude(strapProfile, LEG_WIDTH, 0.004)
      .displace(0.0012, (x, y, z) => noise.fbm(x * 30, y * 30, z * 30, 2));
    const legs = LEG_ANGLES.map((deg) => strap.rotateY(-deg));
    // A forged rivet holds each strap to the bowl.
    const rivets = LEG_ANGLES.map((deg) => sdf.sphere(0.012).at(0.246, 0.51, 0).rotateY(-deg));

    // ------------------------------------------------------------------ iron body
    const ironPaint = (x: number, y: number, z: number) => {
      const d = Math.hypot(x, z);
      const patch = 0.5 + 0.5 * noise.fbm(x * 13, y * 13, z * 13, 3);
      const grain = 0.5 + 0.5 * noise.fbm(x * 48, y * 48, z * 48, 2);
      let c = mixRgb(rgb(IRON), rgb(IRON_DARK), sat(patch * 1.7 - 0.35));
      const rust = sat(noise.fbm(x * 21 + 3, y * 15, z * 21, 3) * 3.6 - 0.75);
      c = mixRgb(c, rgb(RUST_DEEP), 0.75 * rust);
      c = mixRgb(c, rgb(RUST), 0.7 * rust * sat(grain * 2 - 0.7));
      // Pale hammer spots and scratches.
      c = mixRgb(c, rgb(IRON_WORN), 0.4 * sat(noise.fbm(x * 36, y * 36, z * 36 + 7, 2) * 3 - 0.9));
      // Worn metal on the lip.
      const onLip = sat((y - 0.562) / 0.012) * sat((d - 0.19) / 0.008);
      c = mixRgb(c, rgb(IRON_WORN), onLip * (0.3 + 0.55 * sat(patch * 1.8 - 0.4)));
      c = mixRgb(c, rgb(RUST), 0.45 * onLip * rust);
      // Dirt in the notches.
      const inNotch = sat((0.574 - y) / 0.006) * sat((y - 0.562) / 0.004) * sat((d - 0.195) / 0.006) * sat((0.222 - d) / 0.004);
      c = mixRgb(c, rgb('#17120f'), 0.6 * inNotch);
      // Firelight on the inner wall of the bowl.
      const inner = sat((0.19 - d) / 0.006) * sat((y - 0.48) / 0.05);
      c = mixRgb(c, rgb(FIRELIGHT), 0.6 * inner * (0.6 + 0.4 * grain));
      return c;
    };
    const iron = sdf
      .union(dish, rim, ...legs, ...rivets)
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .paintFn(ironPaint);
    k.body('iron', iron, {
      color: IRON,
      roughness: 0.56,
      metalness: 0.5,
      detail: 0.006,
      paintWeight: 2,
      bump: (x, y, z) =>
        0.0022 * noise.fbm(x * 30, y * 30, z * 30, 2) + 0.0006 * noise.fbm(x * 90, y * 90, z * 90, 2),
      maxTriangles: 4500,
    });

    // ------------------------------------------------------------------ embers
    // A low glowing plate, seen only through the gaps between the coals.
    const emberPlate = sdf
      .revolve(
        profile.polygon(
          [
            [0, 0.49],
            [0.1, 0.494],
            [0.16, 0.515],
            [0.176, 0.54],
            [0, 0.548],
          ],
          { smooth: true, samples: 6 },
        ),
      )
      .displace(0.006, (x, y, z) => noise.fbm(x * 26, y * 26, z * 26, 2));
    k.body(
      'embers',
      emberPlate.paintFn((x, y, z) => {
        const d = Math.hypot(x, z);
        const n = 0.5 + 0.5 * noise.fbm(x * 30, y * 30, z * 30, 2);
        // Mostly dark ash, with glowing patches.
        const c = mixRgb(rgb('#24100a'), rgb('#d9560c'), sat(n * 3.4 - 1.6));
        return mixRgb(c, rgb('#1a0c08'), sat((d - 0.11) / 0.05));
      }),
      {
        color: '#4a1a08',
        roughness: 0.9,
        metalness: 0,
        emissive: '#8a2804',
        emissiveIntensity: 0.35,
        detail: 0.011,
        maxTriangles: 280,
      },
    );

    // ------------------------------------------------------------------ coal
    // Broken slabs: each block loses two corners, so it shows flat fracture faces.
    // Each row: x, y, z, width, height, depth, tilt X, turn Y, tilt Z.
    const slabs: [number, number, number, number, number, number, number, number, number][] = [
      [-0.128, 0.556, 0.03, 0.07, 0.032, 0.058, 4, 20, 26],
      [-0.075, 0.558, 0.108, 0.072, 0.034, 0.052, 22, 35, 10],
      [0.012, 0.556, 0.133, 0.08, 0.032, 0.05, 26, -8, -4],
      [0.09, 0.56, 0.098, 0.068, 0.036, 0.056, 20, -42, -14],
      [0.132, 0.556, 0.012, 0.064, 0.032, 0.066, -6, -10, -28],
      [0.092, 0.558, -0.09, 0.074, 0.034, 0.056, -22, 40, -14],
      [-0.005, 0.56, -0.128, 0.078, 0.036, 0.052, -26, 6, 6],
      [-0.096, 0.556, -0.082, 0.068, 0.032, 0.058, -18, -38, 18],
      [-0.066, 0.59, 0.038, 0.082, 0.032, 0.06, 14, 28, 18],
      [0.04, 0.586, 0.062, 0.076, 0.036, 0.056, 20, -22, -10],
      [0.072, 0.59, -0.026, 0.07, 0.032, 0.066, -8, 36, -20],
      [-0.028, 0.588, -0.062, 0.078, 0.034, 0.056, -18, -14, 12],
      [-0.012, 0.612, 0.004, 0.074, 0.03, 0.056, 8, 52, -8],
      // Small broken pieces that close the wide holes in the lower layer.
      [-0.062, 0.55, -0.022, 0.07, 0.03, 0.062, -6, 62, 8],
      [0.054, 0.55, 0.018, 0.068, 0.03, 0.064, 8, -54, -8],
      [-0.012, 0.552, 0.064, 0.066, 0.03, 0.056, 12, 12, 4],
      [0.014, 0.55, -0.062, 0.064, 0.03, 0.058, -10, -30, -4],
      [-0.124, 0.548, -0.034, 0.052, 0.028, 0.046, -8, 70, 22],
      [0.128, 0.548, -0.048, 0.05, 0.028, 0.048, -10, 25, -24],
      [-0.038, 0.548, 0.14, 0.048, 0.028, 0.042, 24, 48, 6],
      [0.044, 0.548, -0.138, 0.05, 0.028, 0.042, -24, -52, -6],
    ];
    const coals = sdf.union(
      ...slabs.map(([x, y, z, w, h, d, tx, ty, tz], i) => {
        const side = noise.random(i, 2, 4) < 0.5 ? -1 : 1;
        return sdf
          .box([w * 1.06, h, d * 1.06], 0.004)
          .intersect(sdf.halfSpace([side, 0.25, 0.75], w * 0.34 + d * 0.12))
          .intersect(sdf.halfSpace([-side, 0.5, -0.7], w * 0.36 + d * 0.14))
          .rotate(tx, 0, tz)
          .rotateY(ty)
          .at(x, y, z);
      }),
    );
    const coalPaint = (x: number, y: number, z: number) => {
      const grain = 0.5 + 0.5 * noise.fbm(x * 34, y * 34, z * 34, 2);
      const tone = 0.5 + 0.5 * noise.fbm(x * 15, y * 15, z * 15, 2);
      const up = sat((y - 0.55) / 0.055);
      let c = mixRgb(rgb(COAL_DARK), rgb(COAL_WARM), sat(0.2 + up) * (0.55 + 0.45 * grain));
      c = mixRgb(c, rgb(COAL_LIT), sat(tone * 2.4 - 0.75) * (0.3 + 0.65 * up));
      // Ash pits.
      return mixRgb(c, rgb(COAL_DARK), 0.6 * sat(noise.fbm(x * 70, y * 70, z * 70, 2) * 4 - 1.2));
    };
    k.body('coals', coals.paintFn(coalPaint), {
      color: COAL_WARM,
      roughness: 0.88,
      metalness: 0,
      detail: 0.0055,
      flat: true,
      paintWeight: 1,
      bump: (x, y, z) => 0.0022 * noise.fbm(x * 55, y * 55, z * 55, 2),
      maxTriangles: 1700,
    });

    // ------------------------------------------------------------------ flame
    // Thin curling tongues with open gaps between them, and a few loose flecks above.
    // A tongue is [x, y, z, radius] points; it is flattened toward its own root plane.
    const tongue = (pts: [number, number, number, number][], turn: number) => {
      const [x0, y0, z0] = pts[0] as [number, number, number, number];
      return sdf
        .chain(
          pts.map(([x, y, z, r]): [number, number, number, number] => [x - x0, y - y0, z - z0, r]),
          0.006,
        )
        .scale([1.08, 1, 0.72])
        .rotateY(turn)
        .at(x0, y0, z0);
    };
    const fleck = (x: number, y: number, z: number, r: number, lean: number) =>
      sdf.ellipsoid([r * 0.55, r * 1.7, r * 0.45]).rotateZ(lean).at(x, y, z);
    const flames = sdf.union(
      // The tall S-shaped tongue reaches the source flame height.
      tongue(
        [
          [0.006, 0.6, -0.022, 0.028],
          [0.036, 0.655, -0.022, 0.023],
          [0.014, 0.71, -0.022, 0.015],
          [-0.022, 0.752, -0.022, 0.011],
          [-0.014, 0.8, -0.022, 0.008],
          [0.016, 0.824, -0.022, 0.0045],
        ],
        -8,
      ),
      tongue(
        [
          [-0.082, 0.578, 0.026, 0.023],
          [-0.102, 0.625, 0.028, 0.016],
          [-0.08, 0.668, 0.03, 0.01],
          [-0.092, 0.712, 0.03, 0.004],
        ],
        28,
      ),
      tongue(
        [
          [0.078, 0.578, 0.04, 0.021],
          [0.098, 0.617, 0.042, 0.015],
          [0.082, 0.65, 0.044, 0.009],
          [0.096, 0.685, 0.044, 0.004],
        ],
        -32,
      ),
      fleck(0.036, 0.85, -0.02, 0.0065, -28),
      fleck(-0.052, 0.79, 0.004, 0.0075, 30),
      fleck(0.07, 0.752, 0.012, 0.006, -40),
      fleck(-0.066, 0.742, -0.012, 0.0055, 44),
      fleck(0.052, 0.806, -0.004, 0.0055, -18),
    );
    k.body(
      'flames',
      flames.paintFn((x, y, z) => {
        const t = sat((y - 0.6) / 0.22);
        const c =
          t < 0.5 ? mixRgb(rgb(FLAME_CORE), rgb(FLAME_MID), t / 0.5) : mixRgb(rgb(FLAME_MID), rgb(FLAME_TIP), sat((t - 0.5) / 0.5));
        return mixRgb(c, rgb(FLAME_CORE), 0.35 * sat(noise.fbm(x * 22, y * 14, z * 22, 2) * 2.5));
      }),
      {
        color: FLAME_MID,
        roughness: 0.6,
        metalness: 0,
        emissive: '#ff9a1a',
        emissiveIntensity: 0.55,
        detail: 0.0045,
        paintWeight: 2,
        maxTriangles: 800,
      },
    );
  },
});
