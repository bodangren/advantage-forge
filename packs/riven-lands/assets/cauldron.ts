import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Riven Lands cauldron: a deep, dented black iron pot with two loop handles on three short legs,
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
const END_GRAIN = '#8a6a46';
const CHAR = '#262220';

const BREW = '#24856f';
const BREW_DARK = '#165448';
const BREW_LIGHT = '#7cc9b0';

const POT_BOTTOM = 0.134;
const RIM_Y = 0.51;
const RIM_R = 0.228;
const LEG_ANGLES = [32, 148, 270];
const LEG_R = 0.19;

const rad = (deg: number) => (deg * Math.PI) / 180;
const sat = (t: number) => Math.min(1, Math.max(0, t));

/** Distance to the nearest jittered cell center, in cell units: one round mark per cell. */
function cellDistance(x: number, y: number, z: number, size: number) {
  const px = x / size;
  const py = y / size;
  const pz = z / size;
  let best = 4;
  for (let i = Math.floor(px) - 1; i <= Math.floor(px) + 1; i++) {
    for (let j = Math.floor(py) - 1; j <= Math.floor(py) + 1; j++) {
      for (let l = Math.floor(pz) - 1; l <= Math.floor(pz) + 1; l++) {
        const d = Math.hypot(
          px - i - noise.random(i, j, l),
          py - j - noise.random(j + 17, l, i),
          pz - l - noise.random(l, i + 31, j),
        );
        best = Math.min(best, d);
      }
    }
  }
  return best;
}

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
    // Per slab: [polygon corner to knock off, chip size] twice, and the corner a crack starts near.
    const chipDefs: [number, number, number, number, number][] = [
      [0, 0.046, 2, 0.034, 3],
      [2, 0.042, 3, 0.048, 4],
      [1, 0.038, 3, 0.044, 2],
      [2, 0.05, 4, 0.032, 1],
      [3, 0.044, 2, 0.038, 0],
      [1, 0.046, 3, 0.034, 4],
      [2, 0.04, 4, 0.046, 0],
      [0, 0.042, 1, 0.036, 3],
    ];
    const stones = sdf.union(
      ...stoneDefs.map((s, i) => {
        const [c1, s1, c2, s2, c3] = chipDefs[i]!;
        const chip = (corner: number, size: number) => {
          const [px, pz] = s.pts[corner]!;
          return sdf
            .box([size, size, size])
            .rotate(45, i * 23 + corner * 40, 35)
            .at(px * 0.98, s.h / 2 + size * 0.08, pz * 0.98);
        };
        // A split that runs in from the edge between two corners, and a notch where it starts.
        const [ax, az] = s.pts[c3]!;
        const [bx, bz] = s.pts[(c3 + 1) % s.pts.length]!;
        const mx = (ax + bx) / 2;
        const mz = (az + bz) / 2;
        const yaw = (Math.atan2(mx, mz) * 180) / Math.PI;
        const crack = sdf.union(
          sdf.box([0.009, 0.034, 0.075]).rotate(0, yaw + 17, 0).at(mx * 0.82, s.h / 2, mz * 0.82),
          sdf.box([0.024, 0.09, 0.024]).rotate(0, yaw + 45, 0).at(mx * 1.04, 0, mz * 1.04),
        );
        return (
          sdf
            .extrude(profile.polygon(s.pts), s.h, 0.002)
            .rotateX(90)
            .subtract(chip(c1, s1), chip(c2, s2), crack)
            .rotateZ(s.tilt)
            // local +z of each polygon points away from the fire
            .rotateY(90 - s.a)
            .at(s.r * Math.cos(rad(s.a)), s.h / 2 + 0.005, s.r * Math.sin(rad(s.a)))
        );
      }),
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
      const pit = sat((0.32 - cellDistance(x, y, z, 0.02)) * 6);
      c = mixRgb(c, rgb('#1c1f22'), 0.35 * pit);
      const scuff = sat(noise.fbm(x * 34 - 3, y * 34, z * 34 + 5, 2) * 3 - 0.8);
      c = mixRgb(c, rgb('#80858a'), 0.55 * scuff * top);
      return c;
    };
    const chipped = stones
      .displace(0.005, (x, y, z) => noise.fbm(x * 19, y * 19, z * 19, 2))
      .intersect(sdf.box([1, 0.2, 1]).at(0, 0.1, 0));
    k.body('stones', chipped.paintFn(stonePaint), {
      color: SLATE,
      roughness: 0.94,
      metalness: 0,
      detail: 0.006,
      paintWeight: 2,
      textureDensity: 1.2,
      bump: (x, y, z) =>
        0.004 * noise.fbm(x * 26, y * 26, z * 26, 3) -
        0.003 * sat((0.32 - cellDistance(x, y, z, 0.02)) * 3),
      maxTriangles: 1010,
    });

    // ------------------------------------------------------------------ iron pot
    // A deep squat belly that hangs low over the fire: widest below the middle.
    const outer = profile.polygon(
      [
        [0, POT_BOTTOM],
        [0.12, POT_BOTTOM + 0.006],
        [0.212, 0.17],
        [0.266, 0.23],
        [0.282, 0.3],
        [0.27, 0.372],
        [0.232, 0.438],
        [0.22, 0.475],
        [0.232, RIM_Y],
        [0.15, 0.522],
        [0, 0.524],
      ],
      { smooth: true, samples: 10 },
    );
    // Only as deep as the brew needs: the rest of the inside is never seen.
    const cavity = profile.polygon(
      [
        [0, 0.47],
        [0.15, 0.472],
        [0.198, 0.49],
        [0.203, 0.54],
        [0.1, 0.57],
        [0, 0.575],
      ],
      { smooth: true, samples: 10 },
    );
    const hollow = sdf.revolve(cavity);
    const shell = sdf.revolve(outer);
    const rim = sdf.torus(RIM_R, 0.029).at(0, RIM_Y, 0);

    // Gouges knocked into the belly: [bearing, height, surface radius, tool radius, depth, length, slant].
    const dentDefs: [number, number, number, number, number, number, number][] = [
      [70, 0.335, 0.277, 0.036, 0.011, 0.062, 28],
      [116, 0.25, 0.27, 0.03, 0.01, 0.042, -40],
      [97, 0.405, 0.252, 0.022, 0.008, 0.038, 8],
      [6, 0.27, 0.277, 0.034, 0.01, 0.05, -25],
      [162, 0.36, 0.273, 0.032, 0.01, 0.052, 40],
      [218, 0.28, 0.279, 0.038, 0.01, 0.05, -15],
      [300, 0.35, 0.275, 0.036, 0.011, 0.055, 32],
    ];
    const dents = dentDefs.map(([deg, y, r, tool, depth, length, slant]) => {
      const c = Math.cos(rad(deg));
      const s = Math.sin(rad(deg));
      const out = r + tool - depth;
      const along = (length / 2) * Math.cos(rad(slant));
      const up = (length / 2) * Math.sin(rad(slant));
      const end = (k: number): [number, number, number] => [out * c - k * along * s, y + k * up, out * s + k * along * c];
      return { a: end(-1), b: end(1), y, tool };
    });
    /** Signed distance to the tool that cut a gouge. */
    const gouge = (x: number, y: number, z: number, d: (typeof dents)[number]) => {
      const [ax, ay, az] = d.a;
      const ex = d.b[0] - ax;
      const ey = d.b[1] - ay;
      const ez = d.b[2] - az;
      const t = sat(((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / (ex * ex + ey * ey + ez * ez));
      return Math.hypot(x - ax - t * ex, y - ay - t * ey, z - az - t * ez) - d.tool;
    };
    // Chips broken out of the rolled rim.
    const rimChips = sdf.union(
      ...(
        [
          [78, 0.036],
          [124, 0.026],
          [22, 0.03],
          [200, 0.034],
          [318, 0.028],
        ] as const
      ).map(([deg, size]) =>
        sdf
          .box([size, size, size])
          .rotate(35, -deg, 45)
          .at(0.262 * Math.cos(rad(deg)), RIM_Y + 0.024, 0.262 * Math.sin(rad(deg))),
      ),
    );

    // Two loop handles with a curled lower end, on the left and right.
    const handles = sdf.union(
      ...[-1, 1].map((s) =>
        sdf.smoothUnion(
          0.012,
          sdf.torus(0.052, 0.019).rotateX(90).at(s * 0.29, 0.425, 0),
          sdf.ellipsoid([0.04, 0.022, 0.032]).at(s * 0.248, 0.463, 0),
          sdf.ellipsoid([0.03, 0.033, 0.03]).at(s * 0.268, 0.375, 0),
        ),
      ),
    );

    // Three short knuckled legs: they start low in the belly and end in knob feet among the logs.
    const legs = sdf.union(
      ...LEG_ANGLES.map((deg) => {
        const c = Math.cos(rad(deg));
        const s = Math.sin(rad(deg));
        const at = (r: number, y: number): [number, number, number] => [r * c, y, r * s];
        return sdf.smoothUnion(
          0.014,
          sdf.cone(at(0.155, 0.19), at(LEG_R + 0.008, 0.09), 0.056, 0.038),
          sdf.cone(at(LEG_R + 0.008, 0.09), at(LEG_R + 0.018, 0.038), 0.038, 0.033),
          sdf.ellipsoid([0.047, 0.031, 0.047]).at(...at(LEG_R + 0.026, 0.0342)),
        );
      }),
    );

    const ironPaint = (x: number, y: number, z: number) => {
      // Broad mottle first: soot clouds and rust blooms about 20 cm across, readable at 128 px.
      const blotch = 0.5 + 0.5 * noise.fbm(x * 4.5, y * 4.5, z * 4.5, 3);
      const patch = 0.5 + 0.5 * noise.fbm(x * 9, y * 9, z * 9, 3);
      let c = mixRgb(rgb(IRON), rgb(SOOT), sat(0.75 * patch * (0.35 + 0.9 * blotch)));
      const rust = sat(noise.fbm(x * 8 + 3, y * 8, z * 8, 3) * 2.8 - 0.55) * (0.4 + 0.6 * patch);
      c = mixRgb(c, rgb(RUST), 0.6 * rust * sat((y - 0.19) / 0.04));
      // Cast grain: dark pits and pale specks over the whole skin.
      c = mixRgb(c, rgb('#0b0c0e'), 0.5 * sat((0.34 - cellDistance(x, y, z, 0.017)) * 6));
      c = mixRgb(c, rgb(IRON_WORN), 0.16 * sat((0.3 - cellDistance(x + 0.4, y, z, 0.015)) * 6) * blotch);
      // Sooty runs down from the rim.
      const drip = sat(noise.fbm(x * 20 + 7, y * 3, z * 20 - 5, 2) * 2.4 - 0.85) * sat((0.52 - y) / 0.14);
      c = mixRgb(c, rgb(SOOT), 0.55 * drip);
      // Scuffs where the pot has been dragged and hung: short broken bright strokes.
      const scratch = sat(1 - Math.abs(noise.fbm(x * 9 - 2, y * 46, z * 9 + 6, 2)) / 0.05);
      const where = sat(noise.fbm(x * 8 + 13, y * 8, z * 8, 2) * 3 - 0.3);
      c = mixRgb(c, rgb(IRON_WORN), 0.65 * scratch * where * sat((y - 0.22) / 0.05));
      // Each dent keeps soot in its floor and shows bare metal on its broken lower edge.
      for (const dent of dents) {
        const d = gouge(x, y, z, dent) + 0.007 * noise.fbm(x * 38, y * 38, z * 38, 2);
        c = mixRgb(c, rgb(SOOT), 0.4 * sat(-d / 0.005));
        const edge = sat(1 - Math.abs(d - 0.001) / 0.004) * sat((dent.y - y) / 0.02);
        c = mixRgb(c, rgb(IRON_WORN), 0.32 * edge);
      }
      const lip = sat(1 - Math.hypot(Math.hypot(x, z) - RIM_R - 0.012, y - RIM_Y - 0.022) / 0.03);
      c = mixRgb(c, rgb(IRON_WORN), sat(lip * (0.35 + 1.1 * patch)));
      // Firelight catches the underside of the belly; the legs stay dark iron.
      const g = sat((0.218 - y) / 0.085);
      const leg = Math.max(
        ...LEG_ANGLES.map((a) => sat((0.11 - Math.hypot(x - LEG_R * Math.cos(rad(a)), z - LEG_R * Math.sin(rad(a)))) / 0.035)),
      );
      c = mixRgb(c, rgb('#d8481a'), g * g * 0.7 * (1 - leg));
      return c;
    };
    // Hammer marks and pits.
    const ironBump = (x: number, y: number, z: number) =>
      0.0016 * noise.fbm(x * 40, y * 40, z * 40, 2) +
      0.0045 * sat(cellDistance(x, y, z, 0.048) * 1.4) -
      0.0022 * sat((0.34 - cellDistance(x, y, z, 0.017)) * 3);
    const iron = sdf
      .smoothUnion(0.018, shell, legs)
      .smoothUnion(0.008, rim)
      .smoothSubtract(
        0.004,
        sdf
          .union(...dents.map((d) => sdf.capsule(d.a, d.b, d.tool)))
          .displace(0.004, (x, y, z) => noise.fbm(x * 38, y * 38, z * 38, 2)),
        rimChips,
      )
      .subtract(hollow)
      .paintFn(ironPaint);
    k.body('iron', iron, {
      color: IRON,
      roughness: 0.58,
      metalness: 0.5,
      detail: 0.006,
      paintWeight: 2,
      textureDensity: 1.5,
      // Hammer marks and pits.
      bump: ironBump,
      maxTriangles: 1480,
    });
    k.body('handles', handles.subtract(shell).paintFn(ironPaint), {
      color: IRON,
      roughness: 0.58,
      metalness: 0.5,
      detail: 0.006,
      paintWeight: 2,
      bump: ironBump,
      maxTriangles: 300,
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
        maxTriangles: 300,
      },
    );

    // ------------------------------------------------------------------ ash and embers
    const coalPaint = (x: number, y: number, z: number) => {
      const d = Math.hypot(x, z * 1.05);
      const n = noise.fbm(x * 22, y * 22, z * 22, 3);
      let c = mixRgb(rgb('#ffd060'), rgb('#e8601a'), sat(d / 0.11 + n));
      c = mixRgb(c, rgb('#7a2a14'), sat((d - 0.1) / 0.06 + n));
      c = mixRgb(c, rgb(CHAR), sat((d - 0.16) / 0.05 + n * 1.6));
      // Black crust broken over the glow.
      c = mixRgb(c, rgb(CHAR), sat((cellDistance(x, 0, z, 0.038) - 0.45) * 3) * sat((d - 0.05) / 0.06));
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
          sdf.cylinder(0.215, 0.018, 0.007).at(0, 0.0125, 0),
          sdf.ellipsoid([0.13, 0.022, 0.13]).at(0, 0.0255, 0.01),
          ...coals.map(([x, z, r]) => sdf.sphere(r * 0.85).scale([1, 0.75, 1]).at(x, 0.026, z)),
        )
        .paintFn(coalPaint),
      {
        color: '#c2501a',
        roughness: 0.85,
        metalness: 0,
        emissive: '#c24a10',
        emissiveIntensity: 0.5,
        detail: 0.008,
        paintWeight: 1,
        bump: (x, y, z) => 0.003 * noise.fbm(x * 34, y * 34, z * 34, 2),
        maxTriangles: 300,
      },
    );

    // ------------------------------------------------------------------ flames
    // Thin separate tongues that stand in the gaps between the logs, with dark gaps between them.
    const tongueDefs: [number, number, number, number, number][] = [
      // bearing, distance from the middle, height, base radius, sway
      [96, 0.165, 0.17, 0.018, 0.018],
      [84, 0.205, 0.115, 0.012, -0.014],
      [92, 0.235, 0.07, 0.01, 0.01],
      [48, 0.19, 0.125, 0.014, -0.012],
      [136, 0.19, 0.13, 0.015, 0.012],
      [212, 0.14, 0.11, 0.015, -0.012],
      [333, 0.15, 0.115, 0.015, 0.012],
    ];
    k.body(
      'flames',
      sdf
        .union(
          ...tongueDefs.map(([deg, r, h, w, sway]) => {
            const c = Math.cos(rad(deg));
            const s = Math.sin(rad(deg));
            const x = r * c;
            const z = r * s;
            return sdf.chain(
              [
                [x, 0.024, z, w],
                [x - sway * s, h * 0.55, z + sway * c, w * 0.62],
                [x + sway * 0.6 * s, h, z - sway * 0.6 * c, 0.004],
              ],
              0.006,
            );
          }),
        )
        .paintFn((_x, y, _z) => mixRgb(rgb('#ffc640'), rgb('#d63c08'), sat((y - 0.035) / 0.075))),
      {
        color: '#ff8a20',
        roughness: 0.5,
        metalness: 0,
        emissive: '#e8620e',
        emissiveIntensity: 0.9,
        detail: 0.004,
        maxTriangles: 300,
      },
    );

    // ------------------------------------------------------------------ split logs
    // Squared split firewood: outer ends rest low and show pale end grain, inner ends char.
    const logDefs: { a: number; from: number; to: number; w: number; roll: number; y0: number; y1: number }[] = [
      { a: 68, from: 0.02, to: 0.278, w: 0.09, roll: 12, y0: 0.07, y1: 0.092 },
      { a: 116, from: 0.03, to: 0.286, w: 0.092, roll: -9, y0: 0.07, y1: 0.09 },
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
          .box([len, l.w, l.w * 0.94], 0.004)
          // A splinter torn off one long edge, and a check split into the sawn end.
          .subtract(
            sdf.box([len * 0.55, 0.03, 0.03]).rotateX(45).rotateY(7).at(len * 0.18, l.w * 0.54, l.w * 0.5),
            sdf.box([0.04, l.w * 0.42, 0.005]).rotateX(28).at(len / 2, l.w * 0.4, 0),
          )
          .rotateX(l.roll)
          .rotateZ(tilt)
          .rotateY(-l.a)
          .at(mid * c, (l.y0 + l.y1) / 2, mid * s);
      }),
    );
    const logPaint = (x: number, y: number, z: number) => {
      const grain = noise.fbm(x * 30, y * 30, z * 30, 3);
      let c = mixRgb(rgb(TIMBER), rgb(TIMBER_DARK), sat(0.75 + grain * 2.4));
      const d = Math.hypot(x, z);
      // Bark furrows along each log, black char toward the fire, glow only at the burning tips.
      const bearing = Math.atan2(z, x);
      const furrow = sat(1 - Math.abs(noise.fbm(bearing * 22, y * 55, d * 5, 2)) / 0.09);
      c = mixRgb(c, rgb('#24180f'), 0.8 * furrow);
      c = mixRgb(c, rgb(CHAR), 0.85 * sat((0.19 - d) / 0.05));
      c = mixRgb(c, rgb('#d8601c'), sat((0.12 - d) / 0.05));
      const spark = sat(1 - Math.abs(noise.fbm(x * 40, y * 40, z * 40, 2)) / 0.07);
      c = mixRgb(c, rgb(GLOW), 0.8 * spark * sat((0.18 - d) / 0.05));
      for (const [ex, ey, ez] of ends) {
        // Signed distance behind the sawn face, along the log axis.
        const r = Math.hypot(ex, ez);
        const along = (x * ex + z * ez) / r - r;
        const off = Math.hypot(x - ex, y - ey, z - ez);
        if (along > -0.007 && off < 0.07) {
          const ring = sat(Math.cos(off * 390) * 2 - 0.4);
          c = mixRgb(rgb(END_GRAIN), rgb(TIMBER_DARK), sat(0.9 * ring + (off - 0.038) * 60));
          // Drying splits that run out from the heart of the log.
          const spoke = Math.atan2(y - ey, ((x - ex) * -ez + (z - ez) * ex) / r);
          const split = sat(1 - Math.abs(Math.sin(spoke * 2.5 + ex * 31)) / 0.16);
          c = mixRgb(c, rgb('#24180f'), 0.85 * split * sat(off / 0.008));
        }
      }
      return c;
    };
    k.body('logs', logs.paintFn(logPaint), {
      color: TIMBER,
      roughness: 0.88,
      metalness: 0,
      detail: 0.007,
      textureDensity: 1.2,
      bump: (x, y, z) =>
        0.0045 * noise.fbm(Math.atan2(z, x) * 22, y * 55, Math.hypot(x, z) * 5, 2),
      maxTriangles: 640,
    });

    // ------------------------------------------------------------------ stirring paddle
    const top: [number, number, number] = [0.362, 0.882, 0.112];
    k.body(
      'stick',
      sdf
        .smoothUnion(
          0.012,
          sdf.cone([0.075, 0.42, 0.028], [0.325, 0.82, 0.102], 0.018, 0.02),
          sdf.cone([0.32, 0.812, 0.1], top, 0.022, 0.034),
          sdf.sphere(0.017).at(0.381, 0.868, 0.117),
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
        bump: (x, y, z) => 0.0025 * noise.fbm(x * 70, y * 14, z * 70, 2),
        maxTriangles: 200,
      },
    );
  },
});
