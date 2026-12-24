import { defineAsset, motion, noise, profile, rgb, sdf, Sdf, THREE } from '../../../../src/index.js';

import type { AssetContext, AssetDefinition, BonePose, Pose } from '../../../../src/index.js';
import type { VariantPresets, VariantSlots } from '../../../../src/variants.js';
import { folds } from './humanoid-kind.js';

/**
 * The Riven Lands goblin kind (Route B, `PORTING.md`). A copy of the Chibi Quest goblin kind in
 * `assets/parts/goblin-kind.ts`. The Chibi Quest file stays unchanged. This copy keeps the bone
 * names, the clip names, the slot names, and the preset names. It owns one joint table,
 * `RIVEN_GOBLIN.joints`, and the skeleton reads its joints from that table.
 *
 * The shapes are built in world meters on the adult turnaround: a crouch with bent knees, a hunched
 * back, a low forward head, long arms, and wrapped boots. The clips keep their own unit,
 * `RIVEN_GOBLIN.scale` world meters. The goblin stands about 1.55 m to the ear tips.
 *
 * The goblin kind of Chibi Quest holds the goblin warrior of `assets/goblin-warrior.ts` (catalog
 * `enemies/humanoid/goblin-warrior`) and its kinds (the gremlin). One head, ears, face, arms, rig,
 * and clip set; each kind sets the palette and the slots, may scale the ears and drop the nicks
 * and the crest, and may replace the outfit and the dagger and add bodies (hair). The design notes
 * of the body, the rig, and the clips are in `assets/goblin-warrior.ts`.
 */

const GOBLIN_COLORS = {
  skin: '#716e4e',
  skinDark: '#36351f',
  earInner: '#6e4a3a',
  blush: '#66503a',
  eyeWhite: '#685232',
  iris: '#5e2812',
  irisLow: '#7a4a24',
  pupil: '#1a1416',
  lid: '#1b1410',
  brow: '#2a2422',
  mouth: '#4c4029',
  tooth: '#d8ccb0',
  tunic: '#4a3b2e',
  tunicDark: '#27231f',
  scarf: '#3e3a34',
  scarfDark: '#2c2925',
  leather: '#4e3422',
  leatherDark: '#4a321e',
  pouch: '#5c4128',
  brass: '#8a622e',
  steel: '#7a5c3c',
  steelLight: '#97774c',
  wrap: '#4a3526',
  wrapDark: '#221710',
  pants: '#302c28',
  boot: '#392619',
  cuff: '#4f3824',
  sole: '#1f150e',
  blade: '#d9d6d0',
  bladeDark: '#9d9a98',
  wood: '#8a5a36',
};

type V3 = readonly [number, number, number];

const pair = (s: sdf.Shape) => s.mirror('x');
const hard = (s: sdf.Shape) => s.mirror('x', 0);
const mx = (p: V3): V3 => [-p[0], p[1], p[2]];
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const sat = (v: number) => Math.min(1, Math.max(0, v));
const bell = (v: number, at: number, width: number) => Math.exp(-(((v - at) / width) ** 2));
type V4 = [number, number, number, number];
/** A torn edge round the body: the y offset at angle `a`, with long rips and short frayed teeth. */
const torn = (a: number, seed: number): number => {
  const tooth = (f: number, at: number) => {
    const t = (((a * f) / (2 * Math.PI) + at) % 1 + 1) % 1;
    return Math.abs(2 * t - 1);
  };
  return 0.65 * tooth(5, seed) + 0.3 * tooth(11, seed * 2.3 + 0.2) + 0.3 * Math.sin(3 * a + 7 * seed) - 0.62;
};
/** Cut a shape below a torn line: everything under `edge(x, y, z)` goes. */
const tear = (shape: Sdf, edge: (x: number, y: number, z: number) => number): Sdf =>
  new Sdf((x, y, z) => Math.max(shape.dist(x, y, z), (edge(x, y, z) - y) * 0.5), shape.bounds, shape.color, shape.tags);
const limb = (points: V4[], k = 0.008): sdf.Shape => sdf.chain(points, k);
/** A chain point: a point and a radius. */
const p4 = (p: V3, r: number): V4 => [p[0], p[1], p[2], r];

// ------------------------------------------------------------------ the rest pose (world meters)
// A wiry adult crouch: the hips are back, the knees are forward and apart, the feet are wide, and the
// head hangs low in front of a hunched back. Each hip and ankle share one z, so the clips that swing a
// whole leg keep the foot on the floor. The arms are long. The right hand holds the dagger.
const HIPS: V3 = [0, 0.79, -0.04];
const SPINE: V3 = [0, 0.89, -0.045];
const CHEST: V3 = [0, 1.0, -0.025];
const NECK: V3 = [0, 1.155, 0.04];
const HEAD: V3 = [0, 1.235, 0.125];
const SHOULDER: V3 = [0.166, 1.122, 0.038];
const ELBOW: V3 = [0.272, 0.912, -0.012];
const WRIST: V3 = [0.305, 0.69, 0.045];
const ELBOW_R: V3 = [-0.272, 0.912, 0.0];
const WRIST_R: V3 = [-0.285, 0.715, 0.1];
const HIP: V3 = [0.09, 0.755, -0.035];
const KNEE: V3 = [0.168, 0.44, 0.085];
const ANKLE: V3 = [0.205, 0.085, -0.035];
const EAR: V3 = [0.092, 1.345, 0.17];
const EAR_TAIL: V3 = [0.29, 1.52, 0.095];
const KNOT: V3 = [-0.045, 1.13, -0.15];
const KNOT_TAIL: V3 = [-0.1, 0.98, -0.19];

// The dagger: the blade points down, in toward the body, and forward. The guard sits below the fist.
const GRIP_DIR = norm([0.2, -0.66, 0.72]);
const TILT_X = Math.asin(GRIP_DIR[2]);
const TILT_Z = Math.atan2(-GRIP_DIR[0], GRIP_DIR[1]);
const DEG_PER_RAD = 180 / Math.PI;
const FIST_R = add(WRIST_R, norm([WRIST_R[0] - ELBOW_R[0], WRIST_R[1] - ELBOW_R[1], WRIST_R[2] - ELBOW_R[2]]), 0.055);
const GUARD = add(FIST_R, GRIP_DIR, 0.044);
/** The roll of the blade about its own axis, so that the flat reads from the front and the side. */
const ROLL = 52;
const daggerPose = (s: sdf.Shape) => s.rotateX(TILT_X * DEG_PER_RAD).rotateZ(TILT_Z * DEG_PER_RAD).at(...GUARD);
/** The flat of the blade (its local +Z after the roll) in the rest pose. */
const ROLL_X = Math.sin((ROLL * Math.PI) / 180);
const ROLL_Z = Math.cos((ROLL * Math.PI) / 180);
const FLAT: V3 = [
  ROLL_X * Math.cos(TILT_Z) + ROLL_Z * Math.sin(TILT_X) * Math.sin(TILT_Z),
  ROLL_X * Math.sin(TILT_Z) - ROLL_Z * Math.sin(TILT_X) * Math.cos(TILT_Z),
  ROLL_Z * Math.cos(TILT_X),
];

// The hunch: the shapes and the points are drawn upright and then lean forward by height, so the
// upper back rounds, the chest and the shoulders come forward together, and the knees push out.
const LEAN: readonly (readonly [number, number])[] = [
  [0, 0], [0.25, 0], [0.44, 0.03], [0.65, 0], [0.82, -0.004], [0.92, 0.008], [1.01, 0.038], [1.09, 0.07],
  [1.17, 0.095], [1.26, 0.108], [2, 0.108],
];
const leanAt = (y: number): number => {
  let i = 1;
  while (i < LEAN.length - 1 && y > LEAN[i]![0]) i += 1;
  const [y0, z0] = LEAN[i - 1]!;
  const [y1, z1] = LEAN[i]!;
  return z0 + (z1 - z0) * sat((y - y0) / (y1 - y0));
};
const lean = (v: V3): V3 => [v[0], v[1], v[2] + leanAt(v[1])];
const leanShape = (shape: Sdf): Sdf =>
  shape.warp((x, y, z) => [x, y, z - leanAt(y)], 1.5, {
    min: [shape.bounds.min[0], shape.bounds.min[1], shape.bounds.min[2] - 0.01],
    max: [shape.bounds.max[0], shape.bounds.max[1], shape.bounds.max[2] + 0.115],
  });

// The shapes and the points above are drawn at a working size. The build scales the whole figure by
// `SIZE`. The port set this factor to reach its recorded height. Art round 2 then lowered the head,
// so the built height is lower now; `tests/riven-phase4-adversarial-r3.test.ts` records it.
const SIZE = 1.051;
const sized = (v: V3): V3 => [v[0] * SIZE, v[1] * SIZE, v[2] * SIZE];
// The head hangs further forward than the point where the face shapes are drawn.
const HEAD_FORWARD = 0.008;
const HEAD_UP = -0.034;
const headAt = (s: sdf.Shape) => s.at(0, HEAD_UP, HEAD_FORWARD);
const headPoint = (v: V3): V3 => [v[0], v[1] + HEAD_UP, v[2] + HEAD_FORWARD];

/** A goblin kind: the slots, fixed colors, the ears and the crest, the outfit, the held item, and extra bodies. */
export interface GoblinKind {
  readonly name: string;
  readonly description: string;
  readonly reference: string;
  /** Slots `eyes`, `skin`, `clothing`, and one more (`scarf` for the default outfit); the first option of each is the default. */
  readonly variants: VariantSlots;
  readonly presets?: VariantPresets;
  /** Fixed colors and the default shades of the slots (skinDark, earInner, irisLow, brow, ...). */
  readonly colors?: Partial<typeof GOBLIN_COLORS>;
  /** The size of the ears as a share of the goblin warrior's. */
  readonly earScale?: number;
  /** The two V nicks in the left ear (on by default). */
  readonly nicks?: boolean;
  /** A crest of hair on the crown (off by default: the adult warrior is bald). */
  readonly tuft?: boolean;
  /** False: no ears. */
  readonly ears?: boolean;
  /** False: no nose, no face paint, and no fangs; the kind builds its own face in `extra`. */
  readonly face?: boolean;
  /**
   * Clothes in place of the warrior's (tunic, scarf, belt and strap, pouch, brass, shoulder guard,
   * wraps, pants, and boots). The outfit must cover the torso and the legs and give the feet.
   */
  outfit?(k: AssetContext, goblin: GoblinShape): void;
  /** A held item in place of the dagger: build it in the dagger frame (`goblin.held`), rigid on `dagger`. */
  weapon?(k: AssetContext, goblin: GoblinShape): void;
  /** Extra bodies (hair, a hat). */
  extra?(k: AssetContext, goblin: GoblinShape): void;
}

/** The goblin's shapes, frames, and slot colors that a kind builds on. */
export interface GoblinShape {
  /** The head (tagged to `head`), and the front of it at (x, y). */
  readonly head: sdf.Shape;
  faceZ(x: number, y: number): number;
  /** The torso under the tunic: neck base to hips (not tagged). */
  readonly torso: sdf.Shape;
  readonly joints: {
    readonly SHOULDER: V3;
    readonly ELBOW: V3;
    readonly WRIST: V3;
    readonly ELBOW_R: V3;
    readonly WRIST_R: V3;
    readonly HIP: V3;
    readonly KNEE: V3;
    readonly ANKLE: V3;
  };
  /** Move a shape from the dagger frame (the guard at the origin, the blade up +Y) into the right fist. */
  held(s: sdf.Shape): sdf.Shape;
  readonly tint: { readonly skin: string; readonly skinDark: string; readonly earInner: string; readonly clothing: string };
  /** A fixed default color that follows a slot (`k.tint(slot, { color, follow })`). */
  tone(slot: string, color: string, follow?: number): string;
}

// ------------------------------------------------------------------ joint table and clip frame

/** The unit of the clips: one clip meter is this many world meters. */
const RIVEN_SCALE = 1.45;
const unit = (v: V3): V3 => [v[0] / RIVEN_SCALE, v[1] / RIVEN_SCALE, v[2] / RIVEN_SCALE];

/**
 * The Riven goblin joint table. The skeleton of `goblinAsset` reads each `at` from `joints`, so this
 * record is the single source of the rest joints (world meters).
 */
export const RIVEN_GOBLIN = {
  scale: RIVEN_SCALE * SIZE,
  joints: Object.fromEntries(Object.entries({
    hips: HIPS,
    spine: SPINE,
    chest: CHEST,
    neck: NECK,
    head: headPoint(HEAD),
    'ear.L': headPoint(EAR),
    'ear.R': headPoint(mx(EAR)),
    knot: KNOT,
    'upperarm.L': SHOULDER,
    'forearm.L': ELBOW,
    'hand.L': WRIST,
    'upperarm.R': mx(SHOULDER),
    'forearm.R': ELBOW_R,
    'hand.R': WRIST_R,
    dagger: GUARD,
    'leg.L': HIP,
    'shin.L': KNEE,
    'foot.L': ANKLE,
    'leg.R': mx(HIP),
    'shin.R': mx(KNEE),
    'foot.R': mx(ANKLE),
  }).map(([name, at]) => [name, sized(lean(at as V3))])) as Readonly<Record<string, V3>>,
} as const;

/** The rest points and the targets of the clips, in clip meters. */
const world = (v: V3): V3 => unit(lean(v));
/** A target given in clip meters, leaned as the body is. */
const aim = (v: V3): V3 => world([v[0] * RIVEN_SCALE, v[1] * RIVEN_SCALE, v[2] * RIVEN_SCALE]);
const CLIP = {
  SHOULDER: world(SHOULDER),
  ELBOW: world(ELBOW),
  WRIST: world(WRIST),
  ELBOW_R: world(ELBOW_R),
  WRIST_R: world(WRIST_R),
  HIP: world(HIP),
  KNEE: world(KNEE),
  ANKLE: world(ANKLE),
  HIPS_AT: world(HIPS),
  TRUNK: [world(HIPS), world(SPINE), world(CHEST)] as readonly V3[], // hips, spine, chest pivots
  COCK: aim([-0.22, 0.66, -0.055]), // the guard at the right hip, point forward
  HIT: aim([-0.06, 0.72, 0.36]), // the guard at full extension
  POLE_COCK: aim([-0.38, 0.67, -0.35]), // the elbow back and out
  POLE_HIT: aim([-0.4, 0.57, 0.1]), // the elbow out and a little down
  FIST_POINT: aim([-0.13, 0.72, 0.21]), // the blade straight ahead at chest height
  FIST_SPIN: aim([-0.2, 0.68, 0.24]), // the forearm level, forward and a little out, the blade up
  POLE_POINT: aim([-0.4, 0.71, 0.08]), // the elbow out to the side
  POLE_SPIN: aim([-0.4, 0.61, 0.06]), // the elbow out and down
  WRIST_HIP: aim([0.135, 0.63, 0.02]), // the left fist on the hip
  POLE_HIP: aim([0.4, 0.79, -0.14]), // the left elbow out and back
};
const CLIP_HAND = { GUARD: world(GUARD), FIST_R: world(FIST_R) };

const scaleMove = (move: readonly number[] | undefined): V3 | undefined =>
  move ? sized([move[0]! * RIVEN_SCALE, move[1]! * RIVEN_SCALE, move[2]! * RIVEN_SCALE]) : undefined;

/** The asset context at the final size: each body and each pose move takes `SIZE`. */
function toRiven(k: AssetContext): AssetContext {
  return {
    add: (name, object) => k.add(name, object),
    group: (name, options, fn) => k.group(name, options, fn),
    skeleton: (def) => k.skeleton(def),
    tint: k.tint,
    ...(k.worn ? { worn: k.worn } : {}),
    body: (name, shape: Sdf, options) => {
      const detail = options?.detail;
      // A held item stays rigid: it moves with the fist and does not bend with the lean.
      const leaned = options?.bone === 'dagger' ? shape.at(0, 0, leanAt(GUARD[1])) : leanShape(shape);
      k.body(name, leaned.scale(SIZE), detail === undefined ? options : { ...options, detail: detail * SIZE });
    },
    animation(name, def) {
      const pose = (t: number, phase: number): Pose =>
        Object.fromEntries(
          Object.entries(def.pose(t, phase)).map(([bone, value]) => {
            const moved = value as BonePose;
            const move = scaleMove(moved.move);
            return [bone, move ? { ...moved, move } : moved];
          }),
        );
      k.animation(name, { ...def, pose });
    },
  };
}

// ------------------------------------------------------------------ head

/** The skull, the brow, the nose, the jaw, the eyes, and the mouth of the adult goblin (untagged). */
function goblinHead(nose: boolean): sdf.Shape {
  const skull = sdf.smoothUnion(
    0.04,
    sdf.ellipsoid([0.101, 0.11, 0.122]).at(0, 1.362, 0.165), // the bald dome, long to the back
    sdf.ellipsoid([0.05, 0.044, 0.062]).at(0, 1.248, 0.208), // the narrow jaw
    sdf.ellipsoid([0.046, 0.048, 0.045]).at(0, 1.29, 0.248), // the middle of the face
  );
  const cheekbone = hard(limb([[0.04, 1.31, 0.268, 0.011], [0.069, 1.318, 0.246, 0.0165], [0.092, 1.33, 0.205, 0.011]], 0.01));
  // The jaw line: from under the ear, through a sharp corner, to a small pointed chin.
  const jawLine = hard(limb([[0.076, 1.3, 0.175, 0.012], [0.052, 1.228, 0.212, 0.014], [0.024, 1.198, 0.258, 0.011],
    [0.006, 1.19, 0.276, 0.01]], 0.008));
  const chin = sdf.ellipsoid([0.018, 0.017, 0.019]).at(0, 1.191, 0.27);
  const muzzle = sdf.ellipsoid([0.034, 0.03, 0.03]).at(0, 1.236, 0.266);
  const hollow = hard(sdf.ellipsoid([0.029, 0.034, 0.042]).rotateZ(30).at(0.074, 1.258, 0.27));
  const temple = hard(sdf.ellipsoid([0.03, 0.04, 0.045]).at(0.122, 1.375, 0.24));
  const base = sdf
    .smoothUnion(0.02, skull, muzzle)
    .smoothUnion(0.007, cheekbone, jawLine, chin)
    .smoothSubtract(0.006, hollow)
    .smoothSubtract(0.025, temple);

  // A heavy brow ledge drawn down and together over the nose: the angry V. It shades the eyes.
  const brow = hard(limb([[0.082, 1.388, 0.227, 0.0065], [0.049, 1.373, 0.278, 0.0132], [0.0085, 1.348, 0.298, 0.0122]], 0.008));
  const socket = hard(sdf.ellipsoid([0.034, 0.023, 0.036]).rotateZ(18).at(0.045, 1.336, 0.303));
  const eyeball = hard(sdf.sphere(0.02).at(0.043, 1.34, 0.2575));
  const upperLid = hard(limb([[0.016, 1.3345, 0.277, 0.0048], [0.04, 1.349, 0.2815, 0.0055], [0.071, 1.361, 0.266, 0.0045]], 0.003));
  const lowerLid = hard(limb([[0.018, 1.33, 0.2765, 0.0038], [0.043, 1.3265, 0.279, 0.0045], [0.069, 1.346, 0.267, 0.0036]], 0.003));
  const forehead = sdf.union(
    ...[1.407, 1.431].map((y) =>
      limb([[-0.06, y - 0.006, 0.268, 0.003], [-0.022, y + 0.003, 0.287, 0.0036], [0, y - 0.004, 0.289, 0.003],
        [0.022, y + 0.003, 0.287, 0.0036], [0.06, y - 0.006, 0.268, 0.003]], 0.004)),
    hard(limb([[0.012, 1.402, 0.29, 0.0042], [0.0055, 1.354, 0.316, 0.0048]], 0.002)),
    // Crow's feet and the bags under the eyes.
    hard(limb([[0.076, 1.349, 0.268, 0.0024], [0.094, 1.356, 0.245, 0.0016]], 0.002)),
    hard(limb([[0.075, 1.336, 0.268, 0.0024], [0.092, 1.326, 0.246, 0.0016]], 0.002)),
    hard(limb([[0.022, 1.315, 0.289, 0.003], [0.045, 1.31, 0.287, 0.0034], [0.068, 1.323, 0.27, 0.0022]], 0.002)),
  );
  // A long narrow nose with a high bridge that hooks down over the mouth.
  const noseShape = sdf.smoothUnion(
    0.012,
    limb([[0, 1.352, 0.284, 0.0105], [0, 1.334, 0.31, 0.011], [0, 1.31, 0.336, 0.0118], [0, 1.288, 0.349, 0.0118],
      [0, 1.267, 0.35, 0.007], [0, 1.246, 0.343, 0.0022]], 0.006),
    limb([[0, 1.318, 0.285, 0.013], [0, 1.29, 0.323, 0.011]], 0.01),
    hard(limb([[0.012, 1.285, 0.322, 0.0098], [0.015, 1.292, 0.29, 0.0088]], 0.007)),
  );
  const folds = hard(limb([[0.03, 1.288, 0.3, 0.0046], [0.047, 1.25, 0.292, 0.0052], [0.05, 1.208, 0.264, 0.0034]], 0.004));
  // A thin closed mouth: nearly straight, the corners pulled down.
  const mouth = limb([[-0.05, 1.196, 0.263, 0.0032], [-0.033, 1.2165, 0.288, 0.004], [0, 1.2225, 0.299, 0.0036],
    [0.033, 1.2165, 0.288, 0.004], [0.05, 1.196, 0.263, 0.0032]], 0.003);
  const lip = limb([[-0.022, 1.2125, 0.282, 0.0042], [0, 1.213, 0.29, 0.0055], [0.022, 1.2125, 0.282, 0.0042]], 0.004);
  const face = base
    .smoothUnion(0.022, brow)
    .smoothSubtract(0.01, socket)
    .union(eyeball)
    .smoothUnion(0.004, upperLid, lowerLid)
    .smoothSubtract(0.004, forehead)
    .smoothSubtract(0.005, folds)
    .smoothUnion(0.005, lip)
    .smoothSubtract(0.0025, mouth);
  return nose ? face.smoothUnion(0.008, noseShape) : face;
}

/** One ear along +X from its root: a long pointed leaf with a cup and a rim. */
function goblinEar(inner: string, nicks: boolean, scale: number): sdf.Shape {
  const outline = profile.polygon(
    [[-0.02, 0.038], [0.05, 0.06], [0.13, 0.05], [0.21, 0.031], [0.291, 0.015], [0.215, -0.004], [0.15, -0.026],
      [0.095, -0.052], [0.035, -0.058], [-0.02, -0.036]],
    { smooth: true, samples: 5 },
  );
  const cup = sdf.extrude(profile.offsetProfile(outline, -0.01), 0.022, 0.005).at(0.004, 0, 0.0135);
  let ear = sdf.extrude(outline, 0.022, 0.007)
    .smoothSubtract(0.006, cup)
    .smoothUnion(0.008, limb([[0.008, 0.004, 0.004, 0.012], [0.06, -0.004, 0.006, 0.007], [0.1, -0.016, 0.004, 0.003]], 0.006))
    .paintWhere(cup.round(0.003), inner, 0.006);
  if (nicks) {
    const nick = (x: number, y: number) =>
      sdf.extrude(profile.polygon([[0, 0.014], [0.012, -0.02], [-0.012, -0.02]]), 0.1).rotateZ(24).at(x, y, 0);
    ear = ear.subtract(sdf.union(nick(0.165, -0.022), nick(0.122, -0.036)));
  }
  return ear.scale(scale * 0.84).rotateZ(27).rotateY(11).at(...EAR);
}

// ------------------------------------------------------------------ arms and hands

/** The bare wiry arm from the deltoid to the wrist. */
function goblinArm(shoulder: V3, elbow: V3, wrist: V3, side: 'L' | 'R'): { upper: sdf.Shape; fore: sdf.Shape } {
  const out = side === 'L' ? 1 : -1;
  const upper = sdf.smoothUnion(
    0.012,
    sdf.ellipsoid([0.046, 0.055, 0.048]).rotateZ(24 * out).at(shoulder[0] + 0.005 * out, shoulder[1] - 0.012, shoulder[2]),
    limb([p4(shoulder, 0.038), p4(add(lerp(shoulder, elbow, 0.45), [0, 0, 0.008], 1), 0.037),
      p4(lerp(shoulder, elbow, 0.82), 0.023), p4(elbow, 0.025)], 0.01),
  ).smoothUnion(
    0.01,
    sdf.ellipsoid([0.024, 0.05, 0.027]).rotateZ(26 * out).at(...add(lerp(shoulder, elbow, 0.48), [0.004 * out, 0, 0.02], 1)), // biceps
    sdf.ellipsoid([0.022, 0.056, 0.024]).rotateZ(26 * out).at(...add(lerp(shoulder, elbow, 0.42), [0.012 * out, 0, -0.022], 1)), // triceps
  ).bone(`upperarm.${side}`);
  const fore = sdf.smoothUnion(
    0.008,
    limb([p4(elbow, 0.025), p4(add(lerp(elbow, wrist, 0.26), [0.006 * out, 0, 0], 1), 0.039),
      p4(lerp(elbow, wrist, 0.62), 0.029), p4(wrist, 0.021)], 0.012),
    sdf.sphere(0.021).at(elbow[0], elbow[1], elbow[2] - 0.012), // the point of the elbow
  ).bone(`forearm.${side}`);
  return { upper, fore };
}

/** The left hand: a relaxed claw with long knuckled fingers. */
function clawHand(w: V3): sdf.Shape {
  const at = (x: number, y: number, z: number, r: number): V4 => [w[0] + x, w[1] + y, w[2] + z, r];
  const palm = limb([at(0, 0.004, 0, 0.022), at(0.006, -0.035, 0.008, 0.028), at(0.006, -0.062, 0.012, 0.025)], 0.01);
  const finger = (z: number, spread: number, len: number) => limb([
    at(0.008, -0.062, z, 0.0125),
    at(0.012 + spread, -0.062 - len * 0.45, z * 1.25 + 0.008, 0.0112),
    at(0.004 + spread, -0.062 - len * 0.82, z * 1.4 + 0.016, 0.0088),
    at(-0.012 + spread, -0.062 - len, z * 1.4 + 0.026, 0.0026),
  ], 0.004);
  const thumb = limb([at(-0.008, -0.018, 0.024, 0.0155), at(-0.022, -0.046, 0.048, 0.0115), at(-0.026, -0.072, 0.058, 0.0028)], 0.005);
  return palm.smoothUnion(0.006, sdf.union(finger(0.03, 0, 0.082), finger(0.007, 0.006, 0.096), finger(-0.017, 0.002, 0.08)), thumb);
}

/** The right hand: a fist closed round the grip of the held item. */
function gripHand(): sdf.Shape {
  const wrist = WRIST_R;
  const palm = limb([p4(wrist, 0.022), p4(add(lerp(wrist, FIST_R, 0.75), [-0.012, 0, 0], 1), 0.03)], 0.008);
  const ring = (y: number, r: number) => sdf.torus(0.0195, r).at(0, y, 0);
  const fingers = daggerPose(
    sdf.smoothUnion(0.005, ring(-0.022, 0.0118), ring(-0.042, 0.012), ring(-0.061, 0.0112), ring(-0.079, 0.0098),
      limb([[-0.026, -0.072, 0.012, 0.013], [-0.022, -0.035, 0.028, 0.0125], [-0.004, -0.012, 0.028, 0.0085]], 0.006)),
  );
  return palm.smoothUnion(0.008, fingers);
}

/** Noise blotches inside a box, for the mottled hide. */
function blotches(freq: number, level: number): sdf.Shape {
  return new Sdf(
    (x, y, z) => (level - noise.fbm(x * freq, y * freq, z * freq, 3)) / freq,
    { min: [-0.6, 0, -0.4], max: [0.6, 1.7, 0.6] },
  );
}

export function goblinAsset(kind: GoblinKind): AssetDefinition {
  const C = { ...GOBLIN_COLORS, ...kind.colors };
  return defineAsset({
    name: kind.name,
    description: kind.description,
    detail: 0.005,
    reference: kind.reference,
    variants: kind.variants,
    ...(kind.presets ? { presets: kind.presets } : {}),

    build(raw) {
      const k = toRiven(raw);
      // The slot colors (see variants): shades of a slot keep their exact default color and follow
      // the slot when a game recolors it; the lips follow the skin halfway.
      const TS = {
        iris: k.tint('eyes'),
        irisLow: k.tint('eyes', { color: C.irisLow, follow: 1 }),
        skin: k.tint('skin'),
        skinDark: k.tint('skin', { color: C.skinDark, follow: 1 }),
        earInner: k.tint('skin', { color: C.earInner, follow: 0.5 }),
        blush: k.tint('skin', { color: C.blush, follow: 0.5 }),
        mouth: k.tint('skin', { color: C.mouth, follow: 0.5 }),
        tunic: k.tint('clothing'),
        // The scarf slot belongs to the default outfit; a kind with its own outfit may have none.
        scarf: kind.outfit ? '' : k.tint('scarf'),
      };
      const tone = (slot: string, color: string, follow = 1) => k.tint(slot, { color, follow });
      const tunicDark = k.tint('clothing', { color: C.tunicDark, follow: 1 });
      // ------------------------------------------------------------------ skeleton
      // Each `at` comes from the Riven joint table.
      const J = RIVEN_GOBLIN.joints;
      k.skeleton({
        hips: { at: J.hips! },
        spine: { parent: 'hips', at: J.spine! },
        chest: { parent: 'spine', at: J.chest! },
        neck: { parent: 'chest', at: J.neck! },
        head: { parent: 'neck', at: J.head! },
        'ear.L': { parent: 'head', at: J['ear.L']!, tail: sized(lean(headPoint(EAR_TAIL))) },
        'ear.R': { parent: 'head', at: J['ear.R']!, tail: sized(lean(headPoint(mx(EAR_TAIL)))) },
        knot: { parent: 'chest', at: J.knot!, tail: sized(lean(KNOT_TAIL)) },
        'upperarm.L': { parent: 'chest', at: J['upperarm.L']! },
        'forearm.L': { parent: 'upperarm.L', at: J['forearm.L']! },
        'hand.L': { parent: 'forearm.L', at: J['hand.L']! },
        'upperarm.R': { parent: 'chest', at: J['upperarm.R']! },
        'forearm.R': { parent: 'upperarm.R', at: J['forearm.R']! },
        'hand.R': { parent: 'forearm.R', at: J['hand.R']! },
        dagger: { parent: 'hand.R', at: J.dagger! },
        'leg.L': { parent: 'hips', at: J['leg.L']! },
        'shin.L': { parent: 'leg.L', at: J['shin.L']!, split: 0.025 * SIZE },
        'foot.L': { parent: 'shin.L', at: J['foot.L']! },
        'leg.R': { parent: 'hips', at: J['leg.R']! },
        'shin.R': { parent: 'leg.R', at: J['shin.R']!, split: 0.025 * SIZE },
        'foot.R': { parent: 'shin.R', at: J['foot.R']! },
      });

      // ------------------------------------------------------------------ skin: head, neck, trunk, arms
      const headShape = headAt(goblinHead(kind.face !== false));
      const head = headShape.bone('head');
      const faceZ = (x: number, y: number) => sdf.raycast(head, [x, y, 1], [0, 0, -1])![2];

      // The hunch: a thick neck root that rises out of the upper back in one curve to the skull, two
      // cords at the throat, and lean shoulders rolled forward under the head.
      const neck = sdf.smoothUnion(
        0.016,
        limb([[0, 1.14, -0.02, 0.078], [0, 1.195, 0.065, 0.06], [0, 1.24, 0.162, 0.052]], 0.03),
        hard(sdf.capsule([0.05, 1.25, 0.182], [0.016, 1.135, 0.09], 0.015)),
      ).bone('neck');
      // The back of the neck: from the hump to the base of the skull.
      const nape = limb([[0, 1.125, -0.09, 0.062], [0, 1.212, -0.035, 0.058], [0, 1.272, 0.05, 0.048], [0, 1.31, 0.11, 0.04]], 0.05);
      const chestSkin = sdf.smoothUnion(
        0.035,
        sdf.ellipsoid([0.098, 0.1, 0.07]).at(0, 1.045, -0.02),
        sdf.ellipsoid([0.11, 0.092, 0.076]).at(0, 1.12, -0.07), // the hunch
        nape,
        hard(limb([[0.025, 1.205, -0.01, 0.036], [0.085, 1.168, -0.005, 0.038], [0.158, 1.126, 0.036, 0.031]], 0.02)),
        hard(sdf.capsule([0.012, 1.128, 0.066], [0.11, 1.138, 0.046], 0.014)), // collarbones
      ).bone('chest');
      const armsL = goblinArm(SHOULDER, ELBOW, WRIST, 'L');
      const armsR = goblinArm(mx(SHOULDER), ELBOW_R, WRIST_R, 'R');
      const armL = sdf.smoothUnion(0.014, armsL.upper, armsL.fore).smoothUnion(0.012, clawHand(WRIST).bone('hand.L'));
      const armR = sdf.smoothUnion(0.014, armsR.upper, armsR.fore).smoothUnion(0.012, gripHand().bone('hand.R'));

      // A torn cloth band round each upper arm, part of the hide so that it rides the arm.
      const bandAt = (s: V3, e: V3, side: 'L' | 'R') => {
        const a = lerp(s, e, 0.54);
        const b = lerp(s, e, 0.72);
        return sdf.cone(a, b, 0.0385, 0.0335)
          .displace(0.004, (x, y, z) => Math.sin(60 * x + 90 * z) * Math.sin(140 * y))
          .bone(`upperarm.${side}`);
      };
      const bands = sdf.union(bandAt(SHOULDER, ELBOW, 'L'), bandAt(mx(SHOULDER), ELBOW_R, 'R'));

      const headNeck = head.smoothUnion(0.022, neck);
      const trunk = headNeck.smoothUnion(0.028, chestSkin);
      const earScale = kind.earScale ?? 1;
      const earL = headAt(goblinEar(TS.earInner, kind.nicks !== false, earScale)).bone('ear.L');
      const earR = headAt(hard(goblinEar(TS.earInner, false, earScale)).intersect(sdf.halfSpace([1, 0, 0], 0))).bone('ear.R');
      const eared = kind.ears === false ? trunk : trunk.smoothUnion(0.012, earL, earR);
      const tuft = kind.tuft === true
        ? eared.smoothUnion(0.012, limb([[0, 1.465, 0.2, 0.03], [0, 1.495, 0.165, 0.022], [0, 1.5, 0.12, 0.008]], 0.02).bone('head'))
        : eared;
      const bare = tuft.union(armL, armR, bands);

      // Paint: shade in the hollows, a mottled hide, then the face.
      const shade = headAt(sdf.union(
        hard(sdf.ellipsoid([0.04, 0.028, 0.05]).rotateZ(16).at(0.044, 1.34, 0.283)),
        hard(sdf.ellipsoid([0.018, 0.034, 0.035]).rotateZ(24).at(0.07, 1.255, 0.262)),
      ));
      // The eye stencils are cut in the head frame and then placed once.
      const eyeCut = hard(sdf.ellipsoid([0.0205, 0.0084, 0.07]).rotateZ(19).at(0.0435, 1.339, 0.3));
      const eye = headAt(eyeCut);
      const irisCut = hard(sdf.sphere(0.0102).at(0.0405, 1.3395, 0.277)).intersect(eyeCut);
      const iris = headAt(irisCut);
      const irisLow = headAt(irisCut.intersect(sdf.halfSpace([0, 1, 0], 1.3375)));
      const pupil = headAt(hard(sdf.sphere(0.0048).at(0.04, 1.34, 0.279)).intersect(eyeCut));
      const shine = headAt(hard(sdf.sphere(0.0019).at(0.0438, 1.3428, 0.2785)));
      const lidLine = headAt(hard(limb([[0.016, 1.334, 0.283, 0.003], [0.04, 1.347, 0.289, 0.0036], [0.072, 1.359, 0.271, 0.0028]], 0.002)));
      const browShade = headAt(hard(limb([[0.09, 1.384, 0.256, 0.0055], [0.05, 1.359, 0.305, 0.007], [0.01, 1.336, 0.314, 0.006]], 0.004)));
      const lips = headAt(limb([[-0.046, 1.205, 0.271, 0.0035], [-0.028, 1.214, 0.29, 0.0052], [0, 1.215, 0.298, 0.0056],
        [0.028, 1.214, 0.29, 0.0052], [0.046, 1.205, 0.271, 0.0035]], 0.003));
      const slit = headAt(sdf.extrude(profile.polygon([[-0.052, 1.193], [-0.033, 1.2195], [0, 1.2255], [0.033, 1.2195],
        [0.052, 1.193], [0.032, 1.2145], [0, 1.219], [-0.032, 1.2145]]), 0.12).at(0, 0, 0.3));
      const nostrils = headAt(hard(sdf.sphere(0.0046).at(0.0092, 1.277, 0.327)));
      const painted = bare
        .paintWhere(blotches(16, 0.16), TS.skinDark, 0.012)
        .paintWhere(blotches(55, 0.32), TS.skinDark, 0.004)
        .paintWhere(bands.round(0.002), tunicDark, 0.001);
      const skin = kind.face === false ? painted : painted
        .paintWhere(shade, TS.skinDark, 0.02)
        .paintWhere(headAt(sdf.sphere(0.014).at(0, 1.282, 0.356)), TS.blush, 0.03)
        .paintWhere(lips, TS.mouth, 0.004)
        .paintWhere(slit, C.lid, 0.001)
        .paintWhere(browShade, TS.skinDark, 0.006)
        .paintWhere(browShade.round(-0.003), C.brow, 0.004)
        .paintWhere(eye, C.eyeWhite)
        .paintWhere(iris, TS.iris)
        .paintWhere(irisLow, TS.irisLow, 0.004)
        .paintWhere(pupil, C.pupil)
        .paintWhere(shine, '#fff4d8')
        .paintWhere(lidLine, C.lid, 0.001)
        .paintWhere(nostrils, C.brow, 0.003);
      k.body('skin', skin, {
        color: TS.skin,
        roughness: 0.82,
        textureDensity: 2,
        detail: 0.0038,
        // Creased, leathery hide in the normal map.
        bump: (x, y, z) => {
          const crease = 1 - Math.abs(noise.fbm(x * 55, y * 130, z * 55, 3));
          return -0.0011 * crease ** 4 + 0.0006 * noise.fbm(x * 210, y * 210, z * 210, 2);
        },
      });

      // Two lower fang tips barely show in the scowl.
      const fangY = (y: number): V3 => [0.0245, y + HEAD_UP, faceZ(0.0245, y + HEAD_UP)];
      const fangs = hard(sdf.cone(add(fangY(1.213), [0, 0, -0.0055], 1), add(fangY(1.217), [0, 0, -0.0028], 1), 0.002, 0.0006));
      if (kind.face !== false) k.body('teeth', fangs.bone('head'), { color: C.tooth, roughness: 0.35, detail: 0.0022 });

      // ------------------------------------------------------------------ the trunk under the clothes
      const torso = sdf
        .chain(
          [
            [0, 0.815, -0.045, 0.088],
            [0, 0.9, -0.052, 0.08],
            [0, 0.99, -0.05, 0.104],
            [0, 1.075, -0.062, 0.122],
            [0, 1.135, -0.048, 0.086],
          ],
          0.03,
        )
        .scale([1.19, 1, 0.9]);

      const shape: GoblinShape = {
        head,
        torso,
        faceZ,
        joints: { SHOULDER, ELBOW, WRIST, ELBOW_R, WRIST_R, HIP, KNEE, ANKLE },
        held: daggerPose,
        tint: { skin: TS.skin, skinDark: TS.skinDark, earInner: TS.earInner, clothing: TS.tunic },
        tone,
      };
      if (kind.outfit) kind.outfit(k, shape);
      else {
        // ------------------------------------------------------------------ tunic: a torn jerkin over ragged tails
        const armhole = hard(sdf.sphere(0.066).at(SHOULDER[0] + 0.012, SHOULDER[1] - 0.004, SHOULDER[2]));
        const vee = sdf.extrude(profile.polygon([[-0.05, 1.22], [0.05, 1.22], [0, 1.085]]), 0.3).at(0, 0, 0.14);
        const jerkin = torso
          .round(0.006)
          .displace(0.006, (x, y, z) => 0.45 * Math.sin(11 * Math.atan2(x, z) + 45 * y) * bell(y, 0.94, 0.05)
            + folds([[-0.075, 0.93, 0.02, 1.02, 1], [-0.06, 0.92, 0.055, 0.97, -0.8], [0.02, 0.94, 0.085, 1.06, 0.8],
              [-0.085, 1.0, -0.03, 1.08, -0.7]], x, y, 0.008))
          .smoothSubtract(0.008, armhole)
          .subtract(vee);
        const skirtOuter = sdf.revolve(profile.polygon([[0, 0.9], [0.098, 0.9], [0.122, 0.82], [0.152, 0.7], [0.166, 0.6], [0, 0.6]]));
        const skirtInner = sdf.revolve(profile.polygon([[0, 0.92], [0.082, 0.9], [0.106, 0.82], [0.135, 0.7], [0.15, 0.56], [0, 0.56]]));
        // Triangles cut up from the hem split the cloth into tails: deep at the sides, shallow elsewhere.
        const notch = (angle: number, top: number, half: number) =>
          sdf.extrude(profile.polygon([[-half, 0.55], [half, 0.55], [0.006, top]]), 0.3).at(0, 0, 0.15).rotateY(angle);
        const tails = sdf.union(
          notch(90, 0.82, 0.075), notch(-90, 0.82, 0.075), notch(34, 0.71, 0.038), notch(-38, 0.75, 0.04),
          notch(2, 0.66, 0.026), notch(140, 0.73, 0.038), notch(-145, 0.69, 0.036), notch(180, 0.76, 0.034),
          notch(62, 0.67, 0.022), notch(-64, 0.68, 0.022),
        );
        const skirt = skirtOuter
          .subtract(skirtInner)
          .subtract(tails)
          .scale([1.08, 1, 0.9])
          .at(0, 0, -0.04)
          .displace(0.0085, (x, y, z) => {
            const a = Math.atan2(x, z + 0.04);
            return Math.sin(9 * a + 11 * y + 2 * Math.sin(3 * a)) * sat((0.87 - y) / 0.1);
          });
        const raggedSkirt = tear(skirt, (x, _y, z) => 0.66 + 0.055 * torn(Math.atan2(x, z + 0.04), 0.31));
        // Broad overlapping panels hang from the belt, each with its own torn end and length.
        const panel = (angle: number, lift: number, color: string, outline: [number, number][]) =>
          skirtOuter
            .round(lift)
            .subtract(skirtOuter.round(lift - 0.009))
            .intersect(sdf.extrude(profile.polygon(outline), 0.3).at(0, 0, 0.15).rotateY(angle))
            .scale([1.08, 1, 0.9])
            .at(0, 0, -0.04)
            .displace(0.004, (x, y, z) => Math.sin(14 * Math.atan2(x, z + 0.04) + 17 * y))
            .paint(color);
        const worn = tone('clothing', '#4a3c2e');
        const panels = sdf.union(
          panel(4, 0.013, tunicDark, [[-0.052, 0.885], [0.056, 0.885], [0.068, 0.7], [0.046, 0.672], [0.038, 0.708],
            [0.012, 0.626], [-0.008, 0.682], [-0.03, 0.655], [-0.042, 0.704], [-0.07, 0.69]]),
          panel(-48, 0.016, worn, [[-0.048, 0.885], [0.046, 0.885], [0.058, 0.722], [0.022, 0.748], [0.004, 0.668],
            [-0.022, 0.716], [-0.062, 0.694]]),
          panel(52, 0.016, worn, [[-0.046, 0.885], [0.05, 0.885], [0.064, 0.74], [0.03, 0.704], [0.012, 0.744],
            [-0.028, 0.692], [-0.058, 0.73]]),
          panel(106, 0.011, tunicDark, [[-0.055, 0.885], [0.055, 0.885], [0.066, 0.712], [0.014, 0.66], [-0.012, 0.722],
            [-0.064, 0.7]]),
          panel(-108, 0.011, tunicDark, [[-0.055, 0.885], [0.055, 0.885], [0.068, 0.684], [0.028, 0.722], [-0.02, 0.652],
            [-0.062, 0.716]]),
          panel(180, 0.015, worn, [[-0.085, 0.885], [0.085, 0.885], [0.098, 0.694], [0.056, 0.724], [0.036, 0.652],
            [-0.004, 0.706], [-0.04, 0.636], [-0.058, 0.7], [-0.094, 0.68]]),
        );
        const tunic = sdf
          .union(sdf.smoothUnion(0.02, jerkin, raggedSkirt), panels)
          .paintWhere(sdf.box([0.092, 0.34, 0.4]).at(0, 0.72, 0.1), tunicDark, 0.002)
          .paintFn((x, y, z, base) => {
            // Stitched seams down the front and across the chest patch.
            const seam = z > 0 && (Math.abs(Math.abs(x) - 0.052) < 0.0035 || Math.abs(y - 1.02 - 0.2 * x) < 0.0035);
            return seam && Math.sin(400 * (y + x)) > -0.2 ? rgb('#1c150f') : base;
          });
        k.body('tunic', tunic.bone('spine'), { color: TS.tunic, roughness: 0.9 });

        // ------------------------------------------------------------------ scarf: a draped, torn cowl and a hood on the back
        // A cloth cone from the throat over the shoulders, deeper in front and longer behind.
        const coneOuter = sdf.revolve(profile.polygon([[0, 1.236], [0.07, 1.228], [0.108, 1.19], [0.17, 1.15], [0.182, 1.09], [0.17, 0.98], [0, 0.98]]))
          .scale([1, 1, 0.72])
          .at(0, 0, -0.026);
        const mantle = limb([[0, 1.11, -0.085, 0.092], [0, 1.195, -0.04, 0.078], [0, 1.245, 0.025, 0.062]], 0.05);
        const over = sdf.smoothUnion(0.035, torso.round(0.026), coneOuter, mantle);
        const throat = sdf.capsule([0, 1.13, 0.03], [0, 1.31, 0.13], 0.058);
        const drapeEdge = (x: number, _y: number, z: number) => {
          const a = Math.atan2(x, z + 0.02);
          // The front hangs in a point that leans to the right; the back hangs lower than the shoulders.
          const front = 0.11 * sat(1 - Math.abs(a + 0.25) / 1.2);
          const back = 0.075 * sat((Math.abs(a) - 1.9) / 1.0);
          return 1.112 - front - back + 0.022 * torn(a, 0.77);
        };
        const drapeFold = (x: number, y: number, z: number) => {
          const a = Math.atan2(x, z + 0.02);
          return Math.sin(105 * (y + 0.36 * x) + 1.7 * Math.sin(2 * a)) * 0.75 + 0.25 * Math.sin(9 * a + 30 * y);
        };
        const cowl = tear(
          over
            .subtract(over.round(-0.024))
            .subtract(throat)
            .displace(0.0072, drapeFold, 1.5),
          drapeEdge,
        );
        // The rolled neck edge: one uneven twist of cloth.
        const neckRoll = sdf.torus(0.07, 0.022).rotateX(46).at(0, 1.195, 0.052)
          .displace(0.006, (x, y, z) => Math.sin(5 * Math.atan2(x, z - 0.05) + 90 * y), 1.5);
        const hood = sdf.ellipsoid([0.112, 0.11, 0.062]).rotateX(-38).at(0, 1.155, -0.108)
          .smoothSubtract(0.01, sdf.sphere(0.056).at(0, 1.248, -0.015))
          .displace(0.007, (x, y, z) => Math.sin(105 * (y - 0.5 * x) + 30 * z), 1.5);
        const tail = tear(
          limb([p4(KNOT, 0.056), [-0.062, 1.05, -0.16, 0.05], p4(KNOT_TAIL, 0.03)], 0.02)
            .scale([1, 1, 0.42])
            .at(0, 0, -0.098)
            .displace(0.005, (x, y, z) => Math.sin(130 * (x + 0.2 * y) + 30 * z), 1.5),
          (x, _y, z) => 1.0 + 0.05 * torn(Math.atan2(x + 0.06, z + 0.14) * 3, 0.13),
        );
        const ridges = new Sdf((x, y, z) => (drapeFold(x, y, z) + 0.45) * 0.006, cowl.bounds);
        const scarf = sdf
          .smoothUnion(0.012, cowl.bone('chest'), neckRoll.bone('chest'), hood.bone('chest'), tail.bone('knot'))
          .paintWhere(ridges, tone('scarf', '#4a4540'), 0.006);
        k.body('scarf', scarf, { color: TS.scarf, roughness: 0.96, detail: 0.0042, bump: (x, y, z) => 0.0007 * noise.fbm(x * 160, y * 160, z * 160, 2) });

        // ------------------------------------------------------------------ leather: belt, cross strap, hip flaps
        const beltY = 0.9;
        const trunkBelt = sdf.cylinder(0.108, 0.046, 0.008).subtract(sdf.cylinder(0.088, 0.09)).scale([1.14, 1, 0.94]);
        const belt = trunkBelt.rotateZ(-4).at(0, beltY, -0.045);
        const strap = torso
          .round(0.019)
          .subtract(torso.round(0.004))
          .smoothIntersect(0.004, sdf.box([0.8, 0.044, 0.8], 0.004).rotateZ(42).at(0, 1.02, 0))
          .paint('#7a5232');
        // Two stiff leather flaps hang from the belt over the thighs.
        const flap = (x: number, tilt: number, len: number) =>
          sdf
            .extrude(profile.polygon([[-0.036, 0], [0.036, 0], [0.03, -len * 0.72], [0.004, -len], [-0.008, -len * 0.78], [-0.032, -len * 0.9]]), 0.012, 0.003)
            .rotateX(-13)
            .rotateY(tilt)
            .at(x, beltY - 0.02, x === 0 ? 0.064 : 0.048);
        const leather = sdf.union(belt, strap, flap(0.072, 26, 0.16), flap(-0.072, -26, 0.19));
        k.body('leather', leather.bone('spine'), { color: C.leather, roughness: 0.55 });

        // The pouch on the left hip.
        const pouchPose = (s: sdf.Shape) => s.rotateY(66).at(0.128, beltY - 0.065, -0.012);
        const pouchLocal = sdf.smoothUnion(
          0.004,
          sdf.box([0.088, 0.096, 0.044], 0.018),
          sdf.box([0.096, 0.042, 0.052], 0.013).at(0, 0.034, 0.002).paint(C.leather),
        );
        k.body('pouch', pouchPose(pouchLocal).bone('spine'), { color: C.pouch, roughness: 0.65 });

        // ------------------------------------------------------------------ brass: buckle boss, strap ring, pouch button, rivets
        const beltZ = sdf.raycast(belt, [0, beltY, 1], [0, 0, -1])![2];
        const buckle = sdf.union(sdf.torus(0.026, 0.0075).rotateX(90), sdf.ellipsoid([0.019, 0.019, 0.013])).at(0, beltY, beltZ + 0.004);
        const strapAt = sdf.surfacePoint(strap, [0.03, 1.05, 0.2], 0.002);
        const ringAt = sdf.torus(0.019, 0.0055).rotateX(90).at(...strapAt);
        const button = pouchPose(sdf.sphere(0.0095).at(0, 0.016, 0.03));
        const brass = sdf.union(buckle, ringAt, button).bone('spine');

        // ------------------------------------------------------------------ shoulder guard (left only)
        const lame = (s: number) =>
          sdf
            .ellipsoid([0.096 * s, 0.044 * s, 0.098 * s])
            .subtract(sdf.ellipsoid([0.085 * s, 0.032 * s, 0.088 * s]))
            .intersect(sdf.halfSpace([0, -1, 0], 0.006 * s));
        const pauldronPose = (s: sdf.Shape) => s.rotateZ(-34).at(SHOULDER[0] + 0.012, SHOULDER[1] + 0.022, SHOULDER[2]);
        const lower = (s: sdf.Shape) => s.rotateZ(-16).at(0.032, -0.032, 0);
        const pauldron = pauldronPose(sdf.union(lame(1), lower(lame(0.95)))).bone('upperarm.L');
        const wear = blotches(28, 0.12);
        k.body('pauldron', pauldron.paintWhere(wear, '#4a3824', 0.008), { color: C.steel, roughness: 0.55, metalness: 0.65, detail: 0.004 });
        const edge = (s: number) => sdf.torus(0.093 * s, 0.0055 * s).scale([1.01, 1, 1.03]).at(0, -0.004 * s, 0);
        const pauldronRim = pauldronPose(sdf.union(edge(1), lower(edge(0.95)))).bone('upperarm.L');
        k.body('pauldron-rim', pauldronRim, { color: C.steelLight, roughness: 0.38, metalness: 0.8, detail: 0.0035 });
        const rivetAt = sdf.surfacePoint(pauldron, [0.32, 1.19, 0.08], 0);
        const rivet = sdf.sphere(0.012).at(...rivetAt).bone('upperarm.L');
        k.body('brass', sdf.union(brass, rivet), { color: C.brass, roughness: 0.38, metalness: 0.75, detail: 0.004 });

        // ------------------------------------------------------------------ forearm wraps: tight bracers over the hand
        const bracer = (e: V3, w: V3) =>
          limb([p4(lerp(e, w, 0.3), 0.0445), p4(lerp(e, w, 0.62), 0.0378), p4(lerp(e, w, 1.04), 0.0292)], 0.01);
        const bandLines = (e: V3, w: V3) => {
          const d = norm([w[0] - e[0], w[1] - e[1], w[2] - e[2]]);
          const len = Math.hypot(w[0] - e[0], w[1] - e[1], w[2] - e[2]);
          return (x: number, y: number, z: number) => {
            const t = ((x - e[0]) * d[0] + (y - e[1]) * d[1] + (z - e[2]) * d[2]) / len;
            const turn = Math.atan2(z - e[2], x - e[0]);
            // Two windings cross each other; each strip has its own step.
            const a = (((t * 6.5 + turn * 0.21 + 0.3 * Math.sin(5 * t)) % 1) + 1) % 1;
            const b = (((t * 4.3 - turn * 0.29) % 1) + 1) % 1;
            return { raise: b < 0.34 ? 0.75 + 0.25 * b : a - 0.5, seam: a < 0.11 || (b > 0.34 && b < 0.43) };
          };
        };
        const linesL = bandLines(ELBOW, WRIST);
        const linesR = bandLines(ELBOW_R, WRIST_R);
        const lines = (x: number, y: number, z: number) => (x > 0 ? linesL(x, y, z) : linesR(x, y, z));
        const wrapDark = rgb(C.wrapDark);
        const wraps = sdf
          .union(bracer(ELBOW, WRIST).bone('forearm.L'), bracer(ELBOW_R, WRIST_R).bone('forearm.R'))
          .displace(0.0036, (x, y, z) => lines(x, y, z).raise, 2)
          .paintFn((x, y, z, base) => (lines(x, y, z).seam ? wrapDark : base));
        k.body('wraps', wraps, { color: C.wrap, roughness: 0.85, detail: 0.0038 });

        // ------------------------------------------------------------------ pants: baggy thighs, bound shins
        const knee = KNEE;
        const mid = lerp(HIP, knee, 0.5);
        const calf = lerp(knee, ANKLE, 0.34);
        const low: V3 = lerp(knee, ANKLE, 0.8);
        const leg = sdf.smoothUnion(
          0.016,
          limb([p4(HIP, 0.07), p4(add(mid, [0.006, 0, 0.004], 1), 0.072), p4(knee, 0.051)], 0.012),
          limb([p4(knee, 0.051), p4(add(calf, [0, 0, -0.012], 1), 0.058), p4(low, 0.04)], 0.014),
          sdf.ellipsoid([0.048, 0.055, 0.044]).at(knee[0], knee[1], knee[2] + 0.012),
        );
        // Three turns of leather strap under each knee.
        const along = (t: number) => lerp(knee, ANKLE, t);
        const binding = sdf.union(
          ...[[0.13, 0.054, 0.012], [0.235, 0.0575, -0.016], [0.325, 0.055, 0.009]].map(([t, r, tilt]) =>
            sdf.cone(add(along(t! - 0.032), [-0.006, tilt!, 0], 1), add(along(t! + 0.032), [0.006, -tilt!, 0], 1), r!, r! - 0.003)),
        );
        const hipsPants = sdf.ellipsoid([0.104, 0.068, 0.08]).at(0, HIPS[1] - 0.005, -0.04).bone('hips');
        const legs = sdf
          .smoothUnion(0.02, hipsPants, pair(leg.bone('leg.L')))
          .displace(0.0068, (x, y, z) => {
            const a = Math.atan2(Math.abs(x) - 0.14, z);
            const bend = bell(y, 0.47, 0.07) * Math.sin(100 * y + 2.4 * Math.sin(2 * a));
            const drape = sat((0.72 - y) / 0.08) * sat((y - 0.52) / 0.06) * Math.sin(5 * a + 26 * y);
            const gather = bell(y, 0.24, 0.045) * Math.sin(8 * a + 90 * y);
            const side = Math.abs(x) - (y > KNEE[1] ? lerp(KNEE, HIP, sat((y - KNEE[1]) / 0.32))[0] : lerp(ANKLE, KNEE, sat((y - ANKLE[1]) / 0.355))[0]);
            const crease = folds([[-0.05, 0.5, 0.05, 0.45, 1], [-0.045, 0.45, 0.05, 0.425, -0.9], [-0.055, 0.66, 0.03, 0.56, 0.8],
              [-0.05, 0.71, 0.04, 0.63, -0.7], [-0.04, 0.4, 0.045, 0.43, 0.7]], side, y);
            return 0.4 * bend + 0.35 * drape + 0.6 * gather + 0.55 * crease;
          });
        const straps = hard(binding.bone('leg.L'));
        const pants = sdf.union(legs, straps.paint(C.leatherDark))
          .displace(0.0022, (x, y, z) => noise.fbm(x * 45, y * 45, z * 45, 2))
          .paintFn((x, y, z, base) => {
            const t = (knee[1] - y) / (knee[1] - ANKLE[1]);
            const edgeLine = t > 0.09 && t < 0.37 && [0.14, 0.23, 0.32].some((at) => Math.abs(Math.abs(t - at) - 0.036) < 0.008);
            return edgeLine ? rgb('#16100b') : base;
          });
        k.body('pants', pants, { color: C.pants, roughness: 0.9 });

        // ------------------------------------------------------------------ boots: heel, sole, toe, ankle strap, turned cuff
        const sole = sdf.smoothUnion(
          0.024,
          sdf.cylinder(0.042, 0.022, 0.005).at(0, 0.011, -0.028),
          sdf.cylinder(0.037, 0.022, 0.005).at(0, 0.011, 0.146),
          sdf.box([0.066, 0.022, 0.14], 0.005).at(0, 0.011, 0.056),
        ).intersect(sdf.halfSpace([0, -1, 0], 0)); // the blend swells the sole below the ground without this cut
        const upperBoot = sdf.smoothUnion(
          0.018,
          sdf.cone([0, 0.07, -0.012], [0, 0.205, -0.008], 0.04, 0.046),
          sdf.ellipsoid([0.043, 0.043, 0.05]).at(0, 0.058, -0.014), // the heel
          sdf.ellipsoid([0.039, 0.027, 0.07]).rotateX(13).at(0, 0.052, 0.05), // the instep
          sdf.ellipsoid([0.037, 0.021, 0.056]).at(0, 0.036, 0.128), // the flat toe
        ).intersect(sdf.halfSpace([0, -1, 0], -0.016));
        // Slouched leather: slanted creases at the ankle and soft lumps of wear.
        const creases = upperBoot.displace(0.0042, (x, y, z) =>
          bell(y, 0.108, 0.034) * Math.sin(230 * (y + 0.3 * z) + 3 * Math.atan2(x, z)) + 0.35 * noise.fbm(x * 55, y * 55, z * 55, 2), 1.4);
        const cuffShape = sdf.cone([0, 0.176, -0.008], [0, 0.224, -0.008], 0.0525, 0.056)
          .subtract(sdf.cylinder(0.044, 0.12).at(0, 0.23, -0.008));
        const cuff = tear(cuffShape, (x, _y, z) => 0.182 + 0.016 * torn(Math.atan2(x, z), 0.52) + 0.008 * Math.sin(Math.atan2(x, z) + 1))
          .displace(0.003, (x, y, z) => Math.sin(4 * Math.atan2(x, z) + 120 * y), 1.3);
        const ankleStrap = sdf.torus(0.044, 0.006).rotateX(-22).at(0, 0.098, -0.008);
        const instepStrap = sdf.torus(0.042, 0.0048).rotateX(48).at(0, 0.064, 0.034);
        const toeSeam = sdf.torus(0.033, 0.0028).rotateX(84).scale([1.08, 1, 1]).at(0, 0.043, 0.112);
        const boot = sdf
          .union(creases, sole.paint(C.sole), cuff.paint(C.cuff), ankleStrap.paint(C.leather), instepStrap.paint(C.leather), toeSeam.paint(C.sole))
          .rotateY(16)
          .at(ANKLE[0], 0, ANKLE[2])
          .bone('foot.L');
        k.body('boots', pair(boot), { color: C.boot, roughness: 0.5, detail: 0.0042 });
      }

      // ------------------------------------------------------------------ the dagger in the right hand
      if (kind.weapon) kind.weapon(k, shape);
      else {
        // Local frame: the guard at the origin, the blade up (+Y), the flat of the blade facing +Z.
        const bladeOutline = profile.polygon(
          [
            [-0.02, 0.008],
            [0.02, 0.008],
            [0.028, 0.07],
            [0.022, 0.18],
            [0, 0.255],
            [-0.022, 0.18],
            [-0.028, 0.07],
          ],
          { smooth: false },
        );
        const T = 0.0075; // half thickness at the ridge
        const W = 0.028; // half width where the bevels meet the edge
        const bevel = (sx: number, sz: number) => sdf.halfSpace(norm([sx * T, 0, sz * W]), (T * W) / Math.hypot(T, W));
        const bladeLocal = sdf
          .extrude(bladeOutline, 0.03)
          .intersect(bevel(1, 1))
          .intersect(bevel(-1, 1))
          .intersect(bevel(1, -1))
          .intersect(bevel(-1, -1))
          .round(0.0012)
          .paintWhere(sdf.halfSpace([1, 0, 0], 0), C.bladeDark);
        k.body('blade', daggerPose(bladeLocal.rotateY(ROLL)), { color: C.blade, roughness: 0.32, metalness: 0.65, detail: 0.0026, bone: 'dagger' });
        const hiltLocal = sdf.union(
          sdf.box([0.082, 0.016, 0.024], 0.006).at(0, 0.001, 0).paint(C.brass), // cross guard
          sdf.capsule([0, -0.1, 0], [0, 0, 0], 0.0115), // grip, mostly inside the fist
          sdf.sphere(0.017).at(0, -0.11, 0).paint(C.brass), // pommel
        );
        k.body('hilt', daggerPose(hiltLocal.rotateY(ROLL)), { color: C.wood, roughness: 0.6, detail: 0.0035, bone: 'dagger' });
      }
      kind.extra?.(k, shape);

      // ------------------------------------------------------------------ animation
      // The clips work in clip meters. The block shadows the world-frame names with the clip points.
      {
      const { SHOULDER, ELBOW, WRIST, ELBOW_R, WRIST_R, HIP, KNEE, HIPS_AT, TRUNK, COCK, HIT, POLE_COCK, POLE_HIT, FIST_POINT, FIST_SPIN, POLE_POINT, POLE_SPIN, WRIST_HIP, POLE_HIP, ANKLE } = CLIP;
      const { GUARD, FIST_R } = CLIP_HAND;
      const { wave, bump, legDrop } = motion;
      const LEG = Math.hypot(HIP[0] - ANKLE[0], HIP[1] - ANKLE[1]); // the hip to the ankle

      k.animation('idle', {
        duration: 2.4,
        pose: (_t, p) => ({
          hips: { move: [0, -0.003 * bump(p), 0] },
          chest: { rotate: [2.5 * wave(p), 0, 0] },
          neck: { rotate: [-1.5 * wave(p), 0, 0] },
          head: { rotate: [0, 5 * wave(p, 1, 0.25), 2 * wave(p, 1, 0.1)] },
          'ear.L': { rotate: [0, 0, 4 * wave(p, 1, 0.35)] },
          'ear.R': { rotate: [0, 0, -4 * wave(p, 1, 0.35)] },
          knot: { rotate: [3 * wave(p, 1, 0.3), 0, 3 * wave(p, 1, 0.2)] },
          'upperarm.L': { rotate: [2 * wave(p, 1, 0.1), 0, 3 * bump(p)] },
          'upperarm.R': { rotate: [2 * wave(p, 1, 0.1), 0, -3 * bump(p)] },
          'forearm.L': { rotate: [-5 * bump(p), 0, 0] },
        }),
      });

      // The legs come from motion.gait: planted stance boots, a knee lift in the swing, heel strike
      // and toe-off. `step` is the foot travel, `lift` the swing height, `duty` the share of the
      // cycle a foot is down (the run has a flight between steps), `hop` the hips bob. The left boot
      // strikes at p = 0.25, when the left arm is back and the right arm forward (gait's phase 0 is
      // the left strike). The sole points are the boot's heel and toe on the floor (measured on the
      // boot SDF at y = 0, turned out 16 degrees).
      const stride = (duration: number, step: number, lift: number, duty: number, armSwing: number, lean: number, hop: number) => ({
        duration,
        pose: (_t: number, p: number) => {
          const s = wave(p);
          const hipsTurn = [0, 7 * s, 0] as const;
          const legs = motion.gait(p - 0.25, { hip: HIP, knee: KNEE, ankle: ANKLE }, {
            stride: step,
            lift,
            duty,
            bob: hop,
            roll: 10,
            heel: [0.13, 0, -0.072],
            toe: [0.175, 0, 0.096],
            hips: { at: HIPS_AT, rotate: hipsTurn },
          });
          return {
            ...legs.pose,
            hips: { move: [0, legs.hipsY, 0] as const, rotate: hipsTurn },
            spine: { rotate: [lean, 0, 0] as const },
            chest: { rotate: [lean * 0.5, -11 * s, 0] as const },
            head: { rotate: [-lean, 5 * s, 0] as const },
            // The ears flap and the scarf tails bounce twice per cycle, a little after the steps.
            'ear.L': { rotate: [0, lean * 0.8 + 3 * wave(p, 2, 0.2), 7 * wave(p, 2, 0.15)] as const },
            'ear.R': { rotate: [0, -lean * 0.8 - 3 * wave(p, 2, 0.2), -7 * wave(p, 2, 0.15)] as const },
            knot: { rotate: [lean * 1.5 + 6 * wave(p, 2, 0.2), 0, 6 * wave(p, 2, 0.1)] as const },
            'upperarm.L': { rotate: [armSwing * s, 0, 6] as const },
            'upperarm.R': { rotate: [-armSwing * 0.5 * s, 0, -6] as const },
            'forearm.L': { rotate: [-armSwing * 0.5 - armSwing * 0.4 * Math.max(0, -s), 0, 0] as const },
          };
        },
      });
      k.animation('walk', stride(0.9, 0.15, 0.035, 0.58, 34, 5, 0.014));
      k.animation('run', stride(0.56, 0.15, 0.05, 0.38, 50, 12, 0.035));

      // A sneaky lunge-stab, solved by targets. The wrist follows a path in world space. Each frame
      // converts it into the chest's rest frame (the hips, spine, and chest turn under the arm),
      // reach solves the arm, and orient turns the fist so the blade points along the path.
      // Anticipation: the goblin crouches, coils away, and pulls the dagger back to the right hip
      // with the point forward. Strike: the right foot steps, the hips drop and drive forward, and
      // the fist runs straight along the blade's own line to a target at chest height, so the blade
      // stays parallel to its motion. Recovery: the dagger pulls back along the line, then all
      // returns to rest. The ears flop late.
      const { keys, reach, orient, follow, quat } = motion;
      const DEG = Math.PI / 180;
      const ARM_R = { root: mx(SHOULDER), mid: ELBOW_R, end: WRIST_R };
      const AIM = norm([HIT[0] - COCK[0], HIT[1] - COCK[1], HIT[2] - COCK[2]]); // the strike line and the blade
      // The blade's roll: flat down in the chamber (the fist sits on the hip, the elbow up behind
      // it), then the fist turns a quarter in the thrust so the flat faces inward.
      const ROLL_COCK: V3 = [0, -1, 0];
      const ROLL_HIT: V3 = [1, 0, 0];
      const GRIP_OFFSET: V3 = [GUARD[0] - WRIST_R[0], GUARD[1] - WRIST_R[1], GUARD[2] - WRIST_R[2]];
      // The chest's posed frame: world points and directions into the chest's rest frame.
      const chestFrame = (rots: readonly V3[], move: V3) => {
        const inv = quat(rots[0]!).multiply(quat(rots[1]!)).multiply(quat(rots[2]!)).invert();
        const at = follow(TRUNK, rots, TRUNK[2]!);
        const c = TRUNK[2]!;
        return {
          point: (w: V3): V3 => {
            const v = new THREE.Vector3(w[0] - at[0] - move[0], w[1] - at[1] - move[1], w[2] - at[2] - move[2]).applyQuaternion(inv);
            return [v.x + c[0], v.y + c[1], v.z + c[2]];
          },
          dir: (d: V3): V3 => {
            const v = new THREE.Vector3(d[0], d[1], d[2]).applyQuaternion(inv);
            return [v.x, v.y, v.z];
          },
        };
      };
      k.animation('attack', {
        duration: 0.75,
        loop: false,
        pose: (_t, p) => {
          const coil = keys(p, [[0, 0], [0.3, 1], [0.36, 1], [0.46, 0]] as const);
          const lunge = keys(p, [[0.36, 0], [0.47, 1], [0.6, 1], [0.8, 0.25], [1, 0]] as const);
          const step = keys(p, [[0.36, 0], [0.42, 1], [0.48, 0]] as const); // the front foot lifts
          const aim = keys(p, [[0, 0], [0.28, 1], [0.7, 1], [1, 0]] as const); // rest grip to the strike line
          const ext = keys(p, [[0.28, 0], [0.36, -0.08], [0.47, 1], [0.58, 1], [0.72, 0.5]] as const);
          const flop = keys(p, [[0.4, 0], [0.54, 1], [0.66, 0.8], [1, 0]] as const); // the ears lag behind
          // Rigid legs: the left foot stays planted, so its angle sets the hips; the right leg swings
          // at least as far, so its foot never sinks.
          const legL = -8 * coil + 20 * lunge;
          const legR = -8 * coil - 20 * lunge - 8 * step;
          const hipsMove: V3 = [0, -legDrop(LEG, legL), LEG * Math.sin(legL * DEG)];
          const hipsR: V3 = [0, -10 * coil + 8 * lunge, 0];
          const spineR: V3 = [13 * coil + 8 * lunge, -8 * coil + 6 * lunge, 0];
          const chestR: V3 = [4 * coil + 4 * lunge, -12 * coil + 12 * lunge, 0];
          const frame = chestFrame([hipsR, spineR, chestR], hipsMove);
          // The guard runs along the strike line; the wrist follows from the fist's world turn.
          const guard = lerp(GUARD, lerp(COCK, HIT, ext), aim);
          const dirW = norm(lerp(GRIP_DIR, AIM, aim));
          const upW = norm(lerp(FLAT, lerp(ROLL_COCK, ROLL_HIT, Math.min(1, Math.max(0, ext))), aim));
          const turn = quat(orient([], { dir: GRIP_DIR, up: FLAT }, { dir: dirW, up: upW }));
          const off = new THREE.Vector3(...GRIP_OFFSET).applyQuaternion(turn);
          const wrist: V3 = [guard[0] - off.x, guard[1] - off.y, guard[2] - off.z];
          const pole = lerp(ELBOW_R, keys(p, [[0.1, POLE_COCK], [0.36, POLE_COCK], [0.47, POLE_HIT]] as const), aim);
          const arm = reach(ARM_R, frame.point(wrist), frame.point(pole));
          const hand = orient([arm.upper, arm.lower], { dir: GRIP_DIR, up: FLAT }, { dir: frame.dir(dirW), up: frame.dir(upW) });
          return {
            hips: { move: hipsMove, rotate: hipsR },
            spine: { rotate: spineR },
            chest: { rotate: chestR },
            head: { rotate: [-11 * coil - 8 * lunge, 20 * coil - 16 * lunge, 0] },
            'ear.L': { rotate: [6 * flop, 12 * flop - 4 * coil, 5 * coil - 6 * flop] },
            'ear.R': { rotate: [6 * flop, -12 * flop + 4 * coil, -5 * coil + 6 * flop] },
            knot: { rotate: [10 * flop, 0, 6 * flop] },
            'upperarm.R': { rotate: arm.upper },
            'forearm.R': { rotate: arm.lower },
            'hand.R': { rotate: hand },
            // The empty left claw comes up in front in the coil, then swings back for balance.
            'upperarm.L': { rotate: [-14 * coil + 28 * lunge, 0, 8 * coil + 14 * lunge] },
            'forearm.L': { rotate: [-24 * coil - 10 * lunge, 0, 0] },
            'leg.L': { rotate: [legL, 0, 0] },
            'leg.R': { rotate: [legR, 0, 0] },
            'foot.L': { rotate: [-legL, 0, 0] },
            'foot.R': { rotate: [-legR - 10 * step, 0, 0] },
          };
        },
      });

      // ------------------------------------------------------------------ hit: a blow from the front
      // The head and the chest snap back and the hips give way: the left foot stays planted and the
      // right foot steps back, then all returns quickly. The ears and the scarf tails flop late.
      const SHIN = HIP[1] - ANKLE[1]; // hip joint to ankle joint, the height of the leg
      const HEEL = 0.052; // the back of the boot, behind the ankle's ground point
      /** The leg angle (degrees) that keeps a foot on its rest spot when the hips move `back` meters. */
      const plant = (back: number) => Math.asin(Math.max(-1, Math.min(1, back / SHIN))) / DEG;
      k.animation('hit', {
        duration: 0.4,
        loop: false,
        pose: (_t, p) => {
          const h = keys(p, [[0, 0], [0.15, 1], [0.32, 0.85], [0.8, 0]] as const);
          const lift = keys(p, [[0.04, 0], [0.13, 1], [0.24, 0], [0.5, 0], [0.62, 0.7], [0.74, 0]] as const);
          const flop = keys(p, [[0.08, 0], [0.3, 1], [0.5, -0.4], [0.68, 0.15], [0.85, 0]] as const);
          const back = 0.028 * h;
          const lean = plant(back);
          return {
            hips: { move: [0, -legDrop(SHIN, lean), -back], rotate: [0, 5 * h, 0] },
            spine: { rotate: [-6 * h, 0, 0] },
            chest: { rotate: [-10 * h, 6 * h, 3 * h] },
            neck: { rotate: [-6 * h, 0, 0] },
            head: { rotate: [-16 * h, -6 * h, -5 * h] },
            'ear.L': { rotate: [4 * flop, -10 * flop, 6 * flop] },
            'ear.R': { rotate: [4 * flop, 10 * flop, -6 * flop] },
            knot: { rotate: [-14 * flop, 0, 8 * flop] },
            'leg.L': { rotate: [-lean, 0, 0] },
            'foot.L': { rotate: [lean, 0, 0] },
            'leg.R': { rotate: [lean + 16 * lift, 0, 0] },
            'foot.R': { rotate: [-lean - 16 * lift, 0, 0] },
            'upperarm.L': { rotate: [-18 * h, 0, 20 * h] },
            'forearm.L': { rotate: [-16 * h, 0, 0] },
            'upperarm.R': { rotate: [-6 * h, 0, -8 * h] },
            'forearm.R': { rotate: [-6 * h, 0, 0] },
          };
        },
      });

      // ------------------------------------------------------------------ death: a stagger, then a fall on the back
      // The blow snaps the chest back, the goblin slumps forward and wobbles, then tips back over its
      // heels as one piece and lands on its back. The hips stay high enough for the big head: the
      // body rests on the back of the skull and the tunic. The arms are solved by targets in the
      // chest's rest frame and lie out on the ground. The hand opens in the fall and the dagger bone
      // carries the dagger to lie flat beside the right hand. The ears flop down last.
      const { euler } = motion;
      const LIE = 84; // the hips' final tilt back, degrees
      const LIE_Y = 0.125; // the hips' height when the goblin lies on its back
      const ARM_L = { root: SHOULDER, mid: ELBOW, end: WRIST };
      const HAND_CHAIN: readonly V3[] = [...TRUNK, mx(SHOULDER), ELBOW_R, WRIST_R];
      const DROP_AT: V3 = [-0.43, 0.033, -0.28]; // the guard on the ground, the point toward the feet
      const DROP_TURN = quat(orient([], { dir: GRIP_DIR, up: FLAT }, { dir: norm([-0.3, -0.11, 1]), up: [0, 1, 0] }));
      k.animation('death', {
        duration: 1.4,
        loop: false,
        pose: (_t, p) => {
          const hitB = keys(p, [[0, 0], [0.07, 1], [0.18, 0.5], [0.3, 0.2], [0.4, 0]] as const);
          const sag = keys(p, [[0.1, 0], [0.26, 1], [0.36, 0.8], [0.5, 0]] as const);
          const wob = keys(p, [[0.12, 0], [0.22, 1], [0.32, -0.6], [0.42, 0]] as const);
          const u = Math.min(1, Math.max(0, (p - 0.36) / 0.24)); // the fall speeds up to the impact
          const bounce = keys(p, [[0.6, 0], [0.66, 1], [0.73, 0]] as const);
          const tilt = LIE * u * u - 5 * bounce;
          const fly = keys(p, [[0.36, 0], [0.5, 1], [0.62, 0.2], [0.7, 0]] as const);
          const land = keys(p, [[0.44, 0], [0.62, 1]] as const);
          const loose = keys(p, [[0.44, 0], [0.6, 1]] as const);
          const earUp = keys(p, [[0.36, 0], [0.54, 1], [0.62, 1], [0.7, 0]] as const);
          const earDown = keys(p, [[0.62, 0], [0.72, 1.15], [0.8, 0.92], [0.88, 1]] as const);
          // The stagger: the hips give way backward over planted feet.
          const back = 0.022 * hitB;
          const lean = plant(back);
          // The fall: a rigid tip over the back of the heels, until the hips reach their lying height.
          const a = tilt * DEG;
          const hipsY = Math.max(LIE_Y, HIPS_AT[1] * Math.cos(a) + HEEL * Math.sin(a));
          const hipsMove: V3 = [0, hipsY - HIPS_AT[1] - legDrop(SHIN, lean), -HEEL - HIPS_AT[1] * Math.sin(a) + HEEL * Math.cos(a) - back];
          const legs = 16 * Math.min(1, Math.max(0, (tilt - 66) / 18)); // the legs come down once the hips hold
          const hipsR: V3 = [-tilt, 0, 0];
          const spineR: V3 = [-8 * hitB + 6 * sag, 0, 4 * wob];
          const chestR: V3 = [-10 * hitB + 5 * sag, 6 * hitB, 5 * wob];
          // The wrists: flung back by the blow, slumped, flung out in the fall, then out on the ground.
          const standR = add(add(add(WRIST_R, [-0.05, 0.02, -0.05], hitB), [0, -0.07, -0.03], sag), [-0.07, 0, 0.04], fly);
          const armR = reach(ARM_R, lerp(standR, [-0.29, 0.42, -0.06], land), lerp(ELBOW_R, [-0.27, 0.38, -0.2], land));
          const standL = add(add(add(WRIST, [0.05, 0.05, 0.06], hitB), [0, -0.02, 0.03], sag), [0.07, 0.06, 0.08], fly);
          const armL = reach(ARM_L, lerp(standL, [0.29, 0.42, -0.06], land), lerp(ELBOW, [0.27, 0.38, -0.2], land));
          // The dagger: attached to the posed hand until the hand opens, then it drops to the ground.
          const handQ = quat(hipsR).multiply(quat(spineR)).multiply(quat(chestR)).multiply(quat(armR.upper)).multiply(quat(armR.lower));
          const held = add(follow(HAND_CHAIN, [hipsR, spineR, chestR, armR.upper, armR.lower, [0, 0, 0]], GUARD), hipsMove);
          const drop = keys(p, [[0.44, add(DROP_AT, [0, 0.12, 0])], [0.6, DROP_AT], [0.65, add(DROP_AT, [0, 0.02, 0])], [0.7, DROP_AT]] as const);
          const inv = handQ.clone().invert();
          const d = new THREE.Vector3(...add(lerp(held, drop, loose), held, -1)).applyQuaternion(inv);
          return {
            hips: { move: hipsMove, rotate: hipsR },
            spine: { rotate: spineR },
            chest: { rotate: chestR },
            neck: { rotate: [-8 * hitB + 5 * sag, 0, 0] },
            head: { rotate: [-16 * hitB + 8 * sag + 6 * land, -8 * hitB, 8 * wob + 6 * land] },
            'ear.L': { rotate: [0, -6 * hitB - 14 * earUp + 3 * earDown, 5 * wob + 8 * earUp - 5 * earDown] },
            'ear.R': { rotate: [0, 6 * hitB + 14 * earUp - 3 * earDown, -5 * wob - 8 * earUp + 5 * earDown] },
            knot: { rotate: [-12 * hitB, 0, 10 * fly + 6 * wob] },
            'upperarm.L': { rotate: armL.upper },
            'forearm.L': { rotate: armL.lower },
            'upperarm.R': { rotate: armR.upper },
            'forearm.R': { rotate: armR.lower },
            dagger: { move: [d.x, d.y, d.z], rotate: euler(inv.clone().multiply(handQ.clone().slerp(DROP_TURN, loose))) },
            'leg.L': { rotate: [-lean + legs, 0, 8 * land] },
            'leg.R': { rotate: [-lean + legs, 0, -8 * land] },
            'foot.L': { rotate: [lean, 20 * land, 0] },
            'foot.R': { rotate: [lean, -20 * land, 0] },
          };
        },
      });

      // ------------------------------------------------------------------ taunt: point, hop, twirl
      // Played when the goblin first sees the player. It points the dagger straight at the player,
      // the left fist on the hip; it hops from foot to foot twice, the head cocked and the ears
      // flicking; then it flips the blade up, spins it once in the fingers, and returns to rest.
      // The right fist center follows a path in world space that rides with the hops; each frame
      // converts it into the chest's rest frame, reach solves the arm, and orient turns the fist.
      // The spin turns the `dagger` bone 360 degrees about the hand's axis (wrist to fist center),
      // through the fist center, so the grip stays in the fingers.
      const FIST_OFF: V3 = [FIST_R[0] - WRIST_R[0], FIST_R[1] - WRIST_R[1], FIST_R[2] - WRIST_R[2]];
      const HAND_AXIS = norm(FIST_OFF);
      const Q_REST = new THREE.Quaternion();
      const Q_POINT = quat(orient([], { dir: GRIP_DIR, up: FLAT }, { dir: [0, 0, 1], up: [1, 0, 0] }));
      const Q_SPIN = quat(orient([], { dir: HAND_AXIS, up: GRIP_DIR }, { dir: norm([-0.1, 0, 1]), up: norm([-0.25, 1, 0]) }));
      // The hops. The hips' height is a cubic Hermite curve through knots [phase, meters, slope per
      // phase]: each flight is an exact parabola (peak HOP, FLY phases long), and the ground parts
      // carry the landing speed into the crouch and build the take-off speed out of it.
      const HOP = 0.075;
      const FLY = 0.11;
      const V = (4 * HOP) / FLY;
      const HIPS_Y: readonly (readonly [number, number, number])[] = [
        [0.15, 0, 0], // standing, the dagger pointed
        [0.215, -0.034, 0], // the crouch on both knees
        [0.25, 0, V], // take-off from the right foot
        [0.305, HOP, 0],
        [0.36, 0, -V], // the left foot lands
        [0.395, -0.035, 0], // the left knee absorbs it
        [0.43, 0, V], // take-off from the left foot
        [0.485, HOP, 0],
        [0.54, 0, -V], // the right foot lands
        [0.575, -0.032, 0], // the right knee absorbs it
        [0.65, 0, 0], // the left foot is down; the goblin stands up
      ];
      const hipsY = (p: number) => {
        if (p <= HIPS_Y[0]![0] || p >= HIPS_Y[HIPS_Y.length - 1]![0]) return 0;
        let i = 0;
        while (p > HIPS_Y[i + 1]![0]) i++;
        const [t0, y0, m0] = HIPS_Y[i]!;
        const [t1, y1, m1] = HIPS_Y[i + 1]!;
        const s = t1 - t0;
        const u = (p - t0) / s;
        const u2 = u * u;
        const u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * m0 * s + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * m1 * s;
      };
      const TUCK = 0.075; // the tucked ankle, above its rest height in the hips' frame
      /**
       * One leg, solved by its ankle's world target. The target converts into the hips' rest frame,
       * reach bends the knee forward, and the foot gets the opposite turn (plus `pitch`, toe down)
       * so the sole stays level.
       */
      const legTo = (right: boolean, ankleW: V3, pitch: number, hipsR: V3, hipsMove: V3) => {
        const f = (v: V3) => (right ? mx(v) : v);
        const qH = quat(hipsR);
        const t = new THREE.Vector3(ankleW[0] - HIPS_AT[0] - hipsMove[0], ankleW[1] - HIPS_AT[1] - hipsMove[1], ankleW[2] - HIPS_AT[2] - hipsMove[2])
          .applyQuaternion(qH.clone().invert());
        const leg = reach({ root: f(HIP), mid: f(KNEE), end: f(ANKLE) }, add(HIPS_AT, [t.x, t.y, t.z]), f([HIP[0] + 0.02, KNEE[1], 0.3]));
        const foot = euler(qH.multiply(quat(leg.upper)).multiply(quat(leg.lower)).invert().multiply(quat([pitch, 0, 0])));
        return { leg: leg.upper, shin: leg.lower, foot };
      };
      k.animation('taunt', {
        duration: 1.4,
        loop: false,
        pose: (_t, p) => {
          const up = keys(p, [[0, 0], [0.14, 1]] as const); // rest to the point
          const jab = keys(p, [[0.12, 0], [0.17, 1], [0.24, 0]] as const); // "you!": a short thrust
          const flip = keys(p, [[0.58, 0], [0.67, 1]] as const); // the point to the blade up
          const spin = keys(p, [[0.66, 0], [0.84, 1]] as const); // 0.25 s, one full turn
          const down = keys(p, [[0.82, 0], [1, 1]] as const); // back to rest
          const akimbo = keys(p, [[0, 0], [0.14, 1], [0.82, 1], [1, 0]] as const);
          const cock = keys(p, [[0.06, 0], [0.2, 1], [0.8, 1], [1, 0]] as const); // the head tilt, the lean back
          // Foot to foot: +1 stands on the left foot with the right foot tucked up, -1 the reverse.
          // Two hops (right to left, left to right), then the left foot steps down.
          const side = keys(p, [[0.2, 0], [0.3, 1], [0.4, 1], [0.48, -1], [0.56, -1], [0.64, 0]] as const);
          const h = hipsY(p);
          const land = Math.min(1, Math.max(0, -h / 0.035)); // the crouch: 1 on a fully bent knee
          const env = keys(p, [[0.16, 0], [0.22, 1], [0.58, 1], [0.66, 0]] as const);
          const flick = env * Math.sin((2 * Math.PI * (p - 0.2)) / 0.18); // one flick back and forth per hop
          // The legs: the hips tilt up on the side of the free leg and shift over the stance foot.
          // A leg on the ground keeps its ankle on the rest spot (the hips' drop bends the knee); in
          // the air it hangs a little bent below the hips. The take-off leg tucks up behind (the
          // knee bent, the heel up) until it reaches down for the next landing.
          const hipsR: V3 = [0, 0, -5 * side];
          const hipsMove: V3 = [0.01 * side, h, 0];
          const tuckL = keys(p, [[0.43, 0], [0.47, 1], [0.56, 1], [0.62, 0]] as const);
          const tuckR = keys(p, [[0.25, 0], [0.29, 1], [0.44, 1], [0.51, 0]] as const);
          const ankle = (a: number, s: number): V3 => [
            0.012 * a * s,
            a * (h + TUCK) + (1 - a) * 0.9 * Math.max(0, h),
            -0.025 * a,
          ];
          const legsL = legTo(false, add(ANKLE, ankle(tuckL, 1)), 10 * tuckL, hipsR, hipsMove);
          const legsR = legTo(true, add(mx(ANKLE), ankle(tuckR, -1)), 10 * tuckR, hipsR, hipsMove);
          // The goblin leans back while it points and hops, and stands up straight for the spin.
          const spineR: V3 = [-4 * cock * (1 - flip) + 3 * land, 0, 3 * side];
          const chestR: V3 = [-3 * cock * (1 - flip), 10 * up * (1 - flip), 0]; // the right shoulder leads the point
          const frame = chestFrame([hipsR, spineR, chestR], hipsMove);
          // The right fist: rest, the point (with the jab), the level forearm for the spin, rest.
          const pointAt = add(FIST_POINT, [0, 0, 0.025], jab);
          const fist = add(lerp(lerp(lerp(FIST_R, pointAt, up), FIST_SPIN, flip), FIST_R, down), hipsMove);
          const turn = Q_REST.clone().slerp(Q_POINT, up).slerp(Q_SPIN, flip).slerp(Q_REST, down);
          const off = new THREE.Vector3(...FIST_OFF).applyQuaternion(turn);
          const wrist: V3 = [fist[0] - off.x, fist[1] - off.y, fist[2] - off.z];
          const pole = lerp(lerp(lerp(ELBOW_R, POLE_POINT, up), POLE_SPIN, flip), ELBOW_R, down);
          const arm = reach(ARM_R, frame.point(wrist), frame.point(add(pole, hipsMove)));
          const dirW = new THREE.Vector3(...GRIP_DIR).applyQuaternion(turn);
          const upW = new THREE.Vector3(...FLAT).applyQuaternion(turn);
          const hand = orient(
            [arm.upper, arm.lower],
            { dir: GRIP_DIR, up: FLAT },
            { dir: frame.dir([dirW.x, dirW.y, dirW.z]), up: frame.dir([upW.x, upW.y, upW.z]) },
          );
          // The twirl: the dagger turns about the hand's axis through the fist center.
          const twirl = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...HAND_AXIS), 2 * Math.PI * spin);
          const g = new THREE.Vector3(GUARD[0] - FIST_R[0], GUARD[1] - FIST_R[1], GUARD[2] - FIST_R[2]).applyQuaternion(twirl);
          const armL = reach(ARM_L, lerp(WRIST, WRIST_HIP, akimbo), lerp(ELBOW, POLE_HIP, akimbo));
          return {
            hips: { move: hipsMove, rotate: hipsR },
            spine: { rotate: spineR },
            chest: { rotate: chestR },
            neck: { rotate: [4 * land, 0, 0] },
            // The head cocks to its left, away from the blade, the chin a little down: a sly grin.
            head: { rotate: [5 * cock, 0, -10 * cock - 3 * side] },
            'ear.L': { rotate: [0, 22 * flick, 8 * up * (1 - down) - 6 * land + 8 * flick] },
            'ear.R': { rotate: [0, -22 * flick, -8 * up * (1 - down) + 6 * land - 8 * flick] },
            knot: { rotate: [12 * env * Math.sin((2 * Math.PI * (p - 0.24)) / 0.18), 0, 6 * side] },
            'upperarm.R': { rotate: arm.upper },
            'forearm.R': { rotate: arm.lower },
            'hand.R': { rotate: hand },
            dagger: { move: [FIST_R[0] + g.x - GUARD[0], FIST_R[1] + g.y - GUARD[1], FIST_R[2] + g.z - GUARD[2]], rotate: euler(twirl) },
            'upperarm.L': { rotate: armL.upper },
            'forearm.L': { rotate: armL.lower },
            'leg.L': { rotate: legsL.leg },
            'shin.L': { rotate: legsL.shin },
            'foot.L': { rotate: legsL.foot },
            'leg.R': { rotate: legsR.leg },
            'shin.R': { rotate: legsR.shin },
            'foot.R': { rotate: legsR.foot },
          };
        },
      });
      }
    },
  });
}
