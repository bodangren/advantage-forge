import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands sack, from mockups/game-set/sack.jpg.
 *
 * Same footprint as Chibi Quest: 0.355 x 0.437 x 0.32 m, stands on y = 0, same neck and rope height.
 * One idea: a worn burlap sack, patched and re-patched, tied with a hand-laid twisted cord.
 * Detail: cut folds, slump creases and neck pleats, raised frayed patches with cross stitches,
 * a sewn side seam, water stain at the base, and two twisted rope ends with frayed tips.
 */

const BURLAP = rgb('#8c7457');
const BURLAP_LIGHT = rgb('#aa9373');
const BURLAP_SHADE = rgb('#66533e');
const BURLAP_DEEP = rgb('#3f3225');
const GRIME = rgb('#554c3d');
const PATCH_GREY = rgb('#827b69');
const PATCH_DARK = rgb('#696255');
const PATCH_TAN = rgb('#8d7751');
const THREAD = rgb('#3a2f22');
const FRAY = rgb('#bba988');
const ROPE = rgb('#998259');
const ROPE_DARK = rgb('#43351f');

const H = 0.4;
const NECK_R = 0.073;
const ROPE_Y = 0.335;
const DEG = Math.PI / 180;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type Crease = { pts: [number, number][]; w: number; depth: number };
const CREASES: Crease[] = [
  ...[-150, -95, -40, 25, 70, 130].map((deg, i): Crease => ({
    pts: [
      [deg, 0.115 + (i % 3) * 0.012],
      [deg + (i % 2 ? 5 : -5), 0.18],
      [deg, 0.265 - (i % 2) * 0.025],
    ],
    w: 0.016,
    depth: 0.009,
  })),
  { pts: [[-78, 0.235], [-42, 0.2], [-8, 0.205], [22, 0.232]], w: 0.015, depth: 0.0095 },
  { pts: [[18, 0.105], [48, 0.135], [82, 0.19]], w: 0.014, depth: 0.0085 },
  { pts: [[112, 0.215], [150, 0.18], [196, 0.195]], w: 0.015, depth: 0.009 },
  { pts: [[-135, 0.12], [-100, 0.14], [-72, 0.175]], w: 0.012, depth: 0.007 },
];

const creaseAt = (a: number, r: number, y: number) => {
  let cut = 0;
  let ridge = 0;
  for (const c of CREASES) {
    let d = 9;
    let end = 0;
    for (let i = 0; i + 1 < c.pts.length; i++) {
      const [a0, y0] = c.pts[i]!;
      const [a1, y1] = c.pts[i + 1]!;
      const px = turn(a - a0 * DEG) * r;
      const bx = turn((a1 - a0) * DEG) * r;
      const by = y1 - y0;
      const t = clamp((px * bx + (y - y0) * by) / (bx * bx + by * by));
      const dist = Math.hypot(px - bx * t, y - y0 - by * t);
      if (dist < d) {
        d = dist;
        end = (i + t) / (c.pts.length - 1);
      }
    }
    const taper = 0.35 + 0.65 * Math.sin(Math.PI * clamp(end * 0.9 + 0.05));
    cut = Math.max(cut, c.depth * taper * Math.pow(1 - clamp(d / c.w), 1.6));
    ridge = Math.max(ridge, c.depth * 0.35 * taper * Math.max(0, 1 - Math.abs(d - c.w * 1.35) / (c.w * 0.8)));
  }
  return { cut, ridge };
};

const pleatAt = (a: number, y: number) => {
  const ramp = smooth(0.228, 0.3, y) * (1 - smooth(0.335, 0.36, y));
  if (ramp <= 0) return 0;
  const wob = noise.fbm(a * 2.1, y * 9, 3.3, 2) * 0.5;
  return ramp * Math.pow(1 - Math.abs(Math.sin(a * 5 + wob + y * 9)), 2);
};

const PATCHES = [
  { a: 0, y: 0.14, hw: 0.05, hh: 0.043, tilt: 0.13, color: PATCH_GREY, seed: 1 },
  { a: -54, y: 0.2, hw: 0.084, hh: 0.033, tilt: 0.62, color: PATCH_GREY, seed: 2 },
  { a: 162, y: 0.13, hw: 0.062, hh: 0.058, tilt: 0.24, color: PATCH_TAN, seed: 3 },
  { a: 54, y: 0.072, hw: 0.034, hh: 0.03, tilt: -0.2, color: PATCH_DARK, seed: 4 },
];

const patchAt = (a: number, r: number, y: number) => {
  let best = { e: 9, u: 0, v: 0, along: 0, p: PATCHES[0]! };
  for (const p of PATCHES) {
    const du = turn(a - p.a * DEG) * r;
    const dv = y - p.y;
    if (Math.abs(du) > 0.13 || Math.abs(dv) > 0.13) continue;
    const c = Math.cos(p.tilt);
    const s = Math.sin(p.tilt);
    const u = du * c + dv * s;
    const v = dv * c - du * s;
    const rag = noise.fbm(u * 55 + p.seed * 7, v * 55, p.seed, 2) * 0.012;
    const ex = Math.abs(u) - p.hw;
    const ey = Math.abs(v) - p.hh;
    const e = Math.max(ex, ey) + rag;
    if (e < best.e) best = { e, u, v, along: ex > ey ? v : u, p };
  }
  return best;
};

const SEAM_A = -116 * DEG;
const seamDist = (a: number, r: number, y: number) =>
  Math.abs(turn(a - SEAM_A) * r + 0.007 * Math.sin(y * 34));

const CARVE = 0.012;
const carve = (x: number, y: number, z: number) => {
  const a = Math.atan2(x, z);
  const r = Math.hypot(x, z);
  const floor = smooth(0.012, 0.035, y);
  const { cut, ridge } = creaseAt(a, r, y);
  let c = (cut - ridge) * floor;
  c += 0.0055 * pleatAt(a, y);
  if (y < 0.33) c += 0.0055 * floor * (1 - clamp(seamDist(a, r, y) / 0.008));
  const q = patchAt(a, r, y);
  c -= 0.0042 * smooth(0.003, -0.003, q.e);
  c += 0.003 * Math.max(0, 1 - Math.abs(q.e - 0.006) / 0.006);
  return Math.max(-1, Math.min(1, c / CARVE));
};

const burlapPaint = (x: number, y: number, z: number) => {
  const a = Math.atan2(x, z);
  const r = Math.hypot(x, z);
  const broad = noise.fbm(x * 9 + 1, y * 9, z * 9, 3);
  let c = mixRgb(BURLAP, BURLAP_LIGHT, smooth(0.0, 0.4, broad));
  c = mixRgb(c, BURLAP_SHADE, smooth(0.02, 0.36, -broad));
  c = mixRgb(c, GRIME, 0.8 * smooth(0.16, 0.34, noise.fbm(x * 13 + 7, y * 11 - 3, z * 13, 3)));
  const warp = noise.fbm(x * 90, y * 14, z * 90, 2);
  c = mixRgb(c, BURLAP_DEEP, 0.3 * smooth(0.15, 0.55, warp));
  c = mixRgb(c, BURLAP_LIGHT, 0.3 * smooth(0.15, 0.55, noise.fbm(x * 14 + 9, y * 90, z * 14, 2)));

  const tide = 0.062 + 0.028 * noise.fbm(x * 14, 2.2, z * 14, 3);
  c = mixRgb(c, GRIME, 0.75 * (1 - smooth(tide - 0.006, tide + 0.004, y)));
  c = mixRgb(c, BURLAP_DEEP, 0.7 * Math.max(0, 1 - Math.abs(y - tide) / 0.006));
  c = mixRgb(c, BURLAP_DEEP, 0.5 * (1 - smooth(0.0, 0.04, y)));
  c = mixRgb(c, BURLAP_LIGHT, 0.3 * smooth(0.2, 0.34, y) * (1 - smooth(0.34, H, y)));

  const { cut, ridge } = creaseAt(a, r, y);
  c = mixRgb(c, BURLAP_DEEP, 0.85 * smooth(0.0022, 0.0075, cut));
  c = mixRgb(c, BURLAP_LIGHT, 0.55 * smooth(0.0008, 0.0026, ridge));
  c = mixRgb(c, BURLAP_DEEP, 0.75 * pleatAt(a, y));
  c = mixRgb(c, BURLAP_DEEP, 0.7 * Math.max(0, 1 - Math.abs(y - (ROPE_Y - 0.022)) / 0.02));
  if (y > ROPE_Y + 0.03) {
    c = mixRgb(c, FRAY, 0.6 * smooth(0.05, 0.085, r) * smooth(-0.15, 0.35, noise.fbm(x * 90, y * 40, z * 90, 2)));
    c = mixRgb(c, BURLAP_DEEP, 0.7 * (1 - smooth(0.012, 0.04, r)));
  }

  if (y < 0.32) {
    const d = seamDist(a, r, y);
    c = mixRgb(c, BURLAP_DEEP, 1 - smooth(0.002, 0.0055, d));
    const tick = y / 0.022 - Math.floor(y / 0.022);
    if (d < 0.012 && tick < 0.22) c = mixRgb(c, FRAY, 0.85);
  }

  const q = patchAt(a, r, y);
  if (q.e < 0.011) {
    if (q.e < 0) {
      const m = noise.fbm(x * 17 + q.p.seed * 3, y * 17, z * 17, 3);
      let pc = mixRgb(q.p.color, BURLAP_DEEP, 0.55 * smooth(0.02, 0.4, -m));
      pc = mixRgb(pc, FRAY, 0.3 * smooth(0.1, 0.45, m));
      const weave = noise.fbm(q.u * 260, q.v * 30, q.p.seed, 2);
      pc = mixRgb(pc, BURLAP_DEEP, 0.3 * smooth(0.1, 0.5, weave));
      pc = mixRgb(pc, FRAY, 0.4 * smooth(-0.0065, -0.002, q.e) * smooth(-0.2, 0.25, noise.fbm(x * 130, y * 130, z * 130, 2)));
      c = pc;
    } else {
      c = mixRgb(c, BURLAP_DEEP, 0.9 * (1 - smooth(0.004, 0.009, q.e)));
    }
    const n = q.along / 0.019 - Math.floor(q.along / 0.019);
    if (n < 0.26 && Math.abs(q.e + 0.001) < 0.008) c = THREAD;
  }
  return c;
};

const ROPE_R = 0.078;
const TWIST = 13;
const strands = (phase: number) => Math.pow(1 - Math.abs(Math.sin(phase)), 2);

export default defineAsset({
  name: 'sack',
  description:
    'Worn burlap sack with frayed stitched patches, cut folds, and a gathered neck tied with a twisted rope.',
  detail: 0.006,
  texture: { size: 1024 },

  build(k) {
    const sackProfile = profile.polygon(
      [
        [0.0, 0.0],
        [0.145, 0.0],
        [0.163, 0.02],
        [0.166, 0.07],
        [0.152, 0.14],
        [0.125, 0.21],
        [0.097, 0.27],
        [NECK_R, ROPE_Y - 0.008],
        [0.058, 0.35],
        [0.04, 0.37],
        [0.0, 0.38],
      ],
      { smooth: true, samples: 32 },
    );
    const base = sdf
      .revolve(sackProfile)
      .scale([1, 1, 0.92])
      .smoothUnion(0.05, sdf.ellipsoid([0.155, 0.1, 0.145]).at(0.022, 0.09, 0))
      .rotateZ(-2)
      .displace(0.004, (x, y, z) => noise.fbm(x * 5 + 3, y * 5, z * 5, 2));
    const bodyShape = base.displace(CARVE, carve, 2.2).intersect(sdf.halfSpace([0, -1, 0], 0));

    const lobes = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const hgt = 0.028 + (i % 3) * 0.004;
      return sdf
        .cone([0.02, ROPE_Y + 0.085 - hgt * 0.5, 0], [0.09, ROPE_Y + 0.02 + hgt * 0.2, 0], 0.03, 0.008)
        .rotateY(((i / 7) * 360 + 10) % 360);
    });
    const ruffle = sdf.smoothUnion(0.005, ...lobes);
    const body = bodyShape.smoothUnion(0.012, ruffle);

    k.body('burlap', body.paintFn(burlapPaint).scale([1, 1.007, 0.981]), {
      color: '#8c7457',
      roughness: 0.94,
      metalness: 0,
      detail: 0.0055,
      paintWeight: 1,
      textureDensity: 1.4,
      maxTriangles: 3750,
      bump: (x, y, z) => {
        const u = Math.atan2(x, z) * 0.16 * 780;
        const v = y * 780;
        return 0.00022 * (Math.sin(u) * Math.sin(v) + 0.5 * Math.sin(u * 0.5 + v)) + 0.0008 * noise.fbm(x * 42, y * 42, z * 42, 2);
      },
    });

    const ringTwist = (x: number, y: number, z: number) =>
      Math.atan2(y, Math.hypot(x, z) - ROPE_R) + Math.atan2(z, x) * TWIST;
    const ring = sdf
      .torus(ROPE_R, 0.0215)
      .displace(0.007, (x, y, z) => strands(ringTwist(x, y, z)), 1.8)
      .paintFn((x, y, z) => mixRgb(ROPE, ROPE_DARK, 0.9 * smooth(0.25, 0.8, strands(ringTwist(x, y, z)))))
      .rotateX(4)
      .rotateZ(-3)
      .at(0, ROPE_Y + 0.002, 0);

    type Knot = [number, number, number, number];
    const end = (path: Knot[]) => {
      const center = (y: number): [number, number] => {
        for (let i = 0; i + 1 < path.length; i++) {
          const a = path[i]!;
          const b = path[i + 1]!;
          if (y >= b[1] || i + 2 === path.length) {
            const t = clamp((a[1] - y) / (a[1] - b[1]));
            return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t];
          }
        }
        return [path[0]![0], path[0]![2]];
      };
      const twist = (x: number, y: number, z: number) => {
        const [cx, cz] = center(y);
        return Math.atan2(x - cx, z - cz) + y * 170;
      };
      const tip = path[path.length - 1]!;
      const frays = [
        [-0.005, -0.017, 0.002],
        [0.001, -0.021, 0.005],
        [0.006, -0.015, -0.001],
      ].map(([dx, dy, dz]) =>
        sdf.cone([tip[0], tip[1], tip[2]], [tip[0] + dx!, tip[1] + dy!, tip[2] + dz!], 0.0075, 0.0042),
      );
      const whip = sdf.sphere(tip[3] + 0.0035).scale([1, 0.6, 1]).at(tip[0], tip[1] + 0.004, tip[2]);
      return sdf
        .chain(path, 0.008)
        .displace(0.0055, (x, y, z) => strands(twist(x, y, z)), 2)
        .paintFn((x, y, z) => mixRgb(ROPE, ROPE_DARK, 0.85 * smooth(0.25, 0.8, strands(twist(x, y, z)))))
        .union(
          sdf.union(...frays).paint(mixRgb(ROPE, ROPE_DARK, 0.2)),
          whip.paint(mixRgb(ROPE, ROPE_DARK, 0.55)),
        );
    };

    const tail = end([
      [0.082, ROPE_Y - 0.004, 0.02, 0.0165],
      [0.096, 0.3, 0.04, 0.0145],
      [0.11, 0.25, 0.06, 0.013],
      [0.118, 0.218, 0.07, 0.0115],
    ]);
    const onBody = (deg: number, y: number, r: number): Knot => {
      const dx = Math.sin(deg * DEG);
      const dz = Math.cos(deg * DEG);
      const hit = sdf.raycast(bodyShape, [dx, y, dz], [-dx, 0, -dz]);
      const d = (hit ? Math.hypot(hit[0], hit[2]) : 0.1) + r * 0.7;
      return [dx * d, y, dz * d, r];
    };
    const tail2 = end([
      [0.078, ROPE_Y - 0.004, 0.026, 0.0155],
      onBody(46, 0.3, 0.0135),
      onBody(32, 0.268, 0.0125),
      onBody(30, 0.24, 0.0115),
    ]);

    const knot = sdf
      .smoothUnion(
        0.006,
        sdf.ellipsoid([0.024, 0.026, 0.024]).at(0.083, ROPE_Y + 0.002, 0.018),
        sdf.capsule([0.074, ROPE_Y + 0.02, 0.036], [0.094, ROPE_Y - 0.016, 0.006], 0.012),
      )
      .paint(ROPE)
      .paintWhere(sdf.torus(0.02, 0.0045).rotateX(55).at(0.085, ROPE_Y + 0.002, 0.022), ROPE_DARK, 0.002);

    k.body('rope', sdf.smoothUnion(0.004, ring, knot, tail, tail2), {
      color: '#998259',
      roughness: 0.88,
      metalness: 0,
      detail: 0.0042,
      paintWeight: 1,
      textureDensity: 1.3,
      maxTriangles: 1350,
      bump: (x, y, z) => 0.0008 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });
  },
});
