import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands brazier, from mockups/game-set/brazier.jpg.
 *
 * Role: the standing fire bowl that lights the halls and the vault; the warm anchor of a room.
 * Footprint: the same as the Chibi Quest source (assets/brazier.ts): it stands on y = 0, the rim
 *   is at y = 0.566, the widest point is about 0.56 m, the flame tops out near 0.86 m, and the
 *   pivot is the ground centre. The light point above it (y = 1.1) is unchanged.
 * One idea: a heavy hand-hammered iron bowl on three forged scroll legs, heaped with coal.
 * Shape language: a deep hemisphere bowl with a thick rolled rim, flat strap legs that splay and
 *   end in volutes, and a mound of angular coal blocks.
 * Palette: dark slate iron with rust and soot, worn grey metal on the rim crest, charcoal coal
 *   with warm umber faces, and a muted amber flame. No bright toy orange.
 * Surface: hammer facets on the bowl, pitting and rust streaks on the iron, and deep seams
 *   between the coal blocks.
 * Rig/animation: none (a static light prop).
 */

const IRON = '#3c4248';
const IRON_DARK = '#262626';
const IRON_WORN = '#7d7a72';
const IRON_COOL = '#5a5a5c';
const RUST = '#7a4a34';
const RUST_DEEP = '#5e3a2a';
const GLOW = '#ff7a22';

const COAL = '#262626';
const COAL_WARM = '#6b5540';
const COAL_HOT = '#8a5a44';
const COAL_GLOW = '#ff8a30';

const FLAME_CORE = '#ffc23a';
const FLAME_MID = '#d9600c';
const FLAME_TIP = '#8f330a';

const RIM_Y = 0.566;
const RIM_R = 0.206;
const LEG_ANGLES = [30, 150, 270];
const FOOT_R = 0.285;
const FOOT_Y = 0.054;

const rad = (deg: number) => (deg * Math.PI) / 180;
const sat = (t: number) => Math.min(1, Math.max(0, t));

type P2 = [number, number];

/** Closed outline of a tapered band around a polyline: left side, then the right side back. */
function ribbon(center: readonly P2[], half: (t: number) => number): P2[] {
  const left: P2[] = [];
  const right: P2[] = [];
  const last = center.length - 1;
  const at = (i: number): P2 => center[i] as P2;
  for (let i = 0; i <= last; i++) {
    const p = at(i);
    const before = at(i > 0 ? i - 1 : 0);
    const after = at(i < last ? i + 1 : last);
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const w = half(i / last);
    left.push([p[0] + nx * w, p[1] + ny * w]);
    right.push([p[0] - nx * w, p[1] - ny * w]);
  }
  return [...left, ...right.reverse()];
}

/** Points of a spiral that starts at the outside and curls inward. */
function spiral(center: P2, r0: number, r1: number, turns: number, steps: number): P2[] {
  const pts: P2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = Math.PI * 0.5 + t * turns * Math.PI * 2;
    const r = r0 + (r1 - r0) * t;
    pts.push([center[0] + Math.cos(ang) * r, center[1] + Math.sin(ang) * r]);
  }
  return pts;
}

export default defineAsset({
  name: 'brazier',
  description:
    'Riven Lands standing brazier: a deep hand-hammered iron bowl with a rolled rim on three forged scroll legs, heaped with coal and a muted amber flame.',
  detail: 0.009,
  reference: 'packs/riven-lands/mockups/game-set/brazier.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ bowl
    // The outer shell and the cavity are separate revolves, as in the Chibi Quest source.
    const outer = sdf.revolve(
      profile.polygon(
        [
          [0, 0.402],
          [0.07, 0.404],
          [0.13, 0.415],
          [0.176, 0.442],
          [0.201, 0.478],
          [0.211, 0.518],
          [0.213, 0.548],
          [0.206, RIM_Y],
          [0, RIM_Y],
        ],
        { smooth: true, samples: 10 },
      ),
    );
    const cavity = sdf.revolve(
      profile.polygon(
        [
          [0, 0.448],
          [0.08, 0.45],
          [0.14, 0.462],
          [0.176, 0.488],
          [0.192, 0.522],
          [0.194, 0.552],
          [0.188, 0.572],
          [0, 0.572],
        ],
        { smooth: true, samples: 10 },
      ),
    );
    const dish = outer.subtract(cavity);

    // A thick rolled rim with hammered facets, and a thin band under it.
    const rim = sdf
      .torus(RIM_R - 0.004, 0.021)
      .at(0, RIM_Y, 0)
      .displace(0.0028, (x, y, z) => noise.fbm(x * 20, y * 20, z * 20, 2));
    const band = sdf.torus(RIM_R - 0.008, 0.008).at(0, RIM_Y - 0.024, 0);

    // Rivets around the rim band.
    const rivets = sdf.union(
      ...Array.from({ length: 10 }, (_, i) => {
        const a = rad(i * 36 + 8);
        return sdf.sphere(0.008).at(Math.cos(a) * (RIM_R - 0.012), RIM_Y - 0.022, Math.sin(a) * (RIM_R - 0.012));
      }),
    );

    // ------------------------------------------------------------------ legs
    // A flat strap in the radial plane, extruded across, then a volute at the foot.
    const legCenter: P2[] = [
      [0.085, 0.455],
      [0.128, 0.402],
      [0.172, 0.33],
      [0.214, 0.238],
      [0.248, 0.14],
      [0.27, 0.096],
    ];
    // A flat strap: wide in the radial plane, thin across, so it reads as forged bar.
    const legProfile = profile.polygon(ribbon(legCenter, (t) => 0.027 - 0.008 * t), {
      smooth: true,
      samples: 7,
    });
    const leg = sdf.extrude(legProfile, 0.03, 0.008);
    // The gusset where the strap meets the bowl.
    const gusset = sdf.ellipsoid([0.03, 0.05, 0.032]).at(0.088, 0.45, 0);

    const voluteProfile = profile.polygon(
      ribbon(spiral([0, FOOT_Y], 0.055, 0.015, 1.75, 26), (t) => 0.015 - 0.005 * t),
      { smooth: true, samples: 8 },
    );
    const volute = sdf.extrude(voluteProfile, 0.028, 0.006);

    const legParts: ReturnType<typeof sdf.sphere>[] = [];
    for (const deg of LEG_ANGLES) {
      legParts.push(leg.rotateY(-deg));
      legParts.push(gusset.rotateY(-deg));
      legParts.push(volute.rotateY(-deg).at(FOOT_R * Math.cos(rad(deg)), 0, FOOT_R * Math.sin(rad(deg))));
    }

    // ------------------------------------------------------------------ iron body
    const ironPaint = (x: number, y: number, z: number) => {
      const d = Math.hypot(x, z);
      const patch = 0.5 + 0.5 * noise.fbm(x * 12, y * 12, z * 12, 3);
      const grain = 0.5 + 0.5 * noise.fbm(x * 42, y * 42, z * 42, 2);
      let c = mixRgb(rgb(IRON), rgb(IRON_DARK), 0.12 + 0.4 * patch);
      const rust = sat(noise.fbm(x * 23 + 3, y * 16, z * 23, 3) * 3.4 - 1.5);
      c = mixRgb(c, rgb(RUST), 0.35 * rust);
      c = mixRgb(c, rgb(RUST_DEEP), 0.22 * rust * grain);
      // Bright worn metal on the rim crest and on the lower legs.
      const rimCrest = sat(1 - Math.abs(y - RIM_Y - 0.016) / 0.026);
      c = mixRgb(c, rgb(IRON_WORN), 0.8 * rimCrest * sat(patch * 1.6 - 0.1));
      const footWear = sat((0.16 - y) / 0.14) * sat((d - 0.2) / 0.05) * sat(grain * 1.4 - 0.2);
      c = mixRgb(c, rgb(IRON_COOL), 0.5 * footWear);
      // Warm firelight on the rim crest and the inner lip only; the outer wall stays slate.
      const g = sat((y - RIM_Y - 0.01) / 0.02) * sat((0.235 - d) / 0.06);
      c = mixRgb(c, rgb(GLOW), 0.55 * g * (0.4 + 0.6 * grain));
      // Soot deep in the bowl and under it.
      c = mixRgb(c, rgb('#141517'), 0.55 * sat((0.47 - y) / 0.04) * sat((0.2 - d) / 0.08));
      return c;
    };
    const iron = sdf
      .smoothUnion(0.012, dish, rim, band, rivets, ...legParts)
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .paintFn(ironPaint);
    k.body('iron', iron, {
      color: IRON,
      roughness: 0.6,
      metalness: 0.45,
      detail: 0.008,
      paintWeight: 2,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 45, y * 45, z * 45, 2),
      maxTriangles: 3600,
    });

    // ------------------------------------------------------------------ embers
    // A glowing plate under the coal, seen through the seams between the blocks.
    const emberPlate = sdf
      .revolve(
        profile.polygon(
          [
            [0, 0.5],
            [0.09, 0.502],
            [0.15, 0.512],
            [0.185, 0.532],
            [0.188, 0.552],
            [0, 0.552],
          ],
          { smooth: true, samples: 6 },
        ),
      )
      .displace(0.008, (x, y, z) => noise.fbm(x * 26, y * 26, z * 26, 2));
    k.body(
      'embers',
      emberPlate.paintFn((x, y, z) => {
        const d = Math.hypot(x, z);
        const n = 0.5 + 0.5 * noise.fbm(x * 30, y * 30, z * 30, 2);
        let c = mixRgb(rgb('#b8460f'), rgb('#ff9a3c'), sat(n * 1.3));
        c = mixRgb(c, rgb('#ffd27a'), sat((0.16 - d) / 0.14) * 0.7);
        return mixRgb(c, rgb('#5a2110'), sat((d - 0.16) / 0.04));
      }),
      {
        color: '#e8601a',
        roughness: 0.9,
        metalness: 0,
        emissive: '#ff6a1a',
        emissiveIntensity: 0.8,
        detail: 0.011,
        maxTriangles: 280,
      },
    );

    // ------------------------------------------------------------------ coal
    // Angular blocks heaped over the bed, dim at the sides and warm on the tops.
    const chunk = (i: number) => {
      const a = noise.random(i, 1, 3) * Math.PI * 2;
      const rr = 0.015 + noise.random(i, 2, 5) * 0.135;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      const y = 0.54 + noise.random(i, 3, 7) * 0.045 - (rr / 0.15) ** 2 * 0.024;
      const w = 0.036 + noise.random(i, 4, 2) * 0.038;
      const h = 0.018 + noise.random(i, 5, 4) * 0.024;
      const d = 0.036 + noise.random(i, 6, 6) * 0.038;
      return sdf
        .box([w, h, d], 0.008)
        .rotateX((noise.random(i, 7, 1) - 0.5) * 52)
        .rotateY(noise.random(i, 8, 2) * 180)
        .rotateZ((noise.random(i, 9, 3) - 0.5) * 42)
        .at(x, y, z);
    };
    const bed = sdf.revolve(
      profile.polygon(
        [
          [0, 0.51],
          [0.09, 0.512],
          [0.15, 0.522],
          [0.175, 0.542],
          [0.178, 0.558],
          [0, 0.558],
        ],
        { smooth: true, samples: 6 },
      ),
    );
    const coalPaint = (x: number, y: number, z: number) => {
      const d = Math.hypot(x, z);
      const grain = 0.5 + 0.5 * noise.fbm(x * 30, y * 30, z * 30, 2);
      const heat = sat((y - 0.53) / 0.05);
      // Firelit brown blocks: warm where the fire touches them, dark at the edges.
      let c = mixRgb(rgb('#211d19'), rgb(COAL_WARM), sat(0.5 + 0.6 * heat) * (0.45 + 0.55 * grain));
      c = mixRgb(c, rgb(COAL_HOT), 0.5 * sat(grain * 1.7 - 0.45) * heat);
      const glow = sat((y - 0.548) / 0.045) * sat(grain * 1.9 - 0.5) * sat((0.15 - d) / 0.12);
      c = mixRgb(c, rgb(COAL_GLOW), 0.6 * glow);
      c = mixRgb(c, rgb('#141210'), 0.5 * sat((0.55 - y) / 0.03));
      return c;
    };
    const coals = sdf
      .smoothUnion(0.004, bed, ...Array.from({ length: 16 }, (_, i) => chunk(i)))
      .displace(0.004, (x, y, z) => noise.fbm(x * 46, y * 46, z * 46, 2));
    k.body('coals', coals.paintFn(coalPaint), {
      color: COAL,
      roughness: 0.92,
      metalness: 0,
      detail: 0.01,
      paintWeight: 2,
      maxTriangles: 1300,
    });

    // ------------------------------------------------------------------ flame
    // One narrow core tongue and four short side tongues, kept low so the coal reads.
    const lobe = (pts: [number, number, number, number][]) => sdf.chain(pts, 0.018);
    const flames = sdf
      .smoothUnion(
        0.02,
        lobe([[0, 0.556, 0, 0.058], [0.01, 0.64, 0.006, 0.04], [0.032, 0.725, 0.004, 0.023], [0.014, 0.805, -0.004, 0.009], [-0.006, 0.85, 0, 0.003]]),
        lobe([[0.055, 0.562, 0.024, 0.038], [0.078, 0.622, 0.034, 0.025], [0.09, 0.675, 0.03, 0.01]]),
        lobe([[-0.055, 0.562, 0.018, 0.036], [-0.074, 0.618, 0.028, 0.023], [-0.082, 0.668, 0.024, 0.009]]),
        lobe([[0.016, 0.558, 0.058, 0.034], [0.0, 0.608, 0.07, 0.022], [-0.014, 0.652, 0.074, 0.008]]),
        lobe([[-0.016, 0.558, -0.055, 0.034], [0.008, 0.608, -0.066, 0.022], [0.022, 0.652, -0.07, 0.008]]),
      )
      .displace(0.006, (x, y, z) => noise.fbm(x * 16, y * 12, z * 16, 2))
      .paintFn((x, y, z) => {
        const t = sat((y - 0.568) / 0.24);
        const rr = sat(Math.hypot(x, z) / 0.12);
        const u = sat(t * 0.85 + rr * 0.28);
        let c = u < 0.3 ? mixRgb(rgb(FLAME_CORE), rgb(FLAME_MID), u / 0.3) : mixRgb(rgb(FLAME_MID), rgb(FLAME_TIP), sat((u - 0.3) / 0.55));
        return mixRgb(c, rgb(FLAME_CORE), 0.4 * (1 - rr) * (1 - t));
      });
    k.body('flames', flames, {
      color: FLAME_MID,
      roughness: 0.6,
      metalness: 0,
      emissive: '#c9500f',
      emissiveIntensity: 0.4,
      detail: 0.008,
      paintWeight: 2,
      maxTriangles: 1000,
    });
  },
});
