import { mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../../src/index.js';

/**
 * Riven Lands hewn timber frame with muted lime plaster, shared by the plaster-wall family
 * (plaster-wall, plaster-wall-door, plaster-wall-window). The shapes and the paint match
 * packs/riven-lands/assets/plaster-wall.ts exactly, so the variants sit flush with the plain
 * wall on the 2 m grid. Lifted from that source on 2026-12-23.
 */

export const LEN = 2.0;
export const H = 1.5;
export const PLASTER_D = 0.12;
export const TIMBER_D = 0.15;
export const FACE = TIMBER_D / 2;
export const POST_W = 0.16;
export const POST_X = LEN / 2 - POST_W / 2;
export const INNER_X = LEN / 2 - POST_W;
export const SILL_H = 0.18;
export const RAIL_H = 0.18;
export const RAIL_Y = H - RAIL_H;
export const BEVEL = 0.02;
export const FILLET = 0.012;

export const OAK = rgb('#4d3b2d');
export const OAK_DARK = rgb('#33261d');
export const OAK_LIFT = rgb('#6e5944');
export const OAK_GREY = rgb('#5d5348');
export const OAK_END = rgb('#7a634b');
export const SEAM = rgb('#1c140f');
export const PEG = rgb('#8a7054');
export const PLASTER = rgb('#c3bcab');
export const PLASTER_SHADE = rgb('#a2977f');
export const PLASTER_LIGHT = rgb('#cec8b8');
export const DAUB = rgb('#80694f');
export const DAUB_DARK = rgb('#5a4738');
export const STRAW = rgb('#b59c70');
export const HOLE = rgb('#2b241f');

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

export type P = [number, number];

// ---------------------------------------------------------------- hewn members
const basePost = (side: 1 | -1): Sdf => sdf.box([POST_W, H, TIMBER_D], BEVEL).at(side * POST_X, H / 2, 0);
export const baseSill = sdf.box([LEN, SILL_H, TIMBER_D], BEVEL).at(0, SILL_H / 2, 0);
export const baseRail = sdf.box([LEN, RAIL_H, TIMBER_D], BEVEL).at(0, H - RAIL_H / 2, 0);

/** A crisp hewn member from a wavy outline, flush with the source faces. */
export const hewn = (points: P[]): Sdf => sdf.extrude(profile.polygon(points), TIMBER_D, 0.006);

// Inner edges, as [position along the member, extra width].
export const POST_WAVE: Record<'left' | 'right', P[]> = {
  left: [[0.2, 0], [0.34, 0.014], [0.47, 0.004], [0.62, 0.002], [0.78, 0.016], [0.9, 0.018], [0.96, 0.001], [1.12, 0.008], [1.3, 0]],
  right: [[0.2, 0], [0.29, 0.003], [0.43, 0.015], [0.55, 0.016], [0.6, 0.002], [0.83, 0], [1.02, 0.013], [1.18, 0.005], [1.3, 0]],
};
export const SILL_WAVE: P[] = [[-0.66, 0], [-0.45, 0.011], [-0.2, 0.002], [0.02, 0.009], [0.21, 0], [0.47, 0.012], [0.55, 0.002], [0.8, 0]];
export const RAIL_WAVE: P[] = [[-0.82, 0], [-0.6, 0.012], [-0.34, 0.013], [-0.27, 0.001], [-0.02, 0.008], [0.18, 0], [0.68, 0.011], [0.82, 0]];

/** The wavy-edged end post of one side, as a hewn outline. `x0`/`x1` allow narrower members. */
export const postEdge = (side: 1 | -1, x0 = INNER_X, x1 = 0.965): Sdf =>
  hewn([
    [side * x1, 0.03],
    [side * x0, 0.03],
    ...POST_WAVE[side < 0 ? 'left' : 'right'].map(([y, w]): P => [side * (x0 - w), y]),
    [side * x0, 1.47],
    [side * x1, 1.47],
  ]);

export const sillEdge = (wave: P[] = SILL_WAVE, x = INNER_X, top = SILL_H): Sdf =>
  hewn([
    [-x - 0.02, 0.04],
    [x + 0.02, 0.04],
    [x + 0.02, top],
    ...[...wave].reverse().map(([wx, w]): P => [wx, top + w]),
    [-x - 0.02, top],
  ]);

export const railEdge = (wave: P[] = RAIL_WAVE, x = INNER_X, bot = RAIL_Y): Sdf =>
  hewn([
    [-x - 0.02, bot],
    ...wave.map(([wx, w]): P => [wx, bot - w]),
    [x + 0.02, bot],
    [x + 0.02, 1.47],
    [-x - 0.02, 1.47],
  ]);

/** The base frame: two end posts, sill and top rail, as plain boxes that fill behind edges. */
export const baseFrame = (): Sdf => sdf.smoothUnion(FILLET, basePost(1), basePost(-1), baseSill, baseRail);

/** A hewn diagonal brace in its own frame, clipped to a bounding box. */
export const braceEdge = (
  ax: number,
  ay: number,
  bx: number,
  by: number,
  width = 0.1,
  clip: Sdf = sdf.box([INNER_X * 2 + 0.06, 1.38, 0.4]).at(0, 0.75, 0),
): Sdf => {
  const len = Math.hypot(bx - ax, by - ay);
  const rad = Math.atan2(by - ay, bx - ax);
  const deg = (rad * 180) / Math.PI;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const at = (u: number, v: number): P => [ax + u * cos - v * sin, ay + u * sin + v * cos];
  return hewn([
    at(0, -width / 2),
    at(len * 0.28, -width / 2 - 0.009),
    at(len * 0.45, -width / 2 + 0.002),
    at(len * 0.74, -width / 2 - 0.006),
    at(len, -width / 2),
    at(len, width / 2),
    at(len * 0.8, width / 2 - 0.001),
    at(len * 0.55, width / 2 + 0.009),
    at(len * 0.27, width / 2 - 0.002),
    at(0, width / 2),
  ]).intersect(clip);
};

/** A V seam between two points, on the front face and on the back face. */
export const seam = ([ax, ay]: P, [bx, by]: P, size = 0.017): Sdf[] => {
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

/** A tapered split with one kink, cut into one face. `side` 1 = front, -1 = back. */
export const split = (x: number, y: number, side: 1 | -1, length: number, deg: number, width = 0.017): Sdf =>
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

/**
 * The shared timber paint. `braces` are the diagonal members as [start, end] points; every
 * other member classifies as an end post (vertical, |x| beyond the opening), a jamb post
 * (vertical, inside the opening), or a beam (horizontal). `pegs` sit on both faces.
 */
export const timberPaintFor =
  (braces: { ax: number; ay: number; bx: number; by: number }[], pegs: P[]) =>
  (x: number, y: number, z: number): Rgb => {
    const isEnd = Math.abs(x) > INNER_X - 0.018;
    const isJamb = !isEnd && Math.abs(x) > 0.28 && (y > SILL_H + 0.02 || y < 0.16);
    const isBeam = !isEnd && !isJamb && (y > RAIL_Y - 0.015 || y < SILL_H + 0.013);

    let along: number;
    let across: number;
    let member: number;
    if (isEnd || isJamb) {
      along = y;
      across = x;
      member = isEnd ? (x < 0 ? 1 : 2) : x < 0 ? 6 : 7;
    } else if (isBeam) {
      along = x;
      across = y;
      member = y < 0.7 ? 3 : 4;
    } else {
      // Nearest brace in the perpendicular sense.
      let best = braces[0]!;
      let bestD = Infinity;
      for (const b of braces) {
        const dx = b.bx - b.ax;
        const dy = b.by - b.ay;
        const l2 = dx * dx + dy * dy;
        const t = Math.max(0, Math.min(1, ((x - b.ax) * dx + (y - b.ay) * dy) / l2));
        const px = b.ax + t * dx;
        const py = b.ay + t * dy;
        const d = Math.hypot(x - px, y - py);
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
      const dx = best.bx - best.ax;
      const dy = best.by - best.ay;
      const l = Math.hypot(dx, dy);
      along = ((x - best.ax) * dx + (y - best.ay) * dy) / l;
      across = (-(x - best.ax) * dy + (y - best.ay) * dx) / l;
      member = 5;
    }

    let c = mixRgb(OAK, OAK_DARK, [0, 0.25, 0.12, 0.2, 0, 0.05, 0.16, 0.14][member] ?? 0.05);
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
      for (const [px, py] of pegs) {
        const d = Math.hypot(x - px, y - py);
        if (d > 0.03) continue;
        c = mixRgb(c, SEAM, 1 - smoothstep(0.023, 0.028, d));
        c = mixRgb(c, PEG, 1 - smoothstep(0.013, 0.017, d));
      }
    }
    return mixRgb(c, OAK_DARK, smoothstep(0.13, 0, y) * 0.45);
  };

/** The shared timber bump: grain stretched along each member. */
export const timberBumpFor =
  (braces: { ax: number; ay: number; bx: number; by: number }[]) =>
  (x: number, y: number, z: number): number => {
    const paint = timberPaintFor(braces, []);
    // Reuse the member frame: grain runs along `along`, across `across`.
    void paint;
    const isEnd = Math.abs(x) > INNER_X - 0.018;
    const isBeam = !isEnd && (y > RAIL_Y - 0.015 || y < SILL_H + 0.013);
    let along: number;
    let across: number;
    if (isEnd) {
      along = y;
      across = x;
    } else if (isBeam) {
      along = x;
      across = y;
    } else {
      let best = braces[0]!;
      let bestD = Infinity;
      for (const b of braces) {
        const dx = b.bx - b.ax;
        const dy = b.by - b.ay;
        const l2 = dx * dx + dy * dy;
        const t = Math.max(0, Math.min(1, ((x - b.ax) * dx + (y - b.ay) * dy) / l2));
        const d = Math.hypot(x - (b.ax + t * dx), y - (b.ay + t * dy));
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
      const dx = best.bx - best.ax;
      const dy = best.by - best.ay;
      const l = Math.hypot(dx, dy);
      along = ((x - best.ax) * dx + (y - best.ay) * dy) / l;
      across = (-(x - best.ax) * dy + (y - best.ay) * dx) / l;
    }
    return 0.0022 * noise.fbm(across * 60, along * 5, z * 60, 3, 7);
  };

// ---------------------------------------------------------------- plaster
/**
 * The plaster slab with openings cut through. `cuts` must cross the surface. The slab insets
 * keep every face off the timber so the bake does not bleed across bodies.
 */
export const plasterShape = (...cuts: Sdf[]): Sdf =>
  sdf
    .box([LEN - 0.02, H - 0.02, PLASTER_D], 0.012)
    .at(0, H / 2, 0)
    .subtract(...cuts);

export interface PlasterDetail {
  /** Putlog holes as [x, y] on both faces. Painted discs; cut them only when the budget allows. */
  holes: P[];
  /** Broken patches: [outline, face]. Painted; `patchCuts` adds real relief when affordable. */
  patches: [P[], 1 | -1][];
  /**
   * Paint the daub by cut depth (true when the patches are real cuts, as in the plain wall).
   * False for the budget-lean variants: the point-in-polygon patch paint carries the read.
   */
  depthDaub?: boolean;
}

/**
 * The shared plaster paint: muted lime with mottle, damp from the sill, dark putlog holes,
 * and broken patches that show the daub with straw.
 */
export const plasterPaintFor =
  ({ holes, patches, depthDaub = true }: PlasterDetail) =>
  (x: number, y: number, z: number): Rgb => {
    let c = PLASTER;
    const mottle = noise.fbm(x * 2.1, y * 2.1, z * 2.1, 3, 4);
    c = mixRgb(c, PLASTER_SHADE, clamp01(-mottle) * 0.3);
    c = mixRgb(c, PLASTER_LIGHT, clamp01(mottle) * 0.5);
    // Damp and dust rise from the sill.
    const damp = 0.08 * noise.fbm(x * 5, y * 5, z, 3, 9);
    c = mixRgb(c, PLASTER_SHADE, smoothstep(0.5, 0.16, y + damp) * 0.6);

    const depth = PLASTER_D / 2 - Math.abs(z);
    for (const [hx, hy] of holes) {
      const d = Math.hypot(x - hx, y - hy);
      if (d < 0.034) c = mixRgb(c, HOLE, 1 - smoothstep(0.022, 0.028, d));
    }
    if (depthDaub && depth > 0.004 && Math.abs(x) < INNER_X && y > SILL_H && y < RAIL_Y) {
      const inHole = holes.some(([hx, hy]) => Math.hypot(x - hx, y - hy) < 0.034);
      if (!inHole) {
        let d = mixRgb(DAUB, DAUB_DARK, clamp01(noise.fbm(x * 14, y * 14, z * 14, 2, 5) * 1.8));
        const straw = noise.fbm((x + y) * 80, (x - y) * 14, z * 40, 2, 6);
        d = mixRgb(d, STRAW, smoothstep(0.2, 0.45, straw) * 0.7);
        c = mixRgb(c, d, smoothstep(0.004, 0.008, depth));
      }
    }
    // Patch edges: a soft crumb line where the plaster breaks away.
    for (const [pts, side] of patches) {
      if (Math.sign(z || side) !== side) continue;
      // Distance to the patch outline segment set (cheap: bounding test then edge darkening).
      let inside = true;
      for (const [pts2, side2] of patches) {
        if (pts2 !== pts || side2 !== side) continue;
        // ray cast along +x
        let crossings = 0;
        for (let i = 0; i < pts2.length; i++) {
          const [x1, y1] = pts2[i]!;
          const [x2, y2] = pts2[(i + 1) % pts2.length]!;
          if ((y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) crossings++;
        }
        inside = crossings % 2 === 1;
      }
      if (!inside) continue;
      let d = mixRgb(DAUB, DAUB_DARK, clamp01(noise.fbm(x * 14, y * 14, z * 14, 2, 5) * 1.8));
      const straw = noise.fbm((x + y) * 80, (x - y) * 14, z * 40, 2, 6);
      d = mixRgb(d, STRAW, smoothstep(0.2, 0.45, straw) * 0.7);
      c = d;
    }
    return c;
  };

/** The patch outlines as cutters (an extruded polygon pushed into the face). */
export const patchCuts = (patches: [P[], 1 | -1][]): Sdf[] =>
  patches.map(([pts, side]) => sdf.extrude(profile.polygon(pts), 0.028).at(0, 0, side * (PLASTER_D / 2)));

/** The putlog holes as cutters on both faces. */
export const holeCuts = (holes: P[]): Sdf[] =>
  holes.flatMap(([x, y]) => [1, -1].map((s) => sdf.cylinder(0.024, 0.05, 0.004).rotateX(90).at(x, y, s * (PLASTER_D / 2))));

export const plasterBump = (x: number, y: number, z: number): number =>
  0.0014 * noise.fbm(x * 11, y * 11, z * 11, 3, 5) + 0.0006 * noise.noise3(x * 42, y * 42, z * 42, 5);
