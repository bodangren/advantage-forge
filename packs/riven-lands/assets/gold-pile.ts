import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands gold-pile, from mockups/game-set/gold-pile.jpg.
 *
 * Same parts, places and footprint as Chibi Quest: the heap core, fourteen crown coins, the stack of
 *   three, five spilled coins, two upright goblets, one tipped goblet and two gems, on y = 0, +Z front.
 *   The mockup's stone block is not a source part, so it is not built.
 * One idea: a low heap of struck coins, each one countable, under three hollow goblets.
 * Detail: two more rings of coins cover the flank; each coin has its own tone, a worn bright rim, a
 *   struck ring, a dark edge and a contact shadow, so the heap does not merge at 128 px.
 */

const PALE = rgb('#e3bc5a');
const GOLD = rgb('#cd9c33');
const OLD = rgb('#b07f27');
const DEEP = rgb('#966420');
const RIM = rgb('#f2d27c');
const EDGE = rgb('#76500f');
const SHADOW = rgb('#4a3009');
const CUP = rgb('#d6a63a');

const DEG = Math.PI / 180;
/** Coin thickness and edge radius. */
const THICK = 0.026;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface Coin {
  readonly at: readonly [number, number, number];
  readonly r: number;
  readonly rx: number;
  readonly rz: number;
}

/** The coin frame of a world point: distance from the axis and height along it. */
const local = (c: Coin) => {
  const cx = Math.cos(c.rx * DEG);
  const sx = Math.sin(c.rx * DEG);
  const cz = Math.cos(c.rz * DEG);
  const sz = Math.sin(c.rz * DEG);
  return (x: number, y: number, z: number): { u: number; v: number; w: number; rho: number } => {
    const px = x - c.at[0];
    const py = y - c.at[1];
    const pz = z - c.at[2];
    const u = cz * px + sz * py;
    const t = -sz * px + cz * py;
    const w = cx * t + sx * pz;
    const v = -sx * t + cx * pz;
    return { u, v, w, rho: Math.hypot(u, v) };
  };
};

const coinShapes = (coins: readonly Coin[]): Sdf[] => {
  const frames = coins.map(local);
  return coins.map((c, i) => {
    const near = coins
      .map((o, j) => ({ j, d: Math.hypot(o.at[0] - c.at[0], o.at[1] - c.at[1], o.at[2] - c.at[2]) }))
      .filter((o) => o.j !== i && o.d < c.r + coins[o.j]!.r + 0.012);
    const pick = noise.random(i, 3);
    const tone = pick < 0.28 ? PALE : pick < 0.6 ? GOLD : pick < 0.82 ? OLD : DEEP;
    const spin = noise.random(i, 11) * Math.PI;
    return sdf
      .cylinder(c.r, THICK, 0.004)
      .rotate(c.rx, 0, c.rz)
      .at(...c.at)
      .paintFn((x, y, z) => {
        const p = frames[i]!(x, y, z);
        const face = smooth(0.0065, 0.0095, Math.abs(p.w));
        const q = p.rho / c.r;
        let top: Rgb = tone;
        // A struck ring and a small mark in the middle, then the worn bright rim.
        top = mixRgb(top, EDGE, 0.7 * smooth(0.46, 0.54, q) * (1 - smooth(0.66, 0.74, q)));
        const a = p.u * Math.cos(spin) + p.v * Math.sin(spin);
        const b = p.v * Math.cos(spin) - p.u * Math.sin(spin);
        const mark = Math.abs(a) / 0.012 + Math.abs(b) / 0.007;
        top = mixRgb(top, RIM, 0.75 * (1 - smooth(0.8, 1.15, mark)));
        top = mixRgb(top, RIM, 0.85 * smooth(0.72, 0.82, q));
        let col = mixRgb(EDGE, top, face);
        // The rounded corner of the coin catches the light.
        const corner = smooth(0.84, 0.93, q) * smooth(0.0075, 0.0105, Math.abs(p.w));
        col = mixRgb(col, RIM, 0.6 * corner);
        // Contact shadow where this coin touches or goes under another coin.
        let cover = 0;
        for (const { j } of near) {
          const o = frames[j]!(x, y, z);
          const d = Math.max(o.rho - coins[j]!.r, Math.abs(o.w) - THICK / 2);
          cover = Math.max(cover, 1 - smooth(0.001, 0.009, d));
        }
        col = mixRgb(col, SHADOW, 0.6 * cover);
        return mixRgb(col, SHADOW, 0.35 * (1 - smooth(0, 0.035, y)) * (1 - face));
      });
  });
};

/** The buried coins of the core: one disc with a rim in each jittered cell, shadow between them. */
const buried = (x: number, y: number, z: number): Rgb => {
  const size = 0.042;
  let near = 1;
  let tone = 0;
  const cx = Math.floor(x / size);
  const cy = Math.floor(y / size);
  const cz = Math.floor(z / size);
  for (let i = cx - 1; i <= cx + 1; i++)
    for (let j = cy - 1; j <= cy + 1; j++)
      for (let l = cz - 1; l <= cz + 1; l++) {
        const d = Math.hypot(
          x - (i + noise.random(i, j, l)) * size,
          y - (j + noise.random(j, l, i)) * size,
          z - (l + noise.random(l, i, j)) * size,
        );
        if (d < near) {
          near = d;
          tone = noise.random(i + 7, j, l);
        }
      }
  const face = mixRgb(mixRgb(EDGE, OLD, tone), RIM, 0.45 * smooth(0.011, 0.014, near) * (1 - smooth(0.017, 0.019, near)));
  return mixRgb(face, SHADOW, smooth(0.018, 0.022, near));
};

/** The fourteen crown coins of the source: x, z, y, tiltX, tiltZ. */
const CROWN: readonly (readonly [number, number, number, number, number])[] = [
  [0, 0.02, 0.163, 8, 5],
  [-0.085, 0.045, 0.153, 12, -14],
  [0.085, 0.04, 0.154, -10, 12],
  [-0.04, -0.075, 0.153, -14, -6],
  [0.05, -0.065, 0.155, 10, 8],
  [-0.12, -0.05, 0.142, 18, -20],
  [0.13, -0.04, 0.141, -16, 18],
  [-0.055, 0.11, 0.14, 20, -8],
  [0.065, 0.11, 0.138, -18, 10],
  [0.01, -0.13, 0.135, -20, 4],
  [-0.16, 0.05, 0.118, 30, -12],
  [0.17, 0.045, 0.112, -28, 14],
  [-0.09, 0.14, 0.106, 24, -6],
  [0.1, 0.135, 0.106, -22, 8],
];

/** The five spilled coins of the source: x, z, tiltZ. */
const SPILL: readonly (readonly [number, number, number])[] = [
  [-0.23, 0.1, 12],
  [0.24, 0.08, -20],
  [-0.12, 0.21, 30],
  [0.13, -0.19, -14],
  [0.02, -0.23, 8],
];

/** A ring of coins that lean on the flank of the heap. */
const ring = (
  count: number,
  turn: number,
  [a, b]: readonly [number, number],
  y: number,
  slope: number,
  r: number,
  seed: number,
): Coin[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = ((i + 0.6 * (noise.random(i, seed) - 0.5)) / count) * Math.PI * 2 + turn;
    const nx = Math.cos(angle);
    const nz = Math.sin(angle);
    const out = 1 + 0.07 * (noise.random(i, seed + 1) - 0.5);
    const tilt = (slope + 16 * (noise.random(i, seed + 2) - 0.5)) * DEG;
    return {
      at: [a * out * nx, y + 0.014 * (noise.random(i, seed + 3) - 0.5), b * out * nz] as const,
      r: r + 0.006 * noise.random(i, seed + 4),
      rx: Math.asin(Math.sin(tilt) * nz) / DEG,
      rz: Math.atan2(-Math.sin(tilt) * nx, Math.cos(tilt)) / DEG,
    };
  });

/** A hollow goblet: foot, stem, knop, a flared cup and a thick lip. Same height and width as before. */
const goblet = (): Sdf =>
  sdf
    .revolve(
      profile.polygon([
        [0, -0.003],
        [0.039, -0.003],
        [0.039, 0.012],
        [0.016, 0.022],
        [0.013, 0.046],
        [0.024, 0.059],
        [0.014, 0.074],
        [0.026, 0.084],
        [0.041, 0.104],
        [0.045, 0.142],
        [0.051, 0.147],
        [0.051, 0.158],
        [0.039, 0.158],
        [0.033, 0.128],
        [0.018, 0.11],
        [0, 0.108],
      ]),
    )
    .paintFn((x, y, z) => {
      const q = Math.hypot(x, z);
      let col = mixRgb(CUP, OLD, 0.5 * smooth(0.02, 0.1, -noise.fbm(x * 22, y * 22, z * 22, 2, 5)));
      // Flutes on the bowl, a dark join above the foot and below the knop.
      const flute = Math.cos(Math.atan2(z, x) * 7);
      const bowl = smooth(0.09, 0.098, y) * (1 - smooth(0.13, 0.138, y));
      col = mixRgb(col, EDGE, 0.65 * bowl * smooth(0.1, 0.8, flute));
      for (const groove of [0.018, 0.076, 0.141]) col = mixRgb(col, EDGE, 0.75 * (1 - smooth(0.002, 0.006, Math.abs(y - groove))));
      col = mixRgb(col, RIM, 0.85 * smooth(0.149, 0.154, y));
      // The inside of the cup falls into shadow.
      const inside = (1 - smooth(0.037, 0.042, q)) * smooth(0.1, 0.11, y);
      return mixRgb(col, mixRgb(SHADOW, EDGE, smooth(0.11, 0.158, y)), inside);
    });

export default defineAsset({
  name: 'gold-pile',
  description: 'A low heap of old gold coins with three goblets and two teal gems.',
  detail: 0.0055,
  texture: { size: 1024 },

  build(k) {
    // The core is dark, so the gaps between coins read as depth.
    const mound = sdf
      .ellipsoid([0.19, 0.082, 0.163])
      .at(0, 0.07, 0)
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .paintFn(buried);
    // The flat base keeps the ground patch of the source core (0.258 x 0.22 m).
    const base = sdf.cylinder(0.11, 0.014).scale([1.17, 1, 1]).at(0, 0.007, 0).paintFn(buried);

    const crown: Coin[] = CROWN.map(([x, z, y, rx, rz], i) => ({
      at: [x, y, z],
      r: 0.041 + noise.random(i, 7) * 0.01,
      rx,
      rz,
    }));
    const stack: Coin[] = [0, 1, 2].map((i) => ({
      at: [-0.15 + [0, 0.008, -0.004][i]!, 0.095 + i * 0.025, -0.1 + [0, -0.004, 0.006][i]!],
      r: 0.043,
      rx: 4,
      rz: -3,
    }));
    const spill: Coin[] = SPILL.map(([x, z, rz]) => ({ at: [x, 0.012, z], r: 0.039, rx: 0, rz }));
    const flank = ring(17, 0.25, [0.184, 0.155], 0.08, 43, 0.035, 21);
    const skirt = ring(14, 0.02, [0.16, 0.132], 0.033, 27, 0.035, 41);

    const coins = sdf.union(...coinShapes([...crown, ...stack, ...spill, ...flank, ...skirt]));

    const cups = sdf.union(
      goblet().rotate(16, 0, 12).at(-0.085, 0.1, 0.05),
      goblet().rotate(-6, 0, -8).at(0.105, 0.105, -0.05),
      goblet().rotate(0, 0, -78).at(0.02, 0.155, 0.15),
    );

    k.body('gold', sdf.union(mound, base, coins, cups), {
      color: GOLD,
      roughness: 0.4,
      metalness: 0.75,
      detail: 0.0055,
      textureDensity: 1,
      maxTriangles: 4000,
      bump: (x, y, z) => 0.0004 * noise.fbm(x * 90, y * 90, z * 90, 2, 6),
    });

    // Two faceted teal crystals poking out of the top.
    const gemAt = (s: number, x: number, y: number, z: number) =>
      sdf
        .union(
          sdf.cone([0, -0.035 * s, 0], [0, 0.02 * s, 0], 0.004, 0.028 * s),
          sdf.cone([0, 0.02 * s, 0], [0, 0.055 * s, 0], 0.028 * s, 0.004),
        )
        .at(x, y, z);
    k.body('gems', sdf.union(gemAt(1, 0.04, 0.17, 0.03), gemAt(0.7, -0.05, 0.165, -0.04)), {
      color: '#2f8a78',
      roughness: 0.18,
      metalness: 0.1,
      flat: true,
      emissive: '#2f8a78',
      emissiveIntensity: 0.18,
      detail: 0.005,
      maxTriangles: 96,
    });
  },
});
