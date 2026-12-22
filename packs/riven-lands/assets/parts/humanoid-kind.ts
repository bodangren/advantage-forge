import { humanoidAsset } from '../../../../assets/parts/humanoid-kind.js';
import type { ArmJoints, HumanoidKind, HumanoidProportions, HumanoidShape } from '../../../../assets/parts/humanoid-kind.js';
import { Sdf, profile, sdf } from '../../../../src/index.js';
import type { AssetDefinition } from '../../../../src/index.js';

/**
 * The Riven Lands humanoid kind: the shared humanoid factory with the 1.6 m, 5-head adult
 * proportions of `packs/riven-lands/fit.md`. The skeleton, clip names, loop flags, and socket bones
 * stay those of the Chibi Quest kind. The wrapper carves the jaw for a short visible neck, repaints
 * the face as an adult face, builds the tunic in the cloth slot colour with a crisp belt, and adds
 * a Riven-sized hair body, because the shared face, trim, and hair sizes are written for the chibi
 * head.
 */

type V3 = readonly [number, number, number];

const pair = (s: Sdf): Sdf => s.mirror('x');

/** The Riven Lands base proportions (meters, character frame, left side x > 0). */
export const RIVEN: HumanoidProportions = {
  headY: 1.44,
  head: [0.13, 0.16, 0.15],
  eye: [0.055, 1.43],
  face: {
    // High, flat cheekbones: a small sphere at y 1.42 that only widens the sides (no puffy lobe).
    cheekAt: [0.097, 1.42, 0.03],
    cheekR: 0.042,
    chinSize: [0.04, 0.026, 0.042],
    chinAt: [0, 1.322, 0.036],
    noseY: 1.39,
    earAt: [0.122, 1.4, -0.01],
    browY: 1.49,
    smileY: 1.345,
    blushY: 1.42,
  },
  // A slim neck whose capsule enters the head; the jaw carve in paintSkin exposes it.
  neck: { y0: 1.19, y1: 1.32, r: 0.034 },
  bones: {
    hips: [0, 0.8, 0],
    spine: [0, 0.96, 0],
    chest: [0, 1.12, 0],
    neck: [0, 1.24, -0.01],
    head: [0, 1.3, -0.01],
    cloak: [0, 1.22, -0.12],
  },
  shoulder: [0.165, 1.26, 0],
  elbow: [0.185, 1, 0.01],
  wrist: [0.2, 0.76, 0.03],
  grip: [0.205, 0.7, 0.04],
  hip: [0.085, 0.78, 0],
  // A wide, relaxed stance (design C): the knees and the ankles stand outside the hips.
  knee: [0.122, 0.43, 0.01],
  ankle: [0.156, 0.08, 0],
  split: 0.03,
  limb: { upper: [0.039, 0.035], fore: [0.038, 0.024], thigh: 0.026, shin: 0.03 },
  fist: {
    palmSize: [0.04, 0.046, 0.044],
    palmAt: [0.205, 0.725, 0.035],
    rollA: [0.192, 0.705, 0.058],
    rollB: [0.197, 0.72, 0.068],
    rollR: 0.015,
    thumbA: [0.218, 0.738, 0.055],
    thumbB: [0.205, 0.73, 0.078],
    thumbR: [0.015, 0.013],
  },
  torso: {
    profile: [
      [0, 1.275],
      [0.055, 1.27],
      [0.09, 1.25],
      [0.12, 1.245],
      [0.13, 1.19],
      [0.12, 1.1],
      [0.108, 1],
      [0.112, 0.9],
      [0.125, 0.82],
      [0.13, 0.76],
      [0.12, 0.72],
      [0, 0.715],
    ],
    hips: [0.7, 0.92],
    spine: [0.9, 1.1],
    chest: [1.08, 1.31],
  },
  foot: { size: [0.04, 0.035, 0.085], y: 0.04, z: 0.045 },
  shirt: {
    sleeveStart: [0.155, 1.255, 0],
    sleeveEnd: [0.17, 1.13, 0.008],
    sleeveR: [0.046, 0.04],
    // The custom tunic in extra() paints no collar or hem trim; keep the values at the torso top
    // and hem so the kind table stays truthful.
    collarY: 1.275,
    hemY: 0.715,
    belt: [0.94, 0.99],
  },
  // A low, narrow waist: the trousers stay inside the pinned tunic hem (torso radius 0.13 at y 0.76)
  // so no trouser hump shows above the hem.
  pants: {
    thighR: 0.035,
    shinR: [0.042, 0.036],
    cuff: [0.09, 0.1, 0.005],
    hipsSize: [0.08, 0.042, 0.066],
    hipsY: 0.732,
  },
  shoe: {
    cylinder: [0.05, 0.07, 0.018],
    cylinderY: 0.06,
    toeSize: [0.056, 0.05, 0.098],
    toeAt: [0, 0.048, 0.045],
    soleTop: 0.016,
    scale: 1.15,
  },
  clips: {
    leg: 0.79,
    stride: 3.2,
    lift: 2,
    foreSwing: 0,
    heelZ: -0.055,
    toeZ: 0.165,
    reach: (p: V3): V3 => [-0.165 + (p[0] + 0.13) * 2.8, 1.26 + (p[1] - 0.385) * 2.8, p[2] * 2.8],
  },
};

// ----------------------------------------------------------------------------- Riven face


/**
 * Cut the underside of the head to a jaw line (about y 1.303) outside the neck column. The pinned
 * head ellipsoid reaches y 1.28 and the pinned torso top reaches y 1.275, so without this cut the
 * chin rests on the collar and no neck shows. The cut keeps the neck capsule and leaves a clean
 * taper from the cheekbones to the chin.
 */
function carveJaw(skin: Sdf): Sdf {
  const neck = sdf.capsule([0, RIVEN.neck.y0, -0.01], [0, RIVEN.neck.y1 + 0.02, -0.01], RIVEN.neck.r + 0.006);
  const jaw = sdf.ellipsoid([0.16, 0.05, 0.13]).at(0, 1.253, 0.03);
  return skin.smoothSubtract(0.008, sdf.subtract(jaw, neck));
}

function rivenFace(skin: Sdf, h: HumanoidShape): Sdf {
  // Taper the jaw below the cheekbones. Keep the crown and the neck intact.
  const jaw = pair(sdf.box([0.15, 0.17, 0.18], 0.035).rotateZ(-34).at(0.172, 1.307, 0.159));
  const face = skin.smoothSubtract(0.018, jaw);
  const [x, y] = h.joints.EYE;
  // Larger eyes: a wider white and a taller iris than the chibi-shaped default.
  const eye = pair(sdf.ellipsoid([0.031, 0.015, 0.08]).rotateZ(7).at(x, y, 0.132));
  const iris = pair(sdf.ellipsoid([0.017, 0.019, 0.08]).at(x, y + 0.002, 0.132)).intersect(eye);
  const lid = pair(sdf.chain([[0.031, 1.432, 0.14, 0.002], [0.052, 1.443, 0.13, 0.004],
    [0.073, 1.442, 0.12, 0.004], [0.084, 1.437, 0.115, 0.002]], 0.003).at(0, 0, -0.13).elongate(0, 0, 0.08).at(0, 0, 0.13));
  // Arched brows: the centre rises above the two ends, and the stroke is thicker.
  const brow = pair(sdf.chain([[0.02, 1.462, 0.14, 0.007], [0.058, 1.472, 0.13, 0.007],
    [0.094, 1.456, 0.11, 0.006]], 0.004).at(0, 0, -0.13).elongate(0, 0, 0.08).at(0, 0, 0.13));
  const mouth = sdf.ellipsoid([0.036, 0.005, 0.045]).at(0, 1.352, 0.12);
  const bridge = sdf.ellipsoid([0.013, 0.036, 0.017]).at(0, 1.404, h.faceZ(0, 1.404) + 0.008).bone('head');
  return face.smoothUnion(0.008, bridge)
    .paintWhere(sdf.box([0.32, 0.26, 0.3]).at(0, 1.415, 0.16), h.tint.skin!)
    .paintWhere(eye, '#e2d4bf')
    .paintWhere(iris, h.tint.iris!)
    .paintWhere(pair(sdf.ellipsoid([0.009, 0.011, 0.06]).at(x, y + 0.002, 0.13)), '#211713')
    .paintWhere(lid, '#24150f')
    .paintWhere(pair(sdf.ellipsoid([0.004, 0.004, 0.05]).at(x + 0.004, y + 0.005, 0.13)), '#fff5de')
    .paintWhere(brow, '#24170f')
    .paintWhere(sdf.ellipsoid([0.032, 0.009, 0.04]).at(0, 1.351, 0.12), '#996052', 0.004)
    .paintWhere(mouth, '#3a1d18');
}

// ----------------------------------------------------------------------------- Riven tunic

/** The muted belt colour fixed on the tunic (low saturation, earth brown). */
const BELT = '#685846';

/**
 * The skin body's bone tags, evaluated at the nearest point of the skin surface. A tunic vertex
 * sits a few millimetres outside the skin, so raw skin tags would favour the nearby arm and leg
 * tags. Projecting each vertex onto the skin surface gives the cloth vertex the same weights as
 * the skin point beneath it, so the two surfaces keep their gap in every pose.
 */
function skinSurfaceTags(skin: Sdf): Sdf['tags'] {
  let lastKey = '';
  let lastQ: V3 | undefined;
  const e = 0.0005;
  const project = (x: number, y: number, z: number): V3 => {
    const key = `${x},${y},${z}`;
    if (key === lastKey && lastQ) return lastQ;
    let p: V3 = [x, y, z];
    for (let step = 0; step < 2; step++) {
      const d = skin.dist(p[0], p[1], p[2]);
      if (Math.abs(d) < 1e-5) break;
      const gx = skin.dist(p[0] + e, p[1], p[2]) - skin.dist(p[0] - e, p[1], p[2]);
      const gy = skin.dist(p[0], p[1] + e, p[2]) - skin.dist(p[0], p[1] - e, p[2]);
      const gz = skin.dist(p[0], p[1], p[2] + e) - skin.dist(p[0], p[1], p[2] - e);
      const l = Math.hypot(gx, gy, gz);
      if (l < 1e-9) break;
      p = [p[0] - (d * gx) / l, p[1] - (d * gy) / l, p[2] - (d * gz) / l];
    }
    lastKey = key;
    lastQ = p;
    return p;
  };
  return skin.tags.map((t) => ({
    bone: t.bone,
    dist: (x: number, y: number, z: number) => {
      const q = project(x, y, z);
      return t.dist(q[0], q[1], q[2]);
    },
  }));
}

/**
 * The lower tunic (the skirt, the hem, the pouch, and the belt) binds to the hips and the spine
 * only. Each arm and leg tag gets a penalty below the waist, which ramps in from y 0.97 to y 0.93.
 * A penalty of 0.3 m puts the arm and leg weights out of the 0.075 m blend window, so the hand
 * and the thigh no longer pull the hem into a tray when the arm swings.
 */
const LOWER_PENALTY = 0.3;
function bindLowerToTrunk(tags: Sdf['tags']): Sdf['tags'] {
  const ramp = (y: number) => LOWER_PENALTY * Math.min(1, Math.max(0, (0.97 - y) / 0.04));
  return tags.map((t) => (t.bone === 'hips' || t.bone === 'spine'
    ? t
    : { bone: t.bone, dist: (x: number, y: number, z: number) => t.dist(x, y, z) + ramp(y) }));
}

function rivenTunic(h: HumanoidShape, skin: Sdf | undefined): Sdf {
  const sleeves = h.perArm((j: ArmJoints) => {
    const [x, y, z] = j.ELBOW;
    const roll = (dy: number, angle: number) => sdf.cylinder(0.063, 0.035, 0.01)
      .rotateZ(angle).at(x, y + dy, z);
    return sdf.union(sdf.cone(RIVEN.shoulder, j.ELBOW, 0.05, 0.042),
      roll(0.04, 12).paint('#a1937a'), roll(0.013, -4).paint('#847762'),
      roll(-0.014, 9).paint('#b0a087')).bone('upperarm.L');
  });
  const skirt = sdf.revolve(profile.polygon([[0, 0.72], [0.184, 0.72], [0.14, 0.94],
    [0.126, 0.97], [0.137, 1.04], [0.137, 1.205], [0.103, 1.25], [0, 1.26]]))
    .scale([1, 1, 0.91]).round(0.005);
  const hem = sdf.cylinder(0.184, 0.144, 0.009).at(0, 0.707, 0)
    .scale([1, 1, 0.76]).paint('#998a73');
  const rope = (y: number, angle: number) => sdf.torus(0.143, 0.012)
    .scale([1, 1, 0.93]).rotateZ(angle).at(0, y, 0);
  const pouch = sdf.box([0.093, 0.127, 0.05], 0.019).at(-0.104, 0.71, 0.14).paint('#633e28');
  const flap = sdf.box([0.098, 0.061, 0.026], 0.012).at(-0.104, 0.744, 0.164).paint('#865735');
  const belt = sdf.union(rope(0.957, 2), rope(0.938, -3),
    sdf.torus(0.151, 0.009).scale([1, 1, 0.94]).rotateZ(11).at(0, 0.906, 0),
    sdf.chain([[-0.044, 0.947, 0.13, 0.018], [-0.085, 0.874, 0.127, 0.01],
      [-0.105, 0.762, 0.153, 0.008]], 0.006)).paint('#977346');
  const tunic = sdf.union(sdf.smoothUnion(0.033, h.weighted(h.torso), skirt, sleeves),
    hem, belt, pouch, flap, sdf.sphere(0.012).at(-0.104, 0.733, 0.178).paint('#c79752'),
    sdf.torus(0.077, 0.012).rotateX(-19).at(0, 1.256, 0.014).paint(BELT));
  return skin ? new Sdf(tunic.dist, tunic.bounds, tunic.color, bindLowerToTrunk(skinSurfaceTags(skin))) : tunic;
}

function rivenHair(): Sdf {
  const mask = sdf.ellipsoid([0.135, 0.146, 0.136]).at(0, 1.397, 0.1);
  const cap = sdf.ellipsoid([0.139, 0.168, 0.158]).at(0, 1.444, -0.004).smoothSubtract(0.018, mask);
  const knot = sdf.ellipsoid([0.065, 0.068, 0.056]).at(0, 1.361, -0.146);
  const braid = sdf.chain([[0, 1.343, -0.152, 0.034], [0.08, 1.332, -0.094, 0.03],
    [0.108, 1.333, 0.01, 0.026], [0.11, 1.305, 0.088, 0.027],
    [0.093, 1.26, 0.115, 0.025], [0.105, 1.22, 0.124, 0.023],
    [0.084, 1.18, 0.132, 0.021], [0.096, 1.14, 0.13, 0.018],
    [0.084, 1.11, 0.134, 0.012], [0.079, 1.079, 0.14, 0.021],
    [0.09, 1.03, 0.143, 0.003]], 0.007);
  return sdf.smoothUnion(0.012, cap, knot, braid)
    .paintWhere(sdf.box([0.075, 0.017, 0.08]).at(0.084, 1.11, 0.134), BELT);
}

// ----------------------------------------------------------------------------- the sculpted body

/**
 * The sculpted adult body (`body: 'sculpted'`): a narrow adult head of about one sixth of the
 * height, sloped shoulders, tapered arms with open curled hands, and creased travel clothes. The
 * joints stay those of `RIVEN`, so the fit table, the sockets, and the clips read one table. The
 * shared kind still builds its cone arms and fists; this table shrinks them so that they sit inside
 * the sculpted limbs. Its round head is cut away above the shoulders. The head table of `RIVEN`
 * stays the envelope of the head items; the built head is smaller (`fit.md`, Built head).
 * A kind without the option (the knight) keeps the plain body.
 */
const SCULPTED: HumanoidProportions = {
  ...RIVEN,
  limb: { upper: [0.002, 0.014], fore: [0.014, 0.01], thigh: RIVEN.limb.thigh, shin: RIVEN.limb.shin },
  fist: {
    palmSize: [0.006, 0.006, 0.006],
    palmAt: [0.201, 0.748, 0.032],
    rollA: [0.201, 0.748, 0.032],
    rollB: [0.202, 0.746, 0.033],
    rollR: 0.004,
    thumbA: [0.201, 0.748, 0.032],
    thumbB: [0.202, 0.746, 0.033],
    thumbR: [0.004, 0.004],
  },
};

/** The skin mesh cell of the sculpted body: the lids, the lips, and the fingers need it. */
const SKIN_DETAIL = 0.003;

/** The eyes of the sculpted head (left side). The eye line lies half way between the chin and the crown. */
const EYE_X = 0.033;
const EYE_Y = 1.466;

type V4 = [number, number, number, number];
/** One crease in the front or back view: from (x0, y0) to (x1, y1), with its height (+ ridge, - furrow). */
type Fold = readonly [number, number, number, number, number];
/** The sum of the creases at (x, y): each is a soft line that fades toward its two ends. */
export function folds(list: readonly Fold[], x: number, y: number, width = 0.0065): number {
  let sum = 0;
  for (const [x0, y0, x1, y1, h] of list) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
    if (d < 4 * width) sum += h * (0.35 + 0.65 * Math.sin(Math.PI * (0.08 + 0.84 * t))) * Math.exp(-((d / width) ** 2));
  }
  return sum;
}
const limb = (points: V4[], k = 0.008): Sdf => sdf.chain(points, k);
const both = (s: Sdf): Sdf => s.mirror('x', 0);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const gauss = (v: number, at: number, width: number) => Math.exp(-(((v - at) / width) ** 2));

/** The fingers hang from the palm and curl round the grip point, so the hand can hold an item. */
function openHand(): Sdf {
  const palm = sdf.ellipsoid([0.019, 0.037, 0.034]).rotateZ(8).at(0.211, 0.724, 0.037);
  const finger = (z: number, len: number, r: number) => limb([
    [0.217, 0.706, z, r * 1.12],
    [0.219, 0.706 - len * 0.55, z + 0.002, r],
    [0.211, 0.706 - len * 0.92, z + 0.004, r * 0.9],
    [0.2, 0.706 - len * 0.98, z + 0.005, r * 0.78],
  ], 0.003);
  const fingers = sdf.union(
    finger(0.065, 0.06, 0.0102),
    finger(0.043, 0.069, 0.0104),
    finger(0.021, 0.064, 0.01),
    finger(0.0, 0.05, 0.0091),
  );
  const thumb = limb([
    [0.204, 0.737, 0.053, 0.0135],
    [0.194, 0.713, 0.072, 0.0105],
    [0.19, 0.689, 0.078, 0.0083],
  ], 0.004);
  return palm.smoothUnion(0.006, fingers).smoothUnion(0.007, thumb)
    .at(-RIVEN.grip[0], 0, -RIVEN.grip[2]).rotateY(-30).at(RIVEN.grip[0], 0, RIVEN.grip[2]);
}

function sculptedArm(): Sdf {
  // The elbow stands out and back of its bone, so the arm hangs loose with a soft bend and a gap to
  // the hips. The shoulder, the fit pose, and the grip point stay those of `RIVEN`.
  const upper = limb([
    [0.14, 1.186, -0.004, 0.022],
    [0.16, 1.136, -0.01, 0.0315],
    [0.178, 1.065, -0.02, 0.0325],
    [0.196, 1.005, -0.025, 0.028],
  ]).bone('upperarm.L');
  const fore = sdf.smoothUnion(0.008,
    limb([
      [0.196, 1.003, -0.025, 0.027],
      [0.208, 0.945, -0.01, 0.0315],
      [0.217, 0.87, 0.012, 0.028],
      [0.218, 0.792, 0.028, 0.0212],
      [0.216, 0.755, 0.032, 0.0205],
    ], 0.012),
    sdf.sphere(0.0165).at(0.196, 1.002, -0.033),
  ).bone('forearm.L');
  return sdf.smoothUnion(0.014, upper, fore).smoothUnion(0.012, openHand().at(HAND_OUT, 0, 0).bone('hand.L')).mirror('x', 0);
}

/** How far the built hand stands outside the grip column (the grip point itself does not move). */
const HAND_OUT = 0.011;

/** The toes turn out by this angle (degrees): the sculpted feet and the sandals share it. */
export const TOE_OUT = 20;
/** The built feet stand this far outside the ankle joint, for a wider stance. The joint does not move. */
export const STANCE_OUT = 0.012;

/** The lower leg and the bare foot inside the wrapped boot. */
function sculptedFeet(): Sdf {
  const [kx, ky, kz] = RIVEN.knee;
  const ax = RIVEN.ankle[0] + STANCE_OUT;
  const shin = limb([[kx, ky, kz, 0.034], [(kx + ax) / 2, 0.255, 0.002, 0.031], [ax, 0.08, -0.004, 0.026]], 0.01)
    .bone('shin.L');
  const toe = (x: number, z: number, r: number) => sdf.capsule([x * 0.7, 0.03, 0.082], [x, 0.0285, z], r);
  const foot = sdf.smoothUnion(0.014,
    sdf.ellipsoid([0.03, 0.031, 0.037]).at(0, 0.046, -0.01),
    sdf.ellipsoid([0.037, 0.022, 0.062]).at(0.002, 0.038, 0.044),
    sdf.capsule([0, 0.08, -0.004], [0, 0.04, 0.01], 0.027),
  ).smoothUnion(0.004, sdf.union(toe(-0.024, 0.132, 0.013), toe(-0.001, 0.128, 0.0112), toe(0.019, 0.121, 0.0104), toe(0.035, 0.111, 0.0096)))
    .rotateY(TOE_OUT).at(ax, 0, 0).bone('foot.L');
  return sdf.smoothUnion(0.012, shin, foot).mirror('x', 0);
}

/**
 * The adult head, chin at y 1.34 and crown at y 1.60: a long cranium, flat high cheekbones over a
 * shallow hollow, a jaw with a corner that runs to a small square chin, a brow ridge over deep eye
 * sockets, a long straight nose, and two full lips with a parted line.
 */
function adultHead(): Sdf {
  const cranium = sdf.ellipsoid([0.089, 0.1, 0.106]).at(0, 1.5, 0);
  const midface = sdf.ellipsoid([0.0765, 0.074, 0.07]).at(0, 1.45, 0.036);
  const jawLine = both(limb([
    [0.064, 1.452, 0.014, 0.018],
    [0.055, 1.402, 0.03, 0.019],
    [0.032, 1.374, 0.069, 0.018],
    [0.008, 1.365, 0.087, 0.0165],
  ], 0.016));
  const lower = sdf.ellipsoid([0.055, 0.045, 0.062]).at(0, 1.398, 0.041);
  const chin = sdf.ellipsoid([0.017, 0.013, 0.015]).at(0, 1.364, 0.09);
  const cheekbone = both(limb([[0.028, 1.431, 0.095, 0.0085], [0.051, 1.441, 0.081, 0.012], [0.067, 1.449, 0.054, 0.009]], 0.008));
  const cheek = both(sdf.ellipsoid([0.023, 0.025, 0.023]).at(0.03, 1.409, 0.077));
  const hollow = both(sdf.ellipsoid([0.015, 0.016, 0.016]).rotateZ(30).at(0.065, 1.399, 0.108));
  const brow = both(limb([[0.006, 1.485, 0.1, 0.006], [0.032, 1.4905, 0.1, 0.0076], [0.061, 1.483, 0.083, 0.006]], 0.006));
  const socket = both(sdf.ellipsoid([0.0205, 0.013, 0.0145]).at(EYE_X, EYE_Y - 0.001, 0.109));
  const eyeball = both(sdf.sphere(0.0172).at(EYE_X, EYE_Y - 0.001, 0.0815));
  const upperLid = both(limb([[0.0145, EYE_Y - 0.0015, 0.096, 0.0022], [0.026, EYE_Y + 0.0086, 0.1014, 0.0027],
    [0.042, EYE_Y + 0.0098, 0.1, 0.0027], [0.056, EYE_Y + 0.0042, 0.09, 0.002]], 0.002));
  const lowerLid = both(limb([[0.017, EYE_Y - 0.0035, 0.096, 0.0016], [0.034, EYE_Y - 0.0083, 0.1, 0.002],
    [0.052, EYE_Y - 0.0015, 0.09, 0.0015]], 0.002));
  const nose = sdf.smoothUnion(0.008,
    limb([[0, 1.482, 0.101, 0.0052], [0, 1.452, 0.109, 0.0054], [0, 1.431, 0.119, 0.0076]], 0.006),
    both(sdf.sphere(0.0062).at(0.0086, 1.4255, 0.108)),
  );
  const nostril = both(sdf.sphere(0.003).at(0.0058, 1.4185, 0.115));
  const upperLip = limb([[-0.021, 1.3925, 0.097, 0.0016], [-0.008, 1.3955, 0.1032, 0.0034], [0, 1.3943, 0.1033, 0.0031],
    [0.008, 1.3955, 0.1032, 0.0034], [0.021, 1.3925, 0.097, 0.0016]], 0.003);
  const lowerLip = limb([[-0.0145, 1.3868, 0.099, 0.0024], [0, 1.3842, 0.1036, 0.0045], [0.0145, 1.3868, 0.099, 0.0024]], 0.004);
  const parting = limb([[-0.024, 1.3912, 0.103, 0.0012], [-0.009, 1.3901, 0.1103, 0.0015], [0, 1.3906, 0.1103, 0.0015],
    [0.009, 1.3901, 0.1103, 0.0015], [0.024, 1.3912, 0.103, 0.0012]], 0.002);
  const underLip = sdf.ellipsoid([0.017, 0.0045, 0.01]).at(0, 1.3755, 0.11);
  const ear = sdf.ellipsoid([0.014, 0.029, 0.019])
    .subtract(sdf.ellipsoid([0.01, 0.017, 0.01]).at(0.012, -0.002, 0.004))
    .rotateX(-8).rotateY(-14).at(0.0875, 1.446, -0.004).mirror('x');

  return cranium
    .smoothUnion(0.022, midface)
    .smoothUnion(0.028, jawLine, lower)
    .smoothUnion(0.016, chin)
    .smoothUnion(0.018, cheek)
    .smoothUnion(0.017, cheekbone)
    .smoothSubtract(0.028, hollow)
    .smoothUnion(0.012, brow)
    .smoothSubtract(0.01, socket)
    .union(eyeball)
    .smoothUnion(0.0028, upperLid, lowerLid)
    .smoothUnion(0.008, nose)
    .smoothSubtract(0.002, nostril)
    .smoothUnion(0.0045, upperLip, lowerLip)
    .smoothSubtract(0.0016, parting)
    .smoothSubtract(0.006, underLip)
    .smoothUnion(0.006, ear);
}

function sculptedSkin(skin: Sdf, h: HumanoidShape, browColor: string): Sdf {
  const neck = sdf.cone([0, 1.19, -0.014], [0, 1.41, -0.008], 0.042, 0.037).bone('neck');
  const throat = sdf.capsule([0, 1.33, 0.016], [0, 1.26, 0.022], 0.012).bone('neck');
  const cords = both(sdf.capsule([0.036, 1.39, -0.006], [0.014, 1.255, 0.022], 0.01)).bone('neck');
  const trapezius = both(limb([[0.022, 1.262, -0.014, 0.018], [0.082, 1.218, -0.01, 0.017], [0.142, 1.196, -0.002, 0.022]], 0.022))
    .bone('chest');
  const trunk = skin.intersect(sdf.halfSpace([0, 1, 0], 1.215))
    .subtract(sdf.box([0.5, 0.44, 0.5]).at(0, 0.16, 0))
    .subtract(sdf.sphere(0.024).at(RIVEN.shoulder[0], RIVEN.shoulder[1] - 0.05, 0).mirror('x', 0));
  const sculpted = trunk
    .smoothUnion(0.025, neck, trapezius)
    .smoothUnion(0.012, throat, cords)
    .smoothUnion(0.009, adultHead().bone('head'))
    .union(sculptedArm(), sculptedFeet());

  const eye = both(sdf.ellipsoid([0.019, 0.011, 0.05]).rotateZ(6).at(EYE_X + 0.0012, EYE_Y - 0.0002, 0.11));
  const iris = both(sdf.sphere(0.0134).at(EYE_X, EYE_Y, 0.098)).intersect(eye);
  const pupil = both(sdf.sphere(0.008).at(EYE_X, EYE_Y, 0.1)).intersect(eye);
  const shine = both(sdf.sphere(0.0025).at(EYE_X + 0.004, EYE_Y + 0.0038, 0.0992));
  const lash = both(limb([[0.0145, EYE_Y - 0.001, 0.099, 0.0019], [0.026, EYE_Y + 0.0078, 0.104, 0.0032],
    [0.042, EYE_Y + 0.009, 0.103, 0.0037], [0.06, EYE_Y + 0.0056, 0.0915, 0.0022]], 0.0015));
  // Dark arched brows: low at the nose, the peak over the outer third, and a short tail down.
  const browHair = both(sdf.extrude(profile.polygon([
    [0.0085, 1.4838], [0.022, 1.4895], [0.043, 1.4962], [0.056, 1.4952], [0.069, 1.485], [0.055, 1.4874], [0.043, 1.4872],
    [0.024, 1.4812], [0.0105, 1.4766],
  ], { smooth: true, samples: 4 }), 0.1).at(0, 0, 0.11));
  return sculpted
    .paintWhere(sdf.box([0.3, 0.4, 0.3]).at(0, 1.45, 0.05), h.tint.skin!)
    .paintWhere(eye, '#9c897c')
    .paintWhere(iris, h.tint.iris!)
    .paintWhere(pupil, '#140c09')
    .paintWhere(shine, '#fff1d8')
    .paintWhere(lash, '#140b08', 0.001)
    .paintWhere(browHair, browColor, 0.0012)
    .paintWhere(both(sdf.sphere(0.0031).at(0.0058, 1.4185, 0.116)), '#4a2a22', 0.002);
}

/** The soft shade of the face under the brow and beside the nose, and the lips. */
function faceShade(skin: Sdf, shade: string, lip: string, parting: string, rim: string, light: string, blush: string): Sdf {
  const under = both(sdf.ellipsoid([0.019, 0.004, 0.05]).at(EYE_X, EYE_Y + 0.0125, 0.11));
  const sides = both(sdf.ellipsoid([0.0028, 0.018, 0.05]).at(0.0105, 1.454, 0.11));
  const lips = sdf.extrude(profile.polygon([
    [-0.0232, 1.3918], [-0.01, 1.398], [0, 1.3967], [0.01, 1.398], [0.0232, 1.3918], [0.0125, 1.3822], [0, 1.3805], [-0.0125, 1.3822],
  ], { smooth: true, samples: 4 }), 0.08).at(0, 0, 0.11);
  const line = sdf.extrude(profile.polygon([
    [-0.025, 1.3916], [-0.01, 1.3913], [0, 1.3918], [0.01, 1.3913], [0.025, 1.3916], [0.01, 1.3892], [0, 1.3897], [-0.01, 1.3892],
  ], { smooth: true, samples: 4 }), 0.08).at(0, 0, 0.11);
  const high = both(sdf.ellipsoid([0.012, 0.005, 0.07]).rotateZ(20).at(0.048, 1.442, 0.09));
  const warm = both(sdf.ellipsoid([0.007, 0.004, 0.07]).rotateZ(22).at(0.043, 1.429, 0.09));
  return skin
    .paintWhere(warm, blush, 0.022)
    .paintWhere(high, light, 0.018)
    .paintWhere(sdf.union(under, sides), shade, 0.007)
    .paintWhere(lips, lip, 0.0025)
    .paintWhere(line, parting, 0.0008)
    .paintWhere(both(sdf.sphere(0.0108).at(EYE_X, EYE_Y, 0.098).subtract(sdf.sphere(0.02).at(EYE_X, EYE_Y - 0.0118, 0.103))), rim, 0.001);
}

/** A loose travel tunic: sloped shoulders, a V neck, creases, thick rolled sleeves, a rope belt, and two worn hems. */
function sculptedTunic(h: HumanoidShape, skin: Sdf | undefined): Sdf {
  const bodice = sdf.revolve(profile.polygon([
    [0, 0.75], [0.132, 0.75], [0.128, 0.82], [0.116, 0.91], [0.109, 0.95], [0.126, 0.99],
    [0.132, 1.05], [0.132, 1.12], [0.126, 1.17], [0.102, 1.228], [0.066, 1.26], [0, 1.272],
  ])).scale([1, 1, 0.82]);
  const shoulder = both(limb([[0.03, 1.242, -0.012, 0.03], [0.088, 1.215, -0.008, 0.033], [0.128, 1.186, -0.002, 0.036]], 0.03))
    .bone('chest');
  const sleeve = both(limb([
    [0.116, 1.19, -0.003, 0.043],
    [0.145, 1.174, -0.005, 0.044],
    [0.164, 1.123, -0.011, 0.041],
    [0.18, 1.062, -0.019, 0.037],
  ], 0.012).bone('upperarm.L'));
  // A worn hem: the cut line rises and falls with two waves round the body, and tilts to one side.
  const hemLine = (x: number, z: number) => {
    const a = Math.atan2(x, z);
    return 0.768 + 0.008 * Math.sin(2 * a + 0.7) + 0.004 * Math.sin(7 * a + 2.1) + 0.05 * x
      - 0.024 * gauss(a, 0.75, 0.2) + 0.016 * gauss(a, -0.45, 0.14) - 0.014 * gauss(a, -2.3, 0.3) + 0.012 * gauss(a, 1.5, 0.12);
  };
  // The torso solid stops inside the under layer, so it does not show through the trousers.
  const torso = h.weighted(h.torso).intersect(sdf.halfSpace([0, -1, 0], -0.775));
  const solid = sdf.smoothUnion(0.035, torso, bodice, shoulder).smoothUnion(0.016, sleeve)
    .displace(0.0075, (x, y, z) => {
      const a = Math.atan2(x, z);
      // Long falls of cloth below the belt.
      const skirt = clamp01((0.925 - y) / 0.06) * Math.sin(7 * a + 16 * y + 1.6 * Math.sin(3 * a));
      // The blouse over the belt: slanted gathers.
      const blouse = gauss(y, 0.99, 0.038) * Math.sin(9 * a + 85 * y + 1.5 * Math.sin(4 * a));
      // Long diagonal pulls from the belt knot toward each armpit; the back falls from the shoulders.
      const pull = z > 0
        ? folds([[-0.04, 0.985, 0.1, 1.1, 1], [-0.02, 0.975, 0.11, 1.05, -0.8], [-0.05, 0.99, 0.045, 1.12, -0.7],
          [-0.06, 0.99, -0.115, 1.09, 0.9], [-0.075, 0.975, -0.12, 1.035, -0.7], [0.06, 1.15, 0.12, 1.115, 0.6]], x, y)
        : folds([[-0.09, 1.16, 0.01, 1.0, 0.8], [0.095, 1.15, 0.035, 0.99, -0.8], [0.02, 1.12, -0.05, 0.98, -0.6]], x, y, 0.008);
      const armpit = gauss(y, 1.13, 0.045) * gauss(Math.abs(x), 0.135, 0.035) * Math.sin(120 * y + 90 * Math.abs(x));
      const elbow = gauss(y, 1.09, 0.025) * clamp01((Math.abs(x) - 0.14) / 0.03) * Math.sin(210 * y + 3 * a);
      return 0.6 * skirt + 0.45 * blouse + 0.6 * pull + 0.3 * armpit + 0.4 * elbow;
    })
    .subtract(sdf.extrude(profile.polygon([[-0.042, 1.31], [0.042, 1.31], [0.004, 1.208], [-0.004, 1.208]]), 0.2).at(0, 0, 0.1));
  const trunk = new Sdf(
    (x, y, z) => Math.max(solid.dist(x, y, z), (hemLine(x, z) - y) * 0.9),
    solid.bounds,
    solid.color,
    solid.tags,
  ).paintWhere(sdf.extrude(profile.polygon([[-0.053, 1.31], [0.053, 1.31], [0.006, 1.192], [-0.006, 1.192]]), 0.2).at(0, 0, 0.1), '#7d7059', 0.0015);

  // The under layer shows below the tunic hem, with its own uneven edge.
  const underSolid = sdf.revolve(profile.polygon([[0, 0.7], [0.128, 0.7], [0.126, 0.8], [0, 0.8]]))
    .scale([1, 1, 0.8])
    .displace(0.005, (x, y, z) => Math.sin(8 * Math.atan2(x, z) + 30 * y));
  const under = new Sdf(
    (x, y, z) => {
      const a = Math.atan2(x, z);
      const edge = 0.728 + 0.009 * Math.sin(3 * a + 1.9) + 0.005 * Math.sin(8 * a) - 0.03 * x;
      return Math.max(underSolid.dist(x, y, z), (edge - y) * 0.9);
    },
    underSolid.bounds,
  ).paint('#8d7f68');
  const collar = sdf.torus(0.045, 0.0085).rotateX(-14).at(0, 1.268, -0.012)
    .subtract(sdf.box([0.082, 0.08, 0.1]).at(0, 1.27, 0.07))
    .paint('#7d7059').bone('chest');

  // The sleeves are turned back twice above each elbow: a soft, creased, uneven roll of the under cloth.
  const roll = (y: number, tilt: number, r: number, height: number, color: string) =>
    sdf.cylinder(r, height, height * 0.45).rotateZ(tilt).at(0.181 + (1.064 - y) * 0.3, y, -0.022)
      .displace(0.0042, (x, yy, z) => Math.sin(150 * (yy - y) + 2 * Math.atan2(x - 0.186, z + 0.02) + 1.4 * Math.sin(3 * Math.atan2(x - 0.186, z + 0.02))), 1.3)
      .paint(color);
  const cuffs = both(sdf.union(roll(1.056, 20, 0.0405, 0.038, '#817660'), roll(1.029, 2, 0.038, 0.031, '#908470')).bone('upperarm.L'));

  // The rope belt: two twisted turns, a knot, and two cords down to the pouch.
  const twist = (s: Sdf) => s.displace(0.0022, (x, y, z) => Math.sin(46 * Math.atan2(x, z) + 520 * y));
  const turn = (y: number, tilt: number) => sdf.torus(0.118, 0.011).rotateZ(tilt).at(0, y, 0).scale([1, 1, 0.85]);
  const knot = sdf.smoothUnion(0.008,
    sdf.ellipsoid([0.026, 0.019, 0.017]).rotateZ(24).at(-0.028, 0.944, 0.104),
    sdf.ellipsoid([0.017, 0.022, 0.016]).rotateZ(-30).at(-0.05, 0.932, 0.1),
  );
  const cord = (points: V4[]) => limb(points, 0.004);
  const cords = sdf.union(
    cord([[-0.035, 0.937, 0.112, 0.0085], [-0.064, 0.886, 0.122, 0.0075], [-0.08, 0.82, 0.136, 0.007]]),
    cord([[-0.048, 0.932, 0.108, 0.0075], [-0.09, 0.88, 0.118, 0.007], [-0.094, 0.82, 0.136, 0.0065]]),
    cord([[-0.022, 0.932, 0.114, 0.0075], [-0.014, 0.87, 0.124, 0.0068], [-0.024, 0.8, 0.136, 0.0085]]),
  );
  const belt = sdf.union(twist(sdf.union(turn(0.958, 3), turn(0.936, -3))), knot, twist(cords)).paint('#7d6038');
  const bag = sdf.box([0.078, 0.112, 0.028], 0.013).smoothUnion(0.012, sdf.ellipsoid([0.044, 0.04, 0.019]).at(0, -0.03, 0));
  const flap = sdf.box([0.084, 0.052, 0.035], 0.016).at(0, 0.034, 0.002).paint('#6e4527');
  const emblem = sdf.torus(0.017, 0.0048).rotateX(90).union(sdf.sphere(0.008)).at(0, -0.016, 0.019).paint('#a57d45');
  const pouch = sdf.union(bag.paint('#4f3120'), flap, emblem).rotateY(-18).at(-0.086, 0.762, 0.132);

  const tie = both(limb([[0.038, 1.264, 0.042, 0.0028], [0.022, 1.218, 0.094, 0.0028], [0.002, 1.19, 0.11, 0.0028]], 0.002))
    .paint('#2e1f15');
  const bead = sdf.ellipsoid([0.0115, 0.0145, 0.0085]).at(0, 1.18, 0.115).paint('#7a2a20');

  const tunic = sdf.union(trunk, under, collar, cuffs, belt, pouch, tie, bead);
  return skin ? new Sdf(tunic.dist, tunic.bounds, tunic.color, bindLowerToTrunk(skinSurfaceTags(skin))) : tunic;
}

// ----------------------------------------------------------------------------- the hair

/** The hair lies on this ellipsoid, a little outside the cranium. */
const SCALP_AT: V3 = [0, 1.5, -0.002];
const SCALP: V3 = [0.0955, 0.1065, 0.113];

/** The point of the scalp in the direction of `d`, lifted by `lift` meters. */
function onScalp(d: V3, lift: number): V3 {
  const q = Math.hypot(d[0] / SCALP[0], d[1] / SCALP[1], d[2] / SCALP[2]);
  const l = Math.hypot(d[0], d[1], d[2]);
  return [0, 1, 2].map((i) => SCALP_AT[i]! + d[i]! / q + (lift * d[i]!) / l) as unknown as V3;
}

/** The direction from the scalp centre to a point. */
const towards = (p: V3): V3 => [p[0] - SCALP_AT[0], p[1] - SCALP_AT[1], p[2] - SCALP_AT[2]];

/** One lock: a tapered chain that sweeps over the scalp from `from`, past `over`, to `to`. */
function lockOfHair(from: V3, over: V3, to: V3, radius: number, lift: number): Sdf {
  const [a, b, c] = [towards(from), towards(over), towards(to)];
  const points: V4[] = [];
  const N = 12;
  for (let n = 0; n <= N; n += 1) {
    const t = n / N;
    const d: V3 = [0, 1, 2].map((i) => a[i]! * (1 - t) ** 2 + 2 * b[i]! * t * (1 - t) + c[i]! * t * t) as unknown as V3;
    const swell = Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08));
    const r = radius * (0.45 + 0.55 * swell);
    // The centre lies under the scalp surface, so the crest stands out by `lift` only.
    const p = onScalp(d, lift * swell - r);
    points.push([p[0], p[1], p[2], r]);
  }
  return limb(points, 0);
}

/**
 * A three-strand braid along `path`: each strand weaves side to side once and front to back twice
 * in one pitch, a third of a pitch apart. The braid is thickest at the top.
 */
function braidOf(path: readonly V3[]): { strands: Sdf[]; end: V3 } {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1], p[2] - path[i]![2]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const at = (d: number): V3 => {
    let i = 0;
    while (i < lengths.length - 1 && d > lengths[i]!) d -= lengths[i++]!;
    const t = clamp01(d / lengths[i]!);
    const [a, b] = [path[i]!, path[i + 1]!];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  const unit = (v: V3): V3 => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const PITCH = 0.072;
  const STEP = 0.0095;
  const strands = [0, 1, 2].map((k) => {
    const points: V4[] = [];
    for (let d = 0; d <= total; d += STEP) {
      const p = at(d);
      const ahead = at(Math.min(total, d + 0.02));
      const behind = at(Math.max(0, d - 0.02));
      const tangent = unit([ahead[0] - behind[0], ahead[1] - behind[1], ahead[2] - behind[2]]);
      const out = unit([p[0] - 0.02, 0.1, p[2] + 0.02]);
      const side = unit(cross(tangent, out));
      const front = cross(side, tangent);
      const size = 1 - 0.38 * (d / total);
      const turn = (2 * Math.PI * d) / PITCH + (2 * Math.PI * k) / 3;
      const u = 0.0115 * size * Math.sin(turn);
      const w = 0.0055 * size * Math.sin(2 * turn);
      points.push([
        p[0] + side[0] * u + front[0] * w,
        p[1] + side[1] * u + front[1] * w,
        p[2] + side[2] * u + front[2] * w,
        0.0122 * size,
      ]);
    }
    return limb(points, 0.006);
  });
  return { strands, end: path[path.length - 1]! };
}

/** Dark hair parted in the middle, swept back in locks to a low gather, with a braid over the left shoulder. */
function sculptedHair(shade: (s: number) => string): Sdf {
  // The face window: a hairline high at the middle parting and low in front of the ears.
  const window = sdf.extrude(profile.polygon([
    [0, 1.55], [0.022, 1.542], [0.045, 1.528], [0.062, 1.508], [0.072, 1.484], [0.077, 1.455], [0.076, 1.4], [0.06, 1.3],
    [-0.06, 1.3], [-0.076, 1.4], [-0.077, 1.455], [-0.072, 1.484], [-0.062, 1.508], [-0.045, 1.528], [-0.022, 1.542],
  ], { smooth: true, samples: 4 }), 0.2).at(0, 0, 0.125);
  const cap = sdf.ellipsoid(SCALP).at(...SCALP_AT)
    .smoothSubtract(0.01, window)
    // Below and behind the ears the hair draws in to the nape.
    .smoothSubtract(0.022, sdf.box([0.4, 0.2, 0.4]).at(0, 1.352, 0.085))
    .smoothSubtract(0.02, sdf.box([0.4, 0.2, 0.4]).at(0, 1.31, -0.17));
  const nape = sdf.ellipsoid([0.066, 0.062, 0.058]).at(0.006, 1.452, -0.056);
  const gather = sdf.ellipsoid([0.052, 0.054, 0.046]).at(0.016, 1.408, -0.108);

  const locks: Sdf[] = [];
  const END: V3 = [0.018, 1.41, -0.118];
  // Each row is one lock of a side: where it starts on the hairline or the part, where it passes, and how thick it is.
  const ROWS: readonly (readonly [V3, V3, number, number])[] = [
    [[0.01, 1.597, 0.05], [0.045, 1.6, -0.06], 0.02, 0.0045],
    [[0.014, 1.57, 0.086], [0.07, 1.58, -0.03], 0.017, 0.0055],
    [[0.03, 1.552, 0.09], [0.096, 1.556, -0.004], 0.016, 0.0065],
    [[0.048, 1.535, 0.084], [0.106, 1.526, -0.006], 0.015, 0.006],
    [[0.064, 1.51, 0.071], [0.106, 1.492, -0.022], 0.014, 0.005],
    [[0.006, 1.6, -0.02], [0.04, 1.565, -0.112], 0.02, 0.0045],
    [[0.055, 1.585, -0.03], [0.092, 1.51, -0.08], 0.019, 0.004],
    [[0.076, 1.49, 0.048], [0.094, 1.47, -0.05], 0.014, 0.004],
  ];
  ROWS.forEach(([from, over, radius, lift], i) => {
    for (const side of [1, -1]) {
      const tone = [0, -0.16, -0.03, -0.2, -0.08, -0.14, -0.02, -0.1][(i + (side > 0 ? 0 : 3)) % 8]!;
      locks.push(lockOfHair([from[0] * side, from[1], from[2]], [over[0] * side, over[1], over[2]], END, radius, lift).paint(shade(tone)));
    }
  });
  // One short wisp in front of each ear.
  const wisp = both(limb([[0.064, 1.518, 0.08, 0.008], [0.079, 1.482, 0.068, 0.007], [0.085, 1.446, 0.05, 0.0058],
    [0.082, 1.41, 0.046, 0.0048], [0.086, 1.376, 0.038, 0.004], [0.082, 1.35, 0.04, 0.0028]], 0.006));

  const braid = braidOf([
    [0.028, 1.4, -0.11], [0.07, 1.372, -0.078], [0.086, 1.336, -0.022], [0.087, 1.297, 0.042],
    [0.081, 1.245, 0.094], [0.076, 1.19, 0.118], [0.074, 1.13, 0.123], [0.073, 1.09, 0.125],
  ]);
  const band = sdf.cylinder(0.0165, 0.022, 0.006).at(0.073, 1.082, 0.125).paint(BELT);
  const tassel = sdf.union(
    limb([[0.073, 1.074, 0.125, 0.013], [0.07, 1.045, 0.127, 0.015], [0.066, 1.008, 0.126, 0.004]], 0.004),
    limb([[0.076, 1.074, 0.125, 0.011], [0.084, 1.048, 0.128, 0.011], [0.089, 1.02, 0.127, 0.0035]], 0.003),
  );
  // Fine strands that run from the hairline to the back.
  const skull = sdf.union(cap, nape, gather)
    .smoothUnion(0.003, ...locks)
    .smoothUnion(0.003, wisp);
  return sdf.union(
    skull,
    braid.strands[0]!.paint(shade(-0.04)),
    braid.strands[1]!.paint(shade(-0.16)),
    braid.strands[2]!,
    tassel,
    band,
  );
}

/** A Riven kind: the humanoid kind options, and the sculpted adult body in place of the plain one. */
export interface RivenKind extends HumanoidKind {
  readonly body?: 'sculpted';
}

/** The Riven humanoid kind: every Chibi Quest kind option, on the Riven proportions and face. */
export function rivenHumanoid(kind: RivenKind): AssetDefinition {
  const sculpted = kind.body === 'sculpted';
  const paintSkin = kind.paintSkin;
  const extra = kind.extra;
  const withHair = kind.hair !== false;
  const withShirt = kind.undershirt !== false;
  let skinShape: Sdf | undefined;
  let browColor = '#1c110d';
  let hairShade: (s: number) => string = () => '#000000';
  const definition = humanoidAsset({
    ...kind,
    hair: false,
    undershirt: false,
    proportions: sculpted ? SCULPTED : RIVEN,
    paintSkin(skin, h) {
      const repainted = sculpted ? sculptedSkin(skin, h, browColor) : rivenFace(carveJaw(skin), h);
      const out = paintSkin ? paintSkin(repainted, h) : repainted;
      skinShape = out;
      return out;
    },
    extra(k, h) {
      if (withShirt)
        k.body('undershirt', sculpted ? sculptedTunic(h, skinShape) : rivenTunic(h, skinShape), {
          color: k.tint('cloth'),
          roughness: 0.85,
        });
      if (withHair)
        k.body('hair', sculpted ? sculptedHair(hairShade) : rivenHair(), {
          color: k.tint('hair'),
          roughness: sculpted ? 0.52 : 0.6,
          detail: sculpted ? 0.0038 : 0.004,
          bone: 'head',
        });
      extra?.(k, h);
    },
  });
  if (!sculpted) return definition;
  return {
    ...definition,
    build: (k) => {
      hairShade = (s) => k.tint('hair', s);
      browColor = k.tint('hair', { color: '#231710', follow: 0.6 });
      definition.build({
        ...k,
        body: (name, shape, options) =>
          name === 'skin'
            ? k.body(name, faceShade(shape, k.tint('skin', -0.1),
              k.tint('skin', { color: '#743a30', follow: 0.6 }), k.tint('skin', -0.62), k.tint('eyes', -0.55), k.tint('skin', 0.03),
              k.tint('skin', { color: '#8f5039', follow: 0.6 })),
              { ...options, detail: SKIN_DETAIL })
            : k.body(name, shape, options),
      });
    },
  };
}
