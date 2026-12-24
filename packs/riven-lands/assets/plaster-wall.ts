import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands plaster wall, from mockups/game-set/plaster-wall.jpg.
 *
 * Role: 2 m wall module. The door and window variants must match this surface.
 * Kept from the source (assets/plaster-wall.ts): two end posts 0.16 m wide, sill and top rail
 *   0.18 m high, one diagonal brace, plaster core 0.12 m, 2 x 1.5 x 0.159 m, body names
 *   `timber` and `plaster`. The base frame uses the source shapes, so the floor section and
 *   the end faces stay the same.
 * Riven surface: dark hewn oak with wavy inner edges, cut splits and joint seams, painted pegs,
 *   muted lime plaster with putlog holes and two broken patches that show the daub.
 * Rig/animation: none (static architecture).
 */

const LEN = 2.0;
const H = 1.5;
const PLASTER_D = 0.12;
const TIMBER_D = 0.15;
const FACE = TIMBER_D / 2;
const POST_W = 0.16;
const POST_X = LEN / 2 - POST_W / 2;
const INNER_X = LEN / 2 - POST_W;
const SILL_H = 0.18;
const RAIL_H = 0.18;
const RAIL_Y = H - RAIL_H;
const BRACE_W = 0.1;
const BEVEL = 0.02;
const FILLET = 0.012;

const AX = -0.88;
const AY = 0.1;
const BX = 0.44;
const BY = 1.36;
const braceLen = Math.hypot(BX - AX, BY - AY);
const braceRad = Math.atan2(BY - AY, BX - AX);
const braceDeg = (braceRad * 180) / Math.PI;
const braceCos = Math.cos(braceRad);
const braceSin = Math.sin(braceRad);

const OAK = rgb('#4d3b2d');
const OAK_DARK = rgb('#33261d');
const OAK_LIFT = rgb('#6e5944');
const OAK_GREY = rgb('#5d5348');
const OAK_END = rgb('#7a634b');
const SEAM = rgb('#1c140f');
const PEG = rgb('#8a7054');
const PLASTER = rgb('#c3bcab');
const PLASTER_SHADE = rgb('#a2977f');
const PLASTER_LIGHT = rgb('#cec8b8');
const DAUB = rgb('#80694f');
const DAUB_DARK = rgb('#5a4738');
const STRAW = rgb('#b59c70');
const HOLE = rgb('#2b241f');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

type P = [number, number];

// ---------------------------------------------------------------- timber frame
const post = (side: 1 | -1): Sdf => sdf.box([POST_W, H, TIMBER_D], BEVEL).at(side * POST_X, H / 2, 0);
const sill = sdf.box([LEN, SILL_H, TIMBER_D], BEVEL).at(0, SILL_H / 2, 0);
const rail = sdf.box([LEN, RAIL_H, TIMBER_D], BEVEL).at(0, H - RAIL_H / 2, 0);
const brace = sdf
  .box([braceLen, BRACE_W, TIMBER_D], BEVEL * 0.8)
  .rotateZ(braceDeg)
  .at((AX + BX) / 2, (AY + BY) / 2, 0);
const baseFrame = sdf.smoothUnion(FILLET, post(1), post(-1), sill, rail, brace);

/** A crisp hewn member from a wavy outline, flush with the source faces. */
const hewn = (points: P[]): Sdf => sdf.extrude(profile.polygon(points), TIMBER_D, 0.006);

// Inner edges, as [position along the member, extra width].
const POST_WAVE: Record<'left' | 'right', P[]> = {
  left: [[0.2, 0], [0.34, 0.014], [0.47, 0.004], [0.62, 0.002], [0.78, 0.016], [0.9, 0.018], [0.96, 0.001], [1.12, 0.008], [1.3, 0]],
  right: [[0.2, 0], [0.29, 0.003], [0.43, 0.015], [0.55, 0.016], [0.6, 0.002], [0.83, 0], [1.02, 0.013], [1.18, 0.005], [1.3, 0]],
};
const SILL_WAVE: P[] = [[-0.66, 0], [-0.45, 0.011], [-0.2, 0.002], [0.02, 0.009], [0.21, 0], [0.47, 0.012], [0.55, 0.002], [0.8, 0]];
const RAIL_WAVE: P[] = [[-0.82, 0], [-0.6, 0.012], [-0.34, 0.013], [-0.27, 0.001], [-0.02, 0.008], [0.18, 0], [0.68, 0.011], [0.82, 0]];

const posts = sdf.union(
  ...([-1, 1] as const).map((side) =>
    hewn([
      [side * 0.965, 0.03],
      [side * INNER_X, 0.03],
      ...POST_WAVE[side < 0 ? 'left' : 'right'].map(([y, w]): P => [side * (INNER_X - w), y]),
      [side * INNER_X, 1.47],
      [side * 0.965, 1.47],
    ]),
  ),
);
const sillEdge = hewn([
  [-INNER_X - 0.02, 0.04],
  [INNER_X + 0.02, 0.04],
  [INNER_X + 0.02, SILL_H],
  ...[...SILL_WAVE].reverse().map(([x, w]): P => [x, SILL_H + w]),
  [-INNER_X - 0.02, SILL_H],
]);
const railEdge = hewn([
  [-INNER_X - 0.02, RAIL_Y],
  ...RAIL_WAVE.map(([x, w]): P => [x, RAIL_Y - w]),
  [INNER_X + 0.02, RAIL_Y],
  [INNER_X + 0.02, 1.47],
  [-INNER_X - 0.02, 1.47],
]);

// The brace in its own frame: u runs along it, v across it.
const braceAt = (u: number, v: number): P => [
  AX + u * braceCos - v * braceSin,
  AY + u * braceSin + v * braceCos,
];
const braceEdge = hewn([
  braceAt(0, -0.05),
  braceAt(0.34, -0.047),
  braceAt(0.55, -0.059),
  braceAt(0.9, -0.05),
  braceAt(1.21, -0.056),
  braceAt(braceLen, -0.05),
  braceAt(braceLen, 0.05),
  braceAt(1.44, 0.049),
  braceAt(1.1, 0.059),
  braceAt(0.82, 0.048),
  braceAt(0.48, 0.057),
  braceAt(0, 0.05),
]).intersect(sdf.box([INNER_X * 2 + 0.06, 1.38, 0.4]).at(0, 0.75, 0));

/** A V seam between two points, on the front face and on the back face. */
const seam = ([ax, ay]: P, [bx, by]: P, size = 0.017): Sdf[] => {
  const len = Math.hypot(bx - ax, by - ay);
  const deg = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  return [FACE + 0.001, -FACE - 0.001].map((z) =>
    sdf
      .box([len, size, size])
      .rotateX(45)
      .rotateZ(deg)
      .at((ax + bx) / 2, (ay + by) / 2, z),
  );
};

const seams: Sdf[] = [-1, 1].flatMap((s) => [
  ...seam([s * INNER_X, 0.035], [s * INNER_X, SILL_H]),
  ...seam([s * INNER_X, RAIL_Y], [s * INNER_X, 1.475]),
  // The foot block of each post.
  ...seam([s * INNER_X, SILL_H], [s * 0.982, SILL_H]),
  // The cap block of each post: a joint cut, so that the flat top stays.
  ...seam([s * INNER_X, 1.425], [s * 0.982, 1.425]),
]);
// Joint lines where the brace lands in the rail and springs from the sill.
seams.push(...seam([0.32, RAIL_Y], [0.51, RAIL_Y]), ...seam([-INNER_X, SILL_H], [-0.72, SILL_H]));

/** A tapered split with one kink, cut into one face. */
const split = (x: number, y: number, side: 1 | -1, length: number, deg: number, width = 0.017): Sdf =>
  sdf
    .extrude(
      profile.polygon([
        [-length / 2, 0],
        [-length * 0.1, -width / 2],
        [length * 0.2, -width * 0.1],
        [length / 2, width * 0.25],
        [length * 0.15, width * 0.4],
        [-length * 0.12, width / 2],
      ]),
      0.022,
    )
    .rotateZ(deg)
    .at(x, y, side * FACE);

const splits: Sdf[] = [
  split(-0.925, 0.56, 1, 0.42, 88),
  split(-0.895, 1.08, 1, 0.26, 93),
  split(0.93, 0.86, 1, 0.5, 91),
  split(0.89, 0.32, 1, 0.2, 84),
  split(-0.28, 1.43, 1, 0.46, 1.5),
  split(0.69, 1.39, 1, 0.24, -2),
  split(0.28, 0.085, 1, 0.5, -1),
  split(-0.56, 0.115, 1, 0.22, 3),
  split(...braceAt(1.08, 0.008), 1, 0.36, braceDeg + 1.5),
  split(...braceAt(0.42, -0.012), 1, 0.24, braceDeg - 2),
  split(0.92, 0.66, -1, 0.44, 92),
  split(-0.93, 0.95, -1, 0.5, 89),
  split(-0.9, 0.34, -1, 0.2, 95),
  split(0.3, 1.42, -1, 0.48, -1),
  split(-0.63, 1.38, -1, 0.22, 2),
  split(-0.24, 0.09, -1, 0.52, 1),
  split(0.6, 0.11, -1, 0.24, -3),
  split(...braceAt(0.8, -0.006), -1, 0.42, braceDeg - 1.5),
];

const timberShape = sdf
  .union(baseFrame, posts, sillEdge, railEdge, braceEdge)
  .subtract(sdf.union(...seams, ...splits));

const PEGS: P[] = [
  [-0.92, 0.095],
  [0.92, 0.095],
  [-0.92, 1.345],
  [0.92, 1.345],
  braceAt(0.14, 0),
  braceAt(braceLen - 0.1, 0),
];

const timberPaint = (x: number, y: number, z: number): Rgb => {
  const u = (x - AX) * braceCos + (y - AY) * braceSin;
  const v = -(x - AX) * braceSin + (y - AY) * braceCos;
  const isPost = Math.abs(x) > INNER_X - 0.018;
  const isBeam = !isPost && (y > RAIL_Y - 0.015 || y < SILL_H + 0.013);
  const along = isPost ? y : isBeam ? x : u;
  const across = isPost ? x : isBeam ? y : v;
  const member = isPost ? (x < 0 ? 1 : 2) : isBeam ? (y < 0.7 ? 3 : 4) : 5;

  let c = mixRgb(OAK, OAK_DARK, [0, 0.25, 0.12, 0.2, 0, 0.05][member]!);
  const grain = noise.fbm(across * 55 + member * 3, along * 4, z * 30, 3, 7);
  c = mixRgb(c, OAK_DARK, smoothstep(0.05, 0.32, grain) * 0.7);
  c = mixRgb(c, OAK_LIFT, smoothstep(0.1, 0.38, -grain) * 0.6);
  const weather = noise.fbm(x * 3, y * 3, z * 3, 3, 11);
  c = mixRgb(c, OAK_GREY, smoothstep(0, 0.35, weather) * 0.45);
  // Worn light arris on the top of the wall and on the outer corners.
  c = mixRgb(c, OAK_END, smoothstep(1.478, 1.494, y) * 0.75);

  // Splits, seams, and side faces lie below the face.
  const depth = FACE - Math.abs(z);
  if (Math.abs(x) < 0.975 && y > 0.02 && y < 1.48) c = mixRgb(c, SEAM, smoothstep(0.0025, 0.008, depth) * 0.65);
  if (depth < 0.004) {
    for (const [px, py] of PEGS) {
      const d = Math.hypot(x - px, y - py);
      if (d > 0.03) continue;
      c = mixRgb(c, SEAM, 1 - smoothstep(0.023, 0.028, d));
      c = mixRgb(c, PEG, 1 - smoothstep(0.013, 0.017, d));
    }
  }
  return mixRgb(c, OAK_DARK, smoothstep(0.13, 0, y) * 0.45);
};

// ---------------------------------------------------------------- plaster
const HOLES: P[] = [
  [-0.71, 1.17],
  [0.71, 1.17],
];

/** Broken patches: [outline, face]. */
const PATCHES: [P[], 1 | -1][] = [
  [[[0.45, 0.14], [0.83, 0.14], [0.82, 0.22], [0.74, 0.27], [0.71, 0.34], [0.62, 0.36], [0.57, 0.3], [0.49, 0.27]], 1],
  [[[-0.87, 0.81], [-0.79, 0.77], [-0.74, 0.69], [-0.75, 0.61], [-0.81, 0.58], [-0.79, 0.51], [-0.87, 0.48]], 1],
  [[[-0.56, 1.36], [-0.17, 1.36], [-0.22, 1.28], [-0.31, 1.26], [-0.36, 1.2], [-0.45, 1.22], [-0.49, 1.29]], -1],
];

const patchCuts = PATCHES.map(([pts, side]) =>
  sdf.extrude(profile.polygon(pts), 0.028).at(0, 0, side * (PLASTER_D / 2)),
);
const holeCuts = HOLES.flatMap(([x, y]) =>
  [1, -1].map((s) => sdf.cylinder(0.024, 0.05, 0.004).rotateX(90).at(x, y, s * (PLASTER_D / 2))),
);
const plasterShape = sdf
  .box([LEN - 0.02, H - 0.02, PLASTER_D], 0.012)
  .at(0, H / 2, 0)
  .subtract(...patchCuts, ...holeCuts);

const plasterPaint = (x: number, y: number, z: number): Rgb => {
  let c = PLASTER;
  const mottle = noise.fbm(x * 2.1, y * 2.1, z * 2.1, 3, 4);
  c = mixRgb(c, PLASTER_SHADE, clamp01(-mottle) * 0.3);
  c = mixRgb(c, PLASTER_LIGHT, clamp01(mottle) * 0.5);
  // Damp and dust rise from the sill.
  const damp = 0.08 * noise.fbm(x * 5, y * 5, z, 3, 9);
  c = mixRgb(c, PLASTER_SHADE, smoothstep(0.5, 0.16, y + damp) * 0.6);

  const depth = PLASTER_D / 2 - Math.abs(z);
  for (const [hx, hy] of HOLES) {
    const d = Math.hypot(x - hx, y - hy);
    if (d < 0.034) c = mixRgb(c, HOLE, 1 - smoothstep(0.022, 0.028, d));
  }
  if (depth > 0.004 && Math.abs(x) < INNER_X && y > SILL_H && y < RAIL_Y) {
    const inHole = HOLES.some(([hx, hy]) => Math.hypot(x - hx, y - hy) < 0.034);
    if (!inHole) {
      let d = mixRgb(DAUB, DAUB_DARK, clamp01(noise.fbm(x * 14, y * 14, z * 14, 2, 5) * 1.8));
      const straw = noise.fbm((x + y) * 80, (x - y) * 14, z * 40, 2, 6);
      d = mixRgb(d, STRAW, smoothstep(0.2, 0.45, straw) * 0.7);
      c = mixRgb(c, d, smoothstep(0.004, 0.008, depth));
    }
  }
  return c;
};

export default defineAsset({
  name: 'plaster-wall',
  description:
    'Riven Lands wall module: muted lime plaster in a hewn dark oak frame with two end posts, sill, top rail and one diagonal brace; 2 m, tiles on a 2 m grid.',
  reference: 'packs/riven-lands/mockups/game-set/plaster-wall.jpg',
  detail: 0.01,
  texture: { size: 1024 },

  build(k) {
    k.body('timber', timberShape.paintFn(timberPaint), {
      color: OAK,
      roughness: 0.82,
      metalness: 0,
      detail: 0.0095,
      maxError: 0.002,
      maxTriangles: 4750,
      paintWeight: 1,
      textureDensity: 1.4,
      bump: (x, y, z) => {
        const u = (x - AX) * braceCos + (y - AY) * braceSin;
        const v = -(x - AX) * braceSin + (y - AY) * braceCos;
        const isPost = Math.abs(x) > INNER_X - 0.018;
        const isBeam = !isPost && (y > RAIL_Y - 0.015 || y < SILL_H + 0.013);
        const along = isPost ? y : isBeam ? x : u;
        const across = isPost ? x : isBeam ? y : v;
        return 0.0022 * noise.fbm(across * 60, along * 5, z * 60, 3, 7);
      },
    });

    k.body('plaster', plasterShape.paintFn(plasterPaint), {
      color: PLASTER,
      roughness: 0.95,
      metalness: 0,
      detail: 0.008,
      maxError: 0.002,
      maxTriangles: 1350,
      paintWeight: 1,
      bump: (x, y, z) =>
        0.0014 * noise.fbm(x * 11, y * 11, z * 11, 3, 5) +
        0.0006 * noise.noise3(x * 42, y * 42, z * 42, 5),
    });
  },
});
