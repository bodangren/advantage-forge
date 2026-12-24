import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';
import type { Sdf } from '../../../src/sdf/core.js';

/**
 * Design note - Riven Lands cottage (port of assets/cottage.ts).
 *
 * Kept from the source: every body name, the wall, gable, roof, chimney, door, window and bush
 * positions, the bounds and the floor footprint.
 * Riven surface: shaggy straw thatch in courses of pointed bundles, dark square-hewn timber with
 * bargeboards, aged limewash, rough stone plinth and chimney with cut joints and a clay pot, an
 * arched plank door in a stone surround, shutters, muted shrubs.
 */

const W = 2.0;
const D = 1.8;
const FOUND = 0.18;
const EAVE = 1.32;
const RIDGE = 2.12;
const FRONT = D / 2;
const ROOF_HALF = W / 2 + 0.3;
const ROOF_OVER_Z = D / 2 + 0.3;
const ROOF_EAVE_Y = EAVE - 0.12;
const APEX_Y = RIDGE + 0.08;
const ROOF_DROP = 0.27;
const SLOPE = (APEX_Y - ROOF_EAVE_Y) / ROOF_HALF;
const DOOR_HALF = 0.25;
const DOOR_SPRING = 0.87;
const DOOR_TOP = DOOR_SPRING + DOOR_HALF;

const C = {
  plaster: rgb('#b7aa90'),
  plasterDark: rgb('#877a63'),
  timber: rgb('#3a2d24'),
  timberLight: rgb('#59483a'),
  thatch: rgb('#98763e'),
  thatchLight: rgb('#c09a55'),
  thatchDark: rgb('#624824'),
  thatchUnder: rgb('#45331d'),
  clay: rgb('#7a4a38'),
  wood: rgb('#6b4a30'),
  woodDark: rgb('#3d291b'),
  iron: rgb('#2e3034'),
  glass: rgb('#2b333b'),
  stone: rgb('#77736a'),
  stoneLight: rgb('#969185'),
  stoneDark: rgb('#514d47'),
  moss: rgb('#5a6038'),
  leafDark: rgb('#242f1e'),
  leafMid: rgb('#4b5932'),
  leafTip: rgb('#5b6a35'),
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const sstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const topAt = (x: number) => APEX_Y - Math.abs(x) * SLOPE;

const stoneTone = (i: number, j: number) => {
  const t = noise.random(i, j, 3);
  return t < 0.5 ? mixRgb(C.stone, C.stoneDark, 1.1 * (0.5 - t)) : mixRgb(C.stone, C.stoneLight, 1.2 * (t - 0.5));
};

const rough = (x: number, y: number, z: number) => 0.005 * noise.fbm(x * 22, y * 22, z * 22, 3);

// ------------------------------------------------------------------ plinth
const PLINTH_JOINTS_X = [-0.66, -0.2, 0.22, 0.68];
const PLINTH_JOINTS_Z = [-0.48, 0.02, 0.5];

const plinth = () => {
  const parts: Sdf[] = [];
  const faces = [
    { joints: PLINTH_JOINTS_X, half: 1.06, out: 0.92, turn: false, side: 1 },
    { joints: PLINTH_JOINTS_X.map((v) => 0.04 - v).reverse(), half: 1.06, out: -0.92, turn: false, side: 2 },
    { joints: PLINTH_JOINTS_Z, half: 0.96, out: 1.02, turn: true, side: 3 },
    { joints: PLINTH_JOINTS_Z.map((v) => 0.03 - v).reverse(), half: 0.96, out: -1.02, turn: true, side: 4 },
  ];
  for (const { joints, half, out, turn, side } of faces) {
    const edges = [-half, ...joints, half];
    for (let i = 0; i + 1 < edges.length; i++) {
      const lo = edges[i]! + (i === 0 ? 0 : 0.012);
      const hi = edges[i + 1]! - (i + 2 === edges.length ? 0 : 0.012);
      const top = FOUND;
      const block = sdf.box(turn ? [0.08, top - 0.018, hi - lo] : [hi - lo, top - 0.018, 0.08], 0.01);
      const mid = (lo + hi) / 2;
      parts.push(block.at(turn ? out : mid, (top + 0.018) / 2, turn ? mid : out).paint(stoneTone(i, side)));
    }
  }
  const core = sdf.box([W + 0.06, FOUND, D + 0.06], 0.01).at(0, FOUND / 2, 0).paint(C.stoneDark);
  // an unbroken foot course keeps the source outline on the floor
  // Its top must stay off the mesh grid: union() returns 0 on a child face that lies inside
  // another child, and a grid point there makes a hidden inner surface that blocks reduction.
  const foot = sdf
    .box([W + 0.12, FOUND, D + 0.12], 0.03)
    .at(0, FOUND / 2, 0)
    .intersect(sdf.halfSpace([0, 1, 0], 0.0275))
    .paint(C.stoneDark);
  return sdf.union(foot, core, ...parts).paintFn((_x, y, _z, base) => {
    const lip = sstep(0.135, 0.165, y);
    return mixRgb(mixRgb(base, C.stoneLight, 0.45 * lip), C.moss, 0.6 * (1 - sstep(0.015, 0.075, y)));
  });
};

// ------------------------------------------------------------------ timber
const BEAM = 0.064;
/** Square hewn beam between two points of a front or back wall (same z). */
const beamXY = (a: [number, number, number], b: [number, number, number]) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  return sdf
    .box([Math.hypot(dx, dy) + 0.04, BEAM, BEAM], 0.008)
    .rotateZ((Math.atan2(dy, dx) * 180) / Math.PI)
    .at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]);
};
/** Square hewn beam between two points of a side wall (same x). */
const beamYZ = (a: [number, number, number], b: [number, number, number]) => {
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  return sdf
    .box([BEAM, BEAM, Math.hypot(dy, dz) + 0.04], 0.008)
    .rotateX((Math.atan2(-dy, dz) * 180) / Math.PI)
    .at(a[0], (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
};

// ------------------------------------------------------------------ openings
/** Window at the local origin on a wall plane z = 0 facing +Z: returns frame, glass, shutters. */
const windowParts = () => {
  const frame = sdf.box([0.38, 0.4, 0.06], 0.008).subtract(sdf.box([0.26, 0.28, 0.4])).at(0, 0, 0.02);
  const mull = sdf.union(
    sdf.box([0.27, 0.032, 0.03], 0.006).at(0, 0, 0.03),
    sdf.box([0.032, 0.29, 0.03], 0.006).at(0, 0, 0.03),
  );
  const glass = sdf.box([0.28, 0.3, 0.04], 0.01).at(0, 0, -0.01);
  const shutters = sdf
    .box([0.11, 0.32, 0.04], 0.008)
    .at(0.235, 0, 0.03)
    .subtract(sdf.box([0.014, 0.5, 0.024], 0.002).at(0.235, 0, 0.05))
    .paintFn((x, y, _z, base) => {
      const strap = Math.abs(Math.abs(y) - 0.1) < 0.018;
      const tone = x > 0.235 ? mixRgb(base, C.woodDark, 0.25) : base;
      return strap ? C.iron : tone;
    })
    .mirror('x', 0);
  return { frame: sdf.union(frame, mull), glass, shutters };
};
const place = (s: Sdf, x: number, y: number, z: number, rotY: number) => s.rotateY(rotY).at(x, y, z);

// ------------------------------------------------------------------ thatch
const PITCH = 0.26;
const STEP = 0.045;
/** A pointed straw bundle hanging from the eave or the gable edge. */
const tuft = (x: number, y: number, z: number, r: number, len: number, lean: number) =>
  sdf.cone([x, y + 0.03, z], [x + lean, y - len, z], r, 0.016);

/** A flat pointed bundle lying down the slope `side`, from `x0` to its raised tip at `x1`. */
const blade = (side: number, x0: number, x1: number, z: number, splay: number, r: number, tone: number) => {
  const y0 = topAt(x0) - 0.035;
  const y1 = topAt(x1) + 0.008;
  const length = Math.hypot(x1 - x0, y1 - y0);
  const angle = (Math.atan2(y1 - y0, side * (x1 - x0)) * 180) / Math.PI;
  const base =
    tone < 0.5 ? mixRgb(C.thatch, C.thatchDark, 0.9 * (0.5 - tone)) : mixRgb(C.thatch, C.thatchLight, 2 * (tone - 0.5));
  return sdf
    .cone([0, 0, 0], [length, 0, side * splay], r, 0.013)
    .scale([1, 0.55, 1])
    .rotateZ(angle)
    .at(side * x0, y0, z)
    .paintFn((x) => {
      const t = clamp01((Math.abs(x) - x0) / (x1 - x0));
      const root = mixRgb(base, C.thatchDark, 0.75 * (1 - sstep(0.05, 0.55, t)));
      return mixRgb(root, C.thatchLight, 0.55 * sstep(0.6, 1, t));
    });
};

const thatchShape = () => {
  // right half of the roof section, one sawtooth step per straw course
  const top: [number, number][] = [];
  for (let i = 1; i <= 4; i++) {
    const x = i * PITCH;
    top.push([x, topAt(x)], [x + 0.004, topAt(x + 0.004) - STEP]);
  }
  const right: [number, number][] = [...top, [ROOF_HALF, ROOF_EAVE_Y], [ROOF_HALF, ROOF_EAVE_Y - ROOF_DROP]];
  const left = right.map(([x, y]): [number, number] => [-x, y]).reverse();
  const roofProfile = profile.polygon([[0, APEX_Y], ...right, [0, APEX_Y - ROOF_DROP], ...left]);
  const slab = sdf.extrude(roofProfile, ROOF_OVER_Z * 2 - 0.04, 0.03).paint(mixRgb(C.thatch, C.thatchDark, 0.5));
  const ties: Sdf[] = [-0.72, -0.24, 0.24, 0.72].map((z) =>
    sdf.box([0.3, 0.3, 0.035]).at(0, APEX_Y, z).subtract(sdf.cylinder(0.07, 3).rotateX(90).at(0, APEX_Y - 0.04, 0)),
  );
  const ridge = sdf
    .capsule([0, APEX_Y - 0.04, -ROOF_OVER_Z + 0.06], [0, APEX_Y - 0.04, ROOF_OVER_Z - 0.06], 0.085)
    .smoothSubtract(0.008, ...ties)
    .paint(mixRgb(C.thatch, C.thatchDark, 0.25));

  const bundles: Sdf[] = [];
  // overlapping bundles whose tips make the ragged lower edge of every course
  for (let i = 1; i <= 5; i++) {
    const edge = Math.min(i * PITCH, ROOF_HALF - 0.06);
    for (let j = 0; j < 15; j++) {
      for (const sx of [-1, 1]) {
        const n = noise.random(i, j, sx + 4);
        const m = noise.random(j, i, sx + 8);
        const z = -1.11 + j * 0.156 + (i % 2) * 0.07 - 0.035 + 0.04 * (m - 0.5);
        const x0 = Math.max(0.03, edge - 0.21 - 0.03 * m);
        const x1 = edge + 0.015 + 0.1 * n;
        bundles.push(blade(sx, x0, x1, z, 0.07 * (noise.random(i, j, sx + 12) - 0.5), 0.062 + 0.018 * m, noise.random(i, j, sx + 16)));
      }
    }
  }
  // bundles laid over the thick gable edges, so the ends of the roof are ragged too
  for (let i = 0; i < 8; i++) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const n = noise.random(i, sx + 2 * sz + 5, 41);
        const x0 = 0.04 + i * 0.15;
        const x1 = x0 + 0.2 + 0.06 * n;
        const drop = 0.08 + 0.06 * noise.random(i, sx + 2 * sz + 5, 42);
        const z = sz * (ROOF_OVER_Z - 0.045);
        bundles.push(
          sdf
            .cone([sx * x0, topAt(x0) - drop, z], [sx * x1, topAt(x1) - drop - 0.05, z + sz * 0.03 * n], 0.062, 0.012)
            .paint(mixRgb(C.thatch, n > 0.5 ? C.thatchLight : C.thatchDark, Math.abs(n - 0.5))),
        );
      }
    }
  }

  const bottom = ROOF_EAVE_Y - ROOF_DROP;
  const hang = (i: number) => mixRgb(C.thatchDark, C.thatch, noise.random(i, 2, 21));
  for (let i = 0; i < 17; i++) {
    const z = -1.11 + i * 0.139;
    for (const sx of [-1, 1]) {
      const n = noise.random(i, sx + 2, 9);
      bundles.push(tuft(sx * (ROOF_HALF - 0.09), bottom, z, 0.068, 0.06 + 0.12 * n, sx * 0.035).paint(hang(i)));
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = 0.12 + i * 0.13;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const n = noise.random(i, sx + 2 * sz + 5, 11);
        const y = APEX_Y - x * SLOPE - ROOF_DROP;
        bundles.push(tuft(sx * x, y, sz * (ROOF_OVER_Z - 0.1), 0.064, 0.055 + 0.09 * n, sx * 0.05).paint(hang(i + 40)));
      }
    }
  }
  return sdf.smoothUnion(0.008, slab, ridge, sdf.union(...bundles));
};

// ------------------------------------------------------------------ chimney
const CH_X = 0.6;
const CH_Z = -0.22;
const CH_Y0 = 1.4;
const CH_Y1 = 2.28;
const CH_STEP = 0.125;

const chimneyShape = () => {
  const cuts: Sdf[] = [];
  const ring = (y: number) =>
    sdf.box([0.46, 0.02, 0.46]).subtract(sdf.box([0.272, 0.1, 0.272])).at(CH_X, y, CH_Z);
  for (let k = 0; k < 6; k++) {
    const y = CH_Y1 - 0.02 - k * CH_STEP;
    cuts.push(ring(y));
    const off = k % 2 === 0 ? 0.04 : -0.04;
    const h = CH_STEP;
    cuts.push(
      sdf.box([0.018, h, 0.04]).at(CH_X + off, y - h / 2, CH_Z + 0.155),
      sdf.box([0.018, h, 0.04]).at(CH_X - off, y - h / 2, CH_Z - 0.155),
      sdf.box([0.04, h, 0.018]).at(CH_X + 0.155, y - h / 2, CH_Z - off),
      sdf.box([0.04, h, 0.018]).at(CH_X - 0.155, y - h / 2, CH_Z + off),
    );
  }
  const shaft = sdf
    .box([0.31, CH_Y1 - CH_Y0, 0.31], 0.02)
    .at(CH_X, (CH_Y0 + CH_Y1) / 2, CH_Z)
    .smoothSubtract(0.006, ...cuts)
    .paintFn((x, y, z) => {
      const k = Math.floor((CH_Y1 - 0.02 - y) / CH_STEP);
      return stoneTone(k, (x > CH_X ? 1 : 0) + (z > CH_Z ? 2 : 0));
    });
  const cap = sdf
    .box([0.39, 0.075, 0.39], 0.014)
    .at(CH_X, CH_Y1 + 0.02, CH_Z)
    .subtract(
      sdf.box([0.018, 0.2, 0.5]).at(CH_X, CH_Y1, CH_Z),
    )
    .paintFn((_x, y) => mixRgb(C.stoneDark, C.stoneLight, 0.45 * sstep(CH_Y1 + 0.03, CH_Y1 + 0.055, y)));
  return sdf.union(shaft, cap);
};

// ------------------------------------------------------------------ shrubs
/** The source bush outline at floor level, with leaf clumps above it. */
const bushShape = (s: number, seed: number) => {
  const lumps = [];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + noise.random(i, seed) * 0.7;
    const r = 0.11 * s * (0.75 + 0.5 * noise.random(i, seed + 1));
    const bx = Math.cos(a) * 0.13 * s * (0.5 + 0.7 * noise.random(i, seed + 2));
    const bz = Math.sin(a) * 0.13 * s * (0.5 + 0.7 * noise.random(i, seed + 3));
    const by = 0.1 * s + 0.08 * s * noise.random(i, seed + 4);
    lumps.push(sdf.ellipsoid([r, r * 0.9, r]).at(bx, by, bz));
  }
  const base = sdf.smoothUnion(0.06 * s, sdf.ellipsoid([0.16 * s, 0.14 * s, 0.15 * s]).at(0, 0.13 * s, 0), ...lumps);
  return base
    .displace(0.015 * s, (x, y, z) => noise.fbm(x * 7, y * 7, z * 7, 2))
    .intersect(sdf.halfSpace([0, -1, 0], 0));
};

const bushAt = (s: number, seed: number, x: number, z: number) =>
  bushShape(s, seed)
    .at(x, 0, z)
    .displace(
      0.022,
      (px, py, pz) => {
        const { f1 } = noise.worley(px * 15, py * 15, pz * 15, 7);
        return sstep(0.02, 0.09, py) * Math.max(-1, Math.min(1, 2.2 * f1 - 1));
      },
      1.7,
    );

export default defineAsset({
  name: 'cottage',
  description:
    'Riven Lands half-timber cottage: aged limewash in a dark hewn frame, ragged straw thatch, plank door, shuttered windows on every wall, stone plinth and chimney.',
  reference: 'packs/riven-lands/mockups/game-set/cottage.jpg',
  detail: 0.016,
  texture: { size: 1024 },

  build(k) {
    // ---------------------------------------------------------------- foundation
    k.body('foundation', plinth(), {
      color: C.stone,
      roughness: 0.94,
      detail: 0.012,
      maxError: 0.006,
      // high enough that only the error-bounded pass runs: a forced second pass lifts the bottom edge
      maxTriangles: 4000,
      paintWeight: 0.05,
      bump: rough,
    });

    // ---------------------------------------------------------------- plaster walls
    const wallProfile = profile.polygon([
      [-W / 2, FOUND],
      [W / 2, FOUND],
      [W / 2, EAVE],
      [0, RIDGE],
      [-W / 2, EAVE],
    ]);
    const walls = sdf.extrude(wallProfile, D, 0.04).displace(0.008, (x, y, z) => noise.fbm(x * 2.5, y * 2.5, z * 2.5, 2));
    k.body(
      'walls',
      walls.paintFn((x, y, z, base) => {
        const damp = 1 - sstep(0.2, 0.52, y + 0.07 * noise.fbm(x * 5, 0.3, z * 5, 2));
        const shade = sstep(1.0, 1.3, y) * (1 - sstep(1.3, 1.5, y));
        return mixRgb(base, C.plasterDark, clamp01(0.75 * damp + 0.45 * shade));
      }),
      {
        color: C.plaster,
        roughness: 0.94,
        detail: 0.014,
        maxError: 0.004,
        maxTriangles: 470,
        bump: (x, y, z) => 0.004 * noise.fbm(x * 18, y * 18, z * 18, 3),
      },
    );

    // ---------------------------------------------------------------- timber frame
    const T = 0.04;
    const POST = 0.12;
    const posts = sdf
      .box([POST, EAVE - FOUND + 0.02, POST], 0.012)
      .at(W / 2 - 0.02, (EAVE + FOUND) / 2, D / 2 - 0.02)
      .mirror('x', 0)
      .mirror('z', 0);
    const sillY = FOUND + 0.05;
    const topY = EAVE - 0.06;
    const faceBeams = sdf
      .union(
        sdf.box([W + 0.04, 0.1, 0.07], 0.01).at(0, sillY, FRONT + 0.005),
        sdf.box([W + 0.04, 0.1, 0.07], 0.01).at(0, topY, FRONT + 0.005),
      )
      .mirror('z', 0);
    const sideBeams = sdf
      .union(
        sdf.box([0.07, 0.1, D + 0.04], 0.01).at(W / 2 + 0.005, sillY, 0),
        sdf.box([0.07, 0.1, D + 0.04], 0.01).at(W / 2 + 0.005, topY, 0),
      )
      .mirror('x', 0);
    const gable = sdf
      .union(
        sdf.box([0.08, RIDGE - EAVE, 0.07], 0.01).at(0, (RIDGE + EAVE) / 2, FRONT + 0.005),
        beamXY([0, EAVE + 0.1, FRONT + 0.02], [-0.34, EAVE + 0.02, FRONT + 0.02]),
        beamXY([0, EAVE + 0.1, FRONT + 0.02], [0.34, EAVE + 0.02, FRONT + 0.02]),
      )
      .mirror('z', 0);
    const braces: Sdf[] = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const z = sz * (FRONT + T - 0.02);
        braces.push(beamXY([sx * 0.93, topY - 0.02, z], [sx * 0.6, 1.02, z]));
      }
    }
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const x = sx * (W / 2 + T - 0.02);
        braces.push(beamYZ([x, topY - 0.02, sz * 0.82], [x, 0.46, sz * 0.36]));
      }
    }
    for (const sx of [-1, 1]) {
      const z = -(FRONT + T - 0.02);
      braces.push(beamXY([sx * 0.93, sillY + 0.04, z], [sx * 0.46, topY - 0.02, z]));
    }
    const bargeTop = APEX_Y - ROOF_DROP + 0.07;
    const barge = sdf
      .extrude(
        profile.polygon([
          [-1.24, bargeTop - 1.24 * SLOPE - 0.1],
          [0, bargeTop - 0.1],
          [1.24, bargeTop - 1.24 * SLOPE - 0.1],
          [1.24, bargeTop - 1.24 * SLOPE],
          [0, bargeTop],
          [-1.24, bargeTop - 1.24 * SLOPE],
        ]),
        0.055,
        0.008,
      )
      .at(0, 0, ROOF_OVER_Z - 0.015)
      .mirror('z', 0);
    const timberAll = sdf
      .union(posts, faceBeams, sideBeams, gable, barge, ...braces)
      .paintFn((x, y, z, base) => mixRgb(base, C.timberLight, 0.6 * sstep(0.05, 0.6, noise.fbm(x * 5, y * 22, z * 5, 2))));
    k.body('timber', timberAll, {
      color: C.timber,
      roughness: 0.85,
      detail: 0.01,
      maxError: 0.004,
      maxTriangles: 2000,
      bump: (x, y, z) => 0.003 * noise.fbm(x * 8, y * 30, z * 8, 2),
    });

    // ---------------------------------------------------------------- windows (front x2, sides, back)
    const WY = 0.82;
    const wp = windowParts();
    const spots: [number, number, number, number][] = [
      [-0.66, WY, FRONT, 0],
      [0.66, WY, FRONT, 0],
      [W / 2, WY, 0, 90],
      [-W / 2, WY, 0, -90],
      [0, WY, -FRONT, 180],
    ];
    k.body('window-frames', sdf.union(...spots.map(([x, y, z, r]) => place(wp.frame, x, y, z, r))), {
      color: C.timber, roughness: 0.85, detail: 0.008, maxError: 0.003, maxTriangles: 800,
    });
    k.body('window-glass', sdf.union(...spots.map(([x, y, z, r]) => place(wp.glass, x, y, z, r))), {
      color: C.glass, roughness: 0.2, emissive: rgb('#e79a45'), emissiveIntensity: 0.22, detail: 0.01,
      maxTriangles: 180,
    });
    k.body('shutters', sdf.union(...spots.map(([x, y, z, r]) => place(wp.shutters, x, y, z, r))), {
      color: C.wood, roughness: 0.85, detail: 0.006, maxError: 0.003, maxTriangles: 760,
      bump: (x, y, z) => 0.002 * noise.fbm(x * 30, y * 8, z * 30, 2),
    });

    // ---------------------------------------------------------------- door
    const arch: [number, number][] = [
      [-DOOR_HALF, FOUND],
      [DOOR_HALF, FOUND],
    ];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      arch.push([Math.cos(a) * DOOR_HALF, DOOR_SPRING + Math.sin(a) * DOOR_HALF]);
    }
    const zd = FRONT + 0.02;
    const grooves = [-0.125, 0, 0.125].map((x) => sdf.box([0.015, 1.3, 0.028], 0.002).at(x, 0.7, zd + 0.025));
    const door = sdf
      .extrude(profile.polygon(arch), 0.05, 0.008)
      .at(0, 0, zd)
      .subtract(...grooves)
      .paintFn((x, y, _z, base) => {
        const plank = Math.floor((x + DOOR_HALF) / 0.125);
        const foot = 1 - sstep(0.2, 0.5, y);
        return mixRgb(base, C.woodDark, clamp01(0.3 * (plank % 2) + 0.6 * foot));
      });
    k.body('door', door, {
      color: C.wood, roughness: 0.85, detail: 0.006, maxError: 0.002, maxTriangles: 260,
      bump: (x, y, z) => 0.0018 * noise.fbm(x * 60, y * 5, z * 30, 2),
    });
    const straps = sdf.union(
      sdf.box([DOOR_HALF * 2 - 0.02, 0.055, 0.03], 0.008).at(0, 0.4, zd + 0.03),
      sdf.box([DOOR_HALF * 2 - 0.02, 0.055, 0.03], 0.008).at(0, 0.86, zd + 0.03),
    );
    k.body('door-brace', straps, { color: C.iron, roughness: 0.6, metalness: 0.6, detail: 0.008, maxError: 0.003, maxTriangles: 160 });
    const handle = sdf.torus(0.035, 0.012).rotateX(90).at(0.15, 0.62, zd + 0.047);
    k.body('handle', handle, { color: C.iron, roughness: 0.5, metalness: 0.7, detail: 0.008, maxTriangles: 160 });

    // stone surround: three blocks per jamb and seven wedge stones over the arch
    const zs = FRONT + 0.028;
    const stones: Sdf[] = [];
    const jamb = (DOOR_SPRING - FOUND) / 3;
    for (let i = 0; i < 3; i++) {
      for (const sx of [-1, 1]) {
        const w = i % 2 === (sx > 0 ? 0 : 1) ? 0.13 : 0.1;
        stones.push(
          sdf
            .box([w, jamb - 0.014, 0.1], 0.016)
            .at(sx * (DOOR_HALF - 0.006 + w / 2), FOUND + (i + 0.5) * jamb, zs)
            .paint(stoneTone(i, sx + 7)),
        );
      }
    }
    const SEG = 7;
    for (let i = 0; i < SEG; i++) {
      const a0 = (i / SEG) * Math.PI + 0.028;
      const a1 = ((i + 1) / SEG) * Math.PI - 0.028;
      const key = i === (SEG - 1) / 2;
      const outer = DOOR_HALF + (key ? 0.14 : 0.115);
      const at = (a: number, r: number): [number, number] => [Math.cos(a) * r, DOOR_SPRING + Math.sin(a) * r];
      const wedge = profile.polygon([
        at(a0, DOOR_HALF - 0.006),
        at(a0, outer),
        at((a0 + a1) / 2, outer + 0.006),
        at(a1, outer),
        at(a1, DOOR_HALF - 0.006),
      ]);
      stones.push(sdf.extrude(wedge, 0.1, 0.012).at(0, 0, zs).paint(stoneTone(i, 12)));
    }
    k.body('door-stones', sdf.union(...stones), {
      color: C.stone, roughness: 0.94, detail: 0.008, maxError: 0.004, maxTriangles: 420, bump: rough,
    });

    // ---------------------------------------------------------------- thatch roof
    k.body(
      'thatch',
      thatchShape().paintFn((x, y, z, base) => {
        const below = topAt(x) - y;
        const straw = noise.fbm(x * 5, y * 5, z * 34, 2);
        let c = mixRgb(base, C.thatchDark, 0.5 * clamp01(straw * 2));
        c = mixRgb(c, C.thatchLight, 0.4 * clamp01(-straw * 2));
        c = mixRgb(c, C.thatchDark, 0.7 * sstep(0.1, 0.18, below));
        return mixRgb(c, C.thatchUnder, sstep(0.23, 0.32, below) * 0.85);
      }),
      {
        color: C.thatch,
        roughness: 0.97,
        detail: 0.015,
        maxError: 0.009,
        maxTriangles: 5200,
        textureDensity: 1.5,
        bump: (x, y, z) => 0.005 * noise.fbm(x * 9, y * 9, z * 55, 2),
      },
    );

    // ---------------------------------------------------------------- chimney (stone)
    k.body('chimney', chimneyShape(), {
      color: C.stone,
      roughness: 0.93,
      detail: 0.007,
      maxError: 0.004,
      maxTriangles: 700,
      bump: rough,
    });
    const pot = sdf
      .union(
        sdf.cone([CH_X, CH_Y1 + 0.05, CH_Z], [CH_X, CH_Y1 + 0.16, CH_Z], 0.078, 0.062),
        sdf.cylinder(0.085, 0.04, 0.012).at(CH_X, CH_Y1 + 0.17, CH_Z),
      )
      .subtract(sdf.cylinder(0.045, 0.2).at(CH_X, CH_Y1 + 0.2, CH_Z));
    k.body('chimney-pot', pot, { color: C.clay, roughness: 0.85, detail: 0.008, maxError: 0.003, maxTriangles: 180 });

    // ---------------------------------------------------------------- bushes and flowers
    const bushes = sdf
      .union(bushAt(1.0, 1, -0.6, 1.02), bushAt(0.85, 2, 0.66, 0.96))
      .paintFn((x, y, z) => {
        const { f1 } = noise.worley(x * 15, y * 15, z * 15, 7);
        const t = clamp01(y / 0.28 + 0.6 * (0.45 - f1));
        return mixRgb(C.leafDark, C.leafMid, t);
      });
    k.body('bushes', bushes, {
      color: C.leafMid, roughness: 0.9, detail: 0.011, maxError: 0.005, paintWeight: 2, maxTriangles: 700,
      bump: (x, y, z) => 0.006 * noise.fbm(x * 40, y * 40, z * 40, 2),
    });

    const spray = (x: number, y: number, z: number, seed: number) =>
      sdf.union(
        ...Array.from({ length: 7 }, (_, i) => {
          const a = (i / 7) * Math.PI * 2 + noise.random(i, seed, 31);
          const lift = 0.02 + 0.06 * noise.random(i, seed, 32);
          const reach = 0.05 + 0.03 * noise.random(i, seed, 33);
          const tip: [number, number, number] = [x + Math.cos(a) * reach, y + lift, z + Math.sin(a) * reach];
          return sdf.cone([x, y - 0.03, z], tip, 0.028, 0.008);
        }),
      );
    const tips = sdf.union(
      spray(-0.73, 0.21, 1.07, 1),
      spray(-0.52, 0.24, 0.93, 2),
      spray(0.77, 0.19, 0.99, 3),
      spray(0.57, 0.22, 1.05, 4),
    );
    k.body('leaf-tips', tips, { color: C.leafTip, roughness: 0.85, detail: 0.009, maxError: 0.005, maxTriangles: 420 });
  },
});
