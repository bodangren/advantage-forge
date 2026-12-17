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
    chinSize: [0.05, 0.03, 0.05],
    chinAt: [0, 1.325, 0.035],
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
  limb: { upper: [0.034, 0.028], fore: [0.028, 0.024], thigh: 0.026, shin: 0.03 },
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
  white: '#fbf8f2',
  rim: '#2b1c14',
  pupil: '#14100e',
  // Fixed muted brown and rose-brown so the brow and the lip keep contrast in every hair and skin
  // option. A hair-following brow blends into the fringe shadow on the blond sunny preset.
  brow: '#2c1d15',
  mouth: '#2a100c',
  nostril: '#3a2318',
  noseShade: '#8a5f47',
  noseStroke: '#2d1b13',
  noseLight: '#f4d7b4',
};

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

/**
 * Repaint the face as an adult face: smaller eyes and brows, a grown nose, a visible smile, no big
 * blush. The shared nose is a 2 cm chibi bump that the 128 px three-quarter sprites do not show, so
 * the Riven face unions a longer, forward nose in the head bone and paints its underside and sides.
 */
function rivenFace(skin: Sdf, h: HumanoidShape): Sdf {
  const [eyeX, eyeY] = h.joints.EYE;
  const at = (s: Sdf, x: number, y: number): Sdf => h.onFace(s, x, y);
  const noseZ = h.faceZ(0, RIVEN.face.noseY);
  // The grown nose: a narrow bridge and a tip that reaches about 5.8 cm in front of the face plane.
  // The forward tip breaks the 45 degree silhouette by about 1 px in the SW and SE sprites.
  const tipZ = noseZ + 0.034;
  const bridge = sdf.ellipsoid([0.013, 0.036, 0.017]).at(0, RIVEN.face.noseY + 0.014, h.faceZ(0, RIVEN.face.noseY + 0.014) + 0.008);
  const tip = sdf.ellipsoid([0.023, 0.018, 0.024]).at(0, RIVEN.face.noseY + 0.002, tipZ);
  const nose = sdf.smoothUnion(0.005, bridge, tip).bone('head');
  const shaped = skin.smoothUnion(0.008, nose);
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
  // Arched brows: 6.2 cm long and 18 mm thick. The arc sits under the fringe and leaves a skin gap
  // above the lid, so the brow covers two sprite rows in the front and 3/4 views.
  const brows = pair(sdf.extrude(profile.arc(0.042, 0.018, 42, 138), 0.3).at(0.062, 1.434, 0.1));
  // A wide shallow smile: 13 cm across and 28 mm thick, wrapping around the lower face so the near
  // half reads in the three-quarter views. Its bottom sits 1.5 cm below smileY so the nose and the
  // mouth keep a skin gap between them in the 128 px sprites.
  const mouth = sdf.extrude(profile.arc(0.16, 0.028, 246, 294), 0.3).at(0, RIVEN.face.smileY + 0.145, 0.1);
  // Nose shading: the underside carries a muted skin shadow, the near side carries a dark stroke
  // from the bridge to the tip with a light ridge beside it, and two dark nostril dots sit at the
  // base. The stroke and the ridge give the 3/4 sprites the same contrast the front sprite has.
  const noseUnder = sdf.ellipsoid([0.02, 0.006, 0.018]).at(0, RIVEN.face.noseY - 0.012, tipZ + 0.004);
  const noseSideTip = pair(sdf.ellipsoid([0.008, 0.022, 0.014]).at(0.017, RIVEN.face.noseY, tipZ + 0.01));
  const noseSideBridge = pair(
    sdf.ellipsoid([0.006, 0.012, 0.009]).at(0.011, RIVEN.face.noseY + 0.018, h.faceZ(0, RIVEN.face.noseY + 0.014) + 0.018),
  );
  const noseLight = sdf.union(
    sdf.ellipsoid([0.005, 0.014, 0.009]).at(0.002, RIVEN.face.noseY + 0.018, h.faceZ(0, RIVEN.face.noseY + 0.014) + 0.018),
    sdf.ellipsoid([0.006, 0.014, 0.009]).at(0.002, RIVEN.face.noseY - 0.001, tipZ + 0.023),
  );
  const nostrils = pair(sdf.ellipsoid([0.006, 0.004, 0.012]).at(0.007, RIVEN.face.noseY - 0.007, tipZ + 0.018));
  return shaped
    .paintWhere(erase, h.tint.skin!, 0.002)
    .paintWhere(noseSideTip, FACE.noseStroke, 0.001)
    .paintWhere(noseSideBridge, FACE.noseStroke, 0.001)
    .paintWhere(noseLight, FACE.noseLight, 0.001)
    .paintWhere(noseUnder, FACE.noseShade, 0.003)
    .paintWhere(nostrils, FACE.nostril, 0.001)
    .paintWhere(eyeWhite, FACE.white)
    .paintWhere(irisRim, FACE.rim)
    .paintWhere(iris, h.tint.iris!)
    .paintWhere(irisLow, h.tint.irisLow!, 0.003)
    .paintWhere(pupil, FACE.pupil)
    .paintWhere(lid, FACE.lid)
    .paintWhere(shine, '#ffffff')
    .paintWhere(brows, FACE.brow, 0.001)
    .paintWhere(mouth, FACE.mouth, 0.001);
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
 * The Riven tunic: the pinned torso revolve, short sleeves, and a painted belt band. The shared
 * undershirt paints a fixed saturated blue trim at the collar and hem and a soft belt edge; on the
 * taller figure that trim covers the sleeve caps and the under-hem surface, and the soft belt paint
 * smears after triangle reduction. This body keeps the cloth slot colour on every surface and
 * paints the belt with a crisp edge (soft 0), so the paint seams split cleanly at the belt lines.
 * The tunic takes the skin body's weights, so each cloth vertex follows the skin surface beneath
 * it and the skin torso cannot move through the cloth in a pose.
 */
function rivenTunic(h: HumanoidShape, skin: Sdf | undefined): Sdf {
  const s = RIVEN.shirt;
  const sleeveEnd = (j: ArmJoints): V3 =>
    j.ELBOW === RIVEN.elbow ? s.sleeveEnd : [j.ELBOW[0] - 0.008, j.ELBOW[1] + 0.016, j.ELBOW[2] - 0.002];
  const sleeves = h.perArm((j) => sdf.cone(s.sleeveStart, sleeveEnd(j), ...s.sleeveR).bone('upperarm.L'));
  const body = sdf.smoothUnion(0.012, h.weighted(h.torso), sleeves);
  const [belt0, belt1] = s.belt;
  const tunic = body.paintWhere(h.band(belt0, belt1), BELT);
  return skin ? new Sdf(tunic.dist, tunic.bounds, tunic.color, skinSurfaceTags(skin)) : tunic;
}

// ----------------------------------------------------------------------------- Riven hair

/**
 * The Riven hair body: a slim cap that hugs the skull, a small tie at the nape, a braid down the
 * back, and two slim locks framing the face (design C try 1). The cap bulge behind the head is
 * kept to about 1 cm beyond the skull.
 */
function rivenHair(): Sdf {
  const faceMask = sdf.ellipsoid([0.128, 0.135, 0.135]).at(0, 1.392, 0.1);
  const cap = sdf.ellipsoid([0.139, 0.168, 0.158]).at(0, 1.444, -0.004).smoothSubtract(0.018, faceMask);
  const knot = sdf.ellipsoid([0.038, 0.03, 0.03]).at(0, 1.34, -0.132);
  const backBraid = sdf.chain(
    [
      [0, 1.33, -0.13, 0.024],
      [0.012, 1.27, -0.142, 0.023],
      [-0.01, 1.21, -0.136, 0.02],
      [0.01, 1.155, -0.126, 0.017],
      [-0.006, 1.105, -0.12, 0.013],
      [0.003, 1.06, -0.116, 0.009],
      [0, 1.03, -0.114, 0.005],
    ],
    0.01,
  );
  const lock = sdf.chain(
    [
      [0.106, 1.375, 0.045, 0.02],
      [0.116, 1.31, 0.052, 0.019],
      [0.115, 1.24, 0.058, 0.016],
      [0.11, 1.16, 0.06, 0.012],
      [0.105, 1.1, 0.057, 0.007],
    ],
    0.01,
  );
  return sdf.smoothUnion(0.012, cap, knot, backBraid, pair(lock));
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
