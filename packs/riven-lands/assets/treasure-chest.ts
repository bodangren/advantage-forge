import { defineAsset, mixRgb, motion, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note: Riven Lands treasure chest, from mockups/game-set/treasure-chest.jpg.
 *
 * Same footprint, bones, body names and clips as Chibi Quest. Faces +Z.
 * One idea: an iron-bound oak sea chest that has been dragged and opened for years.
 * Detail: cut plank joints with a tone per board, tarnished straps with worn pale edges,
 * bronze rivets, an angular brass lock plate with a hasp, a seam rail, and a drop handle
 * on each end.
 */

const W = 0.72;
const D = 0.46;
const H = 0.3;
const LID_R = D / 2;
const SQUASH = 0.72;
const HINGE = [0, H, -D / 2] as const;

type V3 = [number, number, number];

const BOARDS = ['#76533a', '#57392a', '#80603f', '#493225', '#65503f'].map((c) => rgb(c));
const WOOD_DARK = rgb('#2e1d14');
const WOOD_PALE = rgb('#a48562');
const WOOD_GREY = rgb('#766a5c');
const GROOVE = rgb('#24160e');
const IRON = rgb('#3f4147');
const IRON_DARK = rgb('#292a30');
const IRON_WORN = rgb('#77746d');
const RUST = rgb('#57453a');
const BRONZE = rgb('#8c764b');
const BRONZE_DARK = rgb('#4c3d27');
const BRASS = rgb('#977d40');
const BRASS_DARK = rgb('#5f4a22');
const BRASS_PALE = rgb('#c4ab69');
const INSIDE = '#24150c';

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Plank joints of the body: height at the face center, slope along the face, width. */
type Joint = { y: number; slope: number; w: number };
const FRONT: Joint[] = [
  { y: 0.078, slope: 0.011, w: 0.01 },
  { y: 0.154, slope: -0.008, w: 0.0085 },
  { y: 0.226, slope: 0.006, w: 0.0095 },
];
const BACK: Joint[] = [
  { y: 0.07, slope: -0.007, w: 0.0095 },
  { y: 0.147, slope: 0.009, w: 0.01 },
  { y: 0.221, slope: -0.01, w: 0.0085 },
];
const LEFT: Joint[] = [
  { y: 0.084, slope: -0.017, w: 0.009 },
  { y: 0.158, slope: 0.013, w: 0.01 },
  { y: 0.232, slope: -0.009, w: 0.0085 },
];
const RIGHT: Joint[] = [
  { y: 0.073, slope: 0.014, w: 0.01 },
  { y: 0.149, slope: -0.016, w: 0.0085 },
  { y: 0.22, slope: 0.01, w: 0.0095 },
];

/** Lid joints: angle on the arc (degrees, 0 = front), turn of the cut, width. */
const LID_JOINTS = [
  { a: 27, turn: 0.55, w: 0.0095 },
  { a: 55, turn: -0.7, w: 0.0085 },
  { a: 86, turn: 0.45, w: 0.01 },
  { a: 117, turn: -0.5, w: 0.009 },
  { a: 150, turn: 0.65, w: 0.0095 },
];
/** Joints of the gable ends: position along Z and lean. */
const END_JOINTS = [
  { z: -0.128, lean: 9 },
  { z: -0.045, lean: -3 },
  { z: 0.048, lean: 4 },
  { z: 0.132, lean: -10 },
];

/** Board tone, grain, mottling and worn joint edges. `u` runs along the grain, `v` across. */
const timber = (id: number, u: number, v: number, joint: number, x: number, y: number, z: number) => {
  let c = BOARDS[Math.floor(noise.random(id, 5, 2) * 997) % BOARDS.length]!;
  const wob = noise.fbm(u * 7 + id, v * 14, id * 1.3, 2) * 0.012;
  const streak = noise.fbm(u * 6 + id * 3.1, (v + wob) * 75, id * 1.7, 3);
  c = mixRgb(c, WOOD_DARK, 0.7 * smooth(0.06, 0.4, streak));
  c = mixRgb(c, WOOD_PALE, 0.3 * smooth(0.14, 0.5, -streak));
  c = mixRgb(c, WOOD_DARK, 0.5 * smooth(0.05, 0.42, noise.fbm(x * 9 + 3, y * 11, z * 9, 3)));
  c = mixRgb(c, WOOD_GREY, 0.55 * smooth(0.08, 0.4, noise.fbm(x * 7 - 4, y * 9 + 2, z * 7, 3)));
  const patch = smooth(-0.25, 0.2, noise.fbm(x * 15 + 8, y * 15, z * 15, 2));
  const ragged = noise.fbm(x * 60, y * 60, z * 60, 2) * 0.006;
  c = mixRgb(c, WOOD_PALE, 0.85 * patch * (1 - smooth(0.008, 0.015, joint + ragged)));
  return mixRgb(c, GROOVE, 1 - smooth(0.0046, 0.0072, joint));
};

const bodyPaint = (x: number, y: number, z: number): V3 => {
  const front = D / 2 - Math.abs(z) < W / 2 - Math.abs(x);
  const joints = front ? (z > 0 ? FRONT : BACK) : x > 0 ? LEFT : RIGHT;
  const u = front ? x : z;
  let board = 0;
  let near = 1;
  for (const j of joints) {
    const at = j.y + j.slope * (u / (front ? W : D));
    if (y > at) board++;
    near = Math.min(near, Math.abs(y - at) + (0.0095 - j.w) / 2);
  }
  const face = front ? (z > 0 ? 0 : 1) : x > 0 ? 2 : 3;
  return [...timber(face * 4 + board + 1, u, y, near, x, y, z)] as V3;
};

const lidAngle = (y: number, z: number) => (Math.atan2((y - H) / SQUASH, z) * 180) / Math.PI;

const lidPaint = (x: number, y: number, z: number): V3 => {
  if (Math.abs(x) > W / 2 - 0.006) {
    let board = 0;
    let near = 1;
    for (const j of END_JOINTS) {
      const at = j.z + Math.tan(rad(j.lean)) * (y - H - 0.07);
      if (z > at) board++;
      near = Math.min(near, Math.abs(z - at));
    }
    return [...timber(30 + board + (x > 0 ? 0 : 6), y, z, near, x, y, z)] as V3;
  }
  const a = lidAngle(y, z);
  const r = Math.hypot(z, (y - H) / SQUASH);
  let board = 0;
  let near = 1;
  for (const j of LID_JOINTS) {
    if (a > j.a) board++;
    near = Math.min(near, rad(Math.abs(a - j.a)) * r * 0.85);
  }
  const c = timber(50 + board, x, rad(a) * 0.2, near, x, y, z);
  return [...mixRgb(c, WOOD_PALE, 0.1 * smooth(0.36, 0.46, y))] as V3;
};

/** Tarnished iron. `edge` is the distance to the rim of the fitting. */
const ironPaint = (x: number, y: number, z: number, edge: number): V3 => {
  let c = mixRgb(IRON, IRON_DARK, smooth(-0.25, 0.3, noise.fbm(x * 16, y * 16, z * 16, 3)));
  c = mixRgb(c, RUST, 0.7 * smooth(0.14, 0.4, noise.fbm(x * 21 + 7, y * 17, z * 21, 3)));
  c = mixRgb(c, IRON_WORN, 0.35 * smooth(0.28, 0.48, noise.fbm(x * 38, y * 38 + 9, z * 38, 2)));
  const ragged = noise.fbm(x * 70, y * 70, z * 70, 2) * 0.006;
  const patch = smooth(-0.3, 0.15, noise.fbm(x * 18 + 2, y * 18, z * 18, 2));
  c = mixRgb(c, IRON_WORN, (0.15 + 0.65 * patch) * (1 - smooth(0.003, 0.008, edge + ragged)));
  return [...c] as V3;
};

const rivetPaint = (x: number, y: number, z: number): V3 => [
  ...mixRgb(BRONZE, BRONZE_DARK, smooth(-0.3, 0.35, noise.fbm(x * 90, y * 90, z * 90, 2))),
] as V3;

/** Point and outward normal (in ZY) of the lid arc. */
const lidPoint = (deg: number) => {
  const z = LID_R * Math.cos(rad(deg));
  const y = H + LID_R * SQUASH * Math.sin(rad(deg));
  const nz = Math.cos(rad(deg)) / LID_R;
  const ny = Math.sin(rad(deg)) / (LID_R * SQUASH);
  const len = Math.hypot(nz, ny);
  return { z, y, nz: nz / len, ny: ny / len };
};

const lidProfilePoints = (rz: number, ry: number, drop: number) =>
  Array.from({ length: 25 }, (_, i) => {
    const a = (Math.PI * i) / 24;
    return [Math.cos(a) * rz, Math.sin(a) * ry - drop] as [number, number];
  });

export default defineAsset({
  name: 'treasure-chest',
  description:
    'Iron-bound oak treasure chest with weathered planks, tarnished straps, a brass lock, and coins; the lid opens.',
  detail: 0.005,
  texture: { size: 1024 },

  build(k) {
    k.skeleton({
      base: { at: [0, 0, 0] },
      lid: { parent: 'base', at: HINGE },
    });

    // ------------------------------------------------------------------ body: an open box of planks
    const outer = sdf.box([W, H, D], 0.018).at(0, H / 2, 0);
    const hollow = sdf.box([W - 0.07, H, D - 0.07], 0.01).at(0, H / 2 + 0.05, 0);

    const faceCuts = [
      ...[
        { joints: FRONT, side: 1 },
        { joints: BACK, side: -1 },
      ].flatMap(({ joints, side }) =>
        joints.map((j) =>
          sdf
            .box([W + 0.04, j.w, 0.03])
            .rotateZ((Math.atan(j.slope / W) * 180) / Math.PI)
            .at(0, j.y, side * (D / 2 + 0.006)),
        ),
      ),
      ...[
        { joints: LEFT, side: 1 },
        { joints: RIGHT, side: -1 },
      ].flatMap(({ joints, side }) =>
        joints.map((j) =>
          sdf
            .box([0.03, j.w, D + 0.04])
            .rotateX((-Math.atan(j.slope / D) * 180) / Math.PI)
            .at(side * (W / 2 + 0.006), j.y, 0),
        ),
      ),
    ];
    /** Splintered bites out of the plank edges: [x, y, z, rx, ry, rz]. */
    const bites = (
      [
        [-0.13, 0.083, D / 2, 0.022, 0.009, 0.009],
        [0.085, 0.149, D / 2, 0.015, 0.012, 0.009],
        [0.135, 0.079, D / 2, 0.028, 0.008, 0.008],
        [-0.06, 0.222, D / 2, 0.017, 0.01, 0.008],
        [0.07, 0.228, D / 2, 0.026, 0.008, 0.008],
        [-0.105, 0.153, D / 2, 0.032, 0.007, 0.008],
        [0.1, 0.149, -D / 2, 0.024, 0.009, 0.009],
        [-0.12, 0.072, -D / 2, 0.016, 0.011, 0.009],
        [W / 2, 0.082, 0.09, 0.009, 0.009, 0.022],
        [W / 2, 0.232, -0.11, 0.008, 0.012, 0.016],
        [-W / 2, 0.147, -0.07, 0.009, 0.01, 0.024],
      ] as const
    ).map(([x, y, z, rx, ry, rz]) => sdf.ellipsoid([rx, ry, rz]).at(x, y, z));

    const body = outer
      .subtract(hollow)
      .subtract(...faceCuts, ...bites)
      .paintFn(bodyPaint)
      .paintWhere(hollow.round(0.004), INSIDE, 0.01);
    k.body('body', body, {
      color: '#66452e',
      roughness: 0.85,
      bone: 'base',
      paintWeight: 1,
      textureDensity: 1.25,
      maxTriangles: 9800,
      bump: (x, y, z) => -0.0012 * smooth(0.0, 0.45, noise.fbm(x * 8, y * 95, z * 8, 3)),
    });

    // ------------------------------------------------------------------ iron on the body
    const shellOf = (s: sdf.Shape, t: number) => s.round(t).subtract(s.round(-0.002));
    const skin = shellOf(outer, 0.009);
    const corners = skin.intersect(
      sdf
        .box([0.11, H + 0.02, 0.11], 0.01)
        .at(W / 2, H / 2, D / 2)
        .mirror('x', 0)
        .mirror('z', 0),
    );
    const straps = skin.intersect(
      sdf
        .box([0.06, H + 0.02, D + 0.1], 0.01)
        .at(W * 0.3, H / 2, 0)
        .mirror('x', 0),
    );
    const RAIL_Y = 0.283;
    const rail = shellOf(outer, 0.0065).intersect(sdf.box([W + 0.1, 0.034, D + 0.1]).at(0, RAIL_Y, 0));
    const nicks = (
      [
        [W * 0.3 - 0.031, 0.118, D / 2 + 0.008, 0.011],
        [-W * 0.3 + 0.03, 0.2, D / 2 + 0.008, 0.009],
        [-W * 0.3 - 0.031, 0.05, D / 2 + 0.008, 0.01],
        [W / 2 - 0.056, 0.19, D / 2 + 0.008, 0.012],
        [-W / 2 + 0.056, 0.11, D / 2 + 0.008, 0.009],
        [W / 2 + 0.008, 0.1, D / 2 - 0.056, 0.011],
        [-W / 2 - 0.008, 0.215, -D / 2 + 0.056, 0.01],
        [0.11, 0.3, D / 2 + 0.008, 0.01],
      ] as const
    ).map(([x, y, z, r]) => sdf.sphere(r).at(x, y, z));

    const RIVET_X = [W * 0.3, W / 2 - 0.03];
    const rivets = sdf.union(
      ...[0.038, 0.115, 0.19].flatMap((y) =>
        RIVET_X.map((x) => sdf.sphere(0.011).at(x, y, D / 2 + 0.008)),
      ),
      ...[0.045, RAIL_Y].map((y) => sdf.sphere(0.0105).at(W / 2 - 0.0015, y, D / 2 - 0.033)),
      sdf.sphere(0.0095).at(0.105, RAIL_Y, D / 2 + 0.005),
    );
    const allRivets = rivets.mirror('x', 0).mirror('z', 0);

    const bodyIronEdge = (x: number, y: number, z: number) => {
      const ax = Math.abs(x);
      const az = Math.abs(z);
      if (y > RAIL_Y - 0.019 && y < RAIL_Y + 0.019) return 0.017 - Math.abs(y - RAIL_Y);
      const inStrap = Math.abs(ax - W * 0.3) < 0.034 ? 0.03 - Math.abs(ax - W * 0.3) : 1;
      const onFront = az > D / 2 - 0.004;
      const inCorner = onFront ? ax - (W / 2 - 0.055) : az - (D / 2 - 0.055);
      const ridge = Math.hypot(W / 2 - ax, D / 2 - az) - 0.004;
      return Math.min(inStrap, inCorner > -0.004 ? Math.abs(inCorner) : 1, Math.abs(ridge));
    };

    // Drop handle on each end.
    const HX = W / 2 + 0.0025;
    const handle = sdf
      .union(
        sdf.box([0.009, 0.036, 0.118], 0.003).at(W / 2 + 0.0015, 0.214, 0),
        sdf.capsule([HX, 0.212, -0.043], [HX, 0.155, -0.033], 0.0065),
        sdf.capsule([HX, 0.155, -0.033], [HX, 0.155, 0.033], 0.0065),
        sdf.capsule([HX, 0.155, 0.033], [HX, 0.212, 0.043], 0.0065),
      )
      .mirror('x', 0)
      .paintFn((x, y, z) => [
        ...mixRgb(IRON_DARK, IRON_WORN, 0.4 * smooth(0.0, 0.4, noise.fbm(x * 40, y * 40, z * 40, 2))),
      ] as V3);

    const bodyIron = sdf
      .union(corners, straps, rail)
      .subtract(...nicks)
      .paintFn((x, y, z) => ironPaint(x, y, z, bodyIronEdge(x, y, z)))
      .union(handle, allRivets.paintFn(rivetPaint));
    k.body('iron', bodyIron, {
      color: '#41434a',
      roughness: 0.55,
      metalness: 0.7,
      bone: 'base',
      detail: 0.0042,
      paintWeight: 1,
      maxTriangles: 7900,
    });

    // ------------------------------------------------------------------ lid: half cylinder along X
    const lidSolid = sdf
      .extrude(profile.polygon(lidProfilePoints(LID_R, LID_R * SQUASH, 0)), W, 0.012)
      .rotateY(90)
      .at(0, H, 0);
    const lidHollow = sdf
      .extrude(
        profile.polygon(lidProfilePoints(LID_R - 0.035, LID_R * SQUASH - 0.035, 0.02)),
        W - 0.07,
        0.01,
      )
      .rotateY(90)
      .at(0, H, 0);
    const lidCuts = LID_JOINTS.map((j) => {
      const p = lidPoint(j.a);
      return sdf
        .box([W + 0.04, 0.03, j.w])
        .rotateX((Math.atan2(p.nz, p.ny) * 180) / Math.PI)
        .rotateY(j.turn)
        .at(0, p.y + p.ny * 0.006, p.z + p.nz * 0.006);
    });
    const endCuts = END_JOINTS.flatMap((j) =>
      [-1, 1].map((side) =>
        sdf
          .box([0.03, 0.22, 0.0085])
          .rotateX(j.lean)
          .at(side * (W / 2 + 0.006), H + 0.085, j.z),
      ),
    );
    const lidBites = (
      [
        [-0.11, 27, 0.024, 0.009],
        [0.07, 55, 0.017, 0.012],
        [0.14, 27, 0.028, 0.008],
        [-0.05, 86, 0.02, 0.01],
        [0.11, 117, 0.022, 0.009],
        [-0.13, 150, 0.018, 0.01],
      ] as const
    ).map(([x, a, rx, r]) => {
      const p = lidPoint(a);
      return sdf.ellipsoid([rx, r, r]).at(x, p.y, p.z);
    });
    const lid = lidSolid
      .subtract(lidHollow)
      .displace(0.0018, (x, y, z) => noise.fbm(x * 18, y * 30, z * 30, 2))
      .subtract(...lidCuts, ...endCuts, ...lidBites)
      .paintFn(lidPaint)
      .paintWhere(lidHollow.round(0.004), INSIDE, 0.01);
    k.body('lid-wood', lid, {
      color: '#66452e',
      roughness: 0.85,
      bone: 'lid',
      paintWeight: 1,
      textureDensity: 1.25,
      maxTriangles: 6500,
      bump: (x, y, z) => -0.0012 * smooth(0.0, 0.45, noise.fbm(x * 8, y * 90, z * 90, 3)),
    });

    const lidSkin = shellOf(lidSolid, 0.009);
    const lidBands = lidSkin
      .intersect(
        sdf.union(
          sdf
            .box([0.06, 0.4, D + 0.1], 0.006)
            .at(W * 0.3, H + 0.1, 0)
            .mirror('x', 0),
          sdf
            .box([0.05, 0.4, D + 0.1], 0.006)
            .at(W / 2 - 0.06, H + 0.1, 0)
            .mirror('x', 0),
        ),
      )
      .subtract(
        ...(
          [
            [W * 0.3 - 0.031, 40, 0.011],
            [-W * 0.3 + 0.031, 112, 0.01],
            [W / 2 - 0.035, 65, 0.01],
            [-W / 2 + 0.034, 33, 0.012],
          ] as const
        ).map(([x, a, r]) => {
          const p = lidPoint(a);
          return sdf.sphere(r).at(x, p.y + p.ny * 0.008, p.z + p.nz * 0.008);
        }),
      );
    const lidRivets = sdf.union(
      ...[24, 58, 122, 156].flatMap((a) => {
        const p = lidPoint(a);
        return [W * 0.3, W / 2 - 0.058].map((x) =>
          sdf.sphere(0.0095).at(x, p.y + p.ny * 0.0075, p.z + p.nz * 0.0075),
        );
      }),
    );
    const lidIronEdge = (x: number) => {
      const ax = Math.abs(x);
      return Math.min(
        Math.abs(0.03 - Math.abs(ax - W * 0.3)),
        Math.abs(0.025 - Math.abs(ax - (W / 2 - 0.06))),
      );
    };
    k.body(
      'lid-iron',
      lidBands
        .paintFn((x, y, z) => ironPaint(x, y, z, lidIronEdge(x)))
        .union(lidRivets.mirror('x', 0).paintFn(rivetPaint)),
      {
        color: '#41434a',
        roughness: 0.55,
        metalness: 0.7,
        bone: 'lid',
        detail: 0.0055,
        maxError: 0.0014,
        paintWeight: 1,
      },
    );

    // ------------------------------------------------------------------ lock plate and hasp
    const LOCK_Y = H - 0.01;
    const plate = sdf
      .extrude(
        profile.polygon([
          [-0.044, 0.07],
          [0.044, 0.07],
          [0.061, 0.052],
          [0.061, -0.034],
          [0.022, -0.068],
          [0, -0.075],
          [-0.022, -0.068],
          [-0.061, -0.034],
          [-0.061, 0.052],
        ]),
        0.016,
        0.003,
      )
      .at(0, LOCK_Y, D / 2 + 0.01);
    const hasp = sdf.union(
      sdf.box([0.03, 0.058, 0.01], 0.003).at(0, LOCK_Y + 0.044, D / 2 + 0.017),
      sdf.box([0.07, 0.018, 0.008], 0.002).at(0, LOCK_Y + 0.062, D / 2 + 0.017),
    );
    const lockRivets = sdf.union(
      ...[
        [-0.043, 0.04],
        [0.043, 0.04],
        [-0.042, -0.028],
        [0.042, -0.028],
      ].map(([x, y]) => sdf.sphere(0.0085).at(x!, LOCK_Y + y!, D / 2 + 0.0135)),
    );
    const keyhole = sdf.union(
      sdf.cylinder(0.0125, 0.04).rotateX(90).at(0, H - 0.004, D / 2 + 0.02),
      sdf.box([0.012, 0.032, 0.04], 0.002).at(0, H - 0.026, D / 2 + 0.02),
    );
    const lock = sdf
      .union(plate, hasp, lockRivets)
      .subtract(keyhole)
      .paintFn((x, y, z) => {
        let c = mixRgb(BRASS, BRASS_DARK, 0.8 * smooth(-0.15, 0.35, noise.fbm(x * 22, y * 22, z * 22, 3)));
        const rim = Math.min(0.061 - Math.abs(x), LOCK_Y + 0.07 - y);
        c = mixRgb(c, BRASS_PALE, 0.7 * (1 - smooth(0.004, 0.01, rim)));
        const seam = Math.abs(Math.abs(x) - 0.018);
        if (y > LOCK_Y + 0.017 && y < LOCK_Y + 0.053) c = mixRgb(c, GROOVE, 0.7 * (1 - smooth(0.002, 0.006, seam)));
        return [...c] as V3;
      })
      .paintWhere(keyhole.round(0.004), '#140d05', 0.002);
    k.body('lock', lock, {
      color: '#a98838',
      roughness: 0.45,
      metalness: 0.85,
      bone: 'lid',
      detail: 0.003,
      paintWeight: 1,
      textureDensity: 1.5,
      maxTriangles: 1100,
    });

    // ------------------------------------------------------------------ treasure inside
    const heap = sdf
      .ellipsoid([W / 2 - 0.06, 0.07, D / 2 - 0.06])
      .at(0, H - 0.04, 0)
      .displace(0.012, (x, _y, z) => noise.fbm(x * 25, 0, z * 25, 3))
      .intersect(hollow.round(-0.002));
    const coins = sdf.union(
      ...Array.from({ length: 9 }, (_, i) => {
        const x = (noise.random(i, 1) - 0.5) * (W - 0.2);
        const z = (noise.random(i, 2) - 0.5) * (D - 0.18);
        return sdf
          .cylinder(0.028, 0.008, 0.003)
          .rotate(noise.random(i, 3) * 60 - 30, 0, noise.random(i, 4) * 60 - 30)
          .at(x, H + 0.02 + noise.random(i, 5) * 0.015, z);
      }),
    );
    k.body(
      'gold',
      sdf
        .smoothUnion(0.006, heap, coins)
        .paintFn((x, y, z) => {
          const c = mixRgb(BRASS, BRASS_DARK, smooth(-0.35, 0.35, noise.noise3(x * 55, y * 55, z * 55)));
          return [...mixRgb(c, BRASS_PALE, 0.7 * smooth(0.25, 0.55, noise.noise3(x * 34 + 4, y * 34, z * 34)))] as V3;
        }),
      { color: '#a98838', roughness: 0.38, metalness: 0.9, bone: 'base', paintWeight: 1, maxTriangles: 2900 },
    );
    const gem = sdf
      .intersect(sdf.box([0.05, 0.05, 0.05]).rotate(35, 45, 0), sdf.sphere(0.03))
      .at(0.12, H + 0.035, 0.03);
    k.body('gem', gem, { color: '#3a8d97', roughness: 0.15, metalness: 0.1, bone: 'base', flat: true });

    // ------------------------------------------------------------------ animation
    const { wave } = motion;
    const easeOutBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
    k.animation('open', {
      duration: 1.1,
      loop: false,
      pose: (_t, p) => ({ lid: { rotate: [-105 * easeOutBack(Math.min(1, p * 1.15)), 0, 0] } }),
    });
    // A locked chest rattles when something is inside.
    k.animation('rattle', {
      duration: 0.8,
      pose: (_t, p) => ({
        // 5 shakes per clip: an odd count keeps 8-frame review strips off the zero crossings.
        base: { rotate: [0, 0, 2.5 * wave(p, 5) * Math.max(0, wave(p))] },
        lid: { rotate: [-5 * Math.max(0, wave(p, 5, 0.1)) * Math.max(0, wave(p)), 0, 0] },
      }),
    });
  },
});
