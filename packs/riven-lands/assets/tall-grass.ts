import { defineAsset, mixRgb, noise, rgb, sdf, type Rgb } from '../../../src/index.js';
import { add, bezier, clamp01, cross, frame, mul, smoothstep, Soup, sub, unit, type V3 } from './parts/foliage.js';

/**
 * Design note - Riven Lands tall grass, from mockups/game-set/tall-grass.jpg.
 *
 * Role: dry meadow and field-edge dressing beside the hamlet; reads as a fountain of thin
 * arching blades at the 128 px sprite size. Same footprint as the Chibi Quest source: about
 * 0.6 m tall and 0.5 m wide, standing on y = 0, facing +Z.
 * The one idea: many flat, pointed blades in one smooth arch each, with four thin seed
 * spikes that stand clear above them.
 * Riven treatment: dry late-season grey-green; dark-cloth shadow at the crown, moss-green
 * (#5a6b45) blade bodies drying into muted gold (#9a8a55) tips, bone (#b5a98a) seed heads.
 * Foliage rule: every blade and stem starts inside the crown body.
 * Rig/animation: none (matches the Chibi Quest source).
 */

const DEEP = rgb('#33302e');
const SHADE = rgb('#46523a');
const MID = rgb('#66734f');
const DRY = rgb('#9a8a55');
const STEM = rgb('#8a7f58');
const HEAD = rgb('#b5a98a');
const HEAD_DARK = rgb('#8a7c5c');

const BLADES = 40;
const SEGMENTS = 10;

/** One flat blade with a keel: wide in the middle, pointed at the tip. */
function pushBlade(soup: Soup, i: number): void {
  const r = (s: number): number => noise.random(i, s, 61);
  const group = i % 3; // 0 upright, 1 middle arch, 2 low outer arch
  const az = i * 2.39996323 + r(1) * 0.3;
  const out: V3 = [Math.cos(az), 0, Math.sin(az)];
  const side: V3 = [-out[2], 0, out[0]];
  const base = mul(out, 0.008 + 0.03 * r(2));
  const reach = [0.075, 0.155, 0.21][group]! + 0.035 * r(3);
  const height = [0.4, 0.33, 0.22][group]! * (0.85 + 0.25 * r(4));
  const drop = [0.02, 0.11, 0.15][group]!;
  const lean = (r(5) - 0.5) * 0.06;
  const at = (d: number, y: number, bend: number): V3 => add(add(mul(out, d), [0, y, 0]), mul(side, bend));
  const p0 = add(base, [0, 0.008, 0]);
  const p1 = add(base, at(reach * 0.12, height * 0.72, lean * 0.3));
  const p2 = add(base, at(reach * 0.55, height * 1.16, lean * 0.7));
  const p3 = add(base, at(reach, height - drop, lean));
  const width = 0.0095 + 0.003 * r(6);
  const tone = r(7);

  const color = (s: number, edge: boolean): Rgb => {
    let c = mixRgb(DEEP, SHADE, smoothstep(0, 0.22, s));
    c = mixRgb(c, MID, smoothstep(0.15, 0.55, s) * (0.55 + 0.45 * tone));
    c = mixRgb(c, DRY, smoothstep(0.55, 1, s) * (0.35 + 0.65 * (1 - tone)));
    return edge ? c : mixRgb(c, DEEP, 0.18);
  };

  let prev: number[] | null = null;
  for (let j = 0; j < SEGMENTS; j++) {
    const s = j / SEGMENTS;
    const p = bezier(p0, p1, p2, p3, s);
    const t = unit(sub(bezier(p0, p1, p2, p3, s + 0.02), p));
    const normal = unit(cross(side, t));
    const w = width * (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, s * 1.6))) * (1 - s ** 2.4);
    const row = [
      soup.vert(add(p, mul(side, w)), color(s, true)),
      soup.vert(sub(p, mul(normal, w * 0.45)), color(s, false)),
      soup.vert(sub(p, mul(side, w)), color(s, true)),
    ];
    if (prev) {
      soup.quad(prev[0]!, row[0]!, row[1]!, prev[1]!);
      soup.quad(prev[1]!, row[1]!, row[2]!, prev[2]!);
    }
    prev = row;
  }
  const tip = soup.vert(p3, color(1, true));
  soup.tri(prev![0]!, tip, prev![1]!);
  soup.tri(prev![1]!, tip, prev![2]!);
}

interface Spike {
  readonly az: number;
  readonly lean: number;
  /** Height of the seed head's base. */
  readonly neck: number;
  readonly length: number;
}

const SPIKES: readonly Spike[] = [
  { az: 0.4, lean: 0.075, neck: 0.482, length: 0.128 },
  { az: 1.9, lean: 0.045, neck: 0.47, length: 0.11 },
  { az: 3.5, lean: 0.1, neck: 0.44, length: 0.12 },
  { az: 5.0, lean: 0.12, neck: 0.4, length: 0.1 },
];

/** The stem's foot and neck; the head continues on the same straight line. */
const spikeLine = (s: Spike): { foot: V3; neck: V3; axis: V3 } => {
  const foot: V3 = [Math.cos(s.az) * 0.012, 0.01, Math.sin(s.az) * 0.012];
  const neck: V3 = [Math.cos(s.az) * s.lean, s.neck, Math.sin(s.az) * s.lean];
  return { foot, neck, axis: unit(sub(neck, foot)) };
};

/** A narrow spindle with small pointed grains all round it. */
function pushHead(soup: Soup, spike: Spike, seed: number): void {
  const { neck, axis } = spikeLine(spike);
  const at = (s: number): V3 => add(neck, mul(axis, spike.length * s));
  const radius = [0.004, 0.011, 0.012, 0.009, 0.005, 0.0008];
  soup.tube(
    radius.map((_, i) => at(i / (radius.length - 1))),
    (i) => radius[i]!,
    5,
    (i) => mixRgb(HEAD_DARK, HEAD, i / (radius.length - 1)),
  );
  const [x, y] = frame(axis);
  for (let g = 0; g < 22; g++) {
    const s = 0.05 + 0.82 * (g / 22);
    const a = g * 2.39996323 + seed;
    const outward = add(mul(x, Math.cos(a)), mul(y, Math.sin(a)));
    const across = cross(axis, outward);
    const root = add(at(s), mul(outward, 0.008));
    const color = mixRgb(HEAD_DARK, HEAD, clamp01(0.35 + s * 0.6 + noise.random(g, seed) * 0.3));
    const a0 = soup.vert(add(root, mul(across, 0.0055)), color);
    const a1 = soup.vert(sub(root, mul(across, 0.0055)), color);
    const a2 = soup.vert(sub(root, mul(axis, 0.007)), color);
    const t = soup.vert(add(add(root, mul(outward, 0.008)), mul(axis, 0.011)), mixRgb(color, HEAD, 0.6));
    soup.tri(a0, t, a2);
    soup.tri(a2, t, a1);
    soup.tri(a1, t, a0);
  }
}

export default defineAsset({
  name: 'tall-grass',
  description:
    'Riven Lands dry grass tuft, 0.6 m tall: thin arching blades over a dark crown and four straight stems with slim bone seed spikes.',
  reference: 'packs/riven-lands/mockups/game-set/tall-grass.jpg',
  detail: 0.016,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------- crown
    const crown = sdf
      .smoothUnion(
        0.03,
        sdf.ellipsoid([0.038, 0.014, 0.038]).at(0, 0.006, 0),
        sdf.ellipsoid([0.026, 0.012, 0.026]).at(0.022, 0.006, 0.018),
        sdf.ellipsoid([0.024, 0.011, 0.024]).at(-0.022, 0.006, -0.018),
      )
      .displace(0.012, (x, y, z) => noise.fbm(x * 25, y * 25, z * 25, 2))
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .paintFn((x, y, z) => {
        const v = 0.5 + 0.5 * noise.fbm(x * 30, y * 30, z * 30, 2);
        return mixRgb(DEEP, SHADE, smoothstep(0, 0.03, y) * v);
      });
    k.body('crown', crown, {
      color: '#33302e',
      roughness: 0.9,
      detail: 0.018,
      maxTriangles: 180,
    });

    // ------------------------------------------------------------- blades and stems
    const blades = new Soup();
    for (let i = 0; i < BLADES; i++) pushBlade(blades, i);
    for (const spike of SPIKES) {
      const { foot, neck } = spikeLine(spike);
      blades.tube(
        [foot, add(foot, mul(sub(neck, foot), 0.5)), neck],
        (i) => [0.0048, 0.0042, 0.0036][i]!,
        3,
        (i) => [SHADE, STEM, STEM][i]!,
      );
    }
    // Short dry litter that breaks up the edge of the crown.
    for (let i = 0; i < 40; i++) {
      const a = i * 2.39996323;
      const out: V3 = [Math.cos(a), 0, Math.sin(a)];
      const side: V3 = [-out[2] * 0.0035, 0, out[0] * 0.0035];
      const root = mul(out, 0.03 + 0.025 * noise.random(i, 71));
      const tip = add(mul(out, 0.065 + 0.04 * noise.random(i, 72)), [0, 0.008 + 0.04 * noise.random(i, 73), 0]);
      const tone = mixRgb(SHADE, DRY, noise.random(i, 74));
      blades.tri(blades.vert(add(root, side), DEEP), blades.vert(sub(root, side), DEEP), blades.vert(tip, tone));
    }
    k.add('blades', blades.mesh(0.85));

    // ------------------------------------------------------------- seed heads
    const heads = new Soup();
    SPIKES.forEach((spike, i) => pushHead(heads, spike, i * 1.3));
    k.add('heads', heads.mesh(0.8));
  },
});
