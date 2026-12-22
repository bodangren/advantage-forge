import { defineAsset, mixRgb, noise, profile, rgb, Sdf, sdf } from '../../../src/index.js';

/**
 * Design note - Riven Lands candle cluster, from mockups/game-set/candle-cluster.jpg.
 *
 * Role: the small dungeon light on altars, floors and shelves; a warm point that reads at 128 px.
 * Footprint: the same as the Chibi Quest source (assets/candle-cluster.ts): the same slate outline,
 *   the same four candle positions, radii, heights and lean, the same wax pools and flame tips.
 * One idea: four tallow candles of different ages, melted down onto a broken slate slab.
 * Shape language: straight wax columns under a ragged melt collar with thin hanging runs, a hard
 *   edged slab with notches, and slim pointed flames clear of the wax on black wicks.
 * Palette: dark slate, old ivory, honey tallow and grey wax (one tone per candle), muted amber.
 * Surface: soot in the craters and on two lips, grime at the feet, cracks in the slate.
 * Rig/animation: none (a static prop).
 */

const STONE = '#3f454e';
const STONE_TOP = '#59616d';
const STONE_DARK = '#1e2128';
const STONE_EDGE = '#848a92';
const CRACK = '#17181b';
const MOSS = '#4d5a37';
const GLOW = '#ff9a3c';
const GLOW_STONE = '#86603e';
const SOOT = '#3b3027';
const GRIME = '#6f624c';
const WICK = '#1d1713';
const WICK_BASE = '#7a5a36';
const FLAME_CORE = '#fff0a8';
const FLAME_MID = '#e87c00';
const FLAME_TIP = '#b02e00';

const TOP = 0.036; // top face of the stone shard

interface Candle {
  readonly x: number;
  readonly z: number;
  readonly r: number;
  readonly h: number;
  readonly leanZ?: number;
  readonly leanY?: number;
  readonly flameScale: number;
  readonly seed: number;
  readonly wax: string;
  readonly drip: string;
  /** Local angle of the soot smudge on the lip, and its strength. */
  readonly soot: readonly [number, number];
}

const CANDLES: Candle[] = [
  { x: -0.052, z: -0.045, r: 0.043, h: 0.145, flameScale: 1.0, seed: 1, wax: '#b9a175', drip: '#d9c493', soot: [2.3, 0.85] },
  { x: 0.05, z: -0.05, r: 0.04, h: 0.1, flameScale: 0.92, seed: 2, wax: '#97744a', drip: '#bd985f', soot: [0.9, 0.6] },
  { x: 0.058, z: 0.05, r: 0.036, h: 0.062, flameScale: 0.8, seed: 3, wax: '#c6b896', drip: '#e2d6b2', soot: [2.4, 0.3] },
  { x: -0.02, z: 0.04, r: 0.038, h: 0.105, leanZ: 24, leanY: 55, flameScale: 0.85, seed: 4, wax: '#9a8f76', drip: '#beb294', soot: [2.15, 0.8] },
];

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Pose a shape built in the candle's local frame (base at y = 0) into the cluster. */
const pose = (shape: Sdf, c: Candle): Sdf => {
  let out = shape;
  if (c.leanZ) out = out.rotateZ(c.leanZ);
  if (c.leanY) out = out.rotateY(c.leanY);
  return out.at(c.x, TOP, c.z);
};

/** The inverse of pose: a world point in the candle's local frame. */
const local = (c: Candle, x: number, y: number, z: number): [number, number, number] => {
  const rz = rad(c.leanZ ?? 0);
  const ry = rad(c.leanY ?? 0);
  const px = x - c.x;
  const py = y - TOP;
  const pz = z - c.z;
  const x1 = px * Math.cos(ry) - pz * Math.sin(ry);
  const z1 = px * Math.sin(ry) + pz * Math.cos(ry);
  return [x1 * Math.cos(rz) + py * Math.sin(rz), -x1 * Math.sin(rz) + py * Math.cos(rz), z1];
};

/** World position of a point on a candle's axis (used for the glow falloff). */
const worldPoint = (c: Candle, y: number): [number, number, number] => {
  const rz = rad(c.leanZ ?? 0);
  const ry = rad(c.leanY ?? 0);
  const x1 = -y * Math.sin(rz);
  return [c.x + x1 * Math.cos(ry), TOP + y * Math.cos(rz), c.z - x1 * Math.sin(ry)];
};

const FLAME_CENTERS = CANDLES.map((c) => worldPoint(c, c.h + 0.036));

/** Warm firelight strength at a world point: near a flame, and only above `lift`. */
const firelight = (x: number, y: number, z: number, reach: number, lift: number, vScale: number) => {
  let g = 0;
  for (const [fx, fy, fz] of FLAME_CENTERS) {
    const d = Math.hypot(x - fx, (y - fy) * vScale, z - fz);
    g = Math.max(g, clamp01(1 - d / reach));
  }
  return g * clamp01((y - lift) / 0.012);
};

interface Run {
  /** Angle around the candle, radians. */
  readonly a: number;
  /** Lower end of the run (local y). */
  readonly end: number;
  /** Half width of the neck. */
  readonly w: number;
}

/** The wax runs of one candle: the three source runs, the source lump, and short collar tongues. */
const runsOf = (c: Candle): Run[] => {
  const { h, seed } = c;
  const main = [0, 1, 2].map((i): Run => {
    const a = noise.random(seed, i, 7) * Math.PI * 2;
    const y = h * (0.36 + 0.46 * noise.random(seed, i, 11));
    const len = 0.014 + noise.random(seed, i, 13) * 0.018;
    return { a, end: Math.max(0.012, y - len), w: 0.0046 };
  });
  const lump: Run = { a: noise.random(seed, 3, 19) * Math.PI * 2, end: h - 0.024, w: 0.0058 };
  const short = [0, 1, 2, 3, 4].map((i): Run => ({
    a: (i / 5) * Math.PI * 2 + seed * 1.7 + 0.5 * (noise.random(seed, i, 23) - 0.5),
    end: h - 0.018 - 0.018 * noise.random(seed, i, 29),
    w: 0.0046,
  }));
  return [...main, lump, ...short];
};

const RUNS = CANDLES.map(runsOf);

/** One melted wax column: straight wall, ragged lip, carved crater, thin hanging runs. */
const candleShape = (c: Candle, runs: readonly Run[]): Sdf => {
  const { r, h, seed } = c;
  const lip = sdf
    .torus(r - 0.0055, 0.0072)
    .at(0, h - 0.004, 0)
    .displace(0.0022, (x, _y, z) => noise.fbm(x * 55 + seed * 9, seed, z * 55, 2));
  const body = sdf
    .cylinder(r - 0.0012, h, 0.006)
    .at(0, h / 2, 0)
    .smoothUnion(0.005, lip)
    .smoothSubtract(0.006, sdf.sphere(r * 0.62).at(r * 0.14, h + r * 0.35, -r * 0.08));

  const drips = runs.map((run) => {
    const cx = Math.cos(run.a) * (r - 0.0008);
    const cz = Math.sin(run.a) * (r - 0.0008);
    const top = h - 0.006;
    return sdf.chain(
      [
        [cx, top, cz, run.w * 1.45],
        [cx, top + (run.end - top) * 0.45, cz, run.w],
        [cx, top + (run.end - top) * 0.8, cz, run.w * 0.95],
        [cx * 1.012, run.end + run.w, cz * 1.012, run.w * 1.25],
      ],
      0.002,
    );
  });
  return sdf.smoothUnion(0.0035, body, ...drips);
};

/** Wax colour at a world point: per-candle tone, pale collar and runs, shadow, soot and grime. */
const waxPaint = (x: number, y: number, z: number) => {
  let best = 0;
  let bestD = Infinity;
  CANDLES.forEach((c, i) => {
    const [lx, ly, lz] = local(c, x, y, z);
    const d = Math.hypot(lx, lz) - c.r + Math.max(0, ly - c.h - 0.012);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  const c = CANDLES[best] as Candle;
  const [lx, ly, lz] = local(c, x, y, z);
  const radial = Math.hypot(lx, lz);
  const theta = Math.atan2(lz, lx);
  const arc = (a: number) => Math.abs(Math.atan2(Math.sin(theta - a), Math.cos(theta - a))) * c.r;

  // Signed height above the lower edge of the melted wax: positive on fresh wax.
  const collar = c.h - 0.013 - 0.004 * Math.sin(theta * 3 + c.seed * 2) - 0.002 * Math.sin(theta * 7 + c.seed);
  let fresh = ly - collar;
  for (const run of RUNS[best] as Run[]) {
    const side = arc(run.a);
    const bead = run.w * 1.25;
    const inNeck = ly > run.end + bead ? run.w * 1.1 - side : bead - Math.hypot(side, ly - run.end - bead);
    fresh = Math.max(fresh, inNeck);
  }

  const streak = noise.fbm(x * 90, y * 14, z * 90, 2);
  let col = mixRgb(rgb(c.wax), rgb(GRIME), 0.35 * clamp01(streak * 2.2));
  // A dark line under the collar and beside each run lifts them at 128 px.
  col = mixRgb(col, rgb(GRIME), 0.7 * clamp01(1 + fresh / 0.005) * clamp01(-fresh / 0.0008));
  col = mixRgb(col, rgb(c.drip), clamp01(fresh / 0.0012 + 0.5));
  // Grime at the foot.
  const foot = clamp01((0.03 - ly) / 0.03);
  col = mixRgb(col, rgb(GRIME), 0.6 * foot * (0.7 + 0.3 * clamp01(streak * 3 + 0.5)));
  // Soot: a smoke smudge down one side of the lip, and the burnt pool around the wick.
  const [sootAngle, sootAmount] = c.soot;
  const smudge = clamp01(1.25 - arc(sootAngle) / 0.032) * clamp01((ly - c.h + 0.062) / 0.05);
  col = mixRgb(col, rgb(SOOT), sootAmount * smudge * (0.75 + 0.5 * clamp01(streak + 0.5)));
  const crater = clamp01((c.r * 0.66 - radial) / 0.006) * clamp01((ly - c.h + 0.022) / 0.008);
  col = mixRgb(col, rgb('#9a6f3c'), 0.55 * crater);
  col = mixRgb(col, rgb(SOOT), 0.8 * crater * clamp01((0.015 - radial) / 0.008));
  // Warm light from the flames on the upper wax.
  return mixRgb(col, rgb('#f0b060'), 0.28 * firelight(x, y, z, 0.075, TOP + 0.012, 0.55));
};

/** Cracks in the slate top, as ground-plane polylines that run out from under the candles. */
const CRACKS: readonly (readonly (readonly [number, number])[])[] = [
  [[-0.135, 0.038], [-0.1, 0.028], [-0.082, 0.052], [-0.052, 0.063], [-0.04, 0.1]],
  [[0.13, -0.008], [0.105, 0.004], [0.088, -0.012], [0.055, -0.004], [0.02, -0.012]],
  [[0.012, 0.115], [0.008, 0.088], [0.024, 0.074], [0.018, 0.05]],
  [[-0.11, -0.085], [-0.09, -0.066], [-0.094, -0.035]],
];

const crackDistance = (x: number, z: number) => {
  let best = Infinity;
  for (const line of CRACKS) {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i] as [number, number];
      const [bx, bz] = line[i + 1] as [number, number];
      const t = clamp01(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2));
      best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t));
    }
  }
  return best;
};

/** A slim pointed flame in the candle's local frame, clear of the wax so the wick shows. */
const flameSpan = (c: Candle) => {
  const base = c.h + 0.013;
  const tip = c.h + 0.0235 + 0.069 * c.flameScale;
  return { base, tip, len: tip - base };
};

const flameShape = (c: Candle): Sdf => {
  const s = c.flameScale;
  const { base, tip, len } = flameSpan(c);
  return pose(
    sdf
      .chain(
        [
          [0, base + 0.005, 0, 0.0055 * s],
          [-0.001 * s, base + len * 0.24, 0, 0.0145 * s],
          [0, base + len * 0.43, 0, 0.0125 * s],
          [0.004 * s, base + len * 0.66, 0, 0.0072 * s],
          [0.003 * s, base + len * 0.83, 0, 0.0046 * s],
          [0.006 * s, tip - 0.0036, 0, 0.0036],
        ],
        0.004,
      )
      .scale([1, 1, 0.82]),
    c,
  );
};

const flamePaint = (x: number, y: number, z: number) => {
  let best = 0;
  let bestD = Infinity;
  FLAME_CENTERS.forEach(([fx, fy, fz], i) => {
    const d = Math.hypot(x - fx, y - fy, z - fz);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  const c = CANDLES[best] as Candle;
  const [lx, ly, lz] = local(c, x, y, z);
  const { base, len } = flameSpan(c);
  const u = clamp01((ly - base) / len);
  let col = mixRgb(rgb(FLAME_MID), rgb(FLAME_TIP), clamp01((u - 0.48) / 0.4));
  // A pale core on each of the four faces, so it shows from every game camera.
  const across = Math.min(Math.abs(lx), Math.abs(lz));
  const reach = 0.0068 * c.flameScale * clamp01(1 - ((u - 0.27) / 0.36) ** 2);
  col = mixRgb(col, rgb(FLAME_CORE), clamp01((reach - across) / 0.0035 + 0.3) * (reach > 0 ? 1 : 0));
  return mixRgb(col, rgb('#b4561a'), clamp01((0.1 - u) / 0.08));
};

export default defineAsset({
  name: 'candle-cluster',
  description:
    'Riven Lands candle cluster: four tallow candles of different ages, one bent, melted onto a cracked slate slab with slim amber flames.',
  detail: 0.006,
  reference: 'packs/riven-lands/mockups/game-set/candle-cluster.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ slate slab
    const notch = (x: number, z: number, turn: number, w: number) =>
      sdf.box([w, 0.05, w]).rotate(0, 45, 18).rotateY(turn).at(x, TOP, z);
    const shard = sdf
      .extrude(
        profile.polygon(
          [
            [-0.13, -0.05],
            [-0.07, -0.105],
            [0.03, -0.11],
            [0.125, -0.05],
            [0.13, 0.05],
            [0.05, 0.11],
            [-0.06, 0.1],
            [-0.135, 0.02],
          ],
          { smooth: false },
        ),
        0.036,
        0.004,
      )
      .rotateX(90)
      .at(0, TOP / 2, 0)
      .subtract(
        // the two chipped corners of the source, then breaks along the edges
        sdf.sphere(0.026).at(0.118, TOP + 0.006, -0.062),
        sdf.sphere(0.022).at(-0.122, TOP + 0.01, 0.062),
        notch(0.092, 0.084, 20, 0.02),
        notch(-0.1, 0.064, -35, 0.012),
        notch(-0.022, -0.111, 5, 0.016),
        notch(0.133, 0.012, 80, 0.012),
      )
      .paintFn((x, y, z) => {
        const tone = noise.fbm(x * 22, y * 30, z * 22, 3);
        let c = mixRgb(rgb(STONE_DARK), rgb(STONE), clamp01(y / 0.016));
        const top = clamp01((y - TOP + 0.006) / 0.005);
        c = mixRgb(c, rgb(STONE_TOP), top * clamp01(0.45 + tone * 1.4));
        c = mixRgb(c, rgb(STONE_DARK), 0.5 * clamp01(-tone * 2.4));
        // Pale worn arris where the top meets the sides.
        const arris = clamp01(1 - Math.abs(y - (TOP - 0.003)) / 0.0038);
        c = mixRgb(c, rgb(STONE_EDGE), arris * clamp01(0.6 + noise.fbm(x * 60, 0, z * 60, 2) * 1.5));
        // Warm pool of firelight on the stone.
        c = mixRgb(c, rgb(GLOW_STONE), 0.3 * firelight(x, y, z, 0.11, 0.02, 0.4));
        const wobble = 0.004 * noise.fbm(x * 70, y * 70, z * 70, 2);
        // Cracks stay on the top face; one of them splits the front face under its notch.
        c = mixRgb(c, rgb(CRACK), 0.85 * top * clamp01((0.0032 - crackDistance(x + wobble, z - wobble)) / 0.0016));
        const split = Math.abs(x - 0.092 - (TOP - y) * 0.45 + wobble * 1.5);
        if (z > 0.066) c = mixRgb(c, rgb(CRACK), clamp01((0.0028 - split) / 0.0014) * clamp01((y - 0.008) / 0.008));
        // One small moss tuft creeping over the back-left edge, ragged and only just over the lip.
        const m = clamp01(1 - Math.hypot(x + 0.09, z + 0.075) / 0.042);
        const clump = noise.fbm(x * 130, y * 130, z * 130, 2);
        const hang = clamp01((y - TOP + 0.012 - clump * 0.01) / 0.004);
        return mixRgb(c, rgb(MOSS), clamp01(m * 2.4 + clump * 1.8 - 0.55) * hang);
      });
    k.body('stone', shard, {
      color: STONE,
      roughness: 0.9,
      metalness: 0,
      detail: 0.007,
      textureDensity: 1.2,
      paintWeight: 1,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 55, y * 55, z * 55, 3),
      maxTriangles: 520,
    });

    // ------------------------------------------------------------------ wax
    const columns = CANDLES.map((c, i) => pose(candleShape(c, RUNS[i] as Run[]), c));
    const pools = CANDLES.map((c) =>
      sdf.ellipsoid([c.r * 1.1, c.r * 0.18, c.r * 1.1]).at(c.x, TOP + 0.002, c.z),
    );
    // wax that ran off the tall candle and cooled on the stone
    pools.push(sdf.ellipsoid([0.03, 0.006, 0.014]).at(-0.078, TOP + 0.001, -0.072));
    pools.push(sdf.ellipsoid([0.02, 0.0058, 0.014]).at(0.06, TOP + 0.001, -0.08));
    // thin tongues that ran forward from the two front candles
    pools.push(
      sdf.chain(
        [
          [0.05, TOP + 0.002, 0.082, 0.0062],
          [0.038, TOP + 0.001, 0.094, 0.0045],
          [0.022, TOP + 0.001, 0.095, 0.0058],
        ],
        0.003,
      ),
      sdf.chain(
        [
          [-0.05, TOP + 0.002, 0.045, 0.0065],
          [-0.072, TOP + 0.001, 0.055, 0.0048],
          [-0.084, TOP + 0.001, 0.045, 0.0058],
        ],
        0.003,
      ),
    );
    const wax = sdf
      .smoothUnion(0.005, sdf.smoothUnion(0.006, ...pools), ...columns)
      .paintFn(waxPaint);
    k.body('wax', wax, {
      color: '#b9a175',
      roughness: 0.52,
      metalness: 0,
      detail: 0.0044,
      textureDensity: 1.6,
      paintWeight: 1,
      maxTriangles: 2000,
    });

    // ------------------------------------------------------------------ wicks
    const wick = sdf.union(
      ...CANDLES.map((c) =>
        pose(
          sdf.chain(
            [
              [0, c.h - 0.014, 0, 0.0044],
              [0, c.h + 0.006, 0, 0.0038],
              [0.0025, c.h + 0.019, 0, 0.0034],
            ],
            0.002,
          ),
          c,
        ),
      ),
    );
    k.body(
      'wick',
      wick.paintFn((x, y, z) => {
        let low = 1;
        for (const c of CANDLES) {
          const [lx, ly, lz] = local(c, x, y, z);
          if (Math.hypot(lx, lz) < 0.012) low = clamp01((ly - c.h + 0.006) / 0.006);
        }
        return mixRgb(rgb(WICK_BASE), rgb(WICK), low);
      }),
      {
        color: WICK,
        roughness: 0.9,
        metalness: 0,
        detail: 0.003,
        maxTriangles: 130,
      },
    );

    // ------------------------------------------------------------------ flames
    k.body('flames', sdf.union(...CANDLES.map(flameShape)).paintFn(flamePaint), {
      color: FLAME_MID,
      roughness: 0.6,
      metalness: 0,
      emissive: GLOW,
      emissiveIntensity: 0.4,
      detail: 0.0035,
      textureDensity: 2,
      paintWeight: 2,
      maxTriangles: 440,
    });
  },
});
