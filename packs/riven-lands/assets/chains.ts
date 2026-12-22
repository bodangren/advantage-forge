import { defineAsset, mixRgb, noise, rgb, sdf, type Sdf } from '../../../src/index.js';

/**
 * Riven Lands chains, from mockups/game-set/chains.jpg.
 *
 * Same footprint, pivot, and scale as the Chibi Quest source: about 0.84 m wide and 0.70 m tall,
 * stands on y = 0, faces +Z. One idea: a rough-hewn timber beam carries two hammered iron rings;
 * a chain hangs from each ring, and the left chain ends in a plain ring while the right one ends
 * in an open shackle with a pin.
 * Shape language: one long horizontal beam (primary), round rings (secondary), repeated links.
 * Palette: muted weathered timber, near-black wrought iron with worn grey edges, and rust.
 */

const IRON = rgb('#55534e');
const IRON_DARK = rgb('#2a2a2c');
const IRON_WORN = rgb('#938e83');
const RUST = rgb('#7a4a34');

const TIMBER = rgb('#4a463f');
const TIMBER_WARM = rgb('#575248');
const TIMBER_GREY = rgb('#6d6a63');
const TIMBER_DARK = rgb('#2f2c27');
const TIMBER_DEEP = rgb('#181613');
const TIMBER_WORN = rgb('#757268');
const END_GRAIN = rgb('#7a7462');

const rad = (deg: number) => (deg * Math.PI) / 180;
const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ------------------------------------------------------------------ beam layout
const BEAM_Y = 0.575;
const BEAM_H = 0.15;
const BEAM_D = 0.2;
const BEAM_Z = -0.1;
const FRONT = BEAM_Z + BEAM_D / 2; // 0
const TOP = BEAM_Y + BEAM_H / 2;
const BOTTOM = BEAM_Y - BEAM_H / 2;
const JOINT_X = 0.055;

const beamPiece = (len: number, x: number, y: number, z: number, tilt: number): Sdf =>
  sdf.box([len, BEAM_H, BEAM_D], 0.009).rotateZ(tilt).at(x, y, z);

// Deep checks along the grain, each a rounded slot cut into the front face.
const CRACKS = [
  { x: -0.225, y: 0.612, half: 0.145, tilt: 2.2, r: 0.0055 },
  { x: -0.335, y: 0.548, half: 0.06, tilt: -4.5, r: 0.0042 },
  { x: 0.13, y: 0.523, half: 0.095, tilt: 1.6, r: 0.0048 },
  { x: 0.285, y: 0.607, half: 0.065, tilt: -2.8, r: 0.004 },
  { x: -0.08, y: 0.6, half: 0.1, tilt: -1.4, r: 0.0038 },
];

const crackDist = (x: number, y: number): number => {
  let best = 9;
  for (const c of CRACKS) {
    const dx = x - c.x;
    const dy = y - c.y;
    const ca = Math.cos(rad(c.tilt));
    const sa = Math.sin(rad(c.tilt));
    const u = dx * ca + dy * sa;
    const v = -dx * sa + dy * ca;
    best = Math.min(best, Math.hypot(Math.max(0, Math.abs(u) - c.half), v));
  }
  return best;
};

const crackCutters = sdf.union(
  ...CRACKS.map((c) =>
    sdf
      .capsule([-c.half, 0, 0], [c.half, 0, 0], c.r)
      .rotateZ(c.tilt)
      .at(c.x, c.y, FRONT - 0.012),
  ),
  sdf.capsule([0, -0.09, 0], [0.006, 0.08, 0], 0.0035).at(JOINT_X, BEAM_Y, FRONT - 0.012),
);

// Ragged near-vertical breaks at both ends, with the lower plank stepped back and
// a splinter notch bitten out of each face. The CHIPS list cuts small chips out of
// the top rim and the front corners so the edges read chipped, not rounded.
const beamChop = sdf.union(
  sdf.box([0.16, 0.34, 0.4]).rotateZ(7).at(-0.5, BEAM_Y + 0.01, BEAM_Z),
  sdf.box([0.16, 0.34, 0.4]).rotateZ(-6).at(0.5, BEAM_Y - 0.01, BEAM_Z),
  sdf.box([0.18, 0.13, 0.4]).rotateZ(4).at(-0.47, BOTTOM, BEAM_Z),
  sdf.box([0.18, 0.12, 0.4]).rotateZ(-5).at(0.47, TOP, BEAM_Z),
  sdf.box([0.07, 0.05, 0.4]).rotateZ(16).at(-0.37, BEAM_Y - 0.045, BEAM_Z),
  sdf.box([0.06, 0.05, 0.4]).rotateZ(-14).at(0.37, BEAM_Y + 0.05, BEAM_Z),
  sdf.box([0.13, 0.05, 0.2]).rotateZ(-6).at(0.17, TOP + 0.012, BEAM_Z),
  sdf.box([0.1, 0.04, 0.2]).rotateZ(4).at(-0.06, TOP + 0.008, BEAM_Z),
  ...[
    { x: -0.31, w: 0.05, t: 34 },
    { x: -0.15, w: 0.04, t: -28 },
    { x: 0.03, w: 0.045, t: 26 },
    { x: 0.24, w: 0.05, t: -32 },
    { x: 0.34, w: 0.038, t: 30 },
  ].map((c) => sdf.box([c.w, 0.035, 0.06]).rotateZ(c.t).at(c.x, TOP + 0.004, FRONT - 0.018)),
  ...[
    { x: -0.26, t: -30 },
    { x: 0.1, t: 26 },
    { x: 0.3, t: -24 },
  ].map((c) => sdf.box([0.04, 0.03, 0.05]).rotateZ(c.t).at(c.x, BOTTOM - 0.004, FRONT - 0.02)),
);

const beam = sdf
  .union(
    beamPiece(0.52, -0.155, BEAM_Y, BEAM_Z, -0.7),
    beamPiece(0.4, 0.225, BEAM_Y + 0.012, BEAM_Z + 0.016, 0.9),
  )
  .displace(0.0045, (x, y, z) => noise.fbm(x * 6, y * 12, z * 6, 3), 2.6)
  .subtract(beamChop)
  .subtract(crackCutters);

// ------------------------------------------------------------------ iron layout
const RING_X = 0.185;
const RING_Y = 0.558;
const RING_R = 0.082;
const RING_T = 0.023;
const RING_Z = 0.03;

const LR = 0.021;
const LT = 0.0075;
const LE = 0.011;
const PITCH = 2 * (LR + LE) - 2.5 * LT;
const CHAIN_TOP = RING_Y - RING_R - RING_T - 0.004;

const link = (turn: boolean): Sdf => {
  const l = sdf.torus(LR, LT).elongate(0, 0, LE).rotateX(90);
  return turn ? l.rotateY(90) : l;
};

const chain = (x: number, n: number, turn0: boolean): Sdf[] =>
  Array.from({ length: n }, (_, i) =>
    link((i % 2 === 0) === turn0).at(x, CHAIN_TOP - i * PITCH, RING_Z),
  );

// The big rings: a hammered torus with small chips bitten out of the rim so the
// silhouette reads forged and worn, not a smooth rubber ring.
const RING_CHIPS = [24, 96, 158, 214, 288, 336];
const ringAt = (x: number): Sdf => {
  const ring = sdf.torus(RING_R, RING_T).rotateX(90);
  const chips = sdf.union(
    ...RING_CHIPS.map((deg, i) => {
      const a = rad(deg);
      const r = RING_R + RING_T * 0.55;
      return sdf
        .box([0.016 + (i % 3) * 0.005, 0.012, 0.03])
        .rotateZ(deg + (i % 2 ? 18 : -14))
        .at(r * Math.cos(a), r * Math.sin(a), 0);
    }),
  );
  return ring.subtract(chips).at(x, RING_Y, RING_Z);
};

const stapleAt = (x: number): Sdf =>
  sdf.torus(0.03, 0.008).rotateZ(90).at(x, TOP - 0.004, -0.02);

const swivelAt = (x: number): Sdf =>
  sdf.torus(0.015, 0.0068).rotateY(90).at(x, RING_Y - RING_R - RING_T + 0.003, RING_Z);

// Left chain: nine links and a plain end ring that almost touches the ground.
const END_RING_Y = 0.045;
const leftEnd = sdf.union(
  sdf.torus(0.027, 0.0082).rotateX(90).rotateZ(12).at(-RING_X, END_RING_Y, RING_Z),
  sdf.torus(0.024, 0.0068).rotateX(90).rotateZ(-8).at(-RING_X + 0.004, END_RING_Y - 0.006, RING_Z + 0.009),
);

// Right chain: seven links and an open shackle with a hinge pin.
const CUFF_R = 0.036;
const CUFF_T = 0.0105;
const GAP_A = 128;
const GAP_HALF = 24;
const CUFF_Y = 0.112;

const cuffEnd = (sign: number): [number, number] => {
  const a = rad(GAP_A + sign * GAP_HALF);
  return [CUFF_R * Math.cos(a), CUFF_R * Math.sin(a)];
};
const [cax, cay] = cuffEnd(-1);
const [cbx, cby] = cuffEnd(1);

const shackle = sdf
  .union(
    sdf
      .torus(CUFF_R, CUFF_T)
      .rotateX(90)
      .subtract(
        sdf
          .box([0.09, 2 * CUFF_R * Math.sin(rad(GAP_HALF)) + 0.006, 0.05])
          .rotateZ(GAP_A)
          .at(CUFF_R * Math.cos(rad(GAP_A)), CUFF_R * Math.sin(rad(GAP_A)), 0),
        // Chips bitten out of the cuff rim.
        ...[52, 176, 246, 312].map((deg, i) => {
          const a = rad(deg);
          const r = CUFF_R + CUFF_T * 0.5;
          return sdf
            .box([0.011 + (i % 2) * 0.004, 0.008, 0.03])
            .rotateZ(deg + (i % 2 ? 20 : -16))
            .at(r * Math.cos(a), r * Math.sin(a), 0);
        }),
      ),
    sdf.ellipsoid([0.014, 0.012, 0.012]).at(cax, cay, 0),
    sdf.ellipsoid([0.014, 0.012, 0.012]).at(cbx, cby, 0),
    sdf.capsule([cax, cay, 0], [cbx, cby, 0], 0.0048),
    sdf.ellipsoid([0.012, 0.012, 0.009]).at(cbx, cby, 0),
  )
  .rotateZ(-22)
  .at(RING_X, CUFF_Y, RING_Z);

const iron = sdf
  .union(
    ringAt(-RING_X),
    ringAt(RING_X),
    stapleAt(-RING_X),
    stapleAt(RING_X),
    swivelAt(-RING_X),
    swivelAt(RING_X),
    ...chain(-RING_X, 9, true),
    ...chain(RING_X, 7, true),
    leftEnd,
    shackle,
  )
  .displace(0.0015, (x, y, z) => noise.fbm(x * 38, y * 38, z * 38, 2), 2);

// ------------------------------------------------------------------ paint
const endGrain = (y: number, z: number) => {
  const d = Math.hypot(y - BEAM_Y, (z - BEAM_Z) * 0.8);
  const ring = 0.5 + 0.5 * Math.cos(d * 260 + noise.fbm(y * 26, z * 26, 2, 2) * 3);
  return mixRgb(END_GRAIN, TIMBER_DARK, 0.3 + 0.45 * ring);
};

const beamPaint = (x: number, y: number, z: number) => {
  const wob = 0.8 * noise.fbm(x * 1.4, y * 2.6, z * 1.4, 2);
  const grain = noise.fbm(x * 2.4 + wob, y * 34, z * 34, 3);
  const fine = noise.fbm(x * 5 + wob * 2, y * 88, z * 88, 2);
  let c = mixRgb(TIMBER, TIMBER_WARM, 0.5 + 0.5 * noise.fbm(x * 3.5, y * 3, z * 3, 2));
  // Broad mottling that reads at 128 px: low-frequency patches of grey and dark.
  const mottle = noise.fbm(x * 4.5 + 11, y * 5.5, z * 4.5, 3);
  c = mixRgb(c, TIMBER_GREY, 0.5 * smooth(0.05, 0.5, mottle));
  c = mixRgb(c, TIMBER_DARK, 0.45 * smooth(0.1, -0.4, mottle));
  // Each plank weathers to its own tone: the right piece is greyer and darker.
  const plankTone = smooth(-0.02, 0.1, x);
  c = mixRgb(c, TIMBER_GREY, 0.28 * plankTone);
  c = mixRgb(c, TIMBER_DARK, 0.18 * (1 - plankTone));
  c = mixRgb(c, TIMBER_DARK, 0.75 * smooth(0.0, 0.45, grain));
  c = mixRgb(c, TIMBER_DEEP, 0.55 * smooth(0.18, 0.58, fine));
  c = mixRgb(c, TIMBER_WORN, 0.32 * smooth(-0.1, -0.55, grain));
  const weather = sat(0.5 + 0.5 * noise.fbm(x * 6 + 5, y * 6, z * 6, 3));
  c = mixRgb(c, TIMBER_GREY, 0.5 * weather);
  c = mixRgb(c, TIMBER_WORN, 0.22 * smooth(TOP - 0.03, TOP, y));
  c = mixRgb(c, TIMBER_DEEP, 0.5 * smooth(BOTTOM + 0.03, BOTTOM, y));
  // Damp stain patches low on the beam.
  const stain = sat(noise.fbm(x * 3.2 + 7, y * 3.4, z * 3.2, 3) * 1.8 - 0.75);
  c = mixRgb(c, TIMBER_DEEP, 0.5 * stain * smooth(BOTTOM + 0.06, BOTTOM - 0.02, y));
  c = mixRgb(c, TIMBER_DEEP, 1 - smooth(0.001, 0.02, crackDist(x, y)));
  c = mixRgb(c, TIMBER_DEEP, 0.75 * (1 - smooth(0.002, 0.014, Math.abs(x - JOINT_X))));
  const knot = Math.hypot((x + 0.2) * 0.75, y - BEAM_Y - 0.006);
  c = mixRgb(c, TIMBER_DARK, 0.8 * (1 - smooth(0.012, 0.045, knot)));
  c = mixRgb(c, TIMBER_WARM, 0.5 * (0.5 + 0.5 * Math.cos(knot * 300)) * (1 - smooth(0.02, 0.06, knot)));
  const eL = 1 - smooth(-0.4, -0.35, x);
  if (eL > 0.001) c = mixRgb(c, endGrain(y, z), eL);
  const eR = smooth(0.385, 0.425, x);
  if (eR > 0.001) c = mixRgb(c, endGrain(y, z), eR);
  return c;
};

const ironPaint = (x: number, y: number, z: number) => {
  const n = 0.5 + 0.5 * noise.fbm(x * 24, y * 24, z * 24, 3);
  let c = mixRgb(IRON_DARK, IRON, 0.35 + 0.65 * n);
  // Broad mottling so the iron reads worn at 128 px, not flat black.
  const patch = noise.fbm(x * 6 + 3, y * 6, z * 6, 3);
  c = mixRgb(c, IRON, 0.5 * smooth(-0.1, 0.45, patch));
  c = mixRgb(c, IRON_DARK, 0.45 * smooth(0.2, -0.35, patch));
  const hammer = noise.fbm(x * 60, y * 60, z * 60, 2);
  c = mixRgb(c, IRON_DARK, 0.4 * smooth(0.15, 0.55, hammer));
  c = mixRgb(c, IRON_WORN, 0.55 * smooth(0.4, 0.8, -hammer));
  // Rust sits in broad patches, heavier low on the chains where damp collects.
  const rustBase = noise.fbm(x * 9 + 4, y * 9, z * 9, 3);
  const rust = sat(rustBase * 2.4 - 0.9) * (0.55 + 0.45 * smooth(0.5, 0.1, y));
  c = mixRgb(c, RUST, 0.55 * rust);
  return c;
};

export default defineAsset({
  name: 'chains',
  description:
    'Riven Lands chains: a rough-hewn timber beam with two hammered iron rings; the left chain ends in a plain ring and the right one in an open shackle.',
  detail: 0.006,
  reference: 'packs/riven-lands/mockups/game-set/chains.jpg',
  texture: { size: 1024 },

  build(k) {
    k.body('beam', beam.paintFn(beamPaint), {
      color: '#4a463f',
      roughness: 0.92,
      metalness: 0,
      detail: 0.006,
      textureDensity: 1.5,
      paintWeight: 2,
      bump: (x, y, z) =>
        0.0022 * noise.fbm(x * 5, y * 30, z * 30, 3) + 0.0012 * noise.fbm(x * 40, y * 40, z * 40, 2),
      maxTriangles: 2600,
    });

    k.body('iron', iron.paintFn(ironPaint), {
      color: '#55534e',
      roughness: 0.72,
      metalness: 0.55,
      detail: 0.0045,
      paintWeight: 2,
      bump: (x, y, z) => 0.0016 * noise.fbm(x * 55, y * 55, z * 55, 2),
      maxTriangles: 5600,
    });
  },
});
