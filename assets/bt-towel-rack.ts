import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../src/index.js';
import type { Rgb } from '../src/index.js';

/**
 * Design note — wooden towel stand (blender-trial arm A, from the brief).
 *
 * 2 A-frame ends with legs that thin toward the feet, a thick round top rail with ball
 * finials, a thinner lower rail, a wide cream towel draped over the top rail with a wavy
 * hem at 0.35, a teal stripe and a cream fringe, an iron peg on +X with a folded hand
 * towel, and rope ties at the top rail and the lower-rail joints. 0.62 wide, 0.82 tall.
 */

const OAK = rgb('#b5814a');
const OAK_DK = rgb('#8a5a35');
const CREAM = rgb('#efe6d2');
const CREAM_SHADE = rgb('#d8ccb2');
const TEAL = rgb('#4f8f8a');
const IRON = rgb('#4a4f55');
const ROPE = rgb('#c9a06a');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Wood grain along the grain direction. */
const woodPaint = (x: number, y: number, z: number): Rgb => {
  const grain = 0.5 + 0.5 * noise.fbm(x * 30, y * 8, z * 30, 2);
  return mixRgb(OAK, OAK_DK, 0.35 * grain);
};

/** Towel cloth: weave speckle, soft crease field, shaded toward the hem. */
const towelPaint = (x: number, y: number, z: number): Rgb => {
  const grain = 0.5 + 0.5 * noise.fbm(x * 70, y * 70, z * 70, 2);
  let c = mixRgb(CREAM, CREAM_SHADE, 0.2 * (1 - grain));
  const crease = 0.5 + 0.5 * noise.fbm(x * 9 + 4, y * 5, z * 7, 2);
  c = mixRgb(c, CREAM_SHADE, 0.2 * (1 - crease));
  c = mixRgb(c, CREAM_SHADE, 0.3 * clamp01((0.55 - y) / 0.25));
  return c;
};

/** Wavy hem and light cloth body, capped above the rail so the drape keeps its shape. */
const clothWave = (x: number, y: number, z: number): number =>
  0.004 * Math.sin(x * 36 + 1) * clamp01((0.55 - y) / 0.2) + 0.0012 * noise.fbm(x * 12, y * 12, z * 12, 2);

const TOP_Y = 0.78;
const TOP_X = 0.26;

export default defineAsset({
  name: 'bt-towel-rack',
  description:
    'Trial wooden towel stand: A-frame legs, top rail with finials, lower rail, draped cream towel with teal stripe and fringe, side peg with hand towel.',
  detail: 0.006,
  reference: 'docs/bathhouse-mockups/towel-rack-mock.jpg',
  texture: { size: 1024 },

  build(k) {
    // -------------------------------------------------------------- A-frame legs
    // Legs lean out in X and split in Z; they thin toward the feet.
    const legPairs: Array<[number, number]> = [
      [-1, 1],
      [-1, -1],
      [1, 1],
      [1, -1],
    ];
    const legs = legPairs.map(([sx, sz]) =>
      sdf.cone(
        [sx * TOP_X, TOP_Y, 0],
        [sx * (TOP_X + 0.03), 0.016, sz * 0.16],
        0.024,
        0.016,
      ),
    );
    k.body('rack-legs', sdf.union(...legs).paintFn(woodPaint), {
      color: '#b5814a',
      roughness: 0.82,
      metalness: 0,
      detail: 0.005,
      maxError: 0.002,
      maxTriangles: 2400,
      bump: (x, y, z) => 0.0009 * noise.fbm(x * 55, y * 20, z * 55, 3),
    });

    // --------------------------------------------------------------- top rail
    const rail = sdf.cylinder(0.028, 0.62, 0.008).rotateZ(90).at(0, TOP_Y, 0);
    k.body('rack-top-rail', rail.paintFn(woodPaint), {
      color: '#b5814a',
      roughness: 0.82,
      metalness: 0,
      detail: 0.004,
      maxTriangles: 900,
    });
    const finialL = sdf.sphere(0.036).at(-0.31, TOP_Y, 0);
    const finialR = sdf.sphere(0.036).at(0.31, TOP_Y, 0);
    k.body('rack-finials', sdf.union(finialL, finialR).paintFn(woodPaint), {
      color: '#b5814a',
      roughness: 0.82,
      metalness: 0,
      detail: 0.004,
      maxTriangles: 700,
    });

    // ------------------------------------------------------------- lower rail
    const lowRail = sdf
      .cylinder(0.02, 0.556, 0.006)
      .rotateZ(90)
      .at(0, 0.3, 0.098);
    k.body('rack-low-rail', lowRail.paintFn(woodPaint), {
      color: '#b5814a',
      roughness: 0.82,
      metalness: 0,
      detail: 0.004,
      maxTriangles: 700,
    });
    const lowBallL = sdf.sphere(0.028).at(-0.278, 0.3, 0.098);
    const lowBallR = sdf.sphere(0.028).at(0.278, 0.3, 0.098);
    k.body('rack-low-balls', sdf.union(lowBallL, lowBallR).paintFn(woodPaint), {
      color: '#b5814a',
      roughness: 0.82,
      metalness: 0,
      detail: 0.004,
      maxTriangles: 500,
    });

    // --------------------------------------------------------------- rope ties
    const tieTopL = sdf.torus(0.032, 0.009).rotateY(90).at(-TOP_X, TOP_Y, 0);
    const tieTopR = sdf.torus(0.032, 0.009).rotateY(90).at(TOP_X, TOP_Y, 0);
    const tieLowL = sdf.torus(0.024, 0.008).rotateY(90).at(-0.272, 0.3, 0.098);
    const tieLowR = sdf.torus(0.024, 0.008).rotateY(90).at(0.272, 0.3, 0.098);
    k.body(
      'rack-ties',
      sdf.union(tieTopL, tieTopR, tieLowL, tieLowR).paintFn(() => ROPE),
      {
        color: '#c9a06a',
        roughness: 0.9,
        metalness: 0,
        detail: 0.003,
        maxTriangles: 900,
      },
    );

    // ------------------------------------------------------------ hanging towel
    // Front slab falls to the 0.35 hem, back slab is shorter, one drape cap over the rail.
    const slabFront = sdf.box([0.44, 0.44, 0.026], 0.011).at(0, 0.56, 0.041);
    const slabBack = sdf.box([0.44, 0.34, 0.026], 0.011).at(0, 0.6, -0.041);
    const drape = sdf.cylinder(0.042, 0.44, 0.01).rotateZ(90).at(0, 0.775, 0);
    const towel = sdf
      .smoothUnion(0.012, slabFront, slabBack, drape)
      .displace(0.005, clothWave);
    const stripe1 = sdf.box([0.46, 0.014, 0.05], 0).at(0, 0.465, 0.041);
    const stripe2 = sdf.box([0.46, 0.014, 0.05], 0).at(0, 0.44, 0.041);
    k.body(
      'rack-towel',
      towel
        .paintFn(towelPaint)
        .paintWhere(stripe1, TEAL, 0.002)
        .paintWhere(stripe2, TEAL, 0.002),
      {
        color: '#efe6d2',
        roughness: 0.9,
        metalness: 0,
        detail: 0.006,
        paintWeight: 2,
        maxError: 0.002,
        maxTriangles: 3200,
        textureDensity: 2,
        bump: (x, y, z) => 0.0006 * noise.fbm(x * 95, y * 95, z * 95, 2),
      },
    );

    // --------------------------------------------------------------- hem fringe
    const fringeTabs = [];
    for (let i = 0; i < 14; i++) {
      const fx = -0.195 + i * 0.03;
      fringeTabs.push(sdf.box([0.012, 0.03, 0.014], 0.004).at(fx, 0.335, 0.041));
    }
    k.body('rack-fringe', sdf.union(...fringeTabs).paintFn(() => CREAM), {
      color: '#efe6d2',
      roughness: 0.9,
      metalness: 0,
      detail: 0.004,
      maxTriangles: 700,
    });

    // -------------------------------------------------- peg and the hand towel
    const peg = sdf
      .cylinder(0.015, 0.11, 0.004)
      .rotateZ(90)
      .at(0.285, 0.62, 0);
    k.body('rack-peg', peg.paintFn(() => IRON), {
      color: '#4a4f55',
      roughness: 0.5,
      metalness: 0.7,
      detail: 0.003,
      maxTriangles: 300,
    });
    const handFront = sdf.box([0.024, 0.17, 0.1], 0.011).at(0.3, 0.535, 0.032);
    const handBack = sdf.box([0.024, 0.15, 0.1], 0.011).at(0.3, 0.545, -0.032);
    const handDrape = sdf.cylinder(0.032, 0.1, 0.008).rotateX(90).at(0.3, 0.622, 0);
    const handTowel = sdf
      .smoothUnion(0.01, handFront, handBack, handDrape)
      .displace(0.003, clothWave);
    k.body('rack-hand-towel', handTowel.paintFn(towelPaint), {
      color: '#efe6d2',
      roughness: 0.9,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 1200,
    });
  },
});
