import { Sdf, defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb } from '../../../src/index.js';

/**
 * Design note - Riven Lands barn (port of assets/barn.ts), from mockups/game-set/barn.jpg.
 *
 * Kept from the source: the 4.5 x 3.5 m gambrel body, the floor footprint of the foundation, the
 * roof outline and its bounds, the double doors with X braces, the arched loft door with sill and
 * hood, the round vent, one window on each side and two on the back, and every body name.
 * Riven surface: a coursed stone footing, board-and-batten walls in faded oxblood, a shingle roof
 * with cut courses and joints, weathered grey-brown timber in place of the white trim, dark iron.
 * Added bodies: `battens`, `braces` (posts and tie beams from the mockup) and `hinges`.
 */

const W = 4.5;
const D = 3.5;
const FOUND = 0.24;
const EAVE = 2.3;
const FRONT = D / 2;

const DOOR_W = 1.9;
const DOOR_H = 1.75;
const DOOR_BOT = FOUND;
const DOOR_TOP = DOOR_BOT + DOOR_H;
const DOOR_MID = DOOR_BOT + DOOR_H / 2;

const HAY_W = 0.46;
const HAY_R = HAY_W / 2;
const HAY_BOT = 2.5;
const HAY_RECT_TOP = HAY_BOT + 0.28;

const PLANK = 0.3;
const SKIRT_TOP = 0.53;
const COURSE_Y = 0.385;

const WOOD = rgb('#5e2d29');
const WOOD_LIGHT = rgb('#723a31');
const WOOD_DARK = rgb('#47221f');
const WOOD_DEEP = rgb('#231110');
const TIMBER = rgb('#62584f');
const TIMBER_LIGHT = rgb('#857a6d');
const TIMBER_DARK = rgb('#423a34');
const TIMBER_DEEP = rgb('#251e1a');
const SHINGLE = rgb('#72352c');
const SHINGLE_LIGHT = rgb('#884537');
const SHINGLE_DARK = rgb('#562a27');
const SHINGLE_JOINT = rgb('#261312');
const STONE = rgb('#716d64');
const STONE_LIGHT = rgb('#8b8676');
const STONE_DARK = rgb('#514f4a');
const STONE_JOINT = rgb('#34322f');
const IRON = rgb('#2b2c2e');
const DIRT = rgb('#4a3a2b');
const MOSS = rgb('#5c6540');
const VOID = rgb('#160d0c');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const tone = (base: Rgb, dark: Rgb, light: Rgb, t: number): Rgb =>
  t > 0.5 ? mixRgb(base, light, (t - 0.5) * 2) : mixRgb(base, dark, (0.5 - t) * 2);
/** Distance to the nearest multiple of `pitch`, after an offset. */
const toJoint = (v: number, pitch: number, offset = 0): number => {
  const u = v - offset;
  return Math.abs(u - pitch * Math.round(u / pitch));
};

// ------------------------------------------------------------------ stone footing
const onFront = (x: number, z: number, hw: number, hd: number): boolean => hd - Math.abs(z) < hw - Math.abs(x);

const GROOVE = 0.032;
interface Course {
  y0: number;
  y1: number;
  /** Half width and half depth of the stone face. */
  hw: number;
  hd: number;
  pitch: number;
  offset: number;
}
// The lowest 4 cm stay solid, so the floor footprint is that of the source.
const COURSES: Course[] = [
  { y0: 0.04, y1: FOUND, hw: W / 2 + 0.07, hd: D / 2 + 0.07, pitch: 0.56, offset: 0.2 },
  { y0: FOUND, y1: COURSE_Y, hw: W / 2 + 0.03, hd: D / 2 + 0.03, pitch: 0.46, offset: 0.26 },
  { y0: COURSE_Y, y1: SKIRT_TOP + 0.02, hw: W / 2 + 0.03, hd: D / 2 + 0.03, pitch: 0.52, offset: 0.02 },
];

const stoneCourse = (y: number): number => (y < FOUND - 0.004 ? 0 : y < COURSE_Y ? 1 : 2);

/** Upright joint positions of one course inside `half` on each side of the centre, unevenly spaced. */
const uprights = (c: Course, half: number): number[] => {
  const out: number[] = [];
  for (let i = -8; i <= 8; i++) {
    const v = c.offset + i * c.pitch + (noise.random(i, Math.round(c.y0 * 100), 4) - 0.5) * 0.18;
    if (Math.abs(v) < half - 0.1) out.push(v);
  }
  return out;
};

/** Index of the stone at `along`, counted from the joints of its course. */
const stoneAt = (c: Course, half: number, along: number): { index: number; joint: number } => {
  let index = 0;
  let joint = 1;
  for (const v of uprights(c, half)) {
    if (along > v) index++;
    joint = Math.min(joint, Math.abs(along - v));
  }
  return { index, joint };
};

/** A V-shaped cut into a face, upright. */
const vee = (width: number, height: number): Sdf => sdf.box([width, height, width]).rotateY(45);

const stoneCuts = (): Sdf[] => [
  ...COURSES.flatMap((c) => {
    const h = c.y1 - c.y0;
    const yc = c.y0 + h / 2;
    return [
      ...uprights(c, c.hw).flatMap((x) => [-1, 1].map((s) => vee(GROOVE, h).at(x, yc, s * c.hd))),
      ...uprights(c, c.hd).flatMap((z) => [-1, 1].map((s) => vee(GROOVE, h).at(s * c.hw, yc, z))),
    ];
  }),
  // Level joints between the courses.
  ...[FOUND - 0.008, COURSE_Y].flatMap((y) =>
    [-1, 1].flatMap((s) => [
      sdf.box([W + 0.3, 0.028, 0.044]).at(0, y, s * (D / 2 + 0.03)),
      sdf.box([0.044, 0.028, D + 0.3]).at(s * (W / 2 + 0.03), y, 0),
    ]),
  ),
];

// ------------------------------------------------------------------ wall boards
const boardAlong = (x: number, z: number): number => (onFront(x, z, W / 2, D / 2) ? x : z);
/** Board joints: odd multiples of half a plank, inside `half` on each side of the centre. */
const jointsWithin = (half: number, margin: number): number[] => {
  const out: number[] = [];
  for (let v = PLANK / 2; v < half - margin; v += PLANK) out.push(-v, v);
  return out;
};

/** Height of the wall outline (the gambrel gable) at x. */
const gableTop = (x: number): number => {
  const ax = Math.abs(x);
  return ax <= 1.62 ? 3.8 - (ax / 1.62) * 0.82 : 2.98 - ((ax - 1.62) / (W / 2 - 1.62)) * (2.98 - EAVE);
};

/** A raised strip over one board joint, from y0 to y1. */
const batten = (x: number, z: number, y0: number, y1: number, side: boolean): Sdf =>
  sdf.box(side ? [0.044, y1 - y0, 0.056] : [0.056, y1 - y0, 0.044], 0.012).at(x, (y0 + y1) / 2, z);

/** Board and batten: the strips stop at the windows and start above the doors. */
const battens = (): Sdf[] => {
  const low = 0.58;
  return [
    ...jointsWithin(W / 2, 0.08).flatMap((x) => [
      // Front.
      batten(x, D / 2, Math.abs(x) < 1.1 ? 2.27 : low, gableTop(x) - 0.04, false),
      // Back, with a gap for each window.
      ...(Math.abs(Math.abs(x) - 1) < 0.5
        ? [batten(x, -D / 2, low, 0.9, false), batten(x, -D / 2, 1.73, gableTop(x) - 0.04, false)]
        : [batten(x, -D / 2, low, gableTop(x) - 0.04, false)]),
    ]),
    ...jointsWithin(D / 2, 0.2).flatMap((z) =>
      [-1, 1].flatMap((s) =>
        Math.abs(z) < 0.5
          ? [batten((s * W) / 2, z, low, 0.85, true), batten((s * W) / 2, z, 1.69, 2.21, true)]
          : [batten((s * W) / 2, z, low, 2.21, true)],
      ),
    ),
  ];
};

const boardPaint = (along: number, y: number, z: number, side: number): Rgb => {
  const index = Math.floor((along - PLANK / 2) / PLANK);
  let c = tone(WOOD, WOOD_DARK, WOOD_LIGHT, 0.15 + 0.7 * noise.random(index, side, 3));
  const grain = noise.fbm(along * 30, y * 2.2, z * 2 + side, 2);
  c = mixRgb(c, WOOD_DARK, smooth(0.1, 0.45, grain) * 0.45);
  return mixRgb(c, WOOD_DEEP, smooth(0.95, SKIRT_TOP, y) * 0.45);
};

// ------------------------------------------------------------------ roof shingles
const APEX: [number, number] = [0, 3.98];
const KNEE: [number, number] = [1.72, 3.03];
const TIP: [number, number] = [2.56, 1.93];
const SHINGLE_W = 0.42;
/** The deck lies this far under the roof outline, so each joint and step keeps its depth. */
const DECK = 0.022;
const ROOF_ZH = 2.04;

interface Panel {
  from: [number, number];
  tx: number;
  ty: number;
  length: number;
  rows: number;
}

const panel = (from: [number, number], to: [number, number], rows: number): Panel => {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return { from, tx: (to[0] - from[0]) / length, ty: (to[1] - from[1]) / length, length, rows };
};

const PANELS: Panel[] = [panel(APEX, KNEE, 5), panel(KNEE, TIP, 4)];

interface Hit {
  d: number;
  panel: number;
  row: number;
  cell: number;
  /** Height over the deck. */
  v: number;
  /** Position inside the course, 0 at the upper end and 1 at the lower edge. */
  t: number;
  edge: number;
}

const shingleAt = (x: number, y: number, z: number): Hit => {
  const ax = Math.abs(x);
  const best: Hit = { d: 1, panel: 0, row: 0, cell: 0, v: -1, t: 0, edge: 1 };
  PANELS.forEach((p, pi) => {
    const dx = ax - p.from[0];
    const dy = y - p.from[1];
    const u = dx * p.tx + dy * p.ty;
    const v = dx * -p.ty + dy * p.tx;
    const rowLen = p.length / p.rows;
    const near = Math.floor(u / rowLen);
    for (let row = near - 1; row <= near + 1; row++) {
      if (row < 0 || row >= p.rows) continue;
      const offset = ((row + pi) % 2) * 0.5 * SHINGLE_W + (noise.random(row, pi, x > 0 ? 1 : 2) - 0.5) * 0.08;
      const cell = Math.floor((z - offset) / SHINGLE_W);
      const jag = (noise.random(row, cell, pi + (x > 0 ? 10 : 20)) - 0.5) * 0.045;
      const u0 = row * rowLen - 0.08;
      const u1 = (row + 1) * rowLen + (row === p.rows - 1 ? 0.015 : jag);
      const t = clamp01((u - u0) / (u1 - u0));
      const top = 0.008 + 0.036 * t;
      let d = Math.max(u0 - u, u - u1, v - top, -0.045 - v, Math.abs(z) - ROOF_ZH);
      const gap = toJoint(z, SHINGLE_W, offset);
      d = Math.max(d, Math.min(0.017 - gap, v + DECK));
      if (d < best.d) {
        best.d = d;
        best.panel = pi;
        best.row = row;
        best.cell = cell;
        best.v = v;
        best.t = t;
        best.edge = u1 - u;
      }
    }
  });
  return best;
};

const shingleShape = new Sdf((x, y, z) => shingleAt(x, y, z).d, {
  min: [-2.6, 1.86, -ROOF_ZH],
  max: [2.6, 4.03, ROOF_ZH],
});

// ------------------------------------------------------------------ timber members
type V3 = [number, number, number];

interface Member {
  at: V3;
  size: V3;
  /** Rotation about Z in degrees. */
  turn: number;
  tone: number;
  shape: Sdf;
}

const member = (at: V3, size: V3, turn = 0, radius = 0.012): Member => ({
  at,
  size,
  turn,
  tone: noise.random(Math.round(at[0] * 40), Math.round(at[1] * 40), Math.round(at[2] * 40) + 7),
  shape: sdf
    .box(size, radius)
    .rotateZ(turn)
    .at(...at),
});

/** Weathered timber with worn edges. The grain follows the long axis of the nearest member. */
const timberPaint =
  (members: Member[]) =>
  (x: number, y: number, z: number, base: Rgb): Rgb => {
    let best = Infinity;
    let m = members[0]!;
    for (const c of members) {
      const d = c.shape.dist(x, y, z);
      if (d < best) {
        best = d;
        m = c;
      }
    }
    if (best > 0.012) return base;
    const a = (-m.turn * Math.PI) / 180;
    const dx = x - m.at[0];
    const dy = y - m.at[1];
    const p: V3 = [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a), z - m.at[2]];
    const long = m.size.indexOf(Math.max(...m.size));
    const gx = p[0] * (long === 0 ? 2.5 : 34);
    const gy = p[1] * (long === 1 ? 2.5 : 34);
    const gz = p[2] * (long === 2 ? 2.5 : 34);
    let c = tone(TIMBER, TIMBER_DARK, TIMBER_LIGHT, 0.25 + 0.45 * m.tone);
    c = mixRgb(c, TIMBER_DARK, smooth(0.08, 0.42, noise.fbm(gx, gy, gz, 2, 5)) * 0.55);
    const faces = p.map((v, i) => m.size[i]! / 2 - Math.abs(v)).sort((q, r) => q - r);
    c = mixRgb(c, TIMBER_LIGHT, smooth(0.024, 0.01, faces[1]!) * 0.8);
    return mixRgb(c, DIRT, smooth(0.75, 0.24, y) * 0.45);
  };

const timberBump = (x: number, y: number, z: number): number => 0.0016 * noise.fbm(x * 30, y * 12, z * 30, 2);

export default defineAsset({
  name: 'barn',
  description:
    'Riven Lands gambrel barn: faded oxblood board walls on a coursed stone footing, a weathered red shingle roof, grey timber framing, X-braced double doors, a hooded loft door and framed windows.',
  detail: 0.014,
  texture: { size: 1024 },
  reference: 'packs/riven-lands/mockups/game-set/barn.jpg',

  build(k) {
    const timber = { color: TIMBER, roughness: 0.9, bump: timberBump };

    // ---------------------------------------------------------------- stone footing
    const plinth = sdf.box([W + 0.14, FOUND, D + 0.14], 0.03).at(0, FOUND / 2, 0);
    const skirt = sdf
      .box([W + 0.06, SKIRT_TOP - FOUND + 0.04, D + 0.06], 0.022)
      .at(0, (SKIRT_TOP + FOUND - 0.04) / 2, 0)
      .subtract(sdf.box([DOOR_W + 0.3, 1, 0.4]).at(0, 0.5, FRONT + 0.05));
    const footing = plinth
      .union(skirt)
      .subtract(...stoneCuts())
      .paintFn((x, y, z) => {
        const c0 = stoneCourse(y);
        const course = COURSES[c0]!;
        const front = onFront(x, z, course.hw, course.hd);
        const along = front ? x : z;
        const stone = stoneAt(course, front ? course.hw : course.hd, along);
        const index = stone.index;
        const side = front ? (z > 0 ? 1 : 2) : x > 0 ? 3 : 4;
        const joint = y < 0.04 ? 1 : stone.joint;
        const level = Math.min(Math.abs(y - FOUND + 0.008), Math.abs(y - COURSE_Y));
        let c = tone(STONE, STONE_DARK, STONE_LIGHT, noise.random(index, c0, side));
        c = mixRgb(c, STONE_DARK, smooth(0.05, 0.4, noise.fbm(x * 9, y * 9, z * 9, 3)) * 0.4);
        const lip = c0 === 0 ? FOUND : c0 === 1 ? COURSE_Y : SKIRT_TOP;
        c = mixRgb(c, STONE_LIGHT, smooth(0.035, 0.014, lip - y) * 0.45);
        c = mixRgb(c, MOSS, clamp01(noise.fbm(x * 2.6, y * 4, z * 2.6, 3, 9) * 2.2 - 0.3) * smooth(0.3, 0.05, y));
        c = mixRgb(c, DIRT, smooth(0.14, 0, y) * 0.5);
        return mixRgb(c, STONE_JOINT, smooth(0.024, 0.014, Math.min(joint, level)) * 0.85);
      });
    k.body('foundation', footing, {
      color: STONE,
      roughness: 0.93,
      detail: 0.012,
      maxError: 0.003,
      maxTriangles: 3400,
      bump: (x, y, z) => 0.005 * noise.fbm(x * 16, y * 16, z * 16, 3),
    });

    // ---------------------------------------------------------------- walls
    const wallProfile = profile.polygon([
      [-W / 2, FOUND],
      [W / 2, FOUND],
      [W / 2, EAVE],
      [1.62, 2.98],
      [0, 3.8],
      [-1.62, 2.98],
      [-W / 2, EAVE],
    ]);
    const walls = sdf.extrude(wallProfile, D, 0.02).paintFn((x, y, z) => {
      const front = onFront(x, z, W / 2, D / 2);
      const side = front ? (z > 0 ? 1 : 2) : x > 0 ? 3 : 4;
      return boardPaint(front ? x : z, y, front ? z : x, side);
    });
    k.body('walls', walls, {
      color: WOOD,
      roughness: 0.88,
      detail: 0.016,
      maxError: 0.006,
      maxTriangles: 7000,
      bump: (x, y, z) => 0.0018 * noise.fbm(boardAlong(x, z) * 26, y * 3, 2, 2),
    });
    const strips = sdf.union(...battens()).paintFn((x, y, z) => {
      let c = mixRgb(WOOD, WOOD_DARK, 0.55 + 0.45 * noise.fbm(x * 9, y * 2, z * 9, 2, 6));
      c = mixRgb(c, WOOD_LIGHT, smooth(0.1, 0.45, noise.fbm(x * 30, y * 2.5, z * 30, 2)) * 0.35);
      return mixRgb(c, WOOD_DEEP, smooth(0.95, SKIRT_TOP, y) * 0.45);
    });
    k.body('battens', strips, {
      color: WOOD_DARK,
      roughness: 0.9,
      detail: 0.012,
      maxError: 0.006,
      maxTriangles: 6000,
    });

    // ---------------------------------------------------------------- loft opening and vent
    const arch = (half: number): [number, number][] => {
      const pts: [number, number][] = [
        [-half, HAY_BOT],
        [half, HAY_BOT],
        [half, HAY_RECT_TOP],
      ];
      for (let i = 1; i < 8; i++) {
        const a = (Math.PI * i) / 8;
        pts.push([half * Math.cos(a), HAY_RECT_TOP + half * Math.sin(a)]);
      }
      pts.push([-half, HAY_RECT_TOP]);
      return pts;
    };
    const hayProfile = profile.polygon(arch(HAY_R));
    const hayOpening = sdf
      .extrude(hayProfile, 0.06, 0.012)
      .at(0, 0, FRONT + 0.005)
      .union(sdf.cylinder(0.11, 0.06).rotateX(90).at(0, 3.47, FRONT + 0.005));
    k.body('hay-door', hayOpening, { color: VOID, roughness: 0.95, detail: 0.01, maxTriangles: 320 });

    // ---------------------------------------------------------------- roof
    const roofProfile = profile.polygon([
      [-2.56, 1.93],
      [-1.72, 3.03],
      [0, 3.98],
      [1.72, 3.03],
      [2.56, 1.93],
      [2.56, 1.77],
      [1.64, 2.85],
      [0, 3.76],
      [-1.64, 2.85],
      [-2.56, 1.77],
    ]);
    const roof = sdf
      .extrude(profile.offsetProfile(roofProfile, -DECK), ROOF_ZH * 2, 0.01)
      .union(shingleShape)
      .paintFn((x, y, z) => {
        const hit = shingleAt(x, y, z);
        if (hit.d > 0.006) return y < 3.7 ? TIMBER_DEEP : SHINGLE_JOINT;
        if (hit.v < -0.008) return SHINGLE_JOINT;
        const id = noise.random(hit.row + hit.panel * 9, hit.cell, x > 0 ? 5 : 6);
        let c = tone(SHINGLE, SHINGLE_DARK, SHINGLE_LIGHT, 0.12 + 0.76 * id);
        c = mixRgb(c, SHINGLE_DARK, smooth(0.45, 0.08, hit.t) * 0.55);
        c = mixRgb(c, SHINGLE_LIGHT, smooth(0.045, 0.02, hit.edge) * 0.55);
        const lichen = clamp01(noise.fbm(x * 1.6, y * 1.6, z * 1.6, 3, 4) * 1.8 - 0.25);
        return mixRgb(c, mixRgb(MOSS, TIMBER_DARK, 0.5), lichen * 0.45);
      });
    k.body('roof', roof, {
      color: SHINGLE,
      roughness: 0.88,
      detail: 0.013,
      maxError: 0.01,
      maxTriangles: 7600,
      textureDensity: 1.6,
      bump: (x, y, z) => 0.0022 * noise.fbm(x * 8, y * 8, z * 40, 2),
    });

    // ---------------------------------------------------------------- barge boards and roof beams
    const line = (offset: number): [number, number][] => {
      const n = PANELS.map((p): [number, number] => [-p.ty, p.tx]);
      const upper = n[0]!;
      const lower = n[1]!;
      const mx = upper[0] + lower[0];
      const my = upper[1] + lower[1];
      const miter = offset / (1 + upper[0] * lower[0] + upper[1] * lower[1]);
      const knee: [number, number] = [KNEE[0] + mx * miter, KNEE[1] + my * miter];
      const apex: [number, number] = [0, APEX[1] + offset / upper[1]];
      const tip: [number, number] = [TIP[0] + lower[0] * offset, TIP[1] + lower[1] * offset];
      return [[-tip[0], tip[1]], [-knee[0], knee[1]], apex, knee, tip];
    };
    const bargeProfile = profile.polygon([...line(0.05), ...line(-0.085).reverse()]);
    // Cut joints where the boards meet.
    const bargeJoints = sdf.union(
      sdf.box([0.028, 0.4, 5]).at(0, 3.97, 0),
      sdf.box([0.028, 0.4, 5]).rotateZ(40).at(KNEE[0], KNEE[1], 0),
      sdf.box([0.028, 0.4, 5]).rotateZ(-40).at(-KNEE[0], KNEE[1], 0),
    );
    const barge = sdf
      .extrude(bargeProfile, 0.094, 0.012)
      .at(0, 0, ROOF_ZH + 0.02)
      .union(sdf.extrude(bargeProfile, 0.094, 0.012).at(0, 0, -ROOF_ZH - 0.02))
      .subtract(bargeJoints);
    const roofBeams = [
      member([TIP[0], 1.905, 0], [0.09, 0.085, ROOF_ZH * 2 + 0.1]),
      member([-TIP[0], 1.905, 0], [0.09, 0.085, ROOF_ZH * 2 + 0.1]),
      member([0, 3.992, 0], [0.13, 0.076, 4.214], 0, 0.02),
    ];
    const roofTrim = barge
      .union(...roofBeams.map((m) => m.shape))
      .paintFn((x, y, z) => {
        let c = tone(TIMBER, TIMBER_DARK, TIMBER_LIGHT, 0.4);
        c = mixRgb(c, TIMBER_DARK, smooth(0.05, 0.45, noise.fbm(x * 7, y * 7, z * 7, 3, 2)) * 0.6);
        const ax = Math.abs(x);
        const p = PANELS[ax < KNEE[0] ? 0 : 1]!;
        const v = (ax - p.from[0]) * -p.ty + (y - p.from[1]) * p.tx;
        c = mixRgb(c, TIMBER_LIGHT, smooth(0.022, 0.045, v) * 0.6);
        return Math.abs(z) < ROOF_ZH - 0.03 ? mixRgb(c, TIMBER_DARK, 0.45) : c;
      });
    k.body('roof-trim', roofTrim, { ...timber, detail: 0.012, maxError: 0.006, maxTriangles: 1900 });

    // ---------------------------------------------------------------- doors
    const doorZ = FRONT + 0.03;
    const leafW = DOOR_W / 2 - 0.02;
    const leafX = leafW / 2 + 0.01;
    const board = leafW / 4;
    const leafGrooves = [-1, 1].flatMap((s) =>
      [-1, 0, 1].map((i) => sdf.box([0.022, DOOR_H + 0.1, 0.036]).at(s * leafX + i * board, DOOR_MID, doorZ + 0.06)),
    );
    const leaves = sdf
      .union(...[-1, 1].map((s) => sdf.box([leafW, DOOR_H, 0.12], 0.01).at(s * leafX, DOOR_MID, doorZ)))
      .subtract(...leafGrooves)
      .paintFn((x, y, z) => {
        const local = Math.abs(x) - leafX;
        const joint = toJoint(local, board);
        const along = x + 7;
        const index = Math.floor(local / board) + (x > 0 ? 10 : 20);
        let c = tone(WOOD, WOOD_DARK, WOOD_LIGHT, 0.3 + 0.6 * noise.random(index, 2, 8));
        c = mixRgb(c, WOOD_DARK, smooth(0.1, 0.45, noise.fbm(along * 30, y * 2.2, z * 2, 2)) * 0.45);
        c = mixRgb(c, DIRT, smooth(0.7, 0.24, y) * 0.55);
        return mixRgb(c, WOOD_DEEP, smooth(0.018, 0.008, joint) * 0.8);
      });
    k.body('doors', leaves, {
      color: WOOD,
      roughness: 0.88,
      detail: 0.008,
      maxError: 0.005,
      maxTriangles: 550,
      bump: (x, y, z) => 0.0016 * noise.fbm(x * 30, y * 3, z * 2, 2),
    });

    // ---------------------------------------------------------------- door frame and X braces
    const frameX = DOOR_W / 2 + 0.08;
    const frameH = DOOR_H + 0.12;
    const braceW = leafW - 0.1;
    const braceH = DOOR_H - 0.1;
    const angle = (Math.atan2(braceW, braceH) * 180) / Math.PI;
    const diagonal = Math.hypot(braceW, braceH) + 0.2;
    const posts = [
      member([-frameX, FOUND + frameH / 2, FRONT + 0.03], [0.16, frameH, 0.16]),
      member([frameX, FOUND + frameH / 2, FRONT + 0.03], [0.16, frameH, 0.16]),
      member([0, DOOR_TOP + 0.08, FRONT + 0.03], [DOOR_W + 0.4, 0.16, 0.17]),
      member([0, DOOR_MID, doorZ + 0.059], [0.056, DOOR_H, 0.05], 0, 0.008),
    ];
    // Every timber on the leaves ends in one front plane, so no thin slivers form where they cross.
    const onLeaf = doorZ + 0.066;
    const rails = [-1, 1].flatMap((s) => [
      member([s * leafX, DOOR_TOP - 0.035, onLeaf], [leafW, 0.11, 0.036], 0, 0.008),
      member([s * leafX, DOOR_BOT + 0.045, onLeaf], [leafW, 0.09, 0.036], 0, 0.008),
      member([s * (leafX - leafW / 2 + 0.034), DOOR_MID, onLeaf], [0.066, DOOR_H - 0.14, 0.036], 0, 0.008),
      // The outer stile runs under the post, so no thin gap stays between them.
      member([s * (leafX + leafW / 2 - 0.026), DOOR_MID, onLeaf], [0.09, DOOR_H - 0.14, 0.036], 0, 0.008),
    ]);
    const bars = [-1, 1].map((s) => {
      const clip = sdf.box([braceW + 0.02, braceH + 0.02, 0.4]).at(s * leafX, DOOR_MID, doorZ);
      const over = member([s * leafX, DOOR_MID, onLeaf], [0.085, diagonal, 0.036], s * angle, 0.008);
      const under = member([s * leafX, DOOR_MID, onLeaf], [0.085, diagonal, 0.036], -s * angle, 0.008);
      // A gap on both sides of the upper brace shows the lap joint.
      const lap = sdf.box([0.135, diagonal, 0.3]).rotateZ(s * angle).at(s * leafX, DOOR_MID, doorZ);
      return {
        members: [over, under],
        shape: over.shape.union(under.shape.subtract(lap)).intersect(clip),
      };
    });
    const doorMembers = [...posts, ...rails, ...bars.flatMap((b) => b.members)];
    const doorFrame = sdf
      .union(...posts.map((m) => m.shape), ...rails.map((m) => m.shape), ...bars.map((b) => b.shape))
      .paintFn(timberPaint(doorMembers));
    k.body('door-frame', doorFrame, { ...timber, detail: 0.008, maxError: 0.005, maxTriangles: 1100 });

    // ---------------------------------------------------------------- iron
    const knob = sdf
      .ellipsoid([0.05, 0.05, 0.028])
      .at(0.14, DOOR_BOT + 0.85, FRONT + 0.1)
      .union(sdf.box([0.08, 0.14, 0.02], 0.006).at(0.14, DOOR_BOT + 0.85, FRONT + 0.086))
      .mirror('x', 0);
    k.body('knob', knob, { color: IRON, roughness: 0.45, metalness: 0.8, detail: 0.007, maxTriangles: 280 });
    const straps = [-1, 1].flatMap((s) =>
      [DOOR_BOT + 0.3, DOOR_TOP - 0.3].map((y) =>
        sdf.box([0.34, 0.06, 0.026], 0.008).at(s * (DOOR_W / 2 - 0.17), y, doorZ + 0.092),
      ),
    );
    k.body('hinges', sdf.union(...straps), {
      color: IRON,
      roughness: 0.55,
      metalness: 0.75,
      detail: 0.007,
      maxTriangles: 240,
    });

    // ---------------------------------------------------------------- corner posts, eave beams, loft trim, windows
    const corners = [-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) =>
        member(
          [sx * (W / 2 - 0.03), (EAVE + FOUND) / 2, sz * (D / 2 - 0.03)],
          [0.16, EAVE - FOUND + 0.02, 0.16],
          0,
          0.016,
        ),
      ),
    );
    const bands = [-1, 1].map((s) => member([s * (W / 2), 2.22, 0], [0.07, 0.11, D], 0));
    const haySill = member([0, HAY_BOT - 0.03, FRONT + 0.05], [HAY_W + 0.24, 0.09, 0.18], 0, 0.016);
    const hayTrim = sdf
      .extrude(profile.polygon(arch(HAY_R + 0.065)), 0.12, 0.012)
      .subtract(sdf.extrude(hayProfile, 0.44))
      .at(0, 0, FRONT + 0.015)
      .subtract(
        sdf.box([0.3, 0.028, 0.3]).at(-HAY_R, HAY_RECT_TOP, FRONT),
        sdf.box([0.3, 0.028, 0.3]).at(HAY_R, HAY_RECT_TOP, FRONT),
      );
    const hoodY = HAY_RECT_TOP + HAY_R + 0.12;
    const hood = sdf
      .extrude(
        profile.polygon([
          [-0.42, 0],
          [0.42, 0],
          [0, 0.26],
        ]),
        0.3,
        0.012,
      )
      .at(0, hoodY, FRONT + 0.1)
      .subtract(sdf.box([0.62, 0.028, 0.05]).at(0, hoodY + 0.065, FRONT + 0.25))
      .paintFn((x, y, _z, base) =>
        y > hoodY + 0.26 * (1 - Math.abs(x) / 0.42) - 0.035 && y > hoodY + 0.02 ? SHINGLE_DARK : base,
      );
    const ventRing = sdf
      .cylinder(0.165, 0.05, 0.01)
      .rotateX(90)
      .at(0, 3.47, FRONT + 0.01)
      .subtract(sdf.cylinder(0.11, 0.3).rotateX(90).at(0, 3.47, FRONT + 0.02));

    // Windows, built facing +Z at the origin.
    const win = (): Sdf => {
      const ring = sdf
        .box([0.82, 0.74, 0.09], 0.012)
        .at(0, 0, 0.03)
        .subtract(
          sdf.box([0.6, 0.52, 0.3]),
          sdf.box([0.028, 0.16, 0.3]).at(-0.3, 0.33, 0),
          sdf.box([0.028, 0.16, 0.3]).at(0.3, 0.33, 0),
          sdf.box([0.028, 0.16, 0.3]).at(-0.3, -0.33, 0),
          sdf.box([0.028, 0.16, 0.3]).at(0.3, -0.33, 0),
        );
      const mullions = sdf.union(
        sdf.box([0.045, 0.56, 0.05]).at(0, 0, 0.03),
        sdf.box([0.64, 0.045, 0.05]).at(0, 0, 0.03),
      );
      const sill = sdf.box([0.94, 0.07, 0.15], 0.012).at(0, -0.4, 0.05);
      return sdf.union(ring, mullions, sill);
    };
    const windows = [
      win().rotateY(90).at(W / 2, 1.3, 0),
      win().rotateY(-90).at(-W / 2, 1.3, 0),
      win().rotateY(180).at(1.0, 1.35, -D / 2),
      win().rotateY(180).at(-1.0, 1.35, -D / 2),
    ];
    const trimMembers = [
      ...corners,
      ...bands,
      haySill,
      // Window frames, as paint boxes only.
      member([W / 2 + 0.03, 1.3, 0], [0.09, 0.74, 0.82]),
      member([-W / 2 - 0.03, 1.3, 0], [0.09, 0.74, 0.82]),
      member([1.0, 1.35, -D / 2 - 0.03], [0.82, 0.74, 0.09]),
      member([-1.0, 1.35, -D / 2 - 0.03], [0.82, 0.74, 0.09]),
    ];
    const trim = sdf
      .union(...corners.map((m) => m.shape), ...bands.map((m) => m.shape), haySill.shape, hayTrim, hood, ventRing, ...windows)
      .paintFn((x, y, z) => timberPaint(trimMembers)(x, y, z, tone(TIMBER, TIMBER_DARK, TIMBER_LIGHT, 0.5)));
    // The hood keeps its shingle cap over the timber paint.
    const capped = trim.paintWhere(
      sdf
        .extrude(
          profile.polygon([
            [-0.47, -0.01],
            [-0.36, -0.01],
            [0, 0.215],
            [0.36, -0.01],
            [0.47, -0.01],
            [0, 0.3],
          ]),
          0.34,
        )
        .at(0, hoodY + 0.006, FRONT + 0.1),
      SHINGLE_DARK,
    );
    k.body('trim', capped, { ...timber, detail: 0.011, maxError: 0.006, maxTriangles: 1800 });

    const pane = (ry: number, x: number, y: number, z: number) =>
      sdf.box([0.6, 0.52, 0.04], 0.005).rotateY(ry).at(x, y, z);
    k.body(
      'panes',
      sdf.union(
        pane(90, W / 2, 1.3, 0),
        pane(-90, -W / 2, 1.3, 0),
        pane(0, 1.0, 1.35, -D / 2),
        pane(0, -1.0, 1.35, -D / 2),
      ),
      { color: rgb('#222a2e'), roughness: 0.25, detail: 0.01, maxTriangles: 200, textureDensity: 0.5 },
    );

    // ---------------------------------------------------------------- framing from the mockup
    const tall = 2.22 - SKIRT_TOP;
    const mid = SKIRT_TOP + tall / 2;
    const framing = [
      // Tie beams on both gables.
      member([0, 2.27, FRONT + 0.02], [W - 0.16, 0.14, 0.09]),
      member([0, 2.27, -FRONT - 0.02], [W - 0.16, 0.14, 0.09]),
      // Side posts, clear of the windows.
      ...[-1, 1].flatMap((sx) => [-0.86, 0.86].map((z) => member([sx * (W / 2 + 0.005), mid, z], [0.09, tall, 0.13]))),
      // Back centre post.
      member([0, mid, -FRONT - 0.005], [0.13, tall, 0.09]),
      // Sill beams on the stone footing.
      ...[-1, 1].map((s) => member([s * (W / 2 + 0.005), SKIRT_TOP + 0.035, 0], [0.09, 0.09, D - 0.1])),
      member([0, SKIRT_TOP + 0.035, -FRONT - 0.005], [W - 0.1, 0.09, 0.09]),
      ...[-1, 1].map((s) => member([s * 1.67, SKIRT_TOP + 0.035, FRONT + 0.005], [1.12, 0.09, 0.09])),
    ];
    k.body('braces', sdf.union(...framing.map((m) => m.shape)).paintFn(timberPaint(framing)), {
      ...timber,
      detail: 0.01,
      maxError: 0.006,
      maxTriangles: 500,
    });
  },
});
