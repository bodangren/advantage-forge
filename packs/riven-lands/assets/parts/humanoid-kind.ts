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

/** The Riven humanoid kind: every Chibi Quest kind option, on the Riven proportions and face. */
export function rivenHumanoid(kind: HumanoidKind): AssetDefinition {
  const paintSkin = kind.paintSkin;
  const extra = kind.extra;
  const withHair = kind.hair !== false;
  const withShirt = kind.undershirt !== false;
  let skinShape: Sdf | undefined;
  return humanoidAsset({
    ...kind,
    hair: false,
    undershirt: false,
    proportions: RIVEN,
    paintSkin(skin, h) {
      const repainted = rivenFace(carveJaw(skin), h);
      const out = paintSkin ? paintSkin(repainted, h) : repainted;
      skinShape = out;
      return out;
    },
    extra(k, h) {
      if (withShirt)
        k.body('undershirt', rivenTunic(h, skinShape), {
          color: k.tint('cloth'),
          roughness: 0.85,
        });
      if (withHair)
        k.body('hair', rivenHair(), {
          color: k.tint('hair'),
          roughness: 0.6,
          detail: 0.004,
          bone: 'head',
        });
      extra?.(k, h);
    },
  });
}
