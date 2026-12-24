import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb } from '../../../src/index.js';
import { add, bezier, clamp01, mul, smoothstep, Soup, sub, unit, type V3 } from './parts/foliage.js';

/**
 * Design note - Riven Lands pine tree, from mockups/game-set/pine-tree.jpg.
 *
 * Role: environment tree seen from far away, so the silhouette must read at 128 px.
 * Same build and body names as the Chibi Quest source: about 5 m tall, standing on y = 0,
 * facing +Z, on a flared-root trunk. The crown is narrow: half the tree height at its widest.
 * The one idea: a dark, sharp spire of separate drooping boughs with ragged, pointed ends.
 * Riven treatment: deep forest (#39483a) needles over charcoal undersides, with bronze
 * (#8a6a3a) and muted-gold (#9a8a55) only on the bough ends; slim weathered charcoal trunk.
 * Foliage rule: nine thin tiers of hand-built boughs with gaps between them; every bough
 * starts inside the trunk and has a ridge, hanging edges and needle points.
 * Rig/animation: none (matches the Chibi Quest source).
 */

const bark = rgb('#352c25');
const barkLight = rgb('#54493a');
const barkDark = rgb('#1d1814');
const under = rgb('#1e261d');
const needle = rgb('#27352a');
const needleLit = rgb('#394834');
const bronze = rgb('#8a6a3a');
const gold = rgb('#9a8a55');

const TIERS = 9;
const STATIONS = 11;

interface Bough {
  readonly angle: number;
  /** Height where the bough leaves the trunk. */
  readonly y: number;
  readonly reach: number;
  /** Half width at the widest station. */
  readonly width: number;
  /** Vertical change from the root to the tip (negative = drooping). */
  readonly drop: number;
  readonly seed: number;
  readonly shade: number;
}

/** One drooping bough: a ridge, two hanging edges cut into ragged points, and needle spikes. */
function pushBough(soup: Soup, b: Bough): void {
  const out: V3 = [Math.cos(b.angle), 0, Math.sin(b.angle)];
  const side: V3 = [-out[2], 0, out[0]];
  const at = (r: number, y: number): V3 => [out[0] * r, y, out[2] * r];
  const p0 = at(0.04, b.y);
  const p1 = at(b.reach * 0.35, b.y + 0.07);
  const p2 = at(b.reach * 0.75, b.y + b.drop * 0.9);
  const p3 = at(b.reach, b.y + b.drop + 0.035);

  const color = (s: number, lift: number): Rgb => {
    let c = mixRgb(under, needle, clamp01(0.35 + s * 0.5 + lift * 0.4));
    c = mixRgb(c, needleLit, smoothstep(0.3, 0.9, s) * lift * b.shade);
    const tip = smoothstep(0.78, 1, s);
    return mixRgb(c, noise.random(b.seed, 31) > 0.82 ? gold : bronze, tip * (0.3 + 0.4 * b.shade));
  };

  let prev: [number, number, number] | null = null;
  for (let i = 0; i < STATIONS; i++) {
    const s = i / (STATIONS - 1);
    const spine = bezier(p0, p1, p2, p3, s);
    const jag = i % 2 === 0 ? 0.55 : 1;
    const w = b.width * Math.pow(Math.sin(Math.PI * Math.min(0.93, 0.12 + s * 0.84)), 0.75) * jag * (1 - s * s * s);
    const sweep = mul(out, w * 0.55);
    const hang = -w * 0.42;
    const left = add(add(add(spine, mul(side, w)), sweep), [0, hang, 0]);
    const right = add(add(add(spine, mul(side, -w)), sweep), [0, hang, 0]);
    const row: [number, number, number] = [
      soup.vert(left, color(s, 0.25)),
      soup.vert(add(spine, [0, 0.022 * (1 - s), 0]), color(s, 1)),
      soup.vert(right, color(s, 0.25)),
    ];
    if (prev) {
      soup.quad(prev[0], row[0], row[1], prev[1]);
      soup.quad(prev[1], row[1], row[2], prev[2]);
    }
    prev = row;

    // Needle points along both edges, raked toward the tip.
    if (i > 0 && i < STATIONS - 1) {
      for (const [edge, sign] of [
        [left, 1],
        [right, -1],
      ] as const) {
        for (let n = 0; n < 2; n++) {
          const r = noise.random(b.seed + i * 5 + n, sign + 7);
          const along = unit(add(add(out, mul(side, sign * (0.45 + r * 0.6))), [0, -0.3 - n * 0.3, 0]));
          const root = add(edge, mul(out, (n - 0.5) * 0.07));
          const length = 0.06 + 0.06 * r;
          const a = soup.vert(add(root, mul(out, -0.028)), color(s, 0.3));
          const c = soup.vert(add(root, mul(out, 0.028)), color(s, 0.3));
          const t = soup.vert(add(root, mul(along, length)), color(s, 0.5));
          soup.tri(a, c, t);
        }
      }
    }
  }

  // Three points that close the bough tip.
  const tip = p3;
  const inner = bezier(p0, p1, p2, p3, 0.86);
  for (const [k, spread] of [-0.7, 0, 0.7].entries()) {
    const dir = unit(add(add(out, mul(side, spread)), [0, k === 1 ? 0.25 : -0.1, 0]));
    const a = soup.vert(add(inner, mul(side, 0.035)), color(0.8, 0.6));
    const c = soup.vert(sub(inner, mul(side, 0.035)), color(0.8, 0.6));
    const t = soup.vert(add(tip, mul(dir, 0.1)), color(1, 0.8));
    soup.tri(a, c, t);
  }
}

export default defineAsset({
  name: 'pine-tree',
  description: 'Riven Lands pine, 5 m tall: slim flared-root trunk and a narrow spire of drooping deep-forest boughs with bronze ends.',
  reference: 'packs/riven-lands/mockups/game-set/pine-tree.jpg',
  detail: 0.02,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ bark
    const trunk = sdf.chain(
      [
        [0, -0.04, 0, 0.34],
        [0.02, 0.3, 0.01, 0.22],
        [0.02, 0.9, 0.01, 0.18],
        [0.0, 2.4, 0.0, 0.12],
        [0.0, 4.6, 0.0, 0.025],
      ],
      0.1,
    );
    const roots = sdf.union(
      ...Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2 + 0.6;
        const len = 0.56 + noise.random(i, 5) * 0.14;
        return sdf.chain(
          [
            [0, 0.5, 0, 0.14],
            [Math.cos(a) * len * 0.5, 0.17, Math.sin(a) * len * 0.5, 0.13],
            [Math.cos(a + 0.15) * len, 0.03, Math.sin(a + 0.15) * len, 0.07],
          ],
          0.05,
        );
      }),
    );
    const ridges = (x: number, y: number, z: number): number => noise.fbm(x * 16, y * 2.5, z * 16, 3, 41);
    const wood = sdf
      .smoothUnion(0.07, trunk, roots)
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .displace(0.016, ridges)
      .paintFn((x, y, z) => {
        const groove = Math.max(0, -ridges(x, y, z));
        const base = mixRgb(bark, barkDark, Math.min(1, groove * 1.7));
        const flare = clamp01(1 - y / 0.6) * (0.4 + 0.45 * noise.fbm(x * 3, y * 3, z * 3, 2, 9));
        return mixRgb(base, barkLight, flare * 0.8);
      });
    k.body('trunk', wood, {
      color: '#352c25',
      roughness: 0.92,
      detail: 0.018,
      maxTriangles: 3000,
      maxError: 0.012,
      bump: (x, y, z) => 0.006 * noise.fbm(x * 26, y * 3, z * 26, 3),
    });

    // ------------------------------------------------------------------ boughs
    const soup = new Soup();
    let seed = 0;
    for (let tier = 0; tier < TIERS; tier++) {
      const f = tier / (TIERS - 1);
      const y = 1.62 + tier * 0.355;
      const reach = 0.93 * Math.pow(1 - f, 0.82) + 0.34;
      const count = tier < 3 ? 12 : tier < 6 ? 10 : 8;
      for (let i = 0; i < count; i++) {
        seed += 97;
        const r = (s: number): number => noise.random(seed, s);
        const low = i % 2;
        const length = reach * (low ? 0.8 : 1) * (0.9 + 0.2 * r(1));
        pushBough(soup, {
          angle: ((i + tier * 0.37) / count) * Math.PI * 2 + (r(2) - 0.5) * 0.22,
          y: y + (low ? -0.09 : 0.03) + (r(3) - 0.5) * 0.08,
          reach: length,
          width: Math.min(0.28, ((length * Math.PI * 1.25) / count) * (1 + f * 0.75)),
          drop: -length * (0.3 + 0.14 * r(4)) * (1 - f * 0.45),
          seed,
          shade: 0.35 + 0.65 * r(5),
        });
      }
    }
    // The sharp tip: short rising shoots around a thin leader.
    for (let tier = 0; tier < 3; tier++) {
      for (let i = 0; i < 6; i++) {
        seed += 97;
        pushBough(soup, {
          angle: ((i + tier * 0.5) / 6) * Math.PI * 2,
          y: 4.5 + tier * 0.15,
          reach: 0.34 - tier * 0.085,
          width: 0.13 - tier * 0.03,
          drop: -0.05 + tier * 0.04,
          seed,
          shade: 0.6,
        });
      }
    }
    soup.tube(
      [
        [0, 4.5, 0],
        [0, 4.85, 0],
        [0, 5.03, 0],
      ],
      (i) => [0.04, 0.024, 0.002][i]!,
      5,
      (i) => [needle, needleLit, gold][i]!,
    );
    k.add('foliage', soup.mesh(0.86));
  },
});
