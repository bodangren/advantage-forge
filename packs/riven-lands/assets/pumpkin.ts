import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note - pumpkin, ported from the Chibi Quest pumpkin (props/food/pumpkin).
 *
 * Role: a harvest prop in Riven Lands. It keeps the Chibi Quest width and depth (0.446 m), the
 *   height (0.358 m), the pivot on the ground, the eight lobes and the parts (ribbed body,
 *   dimpled top, flat base, star calyx, bent ridged stem). No rig, no animation.
 * One idea: a field pumpkin that lay in the soil. Deep creases between heavy shoulders, hammered
 *   skin, a tall woody stem that hooks over to a dry cut end, and one ragged leaf.
 * Shape language: round dominant (lobes); crooked and pointed secondary (stem, claws, leaf).
 * Palette (60/30/10): skin #a9561f, sun side #c4802f, crease #4a2413, soil #4f3a29, belly
 *   patch #b99a5e; stem moss #556030 with dark ribs #343b22 and dry cork #8a6a42; leaf #44573c.
 * Materials: skin (rough 0.58), stem wood (0.82), leaf (0.7).
 */

type P3 = [number, number, number];

const SKIN = rgb('#a9561f');
const SKIN_SUN = rgb('#c4802f');
const SKIN_DEEP = rgb('#843a17');
const CREASE = rgb('#4a2413');
const SOIL = rgb('#4f3a29');
const BELLY = rgb('#b99a5e');
const SCAB = rgb('#8c6a40');
const FLESH = rgb('#a8843f');
const SCAB_DARK = rgb('#5a4128');
const STEM = rgb('#556030');
const STEM_LIGHT = rgb('#7a7a3e');
const STEM_DARK = rgb('#343b22');
const CORK = rgb('#8a6a42');
const CORK_DARK = rgb('#4e3826');
const LEAF = rgb('#44573c');
const LEAF_DARK = rgb('#2c3a2b');
const LEAF_DRY = rgb('#8a7442');

const ss = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ------------------------------------------------------------------ body

// (radius, height): flat base, widest at y 0.13, high shoulders, a deep stem dimple.
const PROFILE_PTS: [number, number][] = [
  [0, 0],
  [0.075, 0],
  [0.125, 0.008],
  [0.174, 0.031],
  [0.207, 0.067],
  [0.2225, 0.112],
  [0.2235, 0.14],
  [0.215, 0.183],
  [0.19, 0.222],
  [0.15, 0.249],
  [0.102, 0.262],
  [0.068, 0.258],
  [0.036, 0.24],
  [0, 0.228],
];
const BODY_PROFILE = profile.polygon(PROFILE_PTS, { smooth: true, samples: 8 });

// Creases between the eight lobes (degrees from +X toward +Z), a little uneven as on a real one.
// The lobes stay centered near 0, 45, 90, ... as on the source.
const GROOVES = [25, 66, 113.5, 156, 204, 246, 294.5, 336];
const GROOVE_DEPTH = [1, 0.82, 0.92, 1.05, 0.86, 1, 0.9, 0.96];

/** The lobe that holds the angle, the place in it (0..1), and the depth of the nearer crease. */
function lobeAt(x: number, z: number) {
  let a = (Math.atan2(z, x) * 180) / Math.PI;
  a += 2.6 * noise.fbm(x * 14, 0.3, z * 14, 2);
  a = ((a % 360) + 360) % 360;
  let i = GROOVES.length - 1;
  for (let j = 0; j < GROOVES.length; j++) {
    if (a >= GROOVES[j]! && (j === GROOVES.length - 1 || a < GROOVES[j + 1]!)) i = j;
  }
  const g0 = GROOVES[i]!;
  const g1 = GROOVES[(i + 1) % GROOVES.length]!;
  const width = (g1 - g0 + 360) % 360;
  const t = ((a - g0 + 360) % 360) / width;
  const depth = GROOVE_DEPTH[t < 0.5 ? i : (i + 1) % GROOVES.length]!;
  return { i, t, depth };
}

/** 1 in the floor of a crease, 0 on the middle of a lobe. */
function crease(t: number) {
  const e = 0.045;
  const bulge = (Math.sqrt(Math.sin(Math.PI * t) + e) - Math.sqrt(e)) / (Math.sqrt(1 + e) - Math.sqrt(e));
  return 1 - bulge;
}

function ribFade(x: number, z: number) {
  return ss(0.012, 0.085, Math.hypot(x, z));
}

/** Radius of the profile at a height, on the outer side of the body. */
function radiusAt(y: number) {
  for (let i = 1; i < 10; i++) {
    const [r0, y0] = PROFILE_PTS[i]!;
    const [r1, y1] = PROFILE_PTS[i + 1]!;
    if (y >= y0 && y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0.22;
}

/** A point on the skin at an angle (degrees) and a height, pushed `out` along the radius. */
function onSkin(deg: number, y: number, out = 0): P3 {
  const a = (deg * Math.PI) / 180;
  const l = lobeAt(Math.cos(a) * 0.2, Math.sin(a) * 0.2);
  const r = radiusAt(y) - 0.024 * l.depth * crease(l.t) + out;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
}

// Gouges: angle, height, half length, half height, tilt. Overlapping cuts give ragged outlines.
const NICKS: [number, number, number, number, number][] = [
  [77, 0.084, 0.026, 0.008, 34],
  [83, 0.095, 0.014, 0.0065, -18],
  [73, 0.075, 0.011, 0.007, 70],
  [133, 0.19, 0.022, 0.0065, -52],
  [129, 0.178, 0.01, 0.0075, 10],
  [6, 0.172, 0.021, 0.006, 68],
  [11, 0.186, 0.009, 0.006, 5],
  [268, 0.102, 0.034, 0.0075, -24],
  [276, 0.092, 0.016, 0.0085, 30],
  [192, 0.072, 0.019, 0.008, 18],
];
const NICK_AT = NICKS.map(([deg, y]) => onSkin(deg, y));

// ------------------------------------------------------------------ stem

// Center line of the stem: x, y, z, radius. It rises out of the dimple and hooks toward +X.
const STEM_LINE: [number, number, number, number][] = [
  [0.0, 0.222, 0.0, 0.042],
  [-0.004, 0.252, 0.0, 0.031],
  [-0.015, 0.29, 0.001, 0.0245],
  [-0.013, 0.322, 0.003, 0.0205],
  [0.005, 0.3385, 0.005, 0.0175],
  [0.029, 0.3395, 0.007, 0.0165],
  [0.052, 0.3275, 0.009, 0.0165],
];
const END = STEM_LINE[STEM_LINE.length - 1]!;
const PREV = STEM_LINE[STEM_LINE.length - 2]!;
const END_LEN = Math.hypot(END[0] - PREV[0], END[1] - PREV[1], END[2] - PREV[2]);
const END_DIR: P3 = [(END[0] - PREV[0]) / END_LEN, (END[1] - PREV[1]) / END_LEN, (END[2] - PREV[2]) / END_LEN];
const END_AT = END_DIR[0] * END[0] + END_DIR[1] * END[1] + END_DIR[2] * END[2];

/** One of the woody ribs: a thinner chain that runs along the stem at an angle around it. */
function strand(deg: number) {
  const phase = (deg * Math.PI) / 180;
  return STEM_LINE.map(([x, y, z, r], i): [number, number, number, number] => {
    const p = STEM_LINE[Math.max(0, i - 1)]!;
    const n = STEM_LINE[Math.min(STEM_LINE.length - 1, i + 1)]!;
    const tx = n[0] - p[0];
    const ty = n[1] - p[1];
    const len = Math.hypot(tx, ty) || 1;
    const twist = phase + i * 0.14;
    const side = Math.cos(twist) * r * 0.72;
    const deep = Math.sin(twist) * r * 0.72;
    return [x + (ty / len) * side, y - (tx / len) * side, z + deep, r * 0.4];
  });
}

/** Distance in the (x, y, z) space to the stem center line, as a ratio of the local radius. */
function stemRatio(x: number, y: number, z: number) {
  let best = 9;
  for (let i = 0; i < STEM_LINE.length - 1; i++) {
    const a = STEM_LINE[i]!;
    const b = STEM_LINE[i + 1]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)));
    const d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t);
    best = Math.min(best, d / (a[3] + (b[3] - a[3]) * t));
  }
  return best;
}

// Calyx claws that grip the dimple: angle (degrees) and reach.
const CLAWS: [number, number][] = [
  [10, 0.082],
  [82, 0.074],
  [150, 0.088],
  [226, 0.07],
  [300, 0.078],
];

// ------------------------------------------------------------------ leaf

const LEAF_PTS: [number, number][] = [
  [0, 0.004],
  [0.016, 0.022],
  [0.028, 0.019],
  [0.038, 0.034],
  [0.052, 0.022],
  [0.068, 0.028],
  [0.074, 0.013],
  [0.096, 0.004],
  [0.077, -0.007],
  [0.074, -0.024],
  [0.056, -0.019],
  [0.043, -0.033],
  [0.029, -0.018],
  [0.014, -0.021],
  [0, -0.004],
];
const LEAF_AT: P3 = [0.07, 0.3, 0.02];
const LEAF_TILT = 14;
const LEAF_PITCH = -52;

export default defineAsset({
  name: 'pumpkin',
  description:
    'A worn Riven Lands field pumpkin: eight heavy lobes with deep creases, chipped and soil-stained skin, a tall ridged stem that hooks to a dry cut end, and one ragged leaf.',
  detail: 0.005,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------ body
    const carve = (x: number, y: number, z: number) => {
      const l = lobeAt(x, z);
      const hammer = noise.fbm(x * 27 + 4, y * 27, z * 27 - 9, 2);
      return ribFade(x, z) * l.depth * crease(l.t) + 0.14 * hammer;
    };
    let body = sdf
      .revolve(BODY_PROFILE)
      .displace(0.024, carve, 1.7)
      .intersect(sdf.halfSpace([0, -1, 0], 0));
    NICKS.forEach(([deg, , half, high, tilt], i) => {
      const at = NICK_AT[i]!;
      body = body.smoothSubtract(
        0.002,
        sdf
          .ellipsoid([half, high, 0.0078])
          .rotateZ(tilt)
          .rotateY(90 - deg)
          .at(at[0], at[1], at[2]),
      );
    });

    const skinPaint = (x: number, y: number, z: number) => {
      const l = lobeAt(x, z);
      const fade = ribFade(x, z);
      // Every lobe has its own tone.
      const tone = [0.1, -0.55, 0.55, -0.2, 0.3, -0.45, 0.05, 0.45][l.i]!;
      let c = mixRgb(SKIN, tone > 0 ? SKIN_SUN : SKIN_DEEP, Math.abs(tone));
      // Sun on the shoulders and the middle of each lobe.
      const crown = ss(0.25, 0.5, l.t) * ss(0.75, 0.5, l.t);
      c = mixRgb(c, SKIN_SUN, 0.55 * crown * ss(0.11, 0.23, y));
      // Broad mottling.
      const broad = noise.fbm(x * 15 + 7, y * 17 - 3, z * 15 + 2, 3);
      c = mixRgb(c, SKIN_DEEP, 0.85 * ss(0.02, 0.34, broad));
      c = mixRgb(c, SKIN_SUN, 0.7 * ss(0.06, 0.36, -broad));
      // The pale patch where it lay on the ground, on the front-left flank.
      const belly = Math.hypot(x + 0.14, (y - 0.055) * 1.3, z - 0.14) + 0.03 * noise.fbm(x * 40, y * 40, z * 40, 2);
      c = mixRgb(c, BELLY, 0.85 * (1 - ss(0.045, 0.1, belly)));
      // Creases hold shade and dirt.
      const g = crease(l.t) * fade;
      c = mixRgb(c, CREASE, 0.9 * ss(0.3, 0.85, g));
      c = mixRgb(c, CREASE, 0.55 * ss(0.235, 0.26, y) * (1 - ss(0.04, 0.09, Math.hypot(x, z))));
      // Soil that splashed up from the ground.
      const splash = y + 0.035 * noise.fbm(x * 24 - 5, y * 24, z * 24 + 8, 3);
      c = mixRgb(c, SOIL, 0.85 * (1 - ss(0.012, 0.07, splash)));
      // Corky scabs and dark spots.
      const scab = noise.fbm(x * 38 + 21, y * 38, z * 38 - 14, 3);
      c = mixRgb(c, SCAB_DARK, 0.7 * ss(0.3, 0.36, scab));
      c = mixRgb(c, SCAB, 0.8 * ss(0.38, 0.45, scab));
      const spot = noise.fbm(x * 75, y * 75 + 5, z * 75, 2);
      c = mixRgb(c, SCAB_DARK, 0.75 * ss(0.36, 0.5, spot));
      // Gouges: a torn dark edge around dry tan flesh, broken up so no outline is a clean oval.
      let torn = 9;
      NICKS.forEach(([deg, , half, high, tilt], i) => {
        const at = NICK_AT[i]!;
        if (Math.hypot(x - at[0], y - at[1], z - at[2]) > 0.06) return;
        const a = (deg * Math.PI) / 180;
        const u = (x - at[0]) * Math.sin(a) - (z - at[2]) * Math.cos(a);
        const v = y - at[1];
        const t = (tilt * Math.PI) / 180;
        const du = u * Math.cos(t) + v * Math.sin(t);
        const dv = -u * Math.sin(t) + v * Math.cos(t);
        torn = Math.min(torn, Math.hypot(du / half, dv / high));
      });
      if (torn < 2) {
        torn += 0.55 * noise.fbm(x * 130, y * 130, z * 130, 3);
        c = mixRgb(c, CREASE, 0.85 * (1 - ss(0.85, 1.25, torn)));
        const fibre = noise.fbm(x * 90, y * 260, z * 90, 2);
        c = mixRgb(c, mixRgb(FLESH, SCAB_DARK, ss(-0.15, 0.3, fibre)), 1 - ss(0.5, 0.75, torn));
      }
      return c;
    };

    k.body('pumpkin', body.paintFn(skinPaint), {
      color: '#a9561f',
      roughness: 0.58,
      metalness: 0,
      detail: 0.0048,
      paintWeight: 1,
      maxTriangles: 5300,
      bump: (x, y, z) =>
        0.0016 * noise.fbm(x * 45, y * 45, z * 45, 2) + 0.0005 * noise.fbm(x * 130, y * 130, z * 130, 2),
    });

    // ------------------------------------------------------------ stem and calyx
    const ribs = [0, 60, 125, 185, 240, 305].map((deg) => sdf.chain(strand(deg), 0.004));
    const core = sdf.chain(
      STEM_LINE.map(([x, y, z, r]): [number, number, number, number] => [x, y, z, r * 0.74]),
      0.006,
    );
    const claws = CLAWS.map(([deg, reach]) => {
      const a = (deg * Math.PI) / 180;
      const p = (r: number, y: number, rad: number): [number, number, number, number] => [
        Math.cos(a) * r,
        y,
        Math.sin(a) * r,
        rad,
      ];
      return sdf.chain(
        [p(0.01, 0.258, 0.016), p(0.038, 0.25, 0.011), p(reach * 0.78, 0.259, 0.0085), p(reach, 0.262, 0.0044)],
        0.006,
      );
    });
    // Trim the hooked end flat. The plane is limited to the end, so it does not reach the base.
    const cut = sdf
      .sphere(0.034)
      .at(END[0], END[1], END[2])
      .intersect(sdf.halfSpace([-END_DIR[0], -END_DIR[1], -END_DIR[2]], -END_AT - 0.003));
    const stem = sdf
      .smoothUnion(0.0035, core, ...ribs)
      .subtract(cut)
      .smoothUnion(0.006, ...claws)
      .paintFn((x, y, z) => {
        const ratio = stemRatio(x, y, z);
        let c = mixRgb(STEM_DARK, STEM, ss(0.75, 0.98, ratio));
        c = mixRgb(c, STEM_LIGHT, 0.7 * ss(1.0, 1.1, ratio));
        const m = noise.fbm(x * 55, y * 55, z * 55, 3);
        c = mixRgb(c, STEM_DARK, 0.6 * ss(0.05, 0.35, m));
        c = mixRgb(c, CORK, 0.65 * ss(0.12, 0.38, -m));
        // Dry brown toward the hooked end and at the claw tips.
        const dry = Math.hypot(x - END[0], y - END[1], z - END[2]);
        c = mixRgb(c, CORK_DARK, 0.85 * (1 - ss(0.014, 0.034, dry)));
        c = mixRgb(c, CORK_DARK, 0.75 * ss(0.05, 0.08, Math.hypot(x, z)) * (1 - ss(0.282, 0.294, y)));
        // The cut face: pale fibre around a dark pith.
        const beyond = END_DIR[0] * x + END_DIR[1] * y + END_DIR[2] * z - END_AT - 0.003;
        const face = dry < 0.03 ? ss(-0.0014, 0.0, beyond) : 0;
        if (face > 0) {
          const grain = noise.fbm(x * 220, y * 220, z * 220, 2);
          let end = mixRgb(CORK, BELLY, ss(-0.1, 0.3, grain));
          end = mixRgb(end, CORK_DARK, 1 - ss(0.003, 0.007, dry));
          c = mixRgb(c, end, face);
        }
        return c;
      });
    k.body('stem', stem, {
      color: '#556030',
      roughness: 0.82,
      metalness: 0,
      detail: 0.0034,
      textureDensity: 2,
      paintWeight: 1.5,
      maxTriangles: 1900,
      bump: (x, y, z) => 0.0007 * noise.fbm(x * 160, y * 50, z * 160, 2),
    });

    // ------------------------------------------------------------ leaf
    const leafPose = (s: ReturnType<typeof sdf.sphere>) =>
      s.rotateX(LEAF_PITCH).rotateZ(LEAF_TILT).at(...LEAF_AT);
    const veinDist = (x: number, y: number) => {
      let d = x < 0.084 ? Math.abs(y - 0.001) : 9;
      for (const vx of [0.018, 0.04, 0.06]) {
        const along = x - vx - Math.abs(y) * 0.9;
        if (Math.abs(y) < 0.024) d = Math.min(d, Math.abs(along) * 0.74);
      }
      return d;
    };
    const flat = sdf
      .extrude(profile.polygon(LEAF_PTS), 0.0075, 0.0022)
      .paintFn((x, y, z) => {
        let c = mixRgb(LEAF, LEAF_DARK, ss(-0.1, 0.3, noise.fbm(x * 45, y * 45, 2, 3)));
        c = mixRgb(c, LEAF_DRY, ss(0.064, 0.092, x + 0.012 * noise.fbm(x * 90, y * 90, 1, 2)));
        c = mixRgb(c, LEAF_DRY, 0.8 * ss(0.26, 0.4, noise.fbm(x * 70 + 8, y * 70, 5, 2)));
        c = mixRgb(c, rgb('#7a7a4a'), 0.75 * (1 - ss(0.0007, 0.0018, veinDist(x, y))));
        return c;
      });
    const stalk = sdf
      .chain(
        [
          [0.004, 0.26, 0.008, 0.008],
          [0.034, 0.29, 0.016, 0.0052],
          [LEAF_AT[0] + 0.006, LEAF_AT[1] + 0.001, LEAF_AT[2], 0.0042],
        ],
        0.008,
      )
      .paintFn((x, y, z) => mixRgb(STEM, STEM_DARK, ss(-0.1, 0.3, noise.fbm(x * 70, y * 70, z * 70, 2))));
    k.body('leaf', sdf.smoothUnion(0.003, leafPose(flat), stalk), {
      color: '#44573c',
      roughness: 0.7,
      metalness: 0,
      detail: 0.0028,
      textureDensity: 2,
      paintWeight: 1.5,
      maxTriangles: 550,
    });
  },
});
