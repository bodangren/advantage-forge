import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Riven Lands cauldron: a squat black iron pot with two loop handles on three knuckled legs,
 * over a crossed split-log fire inside a broken ring of slate flagstones.
 * Footprint, pivot, and brew height follow `assets/cauldron.ts`.
 */

const IRON = '#2c2e31';
const IRON_WORN = '#85878a';
const SOOT = '#17181a';
const RUST = '#7a4a34';
const GLOW = '#ff7a22';

const SLATE = '#3c4248';
const SLATE_DARK = '#272b30';
const SLATE_LIGHT = '#656a6c';
const MOSS = '#5a6b45';

const TIMBER = '#7a5a3a';
const TIMBER_DARK = '#4e3826';
const END_GRAIN = '#9a7a52';
const CHAR = '#262220';

const BREW = '#24856f';
const BREW_DARK = '#165448';
const BREW_LIGHT = '#7cc9b0';

const POT_BOTTOM = 0.17;
const POT_DROP = 0.04;
const RIM_Y = 0.47;
const RIM_R = 0.228;
const LEG_ANGLES = [32, 148, 270];
const LEG_R = 0.172;

const rad = (deg: number) => (deg * Math.PI) / 180;
const sat = (t: number) => Math.min(1, Math.max(0, t));

export default defineAsset({
  name: 'cauldron',
  description:
    'Black iron cauldron with two loop handles over a split-log fire in a ring of slate stones.',
  detail: 0.008,
  reference: 'packs/riven-lands/mockups/game-set/cauldron.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ flagstones
    // Eight broken slabs in a ring, each a hand-cut polygon, open ground under the fire.
    const stoneDefs: { a: number; r: number; h: number; tilt: number; pts: [number, number][] }[] = [
      { a: 90, r: 0.305, h: 0.058, tilt: 0, pts: [[-0.105, -0.062], [0.098, -0.068], [0.108, 0.058], [0.035, 0.074], [-0.1, 0.064]] },
      { a: 45, r: 0.31, h: 0.064, tilt: 3, pts: [[-0.102, -0.055], [0.05, -0.072], [0.103, -0.02], [0.088, 0.062], [-0.092, 0.07]] },
      { a: 2, r: 0.3, h: 0.054, tilt: -3, pts: [[-0.094, -0.064], [0.092, -0.056], [0.098, 0.05], [-0.02, 0.078], [-0.1, 0.048]] },
      { a: -43, r: 0.3, h: 0.047, tilt: 4, pts: [[-0.096, -0.058], [0.07, -0.07], [0.1, 0.028], [0.03, 0.064], [-0.098, 0.058]] },
      { a: -90, r: 0.275, h: 0.043, tilt: -2, pts: [[-0.095, -0.05], [0.096, -0.056], [0.09, 0.055], [-0.082, 0.062]] },
      { a: -136, r: 0.3, h: 0.052, tilt: -4, pts: [[-0.098, -0.052], [0.085, -0.066], [0.104, 0.052], [-0.05, 0.07], [-0.106, 0.02]] },
      { a: 179, r: 0.302, h: 0.06, tilt: 2, pts: [[-0.09, -0.07], [0.1, -0.05], [0.092, 0.06], [-0.04, 0.072], [-0.1, 0.03]] },
      { a: 134, r: 0.31, h: 0.052, tilt: -3, pts: [[-0.1, -0.064], [0.096, -0.058], [0.094, 0.062], [-0.06, 0.07], [-0.108, 0.01]] },
    ];
    const stones = sdf.union(
      ...stoneDefs.map((s) =>
        sdf
          .extrude(profile.polygon(s.pts), s.h, 0.004)
          .rotateX(90)
          .rotateZ(s.tilt)
          // local +z of each polygon points away from the fire
          .rotateY(90 - s.a)
          .at(s.r * Math.cos(rad(s.a)), s.h / 2 + 0.005, s.r * Math.sin(rad(s.a))),
      ),
    );
    const stonePaint = (x: number, y: number, z: number) => {
      const worn = 0.5 + 0.5 * noise.fbm(x * 9, y * 9, z * 9, 3);
      let c = mixRgb(rgb(SLATE_DARK), rgb(SLATE), sat(y / 0.04 + 0.4 * worn - 0.1));
      const top = sat((y - 0.03) / 0.022);
      c = mixRgb(c, rgb(SLATE_LIGHT), top * 0.7 * sat((worn - 0.5) * 2.4));
      const moss = sat(noise.fbm(x * 6 + 4, y * 6, z * 6 - 2, 3) * 3 - 0.4) * sat(-z / 0.2);
      c = mixRgb(c, rgb(MOSS), 0.75 * moss * top);
      const d = Math.hypot(x, z);
      const g = sat((0.33 - d) / 0.12);
      c = mixRgb(c, rgb('#b4522a'), 0.6 * g);
      const crack = sat(1 - Math.abs(noise.fbm(x * 8 + 11, y * 2, z * 8, 2)) / 0.035);
      c = mixRgb(c, rgb('#191c1f'), 0.65 * crack * top);
      return c;
    };
    const chipped = stones.displace(0.006, (x, y, z) => noise.fbm(x * 17, y * 17, z * 17, 2));
    k.body('stones', chipped.paintFn(stonePaint), {
      color: SLATE,
      roughness: 0.94,
      metalness: 0,
      detail: 0.007,
      paintWeight: 2,
      bump: (x, y, z) => 0.003 * noise.fbm(x * 26, y * 26, z * 26, 3),
      maxTriangles: 1000,
    });

    // ------------------------------------------------------------------ iron pot
    const outer = profile.polygon(
      [
        [0, POT_BOTTOM],
        [0.12, POT_BOTTOM + 0.004],
        [0.208, 0.2],
        [0.258, 0.252],
        [0.272, 0.318],
        [0.258, 0.382],
        [0.228, 0.425],
        [0.224, 0.452],
        [0.232, RIM_Y],
        [0.15, 0.482],
        [0, 0.484],
      ],
      { smooth: true, samples: 10 },
    );
    const cavity = profile.polygon(
      [
        [0, 0.22],
        [0.12, 0.222],
        [0.205, 0.255],
        [0.236, 0.32],
        [0.216, 0.385],
        [0.2, 0.44],
        [0.203, 0.5],
        [0.1, 0.53],
        [0, 0.535],
      ],
      { smooth: true, samples: 10 },
    );
    const hollow = sdf.revolve(cavity);
    const shell = sdf.revolve(outer);
    const rim = sdf.torus(RIM_R, 0.029).at(0, RIM_Y, 0);

    // Two loop handles with a curled lower end, on the left and right.
    const handles = sdf.union(
      ...[-1, 1].map((s) =>
        sdf.smoothUnion(
          0.012,
          sdf.torus(0.052, 0.019).rotateX(90).at(s * 0.28, 0.39, 0),
          sdf.ellipsoid([0.03, 0.022, 0.032]).at(s * 0.248, 0.428, 0),
          sdf.ellipsoid([0.027, 0.033, 0.03]).at(s * 0.262, 0.335, 0),
        ),
      ),
    );

    // Three knuckled legs: a thick shank, a waist, and a knob foot on the ground.
    const legs = sdf.union(
      ...LEG_ANGLES.map((deg) => {
        const c = Math.cos(rad(deg));
        const s = Math.sin(rad(deg));
        const at = (r: number, y: number): [number, number, number] => [r * c, y, r * s];
        return sdf.smoothUnion(
          0.016,
          sdf.cone(at(0.15, 0.22), at(LEG_R + 0.006, 0.13), 0.062, 0.044),
          sdf.cone(at(LEG_R + 0.006, 0.13), at(LEG_R + 0.012, 0.005), 0.044, 0.036),
          sdf.ellipsoid([0.05, 0.036, 0.05]).at(...at(LEG_R + 0.016, -0.004)),
        );
      }),
    );

    const ironPaint = (x: number, y: number, z: number) => {
      // Broad mottle first: soot clouds and rust blooms about 20 cm across, readable at 128 px.
      const blotch = 0.5 + 0.5 * noise.fbm(x * 4.5, y * 4.5, z * 4.5, 3);
      const patch = 0.5 + 0.5 * noise.fbm(x * 9, y * 9, z * 9, 3);
      let c = mixRgb(rgb(IRON), rgb(SOOT), sat(0.75 * patch * (0.35 + 0.9 * blotch)));
      const rust = sat(noise.fbm(x * 5 + 3, y * 5, z * 5, 3) * 2.4 - 0.55) * (0.4 + 0.6 * patch);
      c = mixRgb(c, rgb(RUST), 0.42 * rust);
      // Sooty runs down from the rim.
      const drip = sat(noise.fbm(x * 20 + 7, y * 3, z * 20 - 5, 2) * 2.4 - 0.85) * sat((0.52 - y) / 0.14);
      c = mixRgb(c, rgb(SOOT), 0.55 * drip);
      c = mixRgb(c, rgb(IRON_WORN), 0.22 * sat((y - 0.31) / 0.2) * (1 - patch));
      const lip = sat(1 - Math.hypot(Math.hypot(x, z) - RIM_R - 0.012, y - POT_DROP - RIM_Y - 0.022) / 0.03);
      c = mixRgb(c, rgb(IRON_WORN), 0.9 * lip);
      // Firelight catches the underside of the belly; the legs stay dark iron.
      const g = sat((0.295 - y) / 0.085) * sat((y - 0.175) / 0.04);
      const leg = Math.max(
        ...LEG_ANGLES.map((a) => sat((0.1 - Math.hypot(x - LEG_R * Math.cos(rad(a)), z - LEG_R * Math.sin(rad(a)))) / 0.035)),
      );
      c = mixRgb(c, rgb(GLOW), g * (0.72 - 0.56 * leg));
      c = mixRgb(c, rgb(GLOW), 0.12 * sat((0.13 - y) / 0.1));
      return c;
    };
    const iron = sdf
      .smoothUnion(0.022, shell, legs)
      .smoothUnion(0.008, rim, handles)
      .subtract(hollow)
      .at(0, POT_DROP, 0)
      .paintFn(ironPaint);
    k.body('iron', iron, {
      color: IRON,
      roughness: 0.52,
      metalness: 0.55,
      detail: 0.007,
      paintWeight: 2,
      bump: (x, y, z) =>
        0.0017 * noise.fbm(x * 40, y * 40, z * 40, 2) +
        0.0055 * noise.fbm(x * 7 + 9, y * 7, z * 7, 2),
      maxTriangles: 1500,
    });

    // ------------------------------------------------------------------ brew
    const brewPaint = (x: number, y: number, z: number) => {
      const swirl = noise.fbm(x * 12, y * 12, z * 12, 3);
      let c = mixRgb(rgb(BREW), rgb(BREW_DARK), sat(-swirl * 2.4));
      c = mixRgb(c, rgb(BREW_LIGHT), sat(swirl * 2.2 - 0.25));
      for (const [bx, bz, br] of [[-0.06, 0.08, 0.036], [0.05, -0.05, 0.024], [-0.1, -0.06, 0.018]] as const) {
        const d = Math.hypot(x - bx, z - bz);
        c = mixRgb(c, rgb(BREW_LIGHT), 0.8 * sat(1 - Math.abs(d - br) / 0.012));
      }
      return c;
    };
    k.body(
      'brew',
      sdf
        .smoothUnion(
          0.008,
          sdf.cylinder(0.212, 0.04, 0.008).at(0, 0.502, 0),
          sdf.ellipsoid([0.19, 0.016, 0.19]).at(0, 0.519, 0),
          sdf.sphere(0.034).at(-0.06, 0.511, 0.08),
          sdf.sphere(0.022).at(0.05, 0.52, -0.05),
          sdf.sphere(0.017).at(-0.1, 0.52, -0.06),
        )
        .paintFn(brewPaint),
      {
        color: BREW,
        roughness: 0.38,
        metalness: 0,
        emissive: BREW_DARK,
        emissiveIntensity: 0.55,
        detail: 0.008,
        paintWeight: 1,
        maxTriangles: 320,
      },
    );

    // ------------------------------------------------------------------ ash and embers
    const coalPaint = (x: number, y: number, z: number) => {
      const d = Math.hypot(x, z * 1.05);
      const n = noise.fbm(x * 22, y * 22, z * 22, 3);
      let c = mixRgb(rgb('#ffd060'), rgb('#e8601a'), sat(d / 0.13 + n));
      c = mixRgb(c, rgb('#7a2a14'), sat((d - 0.13) / 0.07 + n));
      c = mixRgb(c, rgb(CHAR), sat((d - 0.19) / 0.05 + n * 1.6));
      return c;
    };
    const coals: [number, number, number][] = [
      [0, 0.1, 0.035], [0.09, 0.09, 0.03], [-0.09, 0.075, 0.032], [0.02, -0.11, 0.035],
      [-0.12, -0.07, 0.028], [0.13, -0.05, 0.03], [0, 0.185, 0.024],
    ];
    k.body(
      'embers',
      sdf
        .smoothUnion(
          0.015,
          sdf.cylinder(0.23, 0.02, 0.008).at(0, 0.01, 0),
          sdf.ellipsoid([0.15, 0.03, 0.15]).at(0, 0.031, 0.01),
          ...coals.map(([x, z, r]) => sdf.sphere(r).scale([1, 0.75, 1]).at(x, 0.03, z)),
        )
        .paintFn(coalPaint),
      {
        color: '#c2501a',
        roughness: 0.85,
        metalness: 0,
        emissive: '#c24a10',
        emissiveIntensity: 0.9,
        detail: 0.008,
        paintWeight: 1,
        bump: (x, y, z) => 0.003 * noise.fbm(x * 34, y * 34, z * 34, 2),
        maxTriangles: 360,
      },
    );

    // ------------------------------------------------------------------ flames
    k.body(
      'flames',
      sdf
        .union(
          sdf.chain([[0, 0.03, 0.15, 0.042], [0.014, 0.095, 0.155, 0.024], [-0.006, 0.168, 0.145, 0.006]], 0.012),
          sdf.chain([[0.085, 0.03, 0.05, 0.027], [0.1, 0.08, 0.052, 0.013], [0.092, 0.128, 0.05, 0.004]], 0.01),
          sdf.chain([[-0.088, 0.03, 0.045, 0.028], [-0.098, 0.085, 0.048, 0.013], [-0.086, 0.136, 0.046, 0.004]], 0.01),
        )
        .paintFn((_x, y, _z) => mixRgb(rgb('#ffc640'), rgb('#e04c0c'), sat((y - 0.04) / 0.09))),
      {
        color: '#ff8a20',
        roughness: 0.5,
        metalness: 0,
        emissive: '#e8620e',
        emissiveIntensity: 1.2,
        detail: 0.005,
        maxTriangles: 220,
      },
    );

    // ------------------------------------------------------------------ split logs
    // Squared split firewood: outer ends rest low and show pale end grain, inner ends char.
    const logDefs: { a: number; from: number; to: number; w: number; roll: number; y0: number; y1: number }[] = [
      { a: 68, from: 0.02, to: 0.27, w: 0.09, roll: 12, y0: 0.074, y1: 0.096 },
      { a: 116, from: 0.03, to: 0.28, w: 0.094, roll: -9, y0: 0.074, y1: 0.092 },
      { a: 184, from: 0.05, to: 0.29, w: 0.084, roll: 20, y0: 0.07, y1: 0.09 },
      { a: -4, from: 0.05, to: 0.285, w: 0.082, roll: -16, y0: 0.068, y1: 0.092 },
      { a: 235, from: 0.04, to: 0.27, w: 0.078, roll: 8, y0: 0.066, y1: 0.084 },
      { a: 310, from: 0.04, to: 0.27, w: 0.08, roll: -12, y0: 0.068, y1: 0.086 },
    ];
    const ends: [number, number, number][] = [];
    const logs = sdf.union(
      ...logDefs.map((l) => {
        const c = Math.cos(rad(l.a));
        const s = Math.sin(rad(l.a));
        const len = l.to - l.from;
        const mid = (l.to + l.from) / 2;
        const tilt = (Math.atan2(l.y1 - l.y0, len) * 180) / Math.PI;
        ends.push([l.to * c, l.y1, l.to * s]);
        return sdf
          .box([len, l.w, l.w * 0.94], 0.006)
          .rotateX(l.roll)
          .rotateZ(tilt)
          .rotateY(-l.a)
          .at(mid * c, (l.y0 + l.y1) / 2, mid * s);
      }),
    );
    const logPaint = (x: number, y: number, z: number) => {
      const grain = noise.fbm(x * 30, y * 30, z * 30, 3);
      let c = mixRgb(rgb(TIMBER), rgb(TIMBER_DARK), sat(0.65 + grain * 2.4));
      const d = Math.hypot(x, z);
      c = mixRgb(c, rgb('#d8601c'), sat((0.2 - d) / 0.09));
      c = mixRgb(c, rgb(CHAR), 0.7 * sat(1 - Math.abs(d - 0.19) / 0.04));
      for (const [ex, ey, ez] of ends) {
        // Signed distance behind the sawn face, along the log axis.
        const r = Math.hypot(ex, ez);
        const along = (x * ex + z * ez) / r - r;
        const off = Math.hypot(x - ex, y - ey, z - ez);
        if (along > -0.007 && off < 0.07) {
          const ring = sat(Math.cos(off * 330) * 1.6);
          c = mixRgb(rgb(END_GRAIN), rgb(TIMBER_DARK), sat(0.75 * ring + (off - 0.038) * 60));
        }
      }
      return c;
    };
    k.body('logs', logs.paintFn(logPaint), {
      color: TIMBER,
      roughness: 0.88,
      metalness: 0,
      detail: 0.007,
      bump: (x, y, z) => 0.0028 * noise.fbm(x * 48, y * 48, z * 48, 2),
      maxTriangles: 640,
    });

    // ------------------------------------------------------------------ stirring paddle
    const top: [number, number, number] = [0.36, 0.875, 0.11];
    k.body(
      'stick',
      sdf
        .smoothUnion(
          0.018,
          sdf.cone([0.07, 0.36, 0.02], [0.3, 0.65, 0.08], 0.022, 0.028),
          sdf.cone([0.3, 0.65, 0.08], top, 0.03, 0.04),
          sdf.sphere(0.024).at(0.365, 0.888, 0.112),
        )
        .paintFn((x, y, z) => {
          const grain = 0.5 + 0.5 * noise.fbm(x * 45, y * 12, z * 45, 2);
          const weather = 0.5 + 0.5 * noise.fbm(x * 5, y * 5, z * 5, 2);
          let c = mixRgb(rgb(TIMBER), rgb(TIMBER_DARK), 0.7 * grain);
          c = mixRgb(c, rgb(TIMBER_DARK), 0.5 * sat(weather * 1.7 - 0.62));
          c = mixRgb(c, rgb(END_GRAIN), 0.5 * sat((y - 0.85) / 0.05));
          c = mixRgb(c, rgb(BREW_DARK), sat((0.535 - y) / 0.04));
          return c;
        }),
      {
        color: TIMBER,
        roughness: 0.75,
        metalness: 0,
        detail: 0.006,
        paintWeight: 2,
        maxTriangles: 200,
      },
    );
  },
});
