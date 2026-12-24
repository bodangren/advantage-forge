import { defineAsset, mixRgb, noise, profile, rgb, sdf, Sdf, type Rgb } from '../../../src/index.js';
import {
  BLADE_DRY,
  EARTH,
  EARTH_PALE,
  PEBBLE,
  PEBBLE_SHADE,
  SLAB,
  SOIL,
  STRATA,
  clamp01,
  sideColor,
  sideHeight,
  smooth,
  tileNoise,
  topColor,
  topHeight,
} from './parts/riven-turf.js';

/**
 * Riven Lands straight river tile: the same 2 m slab, channel, water level, body names and part
 * places as Chibi Quest.
 *
 * - Look: a slow dark teal stream between meadow banks, a wet silt line and a stony earth shore,
 *   river-worn grey stones and dry reeds.
 * - Joins: the banks use the grass-ground turf paint (period 2 m); channel and water are the same
 *   section from the back edge to the front edge.
 */

const WATER_Y = -0.03;
const BED_Y = -0.18;
const RV = 0.5;
const AV = RV + BED_Y;
const SW = 1.822;
/** It divides 2 m, 0.3 m and the water box, so grid points lie on the end faces. */
const CELL = 0.0125;
const SKIN = 1e-6;

const SILT = rgb('#40382a');
const SHORE_WET = rgb('#5c4f3a');
const BED = rgb('#655a43');
const WATER_DEEP = rgb('#24404a');
const WATER_EDGE = rgb('#4f6b62');
const WATER_GLINT = rgb('#86a097');
const FOAM = rgb('#a3ab9c');
const STONE_LIT = rgb('#9a958a');
const STONE_DARK = rgb('#57534b');
const REED_DARK = rgb('#4f5432');

const box = sdf.box([2, SLAB, 2]).at(0, -SLAB / 2, 0);

/** The slab box with its faces on the sampling grid; side walls weighted down near the rims. */
function slabField(x: number, y: number, z: number): number {
  const w = 0.7 + 0.3 * smooth(0.008, 0.024, Math.min(Math.abs(y), Math.abs(y + SLAB)));
  const qx = w * (Math.abs(x) - 1 - SKIN);
  const qy = Math.max(y, -SLAB - y) - SKIN;
  const qz = w * (Math.abs(z) - 1 - SKIN);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
}

/** Channel bed height at x. */
const bedAt = (x: number) => AV - RV * Math.sqrt(Math.max(0, 1 - (x / (RV * SW)) ** 2));

/** Half section of the channel at these x, straight facets, so both tile ends reduce to one profile. */
const FACETS = [0.32, 0.52, 0.62, 0.7];

/** The ground section (banks at y = 0 and the channel) extruded along Z, to `halfX` and `halfZ`. */
function ground(halfX: number, halfZ: number) {
  const channel = [...FACETS.map((x) => -x).reverse(), 0, ...FACETS];
  const points: [number, number][] = [
    [-halfX, -SLAB - SKIN],
    [halfX, -SLAB - SKIN],
    [halfX, SKIN],
    ...channel.reverse().map((x): [number, number] => [x, Math.min(SKIN, bedAt(x))]),
    [-halfX, SKIN],
  ];
  return sdf.extrude(profile.polygon(points), 2 * halfZ);
}

/** Round shore gravel under a point, painted; periodic along the stream. */
function gravelAt(x: number, z: number) {
  const size = 2 / 36;
  const ci = Math.floor(x / size);
  const cj = Math.floor(z / size);
  let body = 0;
  let shade = 0;
  let tone = 0.5;
  for (let a = ci - 1; a <= ci + 1; a++) {
    for (let b = cj - 1; b <= cj + 1; b++) {
      const j = ((b % 36) + 36) % 36;
      if (noise.random(a, j, 91) > 0.62) continue;
      const r = 0.011 + 0.018 * noise.random(a, j, 92) ** 2;
      const dx = x - (a + noise.random(a, j, 93)) * size;
      const dz = z - (b + noise.random(a, j, 94)) * size;
      const cover = 1 - smooth(r * 0.8, r * 1.1, Math.hypot(dx, dz));
      if (cover > body) {
        body = cover;
        tone = noise.random(a, j, 95);
      }
      shade = Math.max(shade, 1 - smooth(r * 0.8, r * 1.4, Math.hypot(dx - r * 0.5, dz - r * 0.5)));
    }
  }
  return { body, shade: shade * (1 - body), tone };
}

/** How far a point belongs to the turf bank: 1 on the flat banks, 0 on the shore. */
function turfMask(x: number, y: number, z: number): number {
  const ragged = 0.05 * tileNoise(x, z, 17, 61) + 0.025 * tileNoise(x, z, 41, 62);
  return smooth(0.73, 0.8, Math.abs(x) + ragged) * smooth(-0.012, -0.004, y);
}

/** Banks, shore and bed, by the distance from the stream and the height. */
function groundColor(x: number, y: number, z: number): Rgb {
  const turf = turfMask(x, y, z);
  let shore = mixRgb(EARTH, EARTH_PALE, clamp01(0.45 + tileNoise(x, z, 21, 63)));
  shore = mixRgb(shore, SHORE_WET, smooth(-0.012, -0.028, y));
  shore = mixRgb(shore, SILT, smooth(-0.03, -0.045, y));
  shore = mixRgb(shore, BED, 0.6 * smooth(-0.08, -0.14, y));
  const gravel = gravelAt(x, z);
  shore = mixRgb(shore, PEBBLE_SHADE, gravel.shade * 0.55);
  const stone = mixRgb(PEBBLE_SHADE, PEBBLE, 0.3 + 0.65 * gravel.tone);
  shore = mixRgb(shore, mixRgb(stone, SILT, smooth(-0.025, -0.045, y)), gravel.body * 0.85);
  return turf > 0 ? mixRgb(shore, topColor(x, z), turf) : shore;
}

/** Side and bottom colour: gravel bed over soil at the stream ends, else the turf lip over soil. */
function endColor(x: number, y: number, z: number): Rgb {
  if (Math.abs(z) > Math.abs(x) && Math.abs(x) < 0.74) {
    let soil = mixRgb(SOIL, STRATA, smooth(0.08, SLAB, -y));
    const clump = noise.fbm(x * 11, y * 14, 11.7, 3);
    soil = mixRgb(soil, clump > 0 ? STRATA : EARTH, Math.min(1, Math.abs(clump) * 1.4) * 0.5);
    const depth = bedAt(x) - y;
    const n = noise.noise3(x * 38, y * 38, 1.7);
    const gravel = mixRgb(mixRgb(BED, SILT, clamp01(-n * 2)), PEBBLE, clamp01(n * 2.4 - 0.3) * 0.7);
    return mixRgb(gravel, soil, smooth(0.045, 0.06, depth));
  }
  return sideColor(x, y, z);
}

export default defineAsset({
  name: 'river-straight',
  description:
    'Modular 2 m straight river tile, a 0.3 m slab with banks at y = 0: a dark teal stream along Z, 0.18 m deep, between meadow banks with a stony shore; water, gravel bed and soil show on the ends.',
  detail: CELL,
  reference: 'packs/riven-lands/mockups/game-set/river-straight.jpg',
  texture: { size: 1024 },

  build(k) {
    // The same ground without its tile faces: the normal bake on the walking surfaces reads this.
    const open = ground(1.3, 1.3);
    const bankShape = sdf.intersect(new Sdf(slabField, box.bounds), open);

    const bank = bankShape.paintFn((x, y, z) => {
      const onTop = open.dist(x, y, z) > -0.005;
      return onTop ? groundColor(x, y, z) : endColor(x, y, z);
    });
    const bankBump = (x: number, y: number, z: number) => {
      const d = open.dist(x, y, z);
      if (d > -0.0045) {
        const turf = turfMask(x, y, z);
        const h = turf * topHeight(x, z) + (1 - turf) * (0.004 * gravelAt(x, z).body + 0.0015 * tileNoise(x, z, 40, 64));
        return bankShape.dist(x, y, z) - (d - h);
      }
      return bankShape.dist(x, y, z) - (box.dist(x, y, z) - sideHeight(x, y, z));
    };
    k.body('bank', bank, { color: '#5a6540', roughness: 0.93, metalness: 0, textureDensity: 2, bump: bankBump, maxError: 0.0006 });

    // ------------------------------------------------------------------ water
    // The channel below the water line, to the tile edges, so neighbouring tiles join.
    // The water fills the same faceted section, 4 mm into the bank.
    const half = 74 * CELL;
    const water = new Sdf(
      (x, y, z) =>
        Math.max(-open.dist(x, y, z) - 0.004, y - WATER_Y - SKIN, Math.abs(x) - 0.72, Math.abs(z) - 1 - SKIN),
      { min: [-half, WATER_Y - 16 * CELL, -1], max: [half, WATER_Y, 1] },
    );
    const waterColor = (x: number, y: number, z: number): Rgb => {
      const wx = x + 0.05 * tileNoise(x, z, 9, 65);
      let c = mixRgb(WATER_EDGE, WATER_DEEP, smooth(0.62, 0.3, Math.abs(wx)));
      // Long current streaks along the stream.
      const streak = Math.abs(noise.noise3(wx * 17, 3.1, Math.sin(Math.PI * z) * 2.4 + Math.cos(Math.PI * z) * 1.3));
      c = mixRgb(c, WATER_GLINT, 0.4 * smooth(0.12, 0.02, streak) * smooth(-0.1, 0.35, tileNoise(x, z, 7, 66)));
      c = mixRgb(c, FOAM, 0.55 * smooth(0.6, 0.65, Math.abs(x)) * smooth(-0.1, 0.4, tileNoise(x, z, 31, 67)));
      return mixRgb(c, WATER_DEEP, clamp01((WATER_Y - y) / 0.15) * 0.7);
    };
    k.body('water', water.paintFn(waterColor), {
      color: '#2f4f55',
      roughness: 0.55,
      metalness: 0,
      textureDensity: 1.5,
      // A level ripple field, periodic along Z.
      bump: (x, y, z) => {
        if (y < WATER_Y - 0.004) return 0;
        const ripple = 0.0012 * Math.sin(Math.PI * 2 * (4 * z + 0.6 * tileNoise(x, z, 6, 68) + x * 1.4));
        return water.dist(x, y, z) - (y - WATER_Y - ripple - 0.0018 * tileNoise(x, z, 24, 69));
      },
      maxTriangles: 260,
    });

    // ------------------------------------------------------------------ waterline stones
    // The four Chibi Quest stone places, each a small group of river-worn rocks.
    const stone = (x: number, z: number, r: number, sq: number, turn: number) => {
      const p = sdf.surfacePoint(bankShape, [x, 0.2, z], -0.003);
      return sdf
        .ellipsoid([r * 1.15, r * sq, r])
        .rotateY(turn)
        .at(p[0], p[1] + 0.15 * r * sq, p[2]);
    };
    const stones = sdf
      .union(
        stone(-0.62, 0.34, 0.052, 0.6, 30),
        stone(-0.57, 0.43, 0.028, 0.65, -20),
        stone(0.6, -0.52, 0.046, 0.6, -35),
        stone(0.56, -0.62, 0.024, 0.7, 50),
        stone(0.63, 0.72, 0.048, 0.55, 65),
        stone(0.68, 0.63, 0.022, 0.7, 10),
        stone(-0.6, -0.78, 0.04, 0.6, -60),
        stone(-0.66, -0.7, 0.02, 0.7, 0),
      )
      .paintFn((x, y, z) => {
        const mottle = clamp01(0.5 + noise.fbm(x * 45, y * 45, z * 45, 2));
        const c = mixRgb(STONE_LIT, STONE_DARK, 0.65 * mottle);
        return mixRgb(c, SILT, smooth(-0.015, -0.04, y));
      });
    k.body('pebbles', stones, { color: '#7d7a72', roughness: 0.85, metalness: 0, detail: 0.006, maxTriangles: 800 });

    // ------------------------------------------------------------------ dry reeds
    const reed = (x: number, z: number, s: number) =>
      sdf.union(
        sdf.cone([x, -0.006, z], [x - 0.025 * s, 0.075 * s, z + 0.012 * s], 0.012 * s, 0.002),
        sdf.cone([x + 0.014 * s, -0.006, z - 0.008 * s], [x + 0.038 * s, 0.062 * s, z - 0.02 * s], 0.011 * s, 0.002),
        sdf.cone([x - 0.008 * s, -0.006, z - 0.018 * s], [x - 0.03 * s, 0.05 * s, z - 0.04 * s], 0.01 * s, 0.002),
        sdf.cone([x + 0.004 * s, -0.006, z + 0.012 * s], [x + 0.014 * s, 0.056 * s, z + 0.036 * s], 0.01 * s, 0.002),
      );
    k.body(
      'tufts',
      sdf
        .union(reed(-0.86, 0.52, 0.72), reed(0.88, -0.58, 0.65), reed(-0.84, -0.85, 0.6))
        .paintFn((x, y, z) => mixRgb(REED_DARK, BLADE_DRY, smooth(0.0, 0.05, y + 0.006 * noise.noise3(x * 60, 0, z * 60)))),
      { color: '#87794b', roughness: 0.9, metalness: 0, detail: 0.005, maxTriangles: 600 },
    );
  },
});
