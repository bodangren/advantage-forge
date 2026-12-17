import { humanoidAsset } from '../../../../assets/parts/humanoid-kind.js';
import type { HumanoidKind, HumanoidProportions, HumanoidShape } from '../../../../assets/parts/humanoid-kind.js';
import { profile, sdf } from '../../../../src/index.js';
import type { AssetDefinition, Sdf } from '../../../../src/index.js';

/**
 * The Riven Lands humanoid kind: the shared humanoid factory with the 1.6 m, 5-head adult
 * proportions of `packs/riven-lands/fit.md`. The skeleton, clip names, loop flags, and socket bones
 * stay those of the Chibi Quest kind. The wrapper repaints the face as an adult face and adds a
 * Riven-sized hair body, because the shared face and hair sizes are written for the chibi head.
 */

type V3 = readonly [number, number, number];

const pair = (s: Sdf): Sdf => s.mirror('x');

/** The Riven Lands base proportions (meters, character frame, left side x > 0). */
export const RIVEN: HumanoidProportions = {
  headY: 1.44,
  head: [0.13, 0.16, 0.15],
  eye: [0.055, 1.43],
  face: {
    cheekAt: [0.085, 1.39, 0.05],
    cheekR: 0.06,
    chinSize: [0.06, 0.035, 0.055],
    chinAt: [0, 1.3, 0.045],
    noseY: 1.39,
    earAt: [0.122, 1.4, -0.01],
    browY: 1.49,
    smileY: 1.345,
    blushY: 1.39,
  },
  neck: { y0: 1.19, y1: 1.31, r: 0.04 },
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
  limb: { upper: [0.034, 0.028], fore: [0.028, 0.024], thigh: 0.05, shin: 0.04 },
  fist: {
    palmSize: [0.042, 0.05, 0.048],
    palmAt: [0.205, 0.725, 0.035],
    rollA: [0.19, 0.705, 0.065],
    rollB: [0.195, 0.725, 0.078],
    rollR: 0.019,
    thumbA: [0.218, 0.74, 0.06],
    thumbB: [0.2, 0.73, 0.083],
    thumbR: [0.018, 0.015],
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
    collarY: 1.255,
    hemY: 0.735,
    belt: [0.94, 0.99],
  },
  pants: {
    thighR: 0.068,
    shinR: [0.055, 0.045],
    cuff: [0.09, 0.1, 0.005],
    hipsSize: [0.118, 0.085, 0.092],
    hipsY: 0.79,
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
    stride: 2.2,
    lift: 2,
    foreSwing: 0,
    heelZ: -0.055,
    toeZ: 0.165,
    reach: (p: V3): V3 => [-0.165 + (p[0] + 0.13) * 2.8, 1.26 + (p[1] - 0.385) * 2.8, p[2] * 2.8],
  },
};

// ----------------------------------------------------------------------------- Riven face

const FACE = {
  lid: '#2a1c16',
  white: '#efe9e0',
  rim: '#2b1c14',
  pupil: '#14100e',
};

/** Repaint the face as an adult face: smaller eyes and brows, a closed mouth, no big blush. */
function rivenFace(skin: Sdf, h: HumanoidShape): Sdf {
  const [eyeX, eyeY] = h.joints.EYE;
  const at = (s: Sdf, x: number, y: number): Sdf => h.onFace(s, x, y);
  // Erase the shared face paint (eyes, lids, lashes, shine, brows, mouth, blush).
  const erase = sdf.box([0.32, 0.26, 0.3]).at(0, 1.415, 0.16);
  const eyeWhite = pair(at(sdf.ellipsoid([0.028, 0.021, 0.06]), eyeX, eyeY));
  const irisRim = pair(at(sdf.ellipsoid([0.016, 0.017, 0.06]), eyeX, eyeY - 0.001));
  const iris = pair(at(sdf.ellipsoid([0.013, 0.0135, 0.06]), eyeX, eyeY - 0.002));
  const irisLow = iris.intersect(sdf.halfSpace([0, 1, 0], eyeY - 0.006));
  const pupil = pair(at(sdf.ellipsoid([0.0075, 0.0085, 0.06]), eyeX, eyeY));
  const shine = sdf.union(
    ...[eyeX, -eyeX].flatMap((x) => [
      at(sdf.sphere(0.004), x + 0.006, eyeY + 0.008),
      at(sdf.sphere(0.002), x - 0.005, eyeY - 0.008),
    ]),
  );
  const lid = pair(sdf.extrude(profile.arc(0.028, 0.005, 30, 150), 0.3).at(eyeX, eyeY - 0.004, 0.1));
  const brows = pair(sdf.extrude(profile.arc(0.04, 0.0065, 48, 132), 0.3).at(0.06, 1.435, 0.1));
  const mouth = sdf.extrude(profile.arc(0.03, 0.005, 240, 300), 0.3).at(0, 1.38, 0.1);
  return skin
    .paintWhere(erase, h.tint.skin!, 0.002)
    .paintWhere(eyeWhite, FACE.white)
    .paintWhere(irisRim, FACE.rim)
    .paintWhere(iris, h.tint.iris!)
    .paintWhere(irisLow, h.tint.irisLow!, 0.003)
    .paintWhere(pupil, FACE.pupil)
    .paintWhere(lid, FACE.lid)
    .paintWhere(shine, '#ffffff')
    .paintWhere(brows, h.tint.brow!, 0.001)
    .paintWhere(mouth, h.tint.mouth!, 0.001);
}

// ----------------------------------------------------------------------------- Riven hair

/** The Riven hair body: a cap that hugs the skull, a nape mass, and two braids. */
function rivenHair(): Sdf {
  const faceMask = sdf.ellipsoid([0.13, 0.135, 0.135]).at(0, 1.39, 0.1);
  const cap = sdf.ellipsoid([0.142, 0.17, 0.16]).at(0, 1.446, -0.008).smoothSubtract(0.02, faceMask);
  const back = sdf.ellipsoid([0.1, 0.14, 0.07]).at(0, 1.33, -0.105);
  const braid = sdf.chain(
    [
      [0.115, 1.36, 0.035, 0.024],
      [0.122, 1.29, 0.05, 0.022],
      [0.12, 1.21, 0.06, 0.018],
      [0.114, 1.13, 0.062, 0.013],
      [0.108, 1.07, 0.056, 0.007],
    ],
    0.012,
  );
  return sdf.smoothUnion(0.015, cap, back, pair(braid));
}

/** The Riven humanoid kind: every Chibi Quest kind option, on the Riven proportions and face. */
export function rivenHumanoid(kind: HumanoidKind): AssetDefinition {
  const paintSkin = kind.paintSkin;
  const extra = kind.extra;
  const withHair = kind.hair !== false;
  return humanoidAsset({
    ...kind,
    hair: false,
    proportions: RIVEN,
    paintSkin(skin, h) {
      const repainted = rivenFace(skin, h);
      return paintSkin ? paintSkin(repainted, h) : repainted;
    },
    extra(k, h) {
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
