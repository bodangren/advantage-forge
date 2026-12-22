import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note - apple, ported from the Chibi Quest apple (props/food/apple).
 *
 * Role: a small market pickup in Riven Lands. It keeps the Chibi Quest footprint (about 0.123 m
 *   across), the pivot on the ground, the scale, and the interaction points. No rig, no animation.
 * One idea: a worn orchard apple. The body has five soft lobes, a deep stem bowl, and a dark
 *   calyx dimple under the base. A gnarled timber stem carries one drooping, veined leaf.
 * Shape language: round dominant (body, lobes); pointed secondary (leaf tip, sepals).
 * Palette (60/30/10): skin #87332a, warm clay highlight #b05f48, dark earth shade #3e1f1a,
 *   russet patch #6b5540; leaf moss #5a6b45 with forest edge #39483a, olive #6b6b45 and dried
 *   grass #8a7a4a; stem dark timber #4e3826 with a bone cut end #b5a98a.
 * Materials: waxy skin (rough 0.48), leaf satin (0.55), stem wood (0.85).
 */

const APPLE = rgb('#87332a');
const APPLE_HI = rgb('#b05f48');
const APPLE_DARK = rgb('#3e1f1a');
const RUSSET = rgb('#5e4a38');
const LEAF = rgb('#566b3e');
const LEAF_DARK = rgb('#39483a');
const LEAF_LIGHT = rgb('#7a7a4a');
const LEAF_DRY = rgb('#8a7a4a');
const STEM = rgb('#4e3826');
const STEM_CUT = rgb('#b5a98a');

const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Distance from (x, y) to the segment (x0, y0) to (x1, y1). */
function seg(x: number, y: number, x0: number, y0: number, x1: number, y1: number) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  let t = ((x - x0) * dx + (y - y0) * dy) / (len * len);
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
}

// ------------------------------------------------------------------ body profile

// Round barrel body: narrow flat base, widest below the middle, shoulders that curve into a
// deep stem bowl (y 0.0865 at the axis, 0.017 below the shoulder peak).
const BODY_PROFILE = profile.polygon(
  [
    [0, 0.0],
    [0.021, 0.0],
    [0.037, 0.005],
    [0.051, 0.016],
    [0.06, 0.033],
    [0.062, 0.052],
    [0.059, 0.072],
    [0.0515, 0.089],
    [0.041, 0.1],
    [0.03, 0.1035],
    [0.02, 0.101],
    [0.012, 0.093],
    [0.005, 0.0875],
    [0, 0.0865],
  ],
  { smooth: true, samples: 12 },
);

// ------------------------------------------------------------------ leaf frame

const LEAF_K = 7;
const LEAF_LEN = 0.062;
const LEAF_W = 0.013;
const LEAF_PTS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.008, 0.009],
  [0.024, LEAF_W],
  [0.043, 0.0115],
  [LEAF_LEN, 0],
  [0.043, -0.0105],
  [0.024, -LEAF_W],
  [0.008, -0.0085],
];
const LEAF_OUTLINE = profile.polygon([...LEAF_PTS], { smooth: true, samples: 8 });
// Vein roots along the midrib (x), each drawn to both edges.
const VEINS = [0.014, 0.026, 0.038, 0.05];

export default defineAsset({
  name: 'apple',
  description:
    'A worn Riven Lands orchard apple: a five-lobed red body with a deep stem bowl and a dried calyx star, a gnarled timber stem, and one drooping veined leaf.',
  detail: 0.002,
  texture: { size: 512 },

  build(k) {
    // ------------------------------------------------------------ apple body
    const lobes = (x: number, y: number, z: number) => {
      const a = Math.atan2(z, x);
      const w = ss(0.015, 0.06, y);
      const skin = noise.fbm(x * 34, y * 34, z * 34, 2);
      return w * (Math.cos(5 * a) * 0.75 + skin * 0.4);
    };
    const calyxCut = sdf.cone([0, -0.012, 0], [0, 0.008, 0], 0.0125, 0.004);
    const body = sdf
      .revolve(BODY_PROFILE)
      .displace(0.0022, lobes, 1.4)
      .subtract(calyxCut)
      .intersect(sdf.halfSpace([0, -1, 0], 0));

    const skinPaint = (x: number, y: number, z: number, base: typeof APPLE) => {
      let c = base;
      // Warm highlight toward the upper front-left, as on a waxy apple.
      const d = x * 0.35 + y * 0.75 + z * 0.55;
      const hi = ss(0.015, 0.115, d);
      c = mixRgb(c, APPLE_HI, hi * hi * 0.35);
      // Shade into the base.
      c = mixRgb(c, APPLE_DARK, ss(0.028, 0.0, y) * 0.6);
      // Mottled, slightly russeted skin.
      const m = 0.5 + 0.5 * noise.fbm(x * 22 + 3, y * 22, z * 22 - 5, 3);
      c = mixRgb(c, RUSSET, 0.18 * m);
      // Fine speckles.
      const sp = noise.fbm(x * 95, y * 95, z * 95, 2);
      if (sp > 0.4) c = mixRgb(c, APPLE_DARK, Math.min(0.6, (sp - 0.4) * 2.6));
      // One russet bruise on the front-right cheek.
      const bd = Math.hypot(x - 0.043, y - 0.034, z - 0.03);
      c = mixRgb(c, RUSSET, 0.55 * (1 - ss(0.005, 0.017, bd)));
      return c;
    };

    const bowl = sdf.sphere(0.024).at(0, 0.096, 0);
    const calyx = sdf.cylinder(0.011, 0.02).at(0, 0.0, 0);
    const apple = body
      .paintFn(skinPaint)
      .paintWhere(bowl, APPLE_DARK, 0.006)
      .paintWhere(calyx, APPLE_DARK, 0.003);

    k.body('apple', apple, {
      color: '#87332a',
      roughness: 0.48,
      metalness: 0,
      detail: 0.0018,
      textureDensity: 2,
      paintWeight: 2,
      maxTriangles: 2250,
    });

    // ------------------------------------------------------------ stem
    const stem = sdf.chain(
      [
        [0, 0.079, 0, 0.005],
        [0.0012, 0.1, 0.001, 0.004],
        [0.0045, 0.116, 0.0016, 0.0034],
        [0.0085, 0.1275, 0.001, 0.0028],
      ],
      0.012,
    );
    const knob = sdf.sphere(0.0036).at(0.0085, 0.1275, 0.001);
    const stemShape = sdf
      .smoothUnion(0.004, stem, knob)
      .paintFn((x, y, z, base) => {
        let c = mixRgb(base, rgb('#6b5540'), 0.25 * ss(0.105, 0.127, y));
        c = mixRgb(c, rgb('#262626'), 0.45 * (1 - ss(0.084, 0.096, y)));
        return c;
      })
      .paintWhere(sdf.sphere(0.0032).at(0.009, 0.129, 0.001), STEM_CUT, 0.001);
    k.body('stem', stemShape, {
      color: '#4e3826',
      roughness: 0.85,
      metalness: 0,
      detail: 0.0015,
      textureDensity: 1,
      maxTriangles: 300,
    });

    // ------------------------------------------------------------ leaf
    // Painted flat, then bent into a crescent and set at the stem.
    const midrib = sdf.chain(
      [
        [0.002, 0, 0.0016, 0.0013],
        [0.022, 0, 0.0016, 0.0011],
        [0.042, 0, 0.0015, 0.0008],
        [0.058, 0, 0.0012, 0.0004],
      ],
      0.008,
    );
    const leafPaint = (x: number, y: number, z: number, base: typeof LEAF) => {
      let c = base;
      // Distance to the leaf outline: a dark, color-matched rim.
      let edge = 9;
      for (let i = 0; i < LEAF_PTS.length; i++) {
        const a = LEAF_PTS[i]!;
        const b = LEAF_PTS[(i + 1) % LEAF_PTS.length]!;
        edge = Math.min(edge, seg(x, y, a[0], a[1], b[0], b[1]));
      }
      c = mixRgb(c, LEAF_DARK, 0.7 * (1 - ss(0.0, 0.004, edge)));
      // Lighter along the midrib, and a dried tip.
      c = mixRgb(c, LEAF_LIGHT, 0.35 * (1 - ss(0.002, 0.006, Math.abs(y))));
      c = mixRgb(c, LEAF_DRY, 0.55 * ss(0.048, 0.06, x));
      // Side veins: thin darker strokes from the midrib outward.
      for (const vx of VEINS) {
        const dy = 0.013 * (1 - vx / LEAF_LEN);
        const vd = Math.min(
          seg(x, y, vx, 0, vx + 0.012, dy),
          seg(x, y, vx, 0, vx + 0.012, -dy),
        );
        c = mixRgb(c, LEAF_DARK, 0.5 * (1 - ss(0.0002, 0.0009, vd)));
      }
      // Mottle and a few dark spots of age.
      const m = 0.5 + 0.5 * noise.fbm(x * 60, y * 60, z * 60, 2);
      c = mixRgb(c, LEAF_DARK, 0.12 * m);
      const spot = noise.fbm(x * 120 + 9, y * 120, z * 120, 2);
      if (spot > 0.55) c = mixRgb(c, LEAF_DRY, Math.min(0.6, (spot - 0.55) * 2));
      return c;
    };
    const leaf = sdf
      .union(sdf.extrude(LEAF_OUTLINE, 0.0038, 0.0012), midrib)
      .paintFn(leafPaint)
      .bend(LEAF_K)
      .rotateZ(34)
      .rotateX(14)
      .rotateY(-16)
      .at(0.0035, 0.1145, 0.0025);
    k.body('leaf', leaf, {
      color: '#566b3e',
      roughness: 0.55,
      metalness: 0,
      detail: 0.0012,
      textureDensity: 1,
      paintWeight: 2,
      maxTriangles: 500,
    });
  },
});
