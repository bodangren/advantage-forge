import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands fireplace, from mockups/game-set/fireplace.jpg.
 *
 * Role: the hearth of the hamlet interiors. It anchors a room and lights it.
 * Footprint: the same as the Chibi Quest source (assets/fireplace.ts): 1.66 x 0.48 m,
 *   back at z = 0, faces +Z, stands on y = 0, total height 1.5 m, pivot at the ground centre.
 *   The fire keeps the source position: embers at y 0.145, z 0.29, flames top at y 0.63.
 * One idea: heavy separate grey stones and seven wedge stones around one arch, a dark timber
 *   beam, and a brick firebox that glows around one small flame with a pale heart.
 * Shape language: chipped blocks, proud wedge stones, deep joints to a dark recessed core.
 * Palette: muted stone grey with slate joints, moss low down, clay brick inside,
 *   dark timber beam, charred logs, a muted amber flame. No bright toy orange.
 * Surface: separate hewn stones with open joints, chisel facets, painted brick courses, moss, soot.
 * Rig/animation: none (a static light prop).
 */

const STONE = rgb('#646866');
const STONE_LIGHT = mixRgb(STONE, rgb('#a9a899'), 0.3);
const STONE_DARK = mixRgb(STONE, rgb('#3c4248'), 0.55);
const JOINT = mixRgb(rgb('#3c4248'), rgb('#262626'), 0.5);
const MOSS = rgb('#5a6b45');
const EARTH = rgb('#6b5540');
const DARK_EARTH = rgb('#4a3b2c');
const CLAY = rgb('#854c36');
const TIMBER = rgb('#7a5a3a');
const TIMBER_DARK = rgb('#4e3826');
const CHAR = rgb('#262626');
const RUST = rgb('#7a4a34');
const FIRELIGHT = rgb('#b5622e');
const FLAME_PALE = rgb('#fff3b4');
const FLAME_CORE = rgb('#ffcc3c');
const FLAME_MID = rgb('#f08a1e');
const FLAME_TIP = rgb('#c84a12');
const GLOW = '#e86a1a';

const W = 1.66; // outer width (base and cornice), the source footprint
const H = 1.5; // total height (source)
const D = 0.486; // cornice depth: the source footprint is 0.485 after the hewn faces
const BODY_W = 1.6;
const BODY_D = 0.43;
const BASE_H = 0.21;
const TOP_Y = 1.26;
const OPEN_W = 0.88;
const OPEN_RX = OPEN_W / 2;
const FLOOR_Y = 0.11;
const SPRING_Y = 0.7;
const ARCH_RY = 0.26;
const RING_RX = 0.64;
const RING_RY = 0.424;
const BEAM_H = 0.14;
const BEAM_Y = 1.12;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/** Brick grid of the firebox: joints between the cells, with a per-cell tint index. */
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

/** Half of the open gap between two neighbouring stones. */
const GAP = 0.015;

/** Hewn faces: planes that shave the front face and knock the front corners off a stone. */
function hew(shape: Sdf, c: readonly [number, number, number], hw: number, hh: number, seed: number): Sdf {
  const [cx, cy, zf] = c;
  const rnd = (i: number): number => noise.random(seed, i, 41);
  let out = shape;
  // Two tilted front facets that meet in a low ridge.
  const turn = rnd(0) * Math.PI;
  for (let i = 0; i < 2; i++) {
    const a = turn + i * Math.PI + (rnd(i + 1) - 0.5) * 1.1;
    const n: [number, number, number] = [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 1];
    const at = 0.1 + rnd(i + 3) * 0.3;
    const px = cx + Math.cos(a) * hw * at;
    const py = cy + Math.sin(a) * hh * at;
    out = out.intersect(sdf.halfSpace(n, (n[0] * px + n[1] * py + zf) / Math.hypot(...n)));
  }
  // Broken corners.
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy], i) => {
    const n: [number, number, number] = [sx!, sy!, 0.9];
    const len = Math.hypot(...n);
    const corner = (n[0] * (cx + sx! * hw) + n[1] * (cy + sy! * hh) + n[2] * zf) / len;
    out = out.intersect(sdf.halfSpace(n, corner - (0.012 + rnd(i + 5) * 0.03)));
  });
  // Angular chips out of the front edges.
  const chips = [0, 1].map((i) => {
    const along = (rnd(i + 11) - 0.5) * 1.3;
    const side = rnd(i + 14) < 0.5 ? -1 : 1;
    const upright = i === 1;
    const r = 0.03 + rnd(i + 17) * 0.018;
    return sdf
      .box([r * 1.7, r * 1.7, r * 1.7])
      .rotate(35, 25 * side, 45)
      .at(cx + hw * (upright ? side : along), cy + hh * (upright ? along : side), zf + r * 0.25);
  });
  return out.subtract(sdf.union(...chips));
}

/** A rectangular stone between two x and two y positions, from the wall back to its front face. */
function stone(x0: number, x1: number, y0: number, y1: number, zf: number, seed: number, z0 = 0): Sdf {
  const w = x1 - x0;
  const h = y1 - y0;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const box = sdf.box([w, h, zf - z0], 0.014).at(cx, cy, (z0 + zf) / 2);
  return hew(box, [cx, cy, zf], w / 2, h / 2, seed);
}

const onArch = (deg: number, rx: number, ry: number): [number, number] => {
  const th = (deg * Math.PI) / 180;
  return [rx * Math.sin(th), SPRING_Y + ry * Math.cos(th)];
};

/** A wedge stone of the arch between two angles (degrees from the top). */
function wedge(a0: number, a1: number, zf: number, seed: number): Sdf {
  const am = (a0 + a1) / 2;
  const outer = 1 - noise.random(seed, 2, 9) * 0.05;
  const pts: [number, number][] = [
    onArch(a0, OPEN_RX, ARCH_RY),
    onArch(am, OPEN_RX, ARCH_RY),
    onArch(a1, OPEN_RX, ARCH_RY),
    onArch(a1, RING_RX * outer, RING_RY * outer),
    onArch(am, RING_RX * outer * 1.015, RING_RY * outer * 1.015),
    onArch(a0, RING_RX * outer, RING_RY * outer),
  ];
  // Pull both flanks in by the gap, so the joint is a real slot between two stones.
  const mid = onArch(am, (OPEN_RX + RING_RX) / 2, (ARCH_RY + RING_RY) / 2);
  const flank = (deg: number): Sdf => {
    const a = onArch(deg, OPEN_RX, ARCH_RY);
    const b = onArch(deg, RING_RX, RING_RY);
    let n: [number, number, number] = [b[1] - a[1], a[0] - b[0], 0];
    if (n[0] * (mid[0] - a[0]) + n[1] * (mid[1] - a[1]) > 0) n = [-n[0], -n[1], 0];
    const len = Math.hypot(n[0], n[1]);
    return sdf.halfSpace(n, (n[0] * a[0] + n[1] * a[1]) / len - GAP);
  };
  const slab = sdf
    .extrude(profile.polygon(pts), zf - 0.2, 0.01)
    .at(0, 0, (0.2 + zf) / 2)
    .intersect(flank(a0))
    .intersect(flank(a1));
  const hh = (RING_RY - ARCH_RY + 0.04) / 2;
  return hew(slab, [mid[0], mid[1], zf], 0.075, hh + 0.01, seed);
}

/** The stone hearth: separate hewn stones with open joints over a dark recessed core. */
function masonry(): { blocks: Sdf[]; grooves: Sdf } {
  const blocks: Sdf[] = [];
  let seed = 0;
  const add = (x0: number, x1: number, y0: number, y1: number, zf: number, z0 = 0): void => {
    blocks.push(stone(x0, x1, y0, y1, zf, ++seed, z0));
  };
  const row = (edges: number[], y0: number, y1: number, zf: number, z0 = 0): void => {
    for (let i = 0; i + 1 < edges.length; i++) {
      const a = edges[i]! + (i === 0 ? 0 : GAP);
      const b = edges[i + 1]! - (i + 2 === edges.length ? 0 : GAP);
      add(a, b, y0, y1, zf - (i % 2) * 0.008, z0);
    }
  };
  // Hearth slabs across the front; their tops make the lip of the fire floor.
  row([-0.83, -0.53, -0.18, 0.2, 0.52, 0.83], 0, FLOOR_Y + 0.012, 0.466, 0.04);
  // Cornice capstones.
  row([-0.83, -0.52, -0.17, 0.2, 0.55, 0.83], TOP_Y - 0.004, H, D);
  // Jambs: three big stones each side, their outer ends stepping in and out.
  const y1 = 0.3;
  const y2 = 0.51;
  for (const side of [-1, 1]) {
    const jamb = (outer: number, a: number, b: number, zf: number): void => {
      add(side < 0 ? -outer : OPEN_RX, side < 0 ? -OPEN_RX : outer, a, b, zf);
    };
    const left = side < 0;
    jamb(left ? 0.815 : 0.8, FLOOR_Y + 0.036, y1 - GAP, 0.452);
    jamb(left ? 0.76 : 0.785, y1 + GAP, y2 - GAP, left ? 0.436 : 0.45);
    jamb(left ? 0.79 : 0.765, y2 + GAP, SPRING_Y - GAP, left ? 0.452 : 0.44);
    // Spandrels beside and above the arch, trimmed to the outer arch below.
    const clear = sdf.extrude(profile.polygon(
      Array.from({ length: 33 }, (_, i) => onArch(-180 + i * 11.25, RING_RX + GAP * 1.3, RING_RY + GAP * 1.3)).slice(0, 32),
    ), 0.7).at(0, 0, 0.5);
    const trim = (x0: number, x1: number, a: number, b: number, zf: number): void => {
      const s = stone(side < 0 ? -x1 : x0, side < 0 ? -x0 : x1, a, b, zf, ++seed);
      blocks.push(s.subtract(clear));
    };
    const step = left ? 0.92 : 0.9;
    trim(0.46, left ? 0.775 : 0.79, SPRING_Y + GAP, step - GAP, 0.442);
    trim(0.27, left ? 0.795 : 0.77, step + GAP, BEAM_Y - 0.002, 0.436);
  }
  // Seven wedge stones, the keystone at the top and a little proud.
  const cuts = [-92, -66, -39, -13, 13, 39, 66, 92];
  for (let i = 0; i + 1 < cuts.length; i++) {
    blocks.push(wedge(cuts[i]!, cuts[i + 1]!, i === 3 ? 0.476 : 0.464 - (i % 2) * 0.008, ++seed));
  }
  // Upright joints that break the long stones on the two side faces and the back.
  const slot = (x: number, y0: number, y1b: number, z: number): Sdf =>
    sdf.box([0.07, y1b - y0, 0.026], 0.004).at(x, (y0 + y1b) / 2, z);
  const back = (x: number, y0: number, y1b: number): Sdf =>
    sdf.box([0.026, y1b - y0, 0.07], 0.004).at(x, (y0 + y1b) / 2, 0);
  const grooves = sdf.union(
    ...[-0.79, 0.79].flatMap((x) => [
      slot(x, FLOOR_Y, y1, 0.2),
      slot(x, y2, SPRING_Y, 0.23),
      slot(x, SPRING_Y, 0.92, 0.15),
      slot(x, TOP_Y - 0.01, H + 0.01, 0.24),
    ]),
    back(-0.3, FLOOR_Y, y1),
    back(0.34, FLOOR_Y, y1),
    back(0.02, y1, y2),
    back(-0.34, y2, SPRING_Y),
    back(0.3, y2, SPRING_Y),
    back(0, SPRING_Y, 0.92),
    back(-0.36, 0.92, BEAM_Y),
    back(0.36, 0.92, BEAM_Y),
  );
  return { blocks, grooves };
}

const inOpening = (x: number, y: number, z: number): boolean => {
  if (z <= 0.135 || z >= 0.426) return false;
  if (y <= 0.108) return false;
  if (y <= SPRING_Y) return Math.abs(x) <= OPEN_RX + 0.008;
  const t = (y - SPRING_Y) / ARCH_RY;
  return (x / OPEN_RX) ** 2 + t * t <= 1.03;
};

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
    const { blocks, grooves } = masonry();
    const opening = sdf.union(
      sdf.box([OPEN_W, SPRING_Y - FLOOR_Y, 0.4], 0.01).at(0, (FLOOR_Y + SPRING_Y) / 2, 0.35),
      sdf
        .extrude(profile.polygon(Array.from({ length: 24 }, (_, i) => onArch(i * 15, OPEN_RX, ARCH_RY))), 0.4)
        .at(0, 0, 0.35),
    );
    // Dark core behind the joints, set back from every stone face.
    const core = sdf
      .union(
        sdf.box([1.42, TOP_Y, 0.34], 0.01).at(0, TOP_Y / 2, 0.215),
        sdf.box([0.9, BEAM_Y, 0.16], 0.01).at(0, BEAM_Y / 2, 0.082),
        sdf.box([1.56, H - TOP_Y - 0.05, 0.37], 0.01).at(0, (TOP_Y + H) / 2 - 0.01, 0.225),
        sdf.box([1.56, FLOOR_Y - 0.012, 0.36], 0.008).at(0, (FLOOR_Y - 0.012) / 2, 0.23),
      )
      .subtract(opening);
    const stones = sdf
      .union(...blocks)
      .subtract(opening)
      .subtract(grooves);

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
      c = mixRgb(c, CHAR, 0.34 * (1 - glow));
      c = mixRgb(c, rgb('#6e2c16'), 0.32);
      return mixRgb(c, CHAR, soot);
    };

    const stonePaint = (x: number, y: number, z: number): Rgb => {
      if (inOpening(x, y, z)) return interiorPaint(x, y, z);
      let best = 1;
      let id = -1;
      for (let i = 0; i < blocks.length; i++) {
        const d = blocks[i]!.dist(x, y, z);
        if (d < best) {
          best = d;
          id = i;
        }
      }
      // One tone per stone, broad mottling inside it, moss low down.
      const tone = noise.random(id, 3, 91);
      let c =
        tone > 0.55
          ? mixRgb(STONE, STONE_LIGHT, (tone - 0.55) * 1.4)
          : mixRgb(STONE, STONE_DARK, (0.55 - tone) * 0.8);
      const mottle = clamp01(noise.fbm(x * 5, y * 5, z * 5, 3, 12) * 1.4 - 0.25);
      c = mixRgb(c, STONE_DARK, mottle * 0.35);
      c = mixRgb(
        c,
        MOSS,
        clamp01(noise.fbm(x * 3.4 + 7, y * 2.4, z * 3.4, 3, 3) * 1.8 - 0.9) * smoothstep(0.7, 0.05, y) * 0.5,
      );
      c = mixRgb(c, CHAR, smoothstep(0.1, 0, y) * 0.3);
      // Chisel facets: one small tone step per facet and a light arris between facets.
      const cell = noise.worley(x * 11, y * 11, z * 11, 4);
      const facet = (cell.id % 101) / 100 - 0.5;
      c = mixRgb(c, facet > 0 ? STONE_LIGHT : STONE_DARK, Math.abs(facet) * 0.5);
      c = mixRgb(c, STONE_LIGHT, smoothstep(0.1, 0, cell.f2 - cell.f1) * 0.25);
      c = mixRgb(c, STONE_DARK, 0.3);
      c = mixRgb(c, FIRELIGHT, fireGlow(x, y, z) * 0.3);
      // The flush back wall behind the firebox has painted courses.
      if (z < 0.012 && Math.abs(x) < 0.45 && y < BEAM_Y) return mixRgb(c, JOINT, grid(x, y, 0.21, 0.4).joint * 0.9);
      // Anything off the stone surfaces is the bottom of a joint.
      return mixRgb(c, JOINT, smoothstep(0.008, 0.02, best) * 0.92);
    };

    k.body('stone', sdf.union(core, stones).paintFn(stonePaint), {
      color: STONE,
      roughness: 0.92,
      metalness: 0,
      detail: 0.01,
      maxError: 0.006,
      maxTriangles: 5100,
      paintWeight: 3,
      bump: (x, y, z) => {
        if (inOpening(x, y, z)) {
          const wall = z < 0.205;
          const u = wall ? x : Math.abs(x) > 0.3 ? z : x;
          const { joint } = grid(u, y, 0.13, 0.26);
          return -0.004 * joint + 0.0012 * noise.fbm(x * 26, y * 26, z * 26, 3, 3);
        }
        const { f1 } = noise.worley(x * 11, y * 11, z * 11, 4);
        return 0.014 * f1 + 0.0015 * noise.fbm(x * 30, y * 30, z * 30, 3, 5);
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

    // ------------------------------------------------------------------ coals
    // Separate lumps with dark gaps between them, glowing on their lower sides.
    const coalAt: readonly (readonly [number, number, number])[] = [
      [-0.24, 0.3, 0.036],
      [-0.17, 0.37, 0.042],
      [-0.08, 0.31, 0.046],
      [-0.04, 0.4, 0.034],
      [0.06, 0.36, 0.044],
      [0.14, 0.29, 0.042],
      [0.18, 0.38, 0.036],
      [0.26, 0.32, 0.032],
    ];
    const coals = sdf.union(
      sdf.ellipsoid([0.27, 0.022, 0.11]).at(0, 0.112, 0.31),
      ...coalAt.map(([x, z, r], n) => sdf.ellipsoid([r * 1.2, r * 0.8, r]).rotateY(n * 47).at(x, 0.118 + r * 0.5, z)),
    );
    const coalPaint = (x: number, y: number, z: number): Rgb => {
      const n = noise.fbm(x * 24, y * 24, z * 24, 3, 5);
      let c = mixRgb(CHAR, rgb('#141210'), clamp01(-n));
      c = mixRgb(c, RUST, clamp01(0.4 + n) * 0.5);
      return mixRgb(c, rgb('#ff8a24'), clamp01((n - 0.18) * 4) * smoothstep(0.185, 0.13, y));
    };
    k.body('embers', coals.paintFn(coalPaint), {
      color: CHAR,
      roughness: 0.75,
      metalness: 0,
      emissive: GLOW,
      emissiveIntensity: 0.12,
      detail: 0.012,
      maxError: 0.012,
      maxTriangles: 360,
      paintWeight: 3,
    });

    // ------------------------------------------------------------------ charred logs
    // A low crossed stack: the ends rest on the floor and lean together over the coals.
    const log = (a: readonly [number, number, number], b: readonly [number, number, number], r: number): Sdf =>
      sdf.capsule([a[0], a[1], a[2]], [b[0], b[1], b[2]], r);
    const logs = sdf.union(
      log([-0.31, 0.145, 0.39], [0.08, 0.24, 0.29], 0.033),
      log([0.31, 0.145, 0.38], [-0.07, 0.25, 0.27], 0.033),
      log([-0.05, 0.145, 0.43], [0.02, 0.23, 0.28], 0.03),
      log([-0.25, 0.14, 0.23], [0.1, 0.2, 0.3], 0.028),
    );
    const logPaint = (x: number, y: number, z: number): Rgb => {
      const grain = noise.fbm(x * 5 + z * 35, y * 9, z * 5 - x * 30, 3, 3);
      let c = mixRgb(TIMBER_DARK, CHAR, clamp01(0.3 + 0.5 * (0.5 + 0.5 * grain)));
      c = mixRgb(c, rgb('#1c1a18'), clamp01(-grain) * 0.45);
      return mixRgb(c, RUST, clamp01(1 - Math.hypot(x, z - 0.3) / 0.22) * 0.4);
    };
    k.body('logs', logs.paintFn(logPaint), {
      color: TIMBER_DARK,
      roughness: 0.9,
      metalness: 0,
      detail: 0.009,
      maxError: 0.005,
      maxTriangles: 480,
      paintWeight: 3,
      bump: (x, y, z) => 0.002 * noise.fbm(x * 60, y * 16, z * 60, 3, 7),
    });

    // ------------------------------------------------------------------ flame
    // Thin curling tongues with open gaps between them, around a pale core.
    const tongue = (pts: readonly (readonly [number, number, number])[], z: number): Sdf =>
      sdf.chain(
        pts.map(([x, y, r]) => [x, y, z, r] as [number, number, number, number]),
        0.012,
      );
    const flames = sdf.smoothUnion(
      0.01,
      // Tall middle tongue with a side lick.
      tongue([[-0.02, 0.17, 0.05], [-0.058, 0.3, 0.042], [0.0, 0.42, 0.03], [-0.028, 0.52, 0.018], [0.018, 0.624, 0.006]], 0.27),
      tongue([[0.0, 0.39, 0.022], [0.068, 0.46, 0.016], [0.062, 0.54, 0.006]], 0.27),
      // Outer tongues.
      tongue([[-0.09, 0.17, 0.035], [-0.16, 0.25, 0.028], [-0.135, 0.33, 0.017], [-0.18, 0.42, 0.006]], 0.26),
      tongue([[0.07, 0.17, 0.038], [0.14, 0.25, 0.028], [0.11, 0.33, 0.018], [0.155, 0.43, 0.006]], 0.26),
      tongue([[-0.19, 0.16, 0.026], [-0.25, 0.22, 0.016], [-0.24, 0.3, 0.006]], 0.29),
      tongue([[0.19, 0.16, 0.026], [0.24, 0.21, 0.016], [0.225, 0.28, 0.006]], 0.29),
    );
    const flamePaint = (x: number, y: number, z: number): Rgb => {
      const t = clamp01((y - 0.17) / 0.4);
      let c = mixRgb(FLAME_CORE, FLAME_MID, smoothstep(0.15, 0.55, t));
      c = mixRgb(c, FLAME_TIP, smoothstep(0.6, 1, t));
      return mixRgb(c, FLAME_PALE, clamp01(1 - Math.hypot(x * 1.4, y - 0.2) / 0.2) * 0.8);
    };
    k.body('flames', flames.paintFn(flamePaint), {
      color: FLAME_MID,
      roughness: 0.9,
      metalness: 0,
      emissive: '#ff8a10',
      emissiveIntensity: 0.55,
      detail: 0.006,
      maxError: 0.003,
      maxTriangles: 720,
      paintWeight: 3,
    });
    // The pale heart stands just in front of the orange tongues.
    const heart = sdf.smoothUnion(
      0.01,
      tongue([[-0.015, 0.17, 0.052], [-0.045, 0.27, 0.036], [-0.002, 0.36, 0.021], [-0.022, 0.46, 0.005]], 0.308),
      tongue([[0.05, 0.17, 0.032], [0.09, 0.26, 0.019], [0.07, 0.35, 0.004]], 0.3),
      tongue([[-0.08, 0.17, 0.028], [-0.11, 0.24, 0.016], [-0.095, 0.31, 0.004]], 0.3),
    );
    k.body('flame-core', heart.paintFn((x, y) => mixRgb(FLAME_PALE, FLAME_CORE, smoothstep(0.28, 0.45, y))), {
      color: FLAME_PALE,
      roughness: 0.9,
      metalness: 0,
      emissive: '#ffe070',
      emissiveIntensity: 0.8,
      detail: 0.006,
      maxError: 0.003,
      maxTriangles: 320,
      paintWeight: 3,
    });
  },
});
