import { defineAsset, sdf, profile, noise, rgb, mixRgb } from '../../../src/index.js';

const CRUST_LOW = rgb('#8a3f12');
const CRUST = rgb('#bc661e');
const CRUST_TOP = rgb('#d88c32');
const CRUST_DARK = rgb('#6a2c0b');
const EAR = rgb('#eaa84e');
const CRUMB = rgb('#f7eabf');
const CRUMB_SHADE = rgb('#e3c687');
const BOARD = rgb('#9c6a34');
const BOARD_LIGHT = rgb('#c29255');
const BOARD_DARK = rgb('#563518');

const BOARD_TOP = 0.038;
const CHAMFER = 0.011;
const AXIS_Y = 0.0942;
const AXIS_R = 0.069;
const CUTS = [
  { x: -0.134, w: 0.014, mid: 0.043, half: 0.07, slope: 0.54 },
  { x: -0.079, w: 0.019, mid: 0.047, half: 0.088, slope: 0.47 },
  { x: -0.019, w: 0.017, mid: 0.042, half: 0.086, slope: 0.4 },
  { x: 0.038, w: 0.0185, mid: 0.048, half: 0.083, slope: 0.49 },
  { x: 0.091, w: 0.0135, mid: 0.04, half: 0.064, slope: 0.45 },
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function score(x: number, y: number, z: number): { q: number; side: number; fade: number } {
  const s = AXIS_R * Math.atan2(z, y - AXIS_Y);
  const tear =
    noise.fbm(x * 48, y * 48, z * 48, 2) * 0.006 + noise.fbm(x * 110, y * 110, z * 110, 2) * 0.0014;
  let best = { q: 9, side: 0, fade: 0 };
  for (const cut of CUTS) {
    const u = (s - cut.mid) / cut.half;
    if (Math.abs(u) >= 1) continue;
    const taper = Math.pow(1 - u * u, 0.7);
    const dx = (x + tear - (cut.x - cut.slope * (s - cut.mid))) / Math.hypot(1, cut.slope);
    const q = Math.abs(dx) / (cut.w * Math.max(0.08, taper));
    if (q < best.q) best = { q, side: Math.sign(dx), fade: smoothstep(0, 0.3, taper) };
  }
  return best;
}

const blister = (x: number, y: number, z: number) =>
  smoothstep(0.12, 0.55, noise.fbm(x * 55 + 11, y * 55, z * 55, 2));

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
          [-0.197, -0.034, 0, 0.003],
          [-0.165, -0.022, 0, 0.028],
          [-0.11, -0.005, 0, 0.059],
          [-0.034, 0, 0, 0.072],
          [0.042, 0, 0, 0.07],
          [0.105, -0.009, 0, 0.051],
          [0.159, -0.032, 0, 0.004],
        ],
        0.02,
      )
      .scale([1, 0.9, 0.95])
      .at(0, AXIS_Y, 0)
      .displace(
        0.012,
        (x, y, z) => {
          const { q, side, fade } = score(x, y, z);
          const open = 1 - smoothstep(0.82, 1.2, q);
          const pillow = Math.max(0, 1 - q * q);
          const crumb = noise.fbm(x * 70, y * 70, z * 70, 2) * 0.14;
          const trench = open * (0.46 - 0.34 * pillow + crumb);
          const lift = side > 0 ? 0.55 : 0.2;
          const ear = smoothstep(0.92, 1.32, q) * (1 - smoothstep(1.35, 2.3, q)) * lift;
          const rough =
            noise.fbm(x * 30, y * 30, z * 30, 2) * 0.13 - blister(x, y, z) * 0.14 * (1 - open);
          return Math.max(-1, Math.min(1, (trench - ear) * fade + rough));
        },
        2.2,
      )
      .intersect(sdf.halfSpace([0, -1, 0], -(BOARD_TOP - 0.002)));

    const loafPaint = (x: number, y: number, z: number) => {
      const t = clamp01((y - BOARD_TOP) / 0.13);
      let c = mixRgb(CRUST_LOW, CRUST, smoothstep(0.02, 0.45, t));
      c = mixRgb(c, CRUST_TOP, smoothstep(0.5, 0.95, t));
      c = mixRgb(c, CRUST_DARK, smoothstep(0, 0.4, noise.fbm(x * 24, y * 24, z * 24, 3)) * 0.35);
      c = mixRgb(c, EAR, smoothstep(0.1, 0.5, noise.fbm(x * 31 + 7, y * 31, z * 31, 3)) * 0.45);
      const b = blister(x, y, z);
      c = mixRgb(c, EAR, b * 0.6);
      c = mixRgb(c, CRUST_DARK, smoothstep(0.02, 0.3, b) * (1 - smoothstep(0.35, 0.75, b)) * 0.22);
      c = mixRgb(c, CRUST_DARK, smoothstep(0.3, 0.55, noise.fbm(x * 120, y * 120, z * 120, 2)) * 0.18);
      const { q, side, fade } = score(x, y, z);
      if (fade > 0) {
        const rim = 1 - smoothstep(1.3, 1.65, q);
        const toast = 1 - smoothstep(1.12, 1.32, q);
        if (side > 0) c = mixRgb(c, EAR, rim * 0.85 * fade);
        else c = mixRgb(c, CRUST_TOP, rim * 0.6 * fade);
        c = mixRgb(c, CRUST, toast * 0.8 * fade);
        let crumb = mixRgb(CRUMB, CRUMB_SHADE, smoothstep(0, 0.45, noise.fbm(x * 100, y * 100, z * 100, 3)));
        crumb = mixRgb(crumb, CRUMB_SHADE, smoothstep(0.6, 1, q) * 0.8);
        crumb = mixRgb(crumb, EAR, smoothstep(0.84, 1.08, q) * 0.85);
        const open = (1 - smoothstep(1.04, 1.12, q)) * smoothstep(0.1, 0.45, fade);
        c = mixRgb(c, crumb, open);
      }
      return c;
    };
    k.body('loaf', loafShape.paintFn(loafPaint), {
      color: '#a9561b',
      roughness: 0.76,
      metalness: 0,
      detail: 0.0035,
      textureDensity: 2,
      paintWeight: 2,
      bump: (x, y, z) => {
        const crust = smoothstep(1, 1.7, score(x, y, z).q);
        return (
          0.0008 * noise.fbm(x * 90, y * 90, z * 90, 2) +
          0.0008 * crust * blister(x * 1.9, y * 1.9, z * 1.9)
        );
      },
      maxTriangles: 3400,
    });

    const slab = (w: number, d: number, cx: number, corner: number, top: number) =>
      sdf
        .extrude(profile.rect([w, d], corner), top, 0.002)
        .rotateX(90)
        .at(cx, top / 2, 0)
        .intersect(sdf.halfSpace([0, 1, 1], (top + d / 2 - CHAMFER) / Math.SQRT2))
        .intersect(sdf.halfSpace([0, 1, -1], (top + d / 2 - CHAMFER) / Math.SQRT2))
        .intersect(sdf.halfSpace([1, 1, 0], (top + cx + w / 2 - CHAMFER) / Math.SQRT2))
        .intersect(sdf.halfSpace([-1, 1, 0], (top - cx + w / 2 - CHAMFER) / Math.SQRT2));
    const plank = slab(0.348, 0.25, -0.026, 0.016, BOARD_TOP);
    const handle = slab(0.096, 0.08, 0.152, 0.036, BOARD_TOP - 0.004);
    const boardShape = plank
      .smoothUnion(0.008, handle)
      .subtract(sdf.cylinder(0.012, 0.1).at(0.173, BOARD_TOP / 2, 0))
      .subtract(
        sdf.ellipsoid([0.01, 0.01, 0.01]).at(-0.198, BOARD_TOP - 0.006, 0.123),
        sdf.ellipsoid([0.009, 0.007, 0.017]).at(-0.2, BOARD_TOP - 0.007, -0.03),
        sdf.ellipsoid([0.02, 0.0035, 0.004]).rotateZ(8).at(0.055, BOARD_TOP - CHAMFER, 0.125),
      )
      .intersect(sdf.halfSpace([0, -1, 0], 0));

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
    const grainLine = (x: number, y: number, z: number) => {
      const warp = noise.fbm(x * 9, y * 9, z * 9, 2) * 0.016;
      const ring = Math.sin(((Math.hypot(z - 0.015, y + 0.085) + warp) * Math.PI * 2) / 0.024);
      return smoothstep(0.55, 0.97, ring);
    };
    const boardPaint = (x: number, y: number, z: number) => {
      const warp = noise.fbm(x * 9, y * 9, z * 9, 2) * 0.012;
      const grain = noise.fbm(x * 6, (z + warp) * 85, y * 85, 3);
      let c = mixRgb(BOARD, BOARD_DARK, smoothstep(0.02, 0.45, grain) * 0.6);
      c = mixRgb(c, BOARD_LIGHT, smoothstep(0.02, 0.45, -grain) * 0.85);
      c = mixRgb(c, BOARD_DARK, grainLine(x, y, z) * 0.55);
      c = mixRgb(c, BOARD_DARK, smoothstep(0.1, 0.6, noise.fbm(x * 18 + 3, y * 18, z * 18, 3)) * 0.35);
      const chamfer =
        smoothstep(BOARD_TOP - CHAMFER - 0.002, BOARD_TOP - 0.006, y) *
        (1 - smoothstep(BOARD_TOP - 0.0025, BOARD_TOP - 0.0005, y));
      c = mixRgb(c, BOARD_LIGHT, chamfer * 0.55);
      c = mixRgb(c, BOARD_DARK, smoothstep(0.122, 0.14, x) * 0.55);
      c = mixRgb(c, BOARD_DARK, (1 - smoothstep(0.0005, 0.0022, scratchDist(x, z))) * 0.65);
      c = mixRgb(c, BOARD_DARK, (1 - smoothstep(0.003, BOARD_TOP * 0.6, y)) * 0.45);
      return c;
    };
    k.body('board', boardShape.paintFn(boardPaint), {
      color: '#a5743c',
      roughness: 0.78,
      metalness: 0,
      detail: 0.0035,
      textureDensity: 1.5,
      bump: (x, y, z) =>
        0.001 * noise.fbm(x * 7, z * 85, y * 85, 2) -
        0.0007 * grainLine(x, y, z) -
        (scratchDist(x, z) < 0.0018 ? 0.0007 : 0),
      maxTriangles: 800,
    });
  },
});
