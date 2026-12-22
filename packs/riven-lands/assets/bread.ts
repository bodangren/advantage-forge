import { defineAsset, sdf, profile, noise, rgb, mixRgb } from '../../../src/index.js';

const CRUST_LOW = rgb('#6c381a');
const CRUST = rgb('#9c5826');
const CRUST_TOP = rgb('#b87332');
const CRUST_DARK = rgb('#60321a');
const EAR = rgb('#c8883e');
const CRUMB = rgb('#f2e2b4');
const CRUMB_SHADE = rgb('#dcbc80');
const BOARD = rgb('#8a6840');
const BOARD_LIGHT = rgb('#a08055');
const BOARD_DARK = rgb('#4e3826');

const BOARD_TOP = 0.032;
const AXIS_Y = 0.073;
const AXIS_R = 0.06;
const CUT_MID = 0.028;
const CUT_HALF = 0.068;
const CUT_SLOPE = 0.5;
const CUT_COS = 1 / Math.hypot(1, CUT_SLOPE);
const CUTS = [
  { x: -0.132, w: 0.0135 },
  { x: -0.08, w: 0.0165 },
  { x: -0.024, w: 0.0175 },
  { x: 0.033, w: 0.0165 },
  { x: 0.086, w: 0.0135 },
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function score(x: number, y: number, z: number): { q: number; side: number; fade: number } {
  const s = AXIS_R * Math.atan2(z, y - AXIS_Y);
  const u = (s - CUT_MID) / CUT_HALF;
  let best = { q: 9, side: 0, fade: 0 };
  if (Math.abs(u) >= 1) return best;
  const taper = Math.pow(1 - u * u, 0.65);
  for (const cut of CUTS) {
    const dx = (x - (cut.x - CUT_SLOPE * (s - CUT_MID))) * CUT_COS;
    const q = Math.abs(dx) / (cut.w * Math.max(0.08, taper));
    if (q < best.q) best = { q, side: Math.sign(dx), fade: smoothstep(0, 0.25, taper) };
  }
  return best;
}

export default defineAsset({
  name: 'bread',
  description: 'A long rustic loaf with five slanted scores on a worn paddle board.',
  detail: 0.006,
  reference: 'packs/riven-lands/mockups/game-set/bread.jpg',
  texture: { size: 1024 },

  build(k) {
    const loafShape = sdf
      .chain(
        [
          [-0.166, -0.004, 0, 0.03],
          [-0.128, 0, 0, 0.052],
          [-0.055, 0.002, 0, 0.062],
          [0.02, 0.002, 0, 0.062],
          [0.078, 0, 0, 0.054],
          [0.12, -0.006, 0, 0.026],
        ],
        0.02,
      )
      .scale([1, 0.86, 1])
      .at(0, AXIS_Y, 0)
      .displace(
        0.01,
        (x, y, z) => {
          const { q, side, fade } = score(x, y, z);
          const groove = (1 - smoothstep(0.65, 1.15, q)) * 0.6;
          const ear = side > 0 ? smoothstep(0.85, 1.2, q) * (1 - smoothstep(1.25, 2.1, q)) * 0.6 : 0;
          const lumps = noise.fbm(x * 34, y * 34, z * 34, 2) * 0.16;
          return Math.max(-1, Math.min(1, (groove - ear) * fade + lumps));
        },
        1.8,
      )
      .intersect(sdf.halfSpace([0, -1, 0], -(BOARD_TOP - 0.002)));

    const loafPaint = (x: number, y: number, z: number) => {
      const t = clamp01((y - BOARD_TOP) / 0.1);
      let c = mixRgb(CRUST_LOW, CRUST, smoothstep(0.02, 0.45, t));
      c = mixRgb(c, CRUST_TOP, smoothstep(0.5, 0.95, t));
      c = mixRgb(c, CRUST_DARK, smoothstep(0.05, 0.55, noise.fbm(x * 26, y * 26, z * 26, 3)) * 0.45);
      c = mixRgb(c, EAR, smoothstep(0.2, 0.6, noise.fbm(x * 55 + 7, y * 55, z * 55, 2)) * 0.4);
      const { q, side, fade } = score(x, y, z);
      if (fade > 0) {
        if (side > 0) {
          c = mixRgb(c, EAR, smoothstep(1.3, 1.45, q) * (1 - smoothstep(1.5, 1.9, q)) * 0.6 * fade);
          c = mixRgb(c, CRUST_DARK, (1 - smoothstep(1.3, 1.5, q)) * fade * smoothstep(-0.05, 0.3, z / AXIS_R) * 0.85);
        } else {
          c = mixRgb(c, EAR, (1 - smoothstep(1.15, 1.4, q)) * 0.8 * fade);
        }
        const crumb = mixRgb(CRUMB, CRUMB_SHADE, smoothstep(0, 0.55, noise.fbm(x * 130, y * 130, z * 130, 2)));
        const edge = side > 0 ? 0.88 : 0.96;
        const toasted = side < 0 ? mixRgb(crumb, EAR, smoothstep(0.45, 0.95, q) * 0.4) : crumb;
        c = mixRgb(c, toasted, (1 - smoothstep(edge - 0.07, edge + 0.07, q)) * smoothstep(0.1, 0.5, fade));
      }
      return c;
    };
    k.body('loaf', loafShape.paintFn(loafPaint), {
      color: '#9c5826',
      roughness: 0.78,
      metalness: 0,
      detail: 0.0035,
      textureDensity: 2,
      paintWeight: 2,
      bump: (x, y, z) => {
        const inCrumb = score(x, y, z).q < 1;
        const scale = inCrumb ? 130 : 75;
        return (inCrumb ? 0.001 : 0.0012) * noise.fbm(x * scale, y * scale, z * scale, 2);
      },
      maxTriangles: 2900,
    });

    const plank = sdf
      .extrude(profile.rect([0.348, 0.232], 0.022), BOARD_TOP, 0.007)
      .rotateX(90)
      .at(-0.026, BOARD_TOP / 2, 0);
    const handle = sdf
      .extrude(profile.rect([0.092, 0.08], 0.038), BOARD_TOP - 0.004, 0.006)
      .rotateX(90)
      .at(0.154, BOARD_TOP / 2 - 0.002, 0);
    const boardShape = plank
      .smoothUnion(0.012, handle)
      .subtract(sdf.cylinder(0.012, 0.1).at(0.173, BOARD_TOP / 2, 0))
      .subtract(
        sdf.box([0.02, 0.012, 0.012], 0.002).rotateY(45).at(-0.198, BOARD_TOP, 0.07),
        sdf.box([0.012, 0.008, 0.012], 0.002).rotateY(45).at(0.07, BOARD_TOP, 0.117),
      );

    const scratches: [number, number, number, number][] = [
      [-0.15, 0.085, -0.08, 0.098],
      [-0.03, 0.078, 0.05, 0.096],
      [-0.012, 0.075, 0.028, 0.09],
      [-0.155, 0.07, -0.128, 0.092],
      [0.07, 0.08, 0.125, 0.066],
      [0.105, -0.04, 0.14, -0.085],
      [-0.13, -0.088, -0.05, -0.1],
    ];
    const scratchDist = (x: number, z: number) => {
      let d = Infinity;
      for (const [ax, az, bx, bz] of scratches) {
        const vx = bx - ax;
        const vz = bz - az;
        const h = clamp01(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz));
        d = Math.min(d, Math.hypot(x - ax - vx * h, z - az - vz * h));
      }
      return d;
    };
    const boardPaint = (x: number, y: number, z: number) => {
      const warp = noise.fbm(x * 9, y * 9, z * 9, 2) * 0.012;
      const grain = noise.fbm(x * 6, (z + warp) * 70, y * 70, 3);
      let c = mixRgb(BOARD, BOARD_DARK, smoothstep(0.05, 0.5, grain) * 0.6);
      c = mixRgb(c, BOARD_LIGHT, smoothstep(0.05, 0.5, -grain) * 0.7);
      const edge = Math.max(smoothstep(0.094, 0.115, Math.abs(z)), smoothstep(0.17, 0.198, -x));
      c = mixRgb(c, BOARD_DARK, edge * 0.35);
      c = mixRgb(c, BOARD_DARK, smoothstep(0.1, 0.6, noise.fbm(x * 22 + 3, y * 22, z * 22, 3)) * 0.3);
      c = mixRgb(c, BOARD_DARK, (1 - smoothstep(0.0004, 0.0018, scratchDist(x, z))) * 0.45);
      c = mixRgb(c, BOARD_DARK, (1 - smoothstep(0.004, BOARD_TOP * 0.8, y)) * 0.4);
      return c;
    };
    k.body('board', boardShape.paintFn(boardPaint), {
      color: '#8a6840',
      roughness: 0.82,
      metalness: 0,
      detail: 0.004,
      textureDensity: 1.5,
      bump: (x, y, z) =>
        0.0012 * noise.fbm(x * 7, z * 60, y * 60, 2) - (scratchDist(x, z) < 0.0015 ? 0.0006 : 0),
      maxTriangles: 700,
    });
  },
});
