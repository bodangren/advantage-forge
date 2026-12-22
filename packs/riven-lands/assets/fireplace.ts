import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands fireplace, from mockups/game-set/fireplace.jpg.
 *
 * Role: the hearth of the hamlet interiors. It anchors a room and lights it.
 * Footprint: the same as the Chibi Quest source (assets/fireplace.ts): 1.66 x 0.48 m,
 *   back at z = 0, faces +Z, stands on y = 0, total height 1.5 m, pivot at the ground centre.
 *   The fire keeps the source position: embers at y 0.145, z 0.29, flames top at y 0.63.
 * One idea: heavy grey stone courses around one segmental arch, a dark timber beam,
 *   and a brick firebox that glows around one small flame.
 * Shape language: three stepped stone masses, a proud voussoir ring, soft bevels everywhere.
 * Palette: muted stone grey with slate joints, moss low down, clay brick inside,
 *   dark timber beam, charred logs, a muted amber flame. No bright toy orange.
 * Surface: painted masonry joints, brick courses, moss patches, soot at the arch top.
 * Rig/animation: none (a static light prop).
 */

const STONE = rgb('#7d7a72');
const STONE_LIGHT = mixRgb(STONE, rgb('#b5a98a'), 0.24);
const STONE_DARK = mixRgb(STONE, rgb('#3c4248'), 0.55);
const JOINT = mixRgb(rgb('#3c4248'), rgb('#262626'), 0.5);
const MOSS = rgb('#5a6b45');
const EARTH = rgb('#6b5540');
const DARK_EARTH = rgb('#4a3b2c');
const CLAY = rgb('#8a5a44');
const TIMBER = rgb('#7a5a3a');
const TIMBER_DARK = rgb('#4e3826');
const CHAR = rgb('#262626');
const RUST = rgb('#7a4a34');
const FIRELIGHT = rgb('#b5622e');
const FLAME_CORE = rgb('#ffc23a');
const FLAME_MID = rgb('#e07f22');
const FLAME_TIP = rgb('#a83c14');
const GLOW = '#e86a1a';

const W = 1.66; // outer width (base and cornice), the source footprint
const H = 1.5; // total height (source)
const D = 0.48; // cornice depth, the source footprint
const BODY_W = 1.6;
const BODY_D = 0.43;
const BASE_H = 0.21;
const TOP_Y = 1.26;
const OPEN_W = 0.88;
const OPEN_RX = OPEN_W / 2;
const FLOOR_Y = 0.11;
const SPRING_Y = 0.74;
const ARCH_RY = 0.28;
const RING_RX = 0.589;
const RING_RY = 0.374;
const BEAM_H = 0.14;
const BEAM_Y = 1.12;

type Chip = { x: number; y: number; z: number; r: number };

/** Bites cut into the corners, rims and edges. Generated so paint and geometry share them. */
const archChip = (deg: number, r: number, z: number): Chip => {
  const th = (deg * Math.PI) / 180;
  return { x: (OPEN_RX + 0.002) * Math.sin(th), y: SPRING_Y + (ARCH_RY + 0.002) * Math.cos(th), z, r };
};
const ringChip = (deg: number, r: number): Chip => {
  const th = (deg * Math.PI) / 180;
  return { x: RING_RX * Math.sin(th), y: SPRING_Y + RING_RY * Math.cos(th), z: 0.46, r };
};
const CHIPS: Chip[] = [
  // Cornice top and bottom front edges, and its corners.
  { x: -0.83, y: 1.46, z: 0.48, r: 0.038 },
  { x: -0.58, y: 1.5, z: 0.47, r: 0.03 },
  { x: -0.24, y: 1.5, z: 0.48, r: 0.042 },
  { x: 0.14, y: 1.5, z: 0.47, r: 0.028 },
  { x: 0.46, y: 1.5, z: 0.48, r: 0.038 },
  { x: 0.75, y: 1.49, z: 0.47, r: 0.032 },
  { x: 0.83, y: 1.4, z: 0.48, r: 0.036 },
  { x: -0.6, y: 1.205, z: 0.48, r: 0.026 },
  { x: -0.1, y: 1.205, z: 0.48, r: 0.03 },
  { x: 0.36, y: 1.205, z: 0.48, r: 0.026 },
  // Plinth top edge and front corners.
  { x: -0.76, y: 0.21, z: 0.46, r: 0.034 },
  { x: -0.55, y: 0.21, z: 0.46, r: 0.026 },
  { x: 0.55, y: 0.21, z: 0.46, r: 0.03 },
  { x: 0.78, y: 0.21, z: 0.45, r: 0.036 },
  { x: -0.83, y: 0.12, z: 0.46, r: 0.034 },
  { x: 0.83, y: 0.08, z: 0.46, r: 0.03 },
  // Arch rim, jamb rims, and the outer edge of the voussoir ring.
  archChip(-70, 0.026, 0.44),
  archChip(-38, 0.03, 0.44),
  archChip(-12, 0.024, 0.44),
  archChip(18, 0.028, 0.44),
  archChip(46, 0.024, 0.44),
  archChip(74, 0.027, 0.44),
  { x: -OPEN_RX, y: 0.24, z: 0.44, r: 0.026 },
  { x: OPEN_RX, y: 0.4, z: 0.44, r: 0.024 },
  { x: -OPEN_RX, y: 0.6, z: 0.44, r: 0.022 },
  ringChip(-78, 0.02),
  ringChip(-50, 0.022),
  ringChip(30, 0.02),
  ringChip(62, 0.022),
];

/** Fresh-stone brightness near a chip, so the bites read at 128 pixels. */
const chipFresh = (x: number, y: number, z: number): number => {
  let m = 0;
  for (const c of CHIPS) {
    const d = Math.hypot(x - c.x, y - c.y, z - c.z);
    if (d < c.r + 0.014) m = Math.max(m, clamp01((c.r + 0.014 - d) / 0.014));
  }
  return m;
};

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

const blockU = (x: number, z: number): number => (Math.abs(x) > 0.66 ? z : x);

/** Masonry or brick grid: joints between the cells, with a per-cell tint index. */
function grid(u0: number, y0: number, course: number, block: number): { joint: number; col: number; row: number } {
  const u = u0 + 0.04 * noise.noise3(u0 * 6, y0 * 6, 1.3);
  const y = y0 + 0.03 * noise.noise3(u0 * 5, y0 * 5, 7.7);
  const row = Math.floor(y / course);
  const off = (Math.abs(row) % 2) * block * 0.5;
  const col = Math.floor((u + off) / block);
  const fy = y / course - row;
  const fx = (u + off) / block - col;
  const d = Math.min(fy, 1 - fy, fx, 1 - fx);
  return { joint: smoothstep(0.14, 0.035, d), col, row };
}

/** Radial joint of the voussoir ring: one block every 20 degrees, a block centred at the top. */
function ringSeg(x: number, y: number): { joint: number; seg: number; rn: number } {
  const nx = x / OPEN_RX;
  const ny = (y - SPRING_Y) / ARCH_RY;
  const rn = Math.hypot(nx, ny);
  const period = Math.PI / 9;
  const segf = Math.atan2(nx, ny) / period + 10.5;
  const frac = segf - Math.floor(segf);
  const edge = Math.min(frac, 1 - frac);
  return { joint: smoothstep(0.17, 0.05, edge), seg: Math.floor(segf), rn };
}

const inOpening = (x: number, y: number, z: number): boolean => {
  if (z <= 0.135 || z >= 0.426) return false;
  if (y <= 0.108) return false;
  if (y <= SPRING_Y) return Math.abs(x) <= OPEN_RX + 0.008;
  const t = (y - SPRING_Y) / ARCH_RY;
  return (x / OPEN_RX) ** 2 + t * t <= 1.03;
};

const onRingFace = (x: number, y: number, z: number, rn: number): boolean =>
  z > 0.44 && rn > 0.94 && rn < 1.44 && y > SPRING_Y - 0.12;

/** Warm bounce from the fire, in [0, 1]. */
const fireGlow = (x: number, y: number, z: number): number =>
  clamp01(1 - Math.hypot(x * 1.1, (y - 0.28) * 1.0, (z - 0.34) * 2.0) / 0.9);

export default defineAsset({
  name: 'fireplace',
  description:
    'Riven Lands stone hearth: three stepped grey stone masses, a segmental arch with a proud voussoir ring, a dark timber mantel beam, a brick firebox, charred logs, and one amber flame.',
  detail: 0.013,
  reference: 'packs/riven-lands/mockups/game-set/fireplace.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ stone mass
    // Three stepped masses: plinth, body, cornice. They overlap so the union blends the steps.
    // Edge radii stay small: the mockup has crisp, chipped edges, not soft round ones.
    const base = sdf.box([W, BASE_H, 0.46], 0.014).at(0, BASE_H / 2, 0.23);
    const body = sdf.box([BODY_W, 1.11, BODY_D], 0.014).at(0, 0.705, BODY_D / 2);
    const top = sdf.box([W, H - TOP_Y, D], 0.014).at(0, (TOP_Y + H) / 2, D / 2);
    const mass = sdf.smoothUnion(0.006, base, body, top);

    // Arched opening: a rectangular lower part plus an elliptical arch. The cutters stop at
    // z = 0.15, so a solid brick back wall stays behind the fire box.
    const opening = sdf.union(
      sdf.box([OPEN_W, SPRING_Y - FLOOR_Y, 0.37], 0.01).at(0, (FLOOR_Y + SPRING_Y) / 2, 0.335),
      sdf.ellipsoid([OPEN_RX, ARCH_RY, 0.185]).at(0, SPRING_Y, 0.335),
    );
    const opened = mass.smoothSubtract(0.012, opening);

    // Voussoir ring around the arch: an extruded elliptical band, proud of the body face.
    const ringPts: [number, number][] = [];
    const RN = 16;
    for (let i = 0; i <= RN; i++) {
      const th = ((-95 + (190 * i) / RN) * Math.PI) / 180;
      ringPts.push([(OPEN_RX + 0.004) * Math.sin(th), SPRING_Y + (ARCH_RY + 0.004) * Math.cos(th)]);
    }
    for (let i = RN; i >= 0; i--) {
      const th = ((-95 + (190 * i) / RN) * Math.PI) / 180;
      ringPts.push([RING_RX * Math.sin(th), SPRING_Y + RING_RY * Math.cos(th)]);
    }
    const ring = sdf
      .extrude(profile.polygon(ringPts, { smooth: true, samples: 5 }), 0.1, 0.008)
      .at(0, 0, 0.41);

    const interiorPaint = (x: number, y: number, z: number): Rgb => {
      const glow = fireGlow(x, y, z);
      const soot = smoothstep(0.45, 0.9, y) * 0.95;
      // Floor slabs.
      if (y < FLOOR_Y + 0.035) {
        const { joint, col, row } = grid(x, z, 0.24, 0.3);
        const tint = noise.random(col, row, 23);
        let c = mixRgb(STONE, CLAY, 0.4 + tint * 0.3);
        c = mixRgb(c, DARK_EARTH, joint * 0.75);
        c = mixRgb(c, FIRELIGHT, glow * 0.5);
        return mixRgb(c, CHAR, smoothstep(0.34, 0.16, z) * 0.45);
      }
      // Brick back wall, sooty clay side walls and arch soffit.
      const wall = z < 0.205;
      const u = wall ? x : Math.abs(x) > 0.3 ? z : x;
      const { joint, col, row } = grid(u, y, 0.13, 0.26);
      const tint = noise.random(col, row, 17);
      let c = wall ? mixRgb(CLAY, EARTH, 0.15 + tint * 0.4) : mixRgb(STONE, CLAY, 0.42 + tint * 0.35);
      c = mixRgb(c, DARK_EARTH, joint * (wall ? 0.85 : 0.65));
      c = mixRgb(c, FIRELIGHT, glow * (wall ? 0.3 : 0.4));
      if (!wall) c = mixRgb(c, CHAR, smoothstep(0.2, 0.44, Math.abs(x)) * 0.4);
      return mixRgb(c, CHAR, soot);
    };

    const ringPaint = (x: number, y: number, z: number, rn: number): Rgb => {
      const { joint, seg } = ringSeg(x, y);
      const tone = noise.random(seg, Math.round(rn * 8), 5);
      let c =
        tone > 0.58 ? mixRgb(STONE, STONE_LIGHT, (tone - 0.58) * 1.8) : mixRgb(STONE, STONE_DARK, (0.58 - tone) * 1.4);
      c = mixRgb(c, STONE_DARK, clamp01(noise.fbm(x * 4, y * 4, z * 4, 3, 12) * 1.4 - 0.3) * 0.4);
      c = mixRgb(c, JOINT, joint * 0.9);
      c = mixRgb(c, CHAR, smoothstep(0.82, 1.06, y) * 0.75);
      c = mixRgb(c, STONE_LIGHT, chipFresh(x, y, z) * 0.35);
      c = mixRgb(c, STONE_DARK, 0.1);
      return mixRgb(c, FIRELIGHT, fireGlow(x, y, z) * 0.45);
    };

    const stonePaint = (x: number, y: number, z: number): Rgb => {
      if (inOpening(x, y, z)) return interiorPaint(x, y, z);
      const rn = Math.hypot(x / OPEN_RX, (y - SPRING_Y) / ARCH_RY);
      if (onRingFace(x, y, z, rn)) return ringPaint(x, y, z, rn);
      // Weathered ashlar: stone-to-stone tone steps, broad mottling, splits, soot, moss.
      const { joint, col, row } = grid(blockU(x, z), y, 0.21, 0.4);
      const tone = noise.random(col, row, 91);
      let c =
        tone > 0.58
          ? mixRgb(STONE, STONE_LIGHT, Math.min(1, (tone - 0.58) * 2))
          : mixRgb(STONE, STONE_DARK, (0.58 - tone) * 1.5);
      const mottle = clamp01(noise.fbm(x * 2.4, y * 2.4, z * 2.4, 3, 12) * 1.5 - 0.25);
      c = mixRgb(c, STONE_DARK, mottle * 0.45);
      c = mixRgb(c, EARTH, clamp01(noise.fbm(x * 1.5 + 5, y * 1.7, z * 1.5, 2, 4) * 1.4 - 0.35) * 0.3);
      // Dark splits that read at 128 pixels.
      const split = clamp01(1 - Math.abs(noise.fbm(x * 3.5 + 11, y * 6.5, z * 3.5, 3, 21)) * 8);
      c = mixRgb(c, JOINT, split * 0.5);
      c = mixRgb(
        c,
        MOSS,
        clamp01(noise.fbm(x * 3.4 + 7, y * 2.4, z * 3.4, 3, 3) * 1.8 - 0.9) * smoothstep(0.85, 0.1, y) * 0.55,
      );
      c = mixRgb(c, JOINT, joint * 0.85);
      // Soot band under the cornice, dirt at the ground line.
      const soot = smoothstep(0.98, 1.1, y) * (1 - smoothstep(1.1, 1.16, y)) * clamp01(1 - Math.abs(x) / 0.75);
      c = mixRgb(c, CHAR, soot * 0.45);
      c = mixRgb(c, CHAR, smoothstep(0.16, 0, y) * 0.4);
      // Fresh stone where a chip broke off.
      c = mixRgb(c, STONE_LIGHT, chipFresh(x, y, z) * 0.35);
      // Hold the mid-grey of the mockup under bright render light.
      c = mixRgb(c, STONE_DARK, 0.12);
      return mixRgb(c, FIRELIGHT, fireGlow(x, y, z) * 0.32);
    };

    k.body(
      'stone',
      sdf
        .union(opened, ring)
        .subtract(sdf.union(...CHIPS.map((c) => sdf.sphere(c.r).at(c.x, c.y, c.z))))
        .displace(0.003, (x, y, z) => noise.fbm(x * 7, y * 7, z * 7, 2))
        .paintFn(stonePaint),
      {
      color: STONE,
      roughness: 0.92,
      metalness: 0,
      detail: 0.013,
      maxError: 0.006,
      maxTriangles: 4000,
      paintWeight: 3,
      bump: (x, y, z) => {
        if (inOpening(x, y, z)) {
          const wall = z < 0.205;
          const u = wall ? x : Math.abs(x) > 0.3 ? z : x;
          const { joint } = grid(u, y, 0.13, 0.26);
          return -0.004 * joint + 0.0012 * noise.fbm(x * 26, y * 26, z * 26, 3, 3);
        }
        const rn = Math.hypot(x / OPEN_RX, (y - SPRING_Y) / ARCH_RY);
        if (onRingFace(x, y, z, rn)) {
          const { joint } = ringSeg(x, y);
          return -0.003 * joint + 0.0012 * noise.fbm(x * 30, y * 30, z * 30, 3, 3);
        }
        const { joint } = grid(blockU(x, z), y, 0.21, 0.4);
        return -0.005 * joint + 0.0015 * noise.fbm(x * 30, y * 30, z * 30, 3, 5);
      },
    });

    // ------------------------------------------------------------------ mantel beam
    const beam = sdf.box([W, BEAM_H, 0.44], 0.012).at(0, BEAM_Y + BEAM_H / 2, 0.23);
    const beamPaint = (x: number, y: number, z: number): Rgb => {
      const grain = noise.fbm(x * 2.5, y * 45, z * 45, 3);
      const g = clamp01(0.5 + 0.5 * grain);
      let c = mixRgb(TIMBER_DARK, rgb('#33302e'), 0.35 + 0.45 * g);
      c = mixRgb(c, TIMBER, clamp01(g * 1.6 - 0.8) * 0.5);
      // The cornice shadow darkens the top; the fire warms the lower front edge.
      c = mixRgb(c, CHAR, smoothstep(1.16, 1.26, y) * 0.55);
      return mixRgb(c, FIRELIGHT, fireGlow(x, y, z) * 0.25);
    };
    k.body('mantel', beam.paintFn(beamPaint), {
      color: TIMBER,
      roughness: 0.85,
      metalness: 0,
      detail: 0.01,
      maxError: 0.005,
      maxTriangles: 400,
      paintWeight: 3,
      bump: (x, y, z) => 0.002 * noise.fbm(x * 4, y * 55, z * 55, 3, 3),
    });

    // ------------------------------------------------------------------ ember bed
    const emberBed = sdf.union(
      sdf.ellipsoid([0.31, 0.06, 0.13]).at(0, 0.145, 0.29),
      sdf.sphere(0.045).at(-0.19, 0.16, 0.32),
      sdf.sphere(0.04).at(0.2, 0.155, 0.27),
      sdf.sphere(0.036).at(0, 0.15, 0.38),
    );
    const emberPaint = (x: number, y: number, z: number): Rgb => {
      const n = noise.fbm(x * 26, y * 26, z * 26, 3, 5);
      let c = mixRgb(CHAR, RUST, clamp01(0.3 + n * 0.7));
      c = mixRgb(c, CLAY, clamp01(n) * 0.3);
      c = mixRgb(c, rgb('#c96a2a'), clamp01((n - 0.45) * 3) * 0.6);
      return mixRgb(c, rgb('#141210'), clamp01(-n) * 0.5);
    };
    k.body('embers', emberBed.paintFn(emberPaint), {
      color: RUST,
      roughness: 0.7,
      metalness: 0,
      emissive: GLOW,
      emissiveIntensity: 0.7,
      detail: 0.016,
      maxError: 0.012,
      maxTriangles: 300,
      paintWeight: 3,
    });

    // ------------------------------------------------------------------ charred logs
    const log = (a: readonly [number, number, number], b: readonly [number, number, number], r: number): Sdf =>
      sdf.capsule([a[0], a[1], a[2]], [b[0], b[1], b[2]], r);
    const logs = sdf.union(
      log([-0.3, 0.205, 0.32], [0.19, 0.205, 0.27], 0.058),
      log([-0.23, 0.275, 0.36], [0.24, 0.275, 0.34], 0.05),
      log([0.05, 0.24, 0.2], [0.11, 0.24, 0.43], 0.05),
    );
    const logPaint = (x: number, y: number, z: number): Rgb => {
      const grain = noise.fbm(x * 5 + z * 35, y * 9, z * 5 - x * 30, 3, 3);
      let c = mixRgb(TIMBER_DARK, CHAR, clamp01(0.2 + 0.4 * (0.5 + 0.5 * grain)));
      c = mixRgb(c, rgb('#1c1a18'), clamp01(-grain) * 0.45);
      return mixRgb(c, RUST, clamp01(1 - Math.hypot(x, z - 0.3) / 0.3) * 0.35);
    };
    k.body('logs', logs.paintFn(logPaint), {
      color: TIMBER_DARK,
      roughness: 0.9,
      metalness: 0,
      detail: 0.011,
      maxError: 0.005,
      maxTriangles: 700,
      paintWeight: 3,
      bump: (x, y, z) => 0.002 * noise.fbm(x * 60, y * 16, z * 60, 3, 7),
    });

    // ------------------------------------------------------------------ flame
    const lobe = (x: number, z: number, h: number, lean: number, r: number): Sdf =>
      sdf.chain(
        [
          [x, 0.17, z, r],
          [x + lean * 0.4, 0.17 + h * 0.5, z, r * 0.75],
          [x + lean, 0.17 + h, z, r * 0.2],
        ],
        0.03,
      );
    // Thin separate tongues with gaps, so the logs and the coals stay visible.
    const flames = sdf.smoothUnion(
      0.015,
      sdf.ellipsoid([0.14, 0.04, 0.07]).at(0, 0.18, 0.26),
      lobe(-0.2, 0.25, 0.3, -0.05, 0.055),
      lobe(-0.08, 0.33, 0.46, 0.06, 0.062),
      lobe(0.05, 0.23, 0.34, -0.05, 0.05),
      lobe(0.17, 0.3, 0.27, 0.05, 0.052),
      lobe(0.27, 0.26, 0.18, 0.04, 0.04),
      lobe(-0.15, 0.21, 0.17, -0.03, 0.042),
    );
    const flamePaint = (x: number, y: number, z: number): Rgb => {
      const t = clamp01((y - 0.17) / 0.42);
      const axis = clamp01(1 - Math.abs(x) / 0.25) * clamp01(1 - t * 1.2);
      let c = mixRgb(FLAME_CORE, FLAME_MID, smoothstep(0, 0.3, t));
      c = mixRgb(c, FLAME_TIP, smoothstep(0.4, 1, t));
      return mixRgb(c, FLAME_CORE, axis * 0.4);
    };
    k.body('flames', flames.paintFn(flamePaint), {
      color: FLAME_MID,
      roughness: 0.6,
      metalness: 0,
      emissive: GLOW,
      emissiveIntensity: 0.6,
      detail: 0.008,
      maxError: 0.003,
      maxTriangles: 850,
      paintWeight: 3,
    });
  },
});
