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
  knee: [0.088, 0.43, 0.01],
  ankle: [0.09, 0.08, 0],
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
 * The sculpted adult body (`body: 'sculpted'`): sloped shoulders, tapered arms with open curled
 * hands, and a face with a brow, eye sockets, eyeballs, a nose, lips, a chin, and a jaw. The joints
 * stay those of `RIVEN`, so the fit table, the sockets, and the clips do not change. The shared kind
 * still builds its cone arms and fists; this table shrinks them so that they sit inside the sculpted
 * limbs. A kind without the option (the knight) keeps the plain body.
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
const SKIN_DETAIL = 0.0032;

type V4 = [number, number, number, number];
/** The sculpted boots and feet stand this far outside the ankle joint, for a surer stance. */
export const STANCE = 0.012;
const limb = (points: V4[], k = 0.008): Sdf => sdf.chain(points, k);

/** The front-view outline of the head, chin to crown (the right half mirrors the left). */
const FACE_MOLD = profile.polygon([
  [0, 1.303], [0.03, 1.307], [0.056, 1.323], [0.078, 1.348], [0.094, 1.378], [0.103, 1.413],
  [0.108, 1.455], [0.111, 1.5], [0.106, 1.535], [0.09, 1.566], [0.058, 1.595], [0.025, 1.615], [-0.025, 1.615],
  [-0.058, 1.595], [-0.09, 1.566], [-0.106, 1.535], [-0.111, 1.5], [-0.108, 1.455], [-0.103, 1.413], [-0.094, 1.378],
  [-0.078, 1.348], [-0.056, 1.323], [-0.03, 1.307],
], { smooth: true, samples: 4 });

/** The fingers hang from the palm and curl round the grip point, so the hand can hold an item. */
function openHand(): Sdf {
  const palm = sdf.ellipsoid([0.017, 0.035, 0.033]).rotateZ(8).at(0.209, 0.724, 0.037);
  const finger = (z: number, len: number, r: number) => limb([
    [0.214, 0.706, z, r * 1.12],
    [0.213, 0.706 - len * 0.55, z + 0.002, r],
    [0.2, 0.706 - len * 0.9, z + 0.004, r * 0.92],
    [0.187, 0.706 - len * 0.93, z + 0.005, r * 0.82],
  ], 0.003);
  const fingers = sdf.union(
    finger(0.061, 0.054, 0.0096),
    finger(0.041, 0.06, 0.0098),
    finger(0.021, 0.056, 0.0095),
    finger(0.003, 0.044, 0.0086),
  );
  const thumb = limb([
    [0.202, 0.737, 0.053, 0.0135],
    [0.191, 0.713, 0.072, 0.0105],
    [0.185, 0.691, 0.077, 0.0083],
  ], 0.004);
  return palm.smoothUnion(0.006, fingers).smoothUnion(0.007, thumb);
}

function sculptedArm(): Sdf {
  const upper = limb([
    [0.152, 1.202, -0.004, 0.03],
    [0.178, 1.14, -0.008, 0.037],
    [0.19, 1.065, -0.012, 0.031],
    [0.196, 1.005, -0.012, 0.025],
  ]).bone('upperarm.L');
  const fore = sdf.smoothUnion(0.008,
    limb([
      [0.196, 1.0, -0.01, 0.0255],
      [0.205, 0.945, 0.004, 0.0355],
      [0.208, 0.87, 0.019, 0.029],
      [0.206, 0.792, 0.029, 0.0185],
      [0.204, 0.755, 0.032, 0.019],
    ], 0.012),
    sdf.sphere(0.019).at(0.196, 1.002, -0.022),
  ).bone('forearm.L');
  return sdf.smoothUnion(0.014, upper, fore).smoothUnion(0.012, openHand().bone('hand.L')).mirror('x', 0);
}

/** The lower leg and the bare foot inside the wrapped boot, `STANCE` outside the ankle joint. */
function sculptedFeet(): Sdf {
  const shin = limb([[0.089, 0.43, 0.01, 0.034], [RIVEN.ankle[0] + STANCE * 0.9, 0.27, 0, 0.031],
    [RIVEN.ankle[0] + STANCE, 0.08, -0.004, 0.026]], 0.01).bone('shin.L');
  const toe = (x: number, z: number, r: number) => sdf.capsule([x * 0.7, 0.03, 0.082], [x, 0.0285, z], r);
  const foot = sdf.smoothUnion(0.014,
    sdf.ellipsoid([0.029, 0.031, 0.036]).at(0, 0.046, -0.01),
    sdf.ellipsoid([0.035, 0.022, 0.06]).at(0.002, 0.038, 0.044),
    sdf.capsule([0, 0.08, -0.004], [0, 0.04, 0.01], 0.026),
  ).smoothUnion(0.004, sdf.union(toe(-0.023, 0.13, 0.0125), toe(-0.001, 0.126, 0.0108), toe(0.018, 0.119, 0.01), toe(0.034, 0.109, 0.0094)))
    .rotateY(9).at(RIVEN.ankle[0] + STANCE, 0, 0).bone('foot.L');
  return sdf.smoothUnion(0.012, shin, foot).mirror('x', 0);
}

function sculptedSkin(skin: Sdf, h: HumanoidShape): Sdf {
  const [ex, ey] = [0.051, RIVEN.eye[1]];
  // Carve the round chibi head down to a face outline, and flatten the front into one face plane.
  const sides = sdf.box([0.4, 0.36, 0.4]).at(0, 1.452, 0).subtract(sdf.extrude(FACE_MOLD, 0.6));
  const front = sdf.box([0.3, 0.32, 0.12]).at(0, 1.44, 0.12).subtract(sdf.sphere(0.288).at(0, 1.41, -0.148));
  const carved = skin.smoothSubtract(0.012, sides).smoothSubtract(0.014, front);

  const neck = sdf.cone([0, 1.19, -0.012], [0, 1.345, -0.004], 0.046, 0.04).bone('neck');
  const trapezius = limb([[0.028, 1.244, -0.012, 0.018], [0.09, 1.222, -0.008, 0.017], [0.146, 1.208, -0.002, 0.022]], 0.02)
    .bone('chest').mirror('x', 0);
  const jaw = sdf.smoothUnion(0.02,
    sdf.ellipsoid([0.055, 0.036, 0.06]).at(0, 1.347, 0.056),
    sdf.ellipsoid([0.025, 0.019, 0.023]).at(0, 1.323, 0.093),
  ).bone('head');
  const cheekbone = sdf.ellipsoid([0.03, 0.017, 0.022]).rotateZ(14).at(0.063, 1.404, 0.103).mirror('x', 0);
  const brow = limb([[0.01, 1.456, 0.128, 0.0085], [0.046, 1.462, 0.127, 0.0105], [0.08, 1.453, 0.106, 0.008]], 0.006)
    .mirror('x', 0);
  const body = carved
    .smoothUnion(0.018, neck)
    .smoothUnion(0.025, trapezius)
    .smoothUnion(0.022, jaw, cheekbone)
    .smoothUnion(0.013, brow);

  const socket = sdf.ellipsoid([0.025, 0.0165, 0.02]).at(ex, ey + 0.001, 0.143).mirror('x', 0);
  const eyeball = sdf.sphere(0.02).at(ex, ey, 0.109).mirror('x', 0);
  const upperLid = limb([[0.027, ey + 0.002, 0.1255, 0.004], [0.04, ey + 0.0125, 0.1295, 0.0045],
    [0.058, ey + 0.0135, 0.1285, 0.0045], [0.075, ey + 0.006, 0.119, 0.0038]], 0.002).mirror('x', 0);
  const lowerLid = limb([[0.03, ey - 0.005, 0.123, 0.0028], [0.05, ey - 0.0128, 0.126, 0.003],
    [0.072, ey - 0.003, 0.117, 0.0028]], 0.002).mirror('x', 0);
  const nose = sdf.smoothUnion(0.008,
    limb([[0, 1.445, 0.126, 0.0075], [0, 1.415, 0.14, 0.008], [0, 1.396, 0.151, 0.0105]], 0.006),
    sdf.sphere(0.008).at(0.0105, 1.39, 0.139).mirror('x', 0),
  ).bone('head');
  const lips = limb([[-0.02, 1.359, 0.124, 0.002], [-0.008, 1.3575, 0.1295, 0.0042], [0.008, 1.3575, 0.1295, 0.0042],
    [0.02, 1.359, 0.124, 0.002]], 0.004).bone('head');
  const ear = sdf.ellipsoid([0.024, 0.033, 0.022])
    .subtract(sdf.sphere(0.0135).at(0.022, -0.002, 0.008))
    .rotateY(-16).at(0.1125, 1.412, -0.008).bone('head').mirror('x');

  const sculpted = body
    .smoothSubtract(0.01, socket)
    .union(eyeball.bone('head'))
    .smoothUnion(0.0035, upperLid.bone('head'), lowerLid.bone('head'))
    .smoothUnion(0.009, nose)
    .smoothUnion(0.004, lips)
    .smoothUnion(0.008, ear)
    .subtract(sdf.box([0.5, 0.44, 0.5]).at(0, 0.16, 0))
    .subtract(sdf.sphere(0.024).at(RIVEN.shoulder[0], RIVEN.shoulder[1] + 0.004, 0).mirror('x', 0))
    .union(sculptedArm(), sculptedFeet());

  const zed = (s: Sdf) => s.mirror('x', 0);
  const eye = zed(sdf.ellipsoid([0.0225, 0.012, 0.06]).rotateZ(5).at(ex, ey, 0.14));
  const iris = zed(sdf.sphere(0.0128).at(ex - 0.001, ey, 0.129)).intersect(eye);
  const pupil = zed(sdf.sphere(0.0064).at(ex - 0.001, ey, 0.13)).intersect(eye);
  const shine = zed(sdf.sphere(0.0033).at(ex + 0.004, ey + 0.004, 0.129));
  const lash = zed(limb([[0.027, ey + 0.002, 0.127, 0.0028], [0.04, ey + 0.0105, 0.132, 0.0032],
    [0.058, ey + 0.0112, 0.131, 0.0035], [0.079, ey + 0.005, 0.119, 0.0028]], 0.002));
  const browHair = zed(sdf.extrude(profile.polygon([
    [0.014, 1.4555], [0.043, 1.4665], [0.067, 1.4665], [0.087, 1.4535], [0.066, 1.4575], [0.042, 1.457], [0.016, 1.448],
  ], { smooth: true, samples: 4 }), 0.12).at(0, 0, 0.12));
  // The mouth is painted through the face: its width does not depend on the relief of the lips.
  const lipPaint = sdf.extrude(profile.polygon([
    [-0.029, 1.3625], [-0.012, 1.3668], [0, 1.3648], [0.012, 1.3668], [0.029, 1.3625], [0.016, 1.353], [0, 1.3505], [-0.016, 1.353],
  ], { smooth: true, samples: 4 }), 0.1).at(0, 0, 0.13);
  const mouthLine = sdf.extrude(profile.polygon([
    [-0.031, 1.3638], [-0.012, 1.3602], [0, 1.3606], [0.012, 1.3602], [0.031, 1.3638], [0.012, 1.3578], [0, 1.3584], [-0.012, 1.3578],
  ], { smooth: true, samples: 4 }), 0.1).at(0, 0, 0.13);
  return sculpted
    .paintWhere(sdf.box([0.3, 0.27, 0.26]).at(0, 1.41, 0.135), h.tint.skin!)
    .paintWhere(zed(sdf.sphere(0.012).at(0.066, 1.39, 0.115)), h.tint.blush!, 0.03)
    .paintWhere(lipPaint, h.tint.mouth!, 0.002)
    .paintWhere(mouthLine, '#5a2c24', 0.0008)
    .paintWhere(eye, '#e6dccb')
    .paintWhere(iris, h.tint.iris!)
    .paintWhere(pupil, '#1a110d')
    .paintWhere(shine, '#fff5de')
    .paintWhere(lash, '#24150f', 0.001)
    .paintWhere(browHair, h.tint.brow!, 0.0015)
    .paintWhere(zed(sdf.sphere(0.0036).at(0.0075, 1.3855, 0.1475)), '#6e3f30', 0.002);
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** A loose tunic: sloped shoulders, a V neck, rolled sleeves, a blouse over a rope belt, and two hems. */
function sculptedTunic(h: HumanoidShape, skin: Sdf | undefined): Sdf {
  const bodice = sdf.revolve(profile.polygon([
    [0, 0.772], [0.158, 0.772], [0.148, 0.85], [0.128, 0.918], [0.12, 0.948], [0.137, 0.988],
    [0.141, 1.05], [0.138, 1.12], [0.136, 1.17], [0.118, 1.222], [0.08, 1.248], [0, 1.262],
  ])).scale([1, 1, 0.82]);
  const shoulder = limb([[0.03, 1.232, -0.012, 0.032], [0.094, 1.22, -0.008, 0.033], [0.147, 1.208, -0.002, 0.046]], 0.03)
    .bone('chest').mirror('x', 0);
  const sleeve = limb([
    [0.132, 1.205, -0.003, 0.052],
    [0.164, 1.19, -0.003, 0.052],
    [0.182, 1.12, -0.004, 0.049],
    [0.19, 1.05, 0.0, 0.043],
  ], 0.012).bone('upperarm.L').mirror('x', 0);
  // The torso solid stops inside the under layer, so it does not show through the trousers.
  const torso = h.weighted(h.torso).intersect(sdf.halfSpace([0, -1, 0], -0.76));
  const trunk = sdf.smoothUnion(0.035, torso, bodice, shoulder).smoothUnion(0.018, sleeve)
    .displace(0.0045, (x, y, z) => {
      const a = Math.atan2(x, z);
      const skirt = clamp01((0.925 - y) / 0.06) * Math.sin(11 * a + 9 * y);
      const blouse = Math.exp(-(((y - 0.99) / 0.04) ** 2)) * Math.sin(17 * a + 120 * y);
      const armpit = Math.exp(-(((y - 1.14) / 0.05) ** 2) - (((Math.abs(x) - 0.12) / 0.035) ** 2)) * Math.sin(95 * y + 60 * Math.abs(x));
      return 0.9 * skirt + 0.55 * blouse + 0.6 * armpit;
    })
    .subtract(sdf.extrude(profile.polygon([[-0.05, 1.3], [0.05, 1.3], [0.004, 1.188], [-0.004, 1.188]]), 0.2).at(0, 0, 0.1))
    .paintWhere(sdf.extrude(profile.polygon([[-0.063, 1.3], [0.063, 1.3], [0.006, 1.168], [-0.006, 1.168]]), 0.2).at(0, 0, 0.1), '#8a7e66', 0.0015);

  // The under layer shows below the tunic hem.
  const under = sdf.revolve(profile.polygon([[0, 0.722], [0.15, 0.722], [0.146, 0.8], [0, 0.8]]))
    .scale([1, 1, 0.8])
    .displace(0.004, (x, y, z) => Math.sin(9 * Math.atan2(x, z) + 1.3))
    .paint('#a09279');
  const collar = sdf.torus(0.05, 0.0085).rotateX(-12).at(0, 1.253, -0.008)
    .subtract(sdf.box([0.09, 0.08, 0.1]).at(0, 1.25, 0.075))
    .paint('#8a7e66').bone('chest');

  // A thick soft roll above each elbow.
  const roll = (dy: number, angle: number, r: number, color: string) =>
    sdf.torus(0.031, r).rotateZ(angle).at(0.1915, dy, 0.001).paint(color).bone('upperarm.L').mirror('x', 0);
  const cuffs = sdf.union(roll(1.052, 16, 0.0205, '#a1937a'), roll(1.02, 2, 0.0165, '#b0a087'));

  // The rope belt: two twisted turns, a knot, and two cords down to the pouch.
  const twist = (s: Sdf) => s.displace(0.0022, (x, y, z) => Math.sin(46 * Math.atan2(x, z) + 520 * y));
  const turn = (y: number, tilt: number) => sdf.torus(0.127, 0.0115).rotateZ(tilt).at(0, y, 0).scale([1, 1, 0.85]);
  const knot = sdf.smoothUnion(0.008,
    sdf.ellipsoid([0.026, 0.019, 0.017]).rotateZ(24).at(-0.028, 0.942, 0.112),
    sdf.ellipsoid([0.017, 0.022, 0.016]).rotateZ(-30).at(-0.05, 0.93, 0.108),
  );
  const cord = (points: V4[]) => limb(points, 0.004);
  const cords = sdf.union(
    cord([[-0.035, 0.935, 0.12, 0.0085], [-0.066, 0.885, 0.128, 0.0075], [-0.083, 0.82, 0.14, 0.007]]),
    cord([[-0.048, 0.93, 0.116, 0.0075], [-0.092, 0.88, 0.126, 0.007], [-0.098, 0.82, 0.14, 0.0065]]),
    cord([[-0.022, 0.93, 0.122, 0.0075], [-0.016, 0.87, 0.128, 0.0068], [-0.028, 0.806, 0.138, 0.0085]]),
  );
  const belt = sdf.union(twist(sdf.union(turn(0.956, 2.5), turn(0.934, -2.5))), knot, twist(cords)).paint('#9a7a4a');
  const bag = sdf.box([0.084, 0.118, 0.028], 0.013).smoothUnion(0.012, sdf.ellipsoid([0.047, 0.042, 0.019]).at(0, -0.03, 0));
  const flap = sdf.box([0.09, 0.056, 0.035], 0.016).at(0, 0.036, 0.002).paint('#8a5a34');
  const emblem = sdf.torus(0.017, 0.0048).rotateX(90).union(sdf.sphere(0.008)).at(0, -0.016, 0.019).paint('#c4975a');
  const pouch = sdf.union(bag.paint('#66402a'), flap, emblem).rotateY(-18).at(-0.092, 0.757, 0.137);

  const tie = limb([[0.044, 1.252, 0.052, 0.0032], [0.022, 1.2, 0.106, 0.0032], [0.002, 1.172, 0.124, 0.0032]], 0.002)
    .mirror('x', 0).paint('#3c2a1d');
  const bead = sdf.ellipsoid([0.0125, 0.0155, 0.009]).at(0, 1.162, 0.127).paint('#8c2f24');

  const tunic = sdf.union(trunk, under, collar, cuffs, belt, pouch, tie, bead);
  return skin ? new Sdf(tunic.dist, tunic.bounds, tunic.color, bindLowerToTrunk(skinSurfaceTags(skin))) : tunic;
}

/** Parted hair with strands, side locks, a low gather, and a braid over the left shoulder. */
function sculptedHair(): Sdf {
  const hairline = sdf.extrude(profile.polygon([
    [0, 1.533], [0.026, 1.53], [0.056, 1.516], [0.084, 1.49], [0.096, 1.45], [0.098, 1.4], [0.088, 1.33], [0.05, 1.26],
    [-0.05, 1.26], [-0.088, 1.33], [-0.098, 1.4], [-0.096, 1.45], [-0.084, 1.49], [-0.056, 1.516], [-0.026, 1.53],
  ], { smooth: true, samples: 4 }), 0.22).at(0, 0, 0.13);
  const cap = sdf.ellipsoid([0.126, 0.151, 0.158]).at(0, 1.4562, -0.006)
    .smoothSubtract(0.014, hairline)
    // Below the ears the hair draws in to the nape.
    .smoothSubtract(0.025, sdf.box([0.4, 0.16, 0.4]).at(0, 1.27, 0.06).rotateX(0));
  const nape = sdf.ellipsoid([0.098, 0.082, 0.074]).at(0, 1.398, -0.07);
  const lock = limb([[0.074, 1.525, 0.09, 0.013], [0.102, 1.475, 0.067, 0.0145], [0.107, 1.42, 0.036, 0.011],
    [0.103, 1.37, 0.022, 0.005]], 0.008).mirror('x', 0);
  const gather = sdf.ellipsoid([0.054, 0.05, 0.044]).at(0.022, 1.345, -0.118);
  const skull = sdf.smoothUnion(0.02, cap, nape, lock, gather)
    .displace(0.0026, (x, y, z) => {
      const part = y > 1.5 ? -1.6 * Math.exp(-((x / 0.005) ** 2)) : 0;
      return Math.sin(210 * x + 3 * Math.sin(38 * y + 26 * z)) * 0.75 + part;
    });

  // The braid: beads that cross from side to side along a path from the nape to the chest.
  const path: readonly V3[] = [
    [0.04, 1.345, -0.11], [0.082, 1.335, -0.062], [0.098, 1.32, -0.004], [0.098, 1.29, 0.054],
    [0.092, 1.235, 0.097], [0.09, 1.17, 0.126], [0.087, 1.13, 0.134], [0.083, 1.1, 0.136],
  ];
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1], p[2] - path[i]![2]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const at = (d: number): V3 => {
    let i = 0;
    while (i < lengths.length - 1 && d > lengths[i]!) d -= lengths[i++]!;
    const t = clamp01(d / lengths[i]!);
    const [a, b] = [path[i]!, path[i + 1]!];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  const beads: Sdf[] = [];
  const STEP = 0.024;
  for (let n = 0, d = 0; d < total; n += 1, d += STEP) {
    const side = n % 2 === 0 ? 1 : -1;
    const size = 1 - 0.36 * (d / total);
    const p = at(d);
    beads.push(sdf.ellipsoid([0.023 * size, 0.029 * size, 0.022 * size]).rotateZ(34 * side).at(p[0] + 0.01 * side * size, p[1], p[2]));
  }
  const braid = sdf.smoothUnion(0.0035, ...beads);
  const band = sdf.cylinder(0.018, 0.022, 0.006).at(0.083, 1.084, 0.137).paint(BELT);
  const tassel = limb([[0.083, 1.078, 0.137, 0.014], [0.079, 1.04, 0.139, 0.019], [0.088, 0.99, 0.14, 0.002]], 0.005);
  return sdf.union(skull.smoothUnion(0.008, braid, tassel), band);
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
  const definition = humanoidAsset({
    ...kind,
    hair: false,
    undershirt: false,
    proportions: sculpted ? SCULPTED : RIVEN,
    paintSkin(skin, h) {
      const repainted = sculpted ? sculptedSkin(skin, h) : rivenFace(carveJaw(skin), h);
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
        k.body('hair', sculpted ? sculptedHair() : rivenHair(), {
          color: k.tint('hair'),
          roughness: 0.6,
          detail: sculpted ? 0.0035 : 0.004,
          bone: 'head',
        });
      extra?.(k, h);
    },
  });
  if (!sculpted) return definition;
  return {
    ...definition,
    build: (k) =>
      definition.build({
        ...k,
        body: (name, shape, options) => k.body(name, shape, name === 'skin' ? { ...options, detail: SKIN_DETAIL } : options),
      }),
  };
}
