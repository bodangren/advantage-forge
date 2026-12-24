import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands arch, from mockups/game-set/arch.jpg.
 *
 * Role: dungeon wall module with a round arched opening. It joins the wall modules.
 * Footprint: the same as the Chibi Quest source (assets/arch.ts): 2.2 x 2.4 x 0.569 m, pivot at
 *   the ground centre, opening 1.0 m wide, springing at 1.1 m, crown at 1.6 m. The courses at the
 *   end faces stay at 0.6 m, 0.45 m deep.
 * One idea: five heavy, pale wedge stones and a proud keystone stand out from a darker wall.
 * Shape language: hewn blocks with broken corners and chips, open joints to a dark core.
 * Palette: muted stone grey (wall darker, arch lighter), slate joints, dry olive moss low down.
 * Surface: cut joints, chisel facets, one tone per stone, worn top edges.
 * Rig/animation: none.
 */

const CH = 0.6;
const BL = 0.55;
const JOINT = 0.03;
const WX = 2.2;
const WY = 2.4;
const T = 0.45;
const HW = WX / 2;
const HALF = 0.275;
const SLAB_T = T - 0.04;
const FACE_Z = 0.233;

const OPEN_HALF = 0.5;
const SPRING = 1.1;
const R_OUT = 1.1;
const VOUSSOIRS = 5;
const KEY = Math.floor(VOUSSOIRS / 2);
const HALF_GAP_DEG = (JOINT / 2 / 0.8) * (180 / Math.PI);
const IMPOST_Y = 0.955;

const WALL = rgb('#464b4d');
const WALL_DARK = rgb('#363b3f');
const WALL_LIGHT = rgb('#555957');
const RING = rgb('#686a63');
const RING_DARK = rgb('#575a55');
const RING_LIGHT = rgb('#7e7d70');
const WORN = rgb('#908e7f');
const JOINT_WALL = rgb('#303335');
const JOINT_RING = rgb('#2a2d2f');
const MOSS = rgb('#5a6b45');
const MOSS_DARK = rgb('#3f4d34');
const MOSS_LIGHT = rgb('#7c8654');
const DIRT = rgb('#4a3b2c');
const SHADOW = rgb('#23272b');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

const onArc = (r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [Math.cos(a) * r, SPRING + Math.sin(a) * r];
};

const arcAt = (r: number, a0: number, a1: number, n: number): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => onArc(r, a0 + ((a1 - a0) * i) / n));

const keyholeProfile = (half: number, rHead: number, bot = -0.12) =>
  profile.polygon([
    [-half, bot],
    [half, bot],
    [half, SPRING],
    [rHead, SPRING],
    ...arcAt(rHead, 0, 180, 40).slice(1),
    [-half, SPRING],
  ]);

const annulus = (rIn: number, rOut: number, a0 = 0, a1 = 180, n = 40) =>
  profile.polygon([...arcAt(rIn, a0, a1, n), ...arcAt(rOut, a1, a0, n)]);

interface Block {
  shape: Sdf;
  ring: boolean;
  tone: number;
  top: (x: number, y: number) => number;
}

/** Hewn front and back: tilted facets, broken corners, and angular chips. */
function hew(shape: Sdf, cx: number, cy: number, hw: number, hh: number, zf: number, seed: number): Sdf {
  const rnd = (i: number): number => noise.random(seed, i, 41);
  let out = shape;
  const chips: Sdf[] = [];
  const atEnd = (sx: number): boolean => Math.abs(cx + sx * hw) > HW - 0.01;
  for (const s of [1, -1]) {
    const o = s > 0 ? 0 : 50;
    const turn = rnd(o) * Math.PI;
    for (let i = 0; i < 2; i++) {
      const a = turn + i * Math.PI + (rnd(o + i + 1) - 0.5) * 1.1;
      const n: [number, number, number] = [Math.cos(a) * 0.06, Math.sin(a) * 0.06, s];
      const at = 0.05 + rnd(o + i + 3) * 0.3;
      const px = cx + Math.cos(a) * hw * at;
      const py = cy + Math.sin(a) * hh * at;
      out = out.intersect(sdf.halfSpace(n, (n[0] * px + n[1] * py + zf) / Math.hypot(...n)));
    }
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy], i) => {
      if (atEnd(sx!)) return;
      const n: [number, number, number] = [sx!, sy!, 1.1 * s];
      const corner = (n[0] * (cx + sx! * hw) + n[1] * (cy + sy! * hh) + n[2] * s * zf) / Math.hypot(...n);
      out = out.intersect(sdf.halfSpace(n, corner - (0.012 + rnd(o + i + 5) * 0.035)));
    });
    for (let i = 0; i < 2; i++) {
      const along = (rnd(o + i + 11) - 0.5) * 1.2;
      let side = rnd(o + i + 14) < 0.5 ? -1 : 1;
      const upright = i === 1;
      if (upright && atEnd(side)) side = -side;
      if (upright && atEnd(side)) continue;
      const r = 0.05 + rnd(o + i + 17) * 0.025;
      chips.push(
        sdf
          .box([r * 1.7, r * 1.7, r * 1.7])
          .rotate(35, 25 * side, 45)
          .at(cx + hw * (upright ? side : along), cy + hh * (upright ? along : side), s * (zf + r * 0.95)),
      );
    }
  }
  return chips.length ? out.subtract(sdf.union(...chips)) : out;
}

/** Hewn wall stones at the source joint positions. */
function wallStones(): Block[] {
  const out: Block[] = [];
  let seed = 0;
  const add = (x0: number, x1: number, c: number, tone: number): void => {
    const y0 = c * CH + (c === 0 ? 0 : JOINT / 2);
    const y1 = (c + 1) * CH - (c === WY / CH - 1 ? 0 : JOINT / 2);
    const a = x0 <= -HW + 1e-6 ? x0 : x0 + JOINT / 2;
    const b = x1 >= HW - 1e-6 ? x1 : x1 - JOINT / 2;
    const cx = (a + b) / 2;
    const cy = (y0 + y1) / 2;
    const zf = FACE_Z - noise.random(++seed, 9, 3) * 0.008;
    const box = sdf.box([b - a, y1 - y0, 2 * zf], 0.022).at(cx, cy, 0);
    out.push({
      shape: hew(box, cx, cy, (b - a) / 2, (y1 - y0) / 2, zf, seed),
      ring: false,
      tone,
      top: () => y1,
    });
  };
  for (const side of [-1, 1]) {
    const span = (lo: number, hi: number, c: number, tone: number): void =>
      side < 0 ? add(-hi, -lo, c, tone) : add(lo, hi, c, tone);
    const left = side < 0;
    span(HW - HALF, HW, 0, left ? 0.7 : 0.25);
    span(OPEN_HALF - JOINT / 2, HW - HALF, 0, left ? 0.3 : 0.75);
    span(OPEN_HALF - JOINT / 2, HW, 1, left ? 0.55 : 0.45);
    span(HW - HALF, HW, 2, left ? 0.35 : 0.65);
    span(0, BL, 3, left ? 0.6 : 0.2);
    span(BL, HW, 3, left ? 0.15 : 0.8);
  }
  return out;
}

const wedgeAngles = (i: number): [number, number] => [
  (180 * i) / VOUSSOIRS + HALF_GAP_DEG,
  (180 * (i + 1)) / VOUSSOIRS - HALF_GAP_DEG,
];

/** Five wedge stones; the middle one is the proud keystone. */
function voussoirs(): Block[] {
  return Array.from({ length: VOUSSOIRS }, (_, i) => {
    const [a0, a1] = wedgeAngles(i);
    const key = i === KEY;
    const rOut = key ? R_OUT + 0.05 : R_OUT;
    const zf = key ? 0.278 : i === 0 || i === VOUSSOIRS - 1 ? FACE_Z : 0.252;
    const am = (a0 + a1) / 2;
    const [cx, cy] = onArc((OPEN_HALF + rOut) / 2, am);
    const seed = 101 + i * 7;
    const rnd = (n: number): number => noise.random(seed, n, 77);
    let shape: Sdf = sdf.extrude(annulus(OPEN_HALF + 0.001, rOut, a0, a1, 6), 2 * zf, 0.022);
    for (const s of [1, -1]) {
      for (let f = 0; f < 2; f++) {
        const a = (am * Math.PI) / 180 + (f === 0 ? 0 : Math.PI) + (rnd(f + s + 2) - 0.5) * 0.8;
        const n: [number, number, number] = [Math.cos(a) * 0.065, Math.sin(a) * 0.065, s];
        const px = cx + Math.cos(a) * (0.03 + rnd(f + s + 8) * 0.07);
        const py = cy + Math.sin(a) * (0.03 + rnd(f + s + 8) * 0.07);
        shape = shape.intersect(sdf.halfSpace(n, (n[0] * px + n[1] * py + zf) / Math.hypot(...n)));
      }
    }
    const chips: Sdf[] = [];
    for (const s of [1, -1]) {
      const o = s > 0 ? 20 : 40;
      [
        onArc(rOut, a0 + (a1 - a0) * (0.15 + rnd(o) * 0.3)),
        onArc(rOut, a1),
        onArc(OPEN_HALF + (rOut - OPEN_HALF) * (0.35 + rnd(o + 1) * 0.4), a0),
      ].forEach(([x, y], n) => {
        if (Math.abs(x) > HW - 0.1) return;
        const r = 0.05 + rnd(o + n + 2) * 0.025;
        chips.push(
          sdf
            .box([r * 1.7, r * 1.7, r * 1.7])
            .rotate(35, 25, 45 + n * 20)
            .at(x, y, s * (zf + r * 0.95)),
        );
      });
    }
    return {
      shape: shape.subtract(sdf.union(...chips)),
      ring: true,
      tone: [0.45, 0.2, 0.85, 0.7, 0.3][i]!,
      top: (x: number, y: number) => y + rOut - Math.hypot(x, y - SPRING),
    };
  });
}

export default defineAsset({
  name: 'arch',
  description:
    'Riven Lands dungeon wall module with a round arched opening: hewn grey stones, five pale wedge stones with a proud keystone, impost ledges, a dark opening, and dry moss at the base.',
  detail: 0.012,
  texture: { size: 1024 },
  reference: 'packs/riven-lands/mockups/game-set/arch.jpg',

  build(k) {
    // ---------------------------------------------------------------- stone
    const ring = voussoirs();
    const wall = wallStones();

    const impost = [-1, 1].map((side, i): Block => {
      const x = side * 0.76;
      const cy = (IMPOST_Y + 0.015 + SPRING) / 2;
      const hh = (SPRING - IMPOST_Y - 0.015) / 2;
      const box = sdf.box([0.52, hh * 2, 0.532], 0.012).at(x, cy, 0);
      return {
        shape: hew(box, x, cy, 0.26, hh, 0.266, 301 + i),
        ring: true,
        tone: side < 0 ? 0.55 : 0.4,
        top: () => SPRING,
      };
    });

    const groove = sdf
      .extrude(annulus(R_OUT - 0.002, R_OUT + 0.032), 0.8)
      .intersect(sdf.box([2.06, 3, 1]).at(0, 1.5, 0));
    const [k0, k1] = wedgeAngles(KEY);
    const keySlot = sdf.extrude(annulus(OPEN_HALF, R_OUT + 0.08, k0 - 2, k1 + 2, 8), 0.8);
    const under = sdf.union(
      ...[-1, 1].map((side) => sdf.box([0.56, JOINT, 0.2], 0.004).at(side * 0.75, IMPOST_Y, 0.29)),
      ...[-1, 1].map((side) => sdf.box([0.56, JOINT, 0.2], 0.004).at(side * 0.75, IMPOST_Y, -0.29)),
    );
    const cutter = sdf.extrude(keyholeProfile(OPEN_HALF, R_OUT), T + 0.3);
    const field = sdf
      .union(...wall.map((b) => b.shape))
      .subtract(cutter, groove, keySlot, under);
    const bed = sdf
      .box([WX, WY, SLAB_T], 0.02)
      .at(0, WY / 2, 0)
      .subtract(cutter, under)
      .union(sdf.extrude(annulus(OPEN_HALF + 0.006, R_OUT), SLAB_T, 0.015));
    const stone = sdf.union(bed, field, ...ring.map((b) => b.shape), ...impost.map((b) => b.shape));

    const blocks = [...wall, ...ring, ...impost];
    const flat = [...wall, ...impost];
    const stonePaint = (x: number, y: number, z: number): Rgb => {
      // The radius from the arch centre splits the arch ring from the wall field.
      const r = y > SPRING ? Math.hypot(x, y - SPRING) : 0;
      const deg = (Math.atan2(y - SPRING, x) * 180) / Math.PI;
      const rimR = deg > k0 - 2 && deg < k1 + 2 ? R_OUT + 0.05 : R_OUT;
      // The end faces are wall, so they match the next module.
      const inRing = y > SPRING && r < rimR + 0.004 && Math.abs(x) < 1.08;
      const inGroove = y > SPRING && !inRing && r < rimR + 0.03 && Math.abs(x) < 1.035;
      let best = 1;
      let block = blocks[0]!;
      for (const b of inRing ? ring : flat) {
        const d = b.shape.dist(x, y, z);
        if (d < best) {
          best = d;
          block = b;
        }
      }
      const [base, dark, light] = block.ring ? [RING, RING_DARK, RING_LIGHT] : [WALL, WALL_DARK, WALL_LIGHT];
      const tone = block.tone;
      let c = tone > 0.5 ? mixRgb(base, light, (tone - 0.5) * 2) : mixRgb(base, dark, (0.5 - tone) * 2);
      const mottle = clamp01(noise.fbm(x * 4, y * 4, z * 4, 3, 12) * 1.4 - 0.2);
      c = mixRgb(c, dark, mottle * 0.4);
      const cell = noise.worley(x * 8, y * 8, z * 8, 4);
      const facet = (cell.id % 101) / 100 - 0.5;
      c = mixRgb(c, facet > 0 ? light : dark, Math.abs(facet) * 0.22);
      // Short flat strata, broken up so no line crosses a whole stone.
      const strata = noise.fbm(x * 3.5, y * 24, z * 3.5, 2, 21);
      c = mixRgb(c, WALL_DARK, smoothstep(0.18, 0.42, strata) * 0.45);
      const pit = noise.fbm(x * 28, y * 28, z * 28, 2, 8);
      c = mixRgb(c, WALL_DARK, clamp01(pit * 2.4 - 0.7) * 0.5);
      // Worn upper edge of each stone.
      c = mixRgb(c, WORN, smoothstep(0.045, 0.008, block.top(x, y) - y) * (block.ring ? 0.55 : 0.3));
      const damp = clamp01(noise.fbm(x * 3.4 + 7, y * 2.4, z * 3.4, 3, 3) * 1.8 - 0.55);
      c = mixRgb(c, MOSS, damp * smoothstep(0.55, 0.05, y) * 0.75);
      c = mixRgb(c, DIRT, smoothstep(0.18, 0, y) * 0.45);
      // The reveal of the opening falls into shadow.
      if (y <= SPRING ? Math.abs(x) < OPEN_HALF + 0.012 : Math.hypot(x, y - SPRING) < OPEN_HALF + 0.012) {
        c = mixRgb(c, SHADOW, 0.4);
      }
      // Anything off the stone surfaces is the bottom of a joint.
      if (inGroove) return mixRgb(c, JOINT_RING, 0.9);
      return mixRgb(c, inRing ? JOINT_RING : JOINT_WALL, smoothstep(0.005, 0.018, best) * 0.92);
    };
    k.body('stone', stone.paintFn(stonePaint), {
      color: WALL,
      roughness: 0.92,
      metalness: 0,
      detail: 0.012,
      maxError: 0.012,
      maxTriangles: 2150,
      paintWeight: 1,
      bump: (x, y, z) => {
        const { f1 } = noise.worley(x * 8, y * 8, z * 8, 4);
        return 0.011 * f1 + 0.0018 * noise.fbm(x * 30, y * 30, z * 30, 3, 5);
      },
    });

    // ---------------------------------------------------------------- opening shadow
    const back = sdf
      .extrude(keyholeProfile(OPEN_HALF - 0.004, OPEN_HALF - 0.004, 0.004), 0.08)
      .at(0, 0, -0.14);
    k.body('opening-shadow', back, {
      color: SHADOW,
      roughness: 0.95,
      metalness: 0,
      detail: 0.03,
      maxTriangles: 130,
    });

    // ---------------------------------------------------------------- moss (base only)
    const clumps: Sdf[] = [];
    const tuft = (x: number, y: number, z: number, s: number): Sdf =>
      sdf
        .ellipsoid([0.064 * s, 0.034 * s, 0.052 * s])
        .at(x - 0.02 * s, y - 0.006, z)
        .smoothUnion(0.012, sdf.ellipsoid([0.04 * s, 0.028 * s, 0.045 * s]).at(x + 0.035 * s, y - 0.01, z))
        .intersect(sdf.halfSpace([0, -1, 0], 0));
    let seed = 0;
    const rnd = (): number => noise.random(seed++, 11, 5);
    for (let i = 0; i < 6; i++) {
      const s = 0.7 + 0.6 * rnd();
      const x = -0.95 + 0.38 * i + 0.12 * (rnd() - 0.5);
      clumps.push(tuft(x, 0.03 * s, T / 2 - 0.002, s));
      clumps.push(tuft(x + 0.06, 0.024 * s, T / 2 - 0.012, s * 0.7));
    }
    for (let i = 0; i < 5; i++) {
      const s = 0.7 + 0.6 * rnd();
      const x = -0.92 + 0.46 * i + 0.12 * (rnd() - 0.5);
      clumps.push(tuft(x, 0.03 * s, -(T / 2 - 0.002), s));
    }
    clumps.push(tuft(-1.0, 0.03, 0.2, 1.1));
    clumps.push(tuft(1.02, 0.028, -0.14, 1.0));
    k.body(
      'moss',
      sdf.union(...clumps).paintFn((x, y, z) => {
        const v = 0.5 + 0.5 * noise.fbm(x * 30, y * 30, z * 30, 2);
        return mixRgb(mixRgb(MOSS_DARK, MOSS, v), MOSS_LIGHT, smoothstep(0.025, 0.055, y) * v * 0.6);
      }),
      { color: MOSS, roughness: 0.95, metalness: 0, detail: 0.012, maxTriangles: 440 },
    );
  },
});
