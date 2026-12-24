import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands door, from mockups/game-set/door.jpg.
 *
 * Role: dungeon doorway module. It joins the wall modules.
 * Footprint: the same as the Chibi Quest source (assets/door.ts): 2.1 x 2.277 x 0.335 m, pivot at
 *   the ground centre, opening 1.0 m wide, springing at 1.2 m, door leaf 0.976 m, hinge axis at
 *   x = -0.462, z = 0.05.
 * One idea: a warm framed plank door with black strap hinges inside heavy hewn grey stones.
 * Shape language: hewn blocks with broken corners and chips, cut plank joints, spear-end straps.
 * Palette: muted stone grey, slate joints, worn brown wood, dark iron, dry olive moss low down.
 * Rig/animation: none (static architecture).
 */

const COURSE = 0.6;
const BLOCK_L = 0.55;
const GAP = 0.018;
const OPEN_HALF = 0.5;
const SPRING = COURSE * 2;
const R_IN = OPEN_HALF;
const R_OUT = R_IN + BLOCK_L;
const WALL_D = 0.26;
const FACE_Z = WALL_D / 2;
const BACK_FRONT = FACE_Z - 0.034;
const D2R = Math.PI / 180;

const DOOR_HALF = OPEN_HALF - 0.012;
const DOOR_FRONT = 0.03;
const DOOR_BACK = -0.04;
const FIELD_FRONT = 0.018;
const FIELD_BACK = -0.028;
const RIM = 0.072;
const RAIL = 0.08;
const PLANK = 0.14;
const HINGE_Y = [0.34, 0.98];

const STONE = rgb('#5b5f5b');
const STONE_DARK = rgb('#41464a');
const STONE_LIGHT = rgb('#6f716a');
const RING = rgb('#686a63');
const RING_DARK = rgb('#50544f');
const RING_LIGHT = rgb('#7c7c70');
const WORN = rgb('#989584');
const JOINT = rgb('#2a2d2f');
const MOSS = rgb('#5a6b45');
const MOSS_DARK = rgb('#3f4d34');
const MOSS_LIGHT = rgb('#7c8654');
const DIRT = rgb('#4a3b2c');
const WOOD = rgb('#8b5c38');
const WOOD_DARK = rgb('#6a4329');
const WOOD_LIGHT = rgb('#a47248');
const WOOD_WORN = rgb('#bd9164');
const FRAME = rgb('#46291a');
const FRAME_LIGHT = rgb('#613b25');
const WOOD_DEEP = rgb('#2a190e');
const IRON = rgb('#2c2e31');
const IRON_DARK = rgb('#1b1d20');
const IRON_WORN = rgb('#62625e');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/** The second smallest face distance is the distance to the nearest edge of a block. */
const edgeOf = (a: number, b: number, c: number): number =>
  Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));

interface Block {
  shape: Sdf;
  colors: [Rgb, Rgb, Rgb];
  tone: number;
  edge: (x: number, y: number, z: number) => number;
}

const onArc = (r: number, deg: number): [number, number] => [
  Math.cos(deg * D2R) * r,
  SPRING + Math.sin(deg * D2R) * r,
];

const chipAt = (x: number, y: number, z: number, r: number, spin: number): Sdf =>
  sdf.box([r * 1.7, r * 1.7, r * 1.7]).rotate(35, 25, spin).at(x, y, z);

/** Hewn faces: one or two tilted facets on the front and on the back. */
function facets(shape: Sdf, cx: number, cy: number, zFront: number, zBack: number, seed: number): Sdf {
  const rnd = (i: number): number => noise.random(seed, i, 41);
  let out = shape;
  for (const s of [1, -1]) {
    const o = s > 0 ? 0 : 50;
    const zf = s > 0 ? zFront : -zBack;
    const turn = rnd(o) * Math.PI * 2;
    for (let i = 0; i < 2; i++) {
      const a = turn + i * Math.PI + (rnd(o + i + 1) - 0.5) * 1.1;
      const n: [number, number, number] = [Math.cos(a) * 0.075, Math.sin(a) * 0.075, s];
      const at = 0.02 + rnd(o + i + 3) * 0.1;
      const px = cx + Math.cos(a) * at;
      const py = cy + Math.sin(a) * at;
      out = out.intersect(sdf.halfSpace(n, (n[0] * px + n[1] * py + zf) / Math.hypot(...n)));
    }
  }
  return out;
}

/** The two courses of each jamb. The bottom 5 cm repeats the source block exactly. */
function jambStones(): Block[] {
  const out: Block[] = [];
  [-1, 1].forEach((side, s) => {
    for (let c = 0; c < 2; c++) {
      // The stone covers the end face out to the source width.
      const inner = OPEN_HALF + GAP / 2;
      const hw = (R_OUT - 0.001 - inner) / 2;
      const cx = side * (inner + hw);
      const cy = COURSE * (c + 0.5);
      const hh = (COURSE - GAP) / 2;
      const seed = 11 + s * 17 + c * 5;
      const rnd = (i: number): number => noise.random(seed, i, 7);
      let shape: Sdf;
      if (c === 0) {
        // The footing keeps the source block at the floor. Its faces lean back only higher up.
        shape = sdf.box([hw * 2, hh * 2, WALL_D], 0.04).at(cx, cy, 0);
        for (const zs of [1, -1]) {
          const n: [number, number, number] = [0, 0.085, zs];
          shape = shape.intersect(sdf.halfSpace(n, (0.085 * 0.33 + FACE_Z) / Math.hypot(...n)));
        }
      } else {
        shape = facets(sdf.box([hw * 2, hh * 2, WALL_D], 0.03).at(cx, cy, 0), cx, cy, FACE_Z, -FACE_Z, seed);
      }
      // Broken corners toward the opening, and chips on the front and back edges.
      const chips: Sdf[] = [];
      for (const zs of [1, -1]) {
        const o = zs > 0 ? 0 : 30;
        chips.push(
          chipAt(
            cx - side * (hw + 0.022),
            cy + hh * (c === 0 ? rnd(o) * 0.6 : (rnd(o) - 0.5) * 1.3),
            zs * (FACE_Z + 0.022),
            0.052 + rnd(o + 1) * 0.02,
            45,
          ),
          chipAt(
            cx + hw * (rnd(o + 2) - 0.5),
            cy + (c === 0 || rnd(o + 3) >= 0.5 ? 1 : -1) * (hh + 0.012),
            zs * (FACE_Z + 0.03),
            0.05 + rnd(o + 4) * 0.02,
            20,
          ),
          chipAt(cx - side * hw, cy + (c === 0 ? hh : -hh), zs * FACE_Z, 0.04, 60),
        );
      }
      shape = shape.subtract(sdf.union(...chips));
      out.push({
        shape,
        colors: [STONE, STONE_DARK, STONE_LIGHT],
        tone: [0.62, 0.38, 0.45, 0.7][s * 2 + c]!,
        edge: (x, y, z) => edgeOf(hw - Math.abs(x - cx), hh - Math.abs(y - cy), FACE_Z - Math.abs(z)),
      });
    }
  });
  return out;
}

const wedge = (ri: number, ro: number, a0: number, a1: number, n = 10) => {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * D2R;
    pts.push([ro * Math.cos(a), ro * Math.sin(a)]);
  }
  for (let i = n; i >= 0; i--) {
    const a = (a0 + ((a1 - a0) * i) / n) * D2R;
    pts.push([ri * Math.cos(a), ri * Math.sin(a)]);
  }
  return profile.polygon(pts);
};

/** Five wedge stones at the source angles. The middle one is the proud keystone. */
function voussoirs(): Block[] {
  const count = 5;
  const span = 180 / count;
  return Array.from({ length: count }, (_, i) => {
    const key = i === 2;
    const a0 = i * span + 1;
    const a1 = (i + 1) * span - 1;
    const am = (a0 + a1) / 2;
    const ro = key ? R_OUT + 0.03 : R_OUT;
    const zFront = key ? 0.18 : FACE_Z;
    const zBack = -FACE_Z;
    const seed = 101 + i * 7;
    const rnd = (n: number): number => noise.random(seed, n, 77);
    const [cx, cy] = onArc((R_IN + ro) / 2, am);
    let shape: Sdf = sdf
      .extrude(wedge(R_IN, ro, a0, a1), zFront - zBack, 0.028)
      .at(0, SPRING, (zFront + zBack) / 2);
    shape = facets(shape, cx, cy, zFront, zBack, seed);
    // Clipped outer corners give a rough stone outline.
    for (const [a, turn] of [
      [a0, -1],
      [a1, 1],
    ] as const) {
      const dir = (a + turn * -2) * D2R;
      const diag = dir + turn * 40 * D2R;
      const n: [number, number, number] = [Math.cos(diag), Math.sin(diag), 0];
      const [x, y] = onArc(ro, a);
      shape = shape.intersect(sdf.halfSpace(n, n[0] * x + n[1] * y - (0.024 + rnd(turn + 4) * 0.022)));
    }
    const chips: Sdf[] = [];
    for (const s of [1, -1]) {
      const o = s > 0 ? 20 : 40;
      const zf = s > 0 ? zFront : zBack;
      const [ox, oy] = onArc(ro + 0.016, a0 + (a1 - a0) * (key ? 0.15 : 0.25 + rnd(o) * 0.5));
      const [ix, iy] = onArc(R_IN + (ro - R_IN) * (0.3 + rnd(o + 1) * 0.4), rnd(o + 2) < 0.5 ? a0 : a1);
      if (Math.abs(ox) < 0.9) chips.push(chipAt(ox, oy, zf + s * 0.026, 0.05 + rnd(o + 3) * 0.02, 45));
      chips.push(chipAt(ix, iy, zf + s * 0.03, 0.048 + rnd(o + 4) * 0.018, 25));
    }
    shape = shape.subtract(sdf.union(...chips));
    if (key) {
      // A squared boss on the keystone reaches the source depth of 0.205.
      shape = shape.union(sdf.box([0.11, 0.12, 0.07], 0.018).at(0, SPRING + 0.83, 0.17));
    }
    return {
      shape,
      colors: [RING, RING_DARK, RING_LIGHT],
      tone: [0.38, 0.62, 0.52, 0.45, 0.58][i]!,
      edge: (x: number, y: number, z: number) => {
        if (key && z > 0.183) {
          return edgeOf(0.055 - Math.abs(x), 0.06 - Math.abs(y - SPRING - 0.83), 0.205 - z);
        }
        const r = Math.hypot(x, y - SPRING);
        const deg = Math.atan2(y - SPRING, x) / D2R;
        return edgeOf(
          Math.min(r - R_IN, ro - r),
          Math.min(deg - a0, a1 - deg) * D2R * r,
          Math.min(zFront - z, z - zBack),
        );
      },
    };
  });
}

/** An arched U shape that stands on the ground: jambs out to `side`, a ring out to `crown`. */
const uOutline = (inner: number, side: number, crown: number, n = 32) => {
  const pts: [number, number][] = [
    [inner, 0],
    [side, 0],
  ];
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n;
    pts.push([Math.cos(a) * (i === 0 || i === n ? side : crown), SPRING + Math.sin(a) * crown]);
  }
  pts.push([-side, 0], [-inner, 0]);
  for (let i = n; i >= 0; i--) {
    const a = (Math.PI * i) / n;
    pts.push([Math.cos(a) * inner, SPRING + Math.sin(a) * inner]);
  }
  return profile.polygon(pts);
};

const archOutline = (half: number, bottom: number, spring: number, n = 28) => {
  const pts: [number, number][] = [
    [-half, bottom],
    [half, bottom],
  ];
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n;
    pts.push([half * Math.cos(a), spring + half * Math.sin(a)]);
  }
  return profile.polygon(pts);
};

/** Distance from the outline of the door leaf, positive inside. */
const inLeaf = (x: number, y: number): number =>
  y <= SPRING ? DOOR_HALF - Math.abs(x) : DOOR_HALF - Math.hypot(x, y - SPRING);

export default defineAsset({
  name: 'door',
  description:
    'Riven Lands dungeon door: a framed brown plank leaf with black strap hinges and an iron ring, in hewn grey jamb stones and five wedge stones with a proud keystone, dry moss at the base.',
  detail: 0.012,
  texture: { size: 1024 },
  reference: 'packs/riven-lands/mockups/game-set/door.jpg',

  build(k) {
    // ---------------------------------------------------------------- stone
    const blocks = [...jambStones(), ...voussoirs()];
    const stone = sdf.union(...blocks.map((b) => b.shape));

    const stonePaint = (x: number, y: number, z: number): Rgb => {
      let best = Infinity;
      let block = blocks[0]!;
      for (const b of blocks) {
        const d = b.shape.dist(x, y, z);
        if (d < best) {
          best = d;
          block = b;
        }
      }
      const [base, dark, light] = block.colors;
      const tone = block.tone;
      let c = tone > 0.5 ? mixRgb(base, light, (tone - 0.5) * 2) : mixRgb(base, dark, (0.5 - tone) * 2);
      const mottle = clamp01(noise.fbm(x * 4, y * 4, z * 4, 3, 12) * 1.4 - 0.2);
      c = mixRgb(c, dark, mottle * 0.18);
      const broad = noise.fbm(x * 7, y * 7, z * 7, 2, 4);
      c = mixRgb(c, broad > 0 ? light : dark, Math.abs(broad) * 0.12);
      // Worn edges, broken along their length.
      const wear = 0.65 + 0.35 * noise.fbm(x * 13, y * 13, z * 13, 2, 5);
      c = mixRgb(c, WORN, clamp01((0.045 - block.edge(x, y, z)) / 0.045) * wear * 0.6);
      const damp = clamp01(noise.fbm(x * 3.4 + 7, y * 2.4, z * 3.4, 3, 3) * 1.8 - 0.45);
      c = mixRgb(c, MOSS, damp * smoothstep(0.5, 0.05, y) * 0.8);
      c = mixRgb(c, DIRT, smoothstep(0.18, 0, y) * 0.45);
      // The reveal of the opening falls into shadow.
      const r = y > SPRING ? Math.hypot(x, y - SPRING) : Math.abs(x);
      return mixRgb(c, JOINT, smoothstep(OPEN_HALF + 0.034, OPEN_HALF + 0.006, r) * 0.35);
    };
    k.body('stone', stone.paintFn(stonePaint), {
      color: STONE,
      roughness: 0.92,
      metalness: 0,
      detail: 0.015,
      maxError: 0.003,
      maxTriangles: 2550,
      bump: (x, y, z) => {
        const { f1 } = noise.worley(x * 7, y * 7, z * 7, 4);
        return 0.01 * f1 + 0.0018 * noise.fbm(x * 30, y * 30, z * 30, 3, 5);
      },
    });

    // ---------------------------------------------------------------- recessed joints and reveal shadow
    // One closed outline for each solid, so the mesh has no inner seams.
    const backing = sdf
      .extrude(uOutline(R_IN, R_OUT - 0.012, R_OUT - 0.024), BACK_FRONT + 0.09)
      .at(0, 0, (BACK_FRONT - 0.09) / 2);
    k.body('joints', backing, {
      color: JOINT,
      roughness: 0.95,
      metalness: 0,
      detail: 0.016,
      maxError: 0.006,
      maxTriangles: 300,
    });
    // A dark stop inside the leaf depth closes the see-through gap between the leaf and the jamb.
    k.body('stop', sdf.extrude(uOutline(DOOR_HALF - 0.022, OPEN_HALF + 0.012, OPEN_HALF + 0.012), 0.032).at(0, 0, -0.012), {
      color: JOINT,
      roughness: 0.95,
      metalness: 0,
      detail: 0.012,
      maxError: 0.005,
      maxTriangles: 240,
      textureDensity: 0.4,
    });

    // ---------------------------------------------------------------- framed plank leaf
    const depth = DOOR_FRONT - DOOR_BACK;
    const leaf = sdf
      .extrude(archOutline(DOOR_HALF, 0, SPRING), depth, 0.006)
      .at(0, 0, (DOOR_FRONT + DOOR_BACK) / 2);
    const inner = archOutline(DOOR_HALF - RIM, RAIL, SPRING);
    const recess = sdf.union(
      sdf.extrude(inner, 0.1).at(0, 0, FIELD_FRONT + 0.05),
      sdf.extrude(inner, 0.1).at(0, 0, FIELD_BACK - 0.05),
    );
    const groove = (x: number, z: number): Sdf => sdf.box([0.017, 2.2, 0.017]).rotateY(45).at(x, 1, z);
    const joints = [-2, -1, 0, 1, 2]
      .flatMap((i) => [groove(i * PLANK, FIELD_FRONT), groove(i * PLANK, FIELD_BACK)]);
    const splits = [
      sdf.cone([-0.075, RAIL, FIELD_FRONT], [-0.064, 0.25, FIELD_FRONT], 0.012, 0.002),
      sdf.cone([0.205, RAIL, FIELD_FRONT], [0.214, 0.19, FIELD_FRONT], 0.012, 0.002),
      sdf.cone([0.09, 1.58, FIELD_FRONT], [0.08, 1.37, FIELD_FRONT], 0.012, 0.002),
    ];
    const planks = sdf.union(...joints, ...splits).intersect(sdf.extrude(inner, 0.2));
    // Joints in the curved frame at the spring line and at the crown.
    const frameCuts = sdf.union(
      ...[DOOR_FRONT, DOOR_BACK].flatMap((z) => [
        ...[-1, 1].map((s) =>
          sdf.box([0.09, 0.015, 0.015]).rotateX(45).at(s * (DOOR_HALF - RIM / 2 + 0.008), SPRING, z),
        ),
        sdf.box([0.015, 0.09, 0.015]).rotateY(45).at(0, SPRING + DOOR_HALF - RIM / 2 + 0.008, z),
      ]),
    );
    const ledges = sdf.union(
      ...HINGE_Y.map((y) =>
        sdf
          .box([(DOOR_HALF - RIM) * 2 + 0.01, 0.1, FIELD_BACK - DOOR_BACK + 0.008], 0.004)
          .at(0, y, (FIELD_BACK + DOOR_BACK) / 2 + 0.004),
      ),
    );
    const door = leaf.subtract(recess, planks, frameCuts).union(ledges);

    const doorPaint = (x: number, y: number, z: number): Rgb => {
      const rim = inLeaf(x, y);
      const grain = noise.fbm(x * 60, y * 3.5, z * 20, 2, 3);
      const front = z > -0.005;
      const inField = rim > RIM - 0.002 && y > RAIL + 0.002;
      let c: Rgb;
      if (inField) {
        const idx = Math.floor(x / PLANK + 4);
        const tint = noise.random(idx, 3, 9);
        c = tint > 0.5 ? mixRgb(WOOD, WOOD_LIGHT, (tint - 0.5) * 1.6) : mixRgb(WOOD, WOOD_DARK, (0.5 - tint) * 1.4);
        c = mixRgb(c, WOOD_DARK, smoothstep(0.08, 0.34, grain) * 0.65);
        c = mixRgb(c, WOOD_LIGHT, smoothstep(0.12, 0.4, -grain) * 0.45);
        const toJoint = Math.abs(x - PLANK * Math.round(x / PLANK));
        c = mixRgb(c, WOOD_WORN, smoothstep(0.03, 0.013, toJoint) * 0.3);
        const ledge = !front && z < FIELD_BACK - 0.004;
        const deep = front ? z < FIELD_FRONT - 0.002 : !ledge && z > FIELD_BACK + 0.002;
        if (deep) c = mixRgb(c, WOOD_DEEP, 0.85);
        if (ledge) c = mixRgb(c, FRAME, 0.55);
        // Shade below the frame head.
        c = mixRgb(c, WOOD_DEEP, smoothstep(0.075, 0, rim - RIM) * 0.35);
      } else {
        c = mixRgb(FRAME, FRAME_LIGHT, smoothstep(0.05, 0.35, -grain) * 0.6);
        const step = Math.abs(rim - RIM);
        const lip = y > RAIL ? Math.min(rim, step) : Math.min(RAIL - y, rim);
        c = mixRgb(c, WOOD_WORN, smoothstep(0.014, 0.005, lip) * 0.3);
      }
      c = mixRgb(c, DIRT, smoothstep(0.2, 0, y) * 0.45);
      return c;
    };
    k.body('door', door.paintFn(doorPaint), {
      color: WOOD,
      roughness: 0.82,
      metalness: 0,
      detail: 0.007,
      textureDensity: 1.4,
      maxError: 0.004,
      maxTriangles: 1300,
      paintWeight: 1,
      bump: (x, y, z) => 0.0016 * noise.fbm(x * 55, y * 4, z * 20, 2, 3),
    });

    // ---------------------------------------------------------------- strap hinges and nails
    const strap = profile.polygon([
      [-0.47, -0.046],
      [-0.4, -0.04],
      [0.03, -0.028],
      [0.06, -0.045],
      [0.132, 0],
      [0.06, 0.045],
      [0.03, 0.028],
      [-0.4, 0.04],
      [-0.47, 0.046],
    ]);
    const iron: Sdf[] = [];
    for (const y of HINGE_Y) {
      iron.push(sdf.extrude(strap, 0.052, 0.008).at(0, y, 0.04));
      iron.push(sdf.cylinder(0.026, 0.14, 0.008).at(-0.462, y, 0.05));
      iron.push(sdf.sphere(0.018).at(-0.462, y + 0.074, 0.05));
      for (const x of [-0.37, -0.22, -0.07]) iron.push(sdf.sphere(0.019).at(x, y, 0.062));
      for (const x of [-0.3, 0.3]) iron.push(sdf.sphere(0.018).at(x, y, DOOR_BACK - 0.001));
    }
    for (const a of [56, 124]) {
      const [x, y] = onArc(DOOR_HALF - RIM / 2, a);
      iron.push(sdf.sphere(0.022).at(x, y, DOOR_FRONT - 0.002));
    }
    for (const x of [-1, 1]) {
      iron.push(sdf.sphere(0.022).at(x * (DOOR_HALF - RIM / 2), 0.66, DOOR_FRONT - 0.002));
    }
    const ironPaint = (x: number, y: number, z: number): Rgb => {
      let c = mixRgb(IRON, IRON_DARK, clamp01(noise.fbm(x * 18, y * 18, z * 18, 2, 4) * 1.6));
      // Worn rims on the straps.
      for (const h of HINGE_Y) {
        const d = Math.abs(y - h);
        if (z > 0.055 && x > -0.43 && x < 0.1 && d < 0.05) c = mixRgb(c, IRON_WORN, smoothstep(0.018, 0.034, d) * 0.6);
      }
      return c;
    };
    k.body('hinges', sdf.union(...iron).paintFn(ironPaint), {
      color: IRON,
      roughness: 0.55,
      metalness: 0.7,
      detail: 0.007,
      maxError: 0.004,
      maxTriangles: 960,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 40, y * 40, z * 40, 2),
    });

    // ---------------------------------------------------------------- iron ring handle
    const RX = 0.29;
    const RY = 0.72;
    const plate = sdf.box([0.082, 0.17, 0.044], 0.012).at(RX, RY, 0.035);
    const nails = sdf.union(
      sdf.sphere(0.015).at(RX, RY + 0.055, 0.058),
      sdf.sphere(0.015).at(RX, RY + 0.012, 0.058),
    );
    const loop = sdf.torus(0.036, 0.012).rotateX(90).at(RX, RY - 0.045, 0.072);
    const ring = sdf.torus(0.062, 0.016).rotateX(90).at(RX, RY - 0.115, 0.062);
    k.body(
      'ring',
      sdf.union(plate, nails, loop, ring).paintFn((x, y) => {
        const d = Math.hypot(x - RX, y - (RY - 0.115));
        const c = d > 0.04 && d < 0.085 && y < RY - 0.085 ? IRON_WORN : IRON;
        return mixRgb(c, IRON_DARK, 0.3);
      }),
      { color: IRON, roughness: 0.45, metalness: 0.8, detail: 0.007, maxError: 0.003, maxTriangles: 420 },
    );

    // ---------------------------------------------------------------- moss tufts at the base
    const tufts: Sdf[] = [];
    const tuftAt = (x: number, z: number, s: number): Sdf =>
      sdf
        .ellipsoid([0.06 * s, 0.032 * s, 0.05 * s])
        .at(x, 0.037 * s, z)
        .smoothUnion(0.01, sdf.ellipsoid([0.032 * s, 0.028 * s, 0.038 * s]).at(x + 0.02 * s, 0.057 * s, z - 0.008));
    for (let i = 0; i < 5; i++) {
      const n = i + 1;
      tufts.push(tuftAt(0.58 + 0.4 * noise.random(n, 1), 0.11, 0.85 + 0.5 * noise.random(n, 2)));
      tufts.push(tuftAt(-0.58 - 0.4 * noise.random(n, 3), 0.11, 0.85 + 0.5 * noise.random(n, 4)));
    }
    k.body(
      'moss',
      sdf.union(...tufts).paintFn((x, y, z) => {
        const v = 0.5 + 0.5 * noise.fbm(x * 30, y * 30, z * 30, 2);
        return mixRgb(mixRgb(MOSS_DARK, MOSS, v), MOSS_LIGHT, smoothstep(0.045, 0.085, y) * v * 0.4);
      }),
      { color: MOSS, roughness: 0.95, metalness: 0, detail: 0.01, maxTriangles: 360 },
    );
  },
});
