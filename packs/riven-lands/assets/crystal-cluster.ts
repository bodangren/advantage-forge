import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Rgb, type Sdf, type Vec3 } from '../../../src/index.js';

/**
 * Design note - Riven Lands crystal cluster, from mockups/game-set/crystal-cluster.jpg.
 *
 * Role: small dungeon dressing prop; a cool angular accent against the Riven masonry.
 * Kept from the source (assets/crystal-cluster.ts): five hexagonal crystal spikes leaning
 *   outward from a rock foot (one tall near-vertical spike, two companions, one back spike,
 *   one small front bud), each a hex prism with a pyramid tip, and the body names `crystal`
 *   and `rock`.
 * Riven surface: deep-water slate-blue crystals with pale bone tips and a soft inner glow,
 *   on the same cool stone foot as the Riven boulder.
 * Rig/animation: none.
 */

const DEEP = rgb('#26333d');
const MID = rgb('#34495a');
const PALE = rgb('#a8b8bd');
const ROCK = rgb('#4a4e56');
const ROCK_DARK = rgb('#2a2c31');
const ROCK_LIGHT = rgb('#6b7076');

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

interface Spike {
  r: number;
  shaft: number;
  apex: number;
  tiltX: number;
  tiltZ: number;
  rot: number;
  apexOff: [number, number];
  at: [number, number];
  sink: number;
}

/** One hexagonal crystal spike: hex prism cut into a pyramid tip by six planes. */
function spike(s: Spike): Sdf {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    const a = ((s.rot + i * 60) * Math.PI) / 180;
    pts.push([s.r * Math.cos(a), s.r * Math.sin(a)]);
  }
  const prism = sdf.extrude(profile.polygon(pts), s.shaft).rotateX(90).at(0, s.shaft / 2, 0);

  const apex: Vec3 = [s.apexOff[0], s.apex, s.apexOff[1]];
  const rim: Vec3[] = pts.map(([x, z]) => [x, s.shaft, z] as Vec3);
  let tip: Sdf = sdf.halfSpace([0, -1, 0], -s.shaft);
  for (let i = 0; i < 6; i++) {
    const e1 = rim[i]!;
    const e2 = rim[(i + 1) % 6]!;
    let n = norm(cross(sub(e1, apex), sub(e2, apex)));
    if (dot(n, [0, s.shaft * 0.5, 0]) > dot(n, e1)) n = [-n[0], -n[1], -n[2]];
    tip = tip.intersect(sdf.halfSpace(n, dot(n, e1)));
  }
  tip = tip.intersect(
    sdf.box([s.r * 3, s.apex - s.shaft + 0.03, s.r * 3]).at(0, (s.shaft + s.apex) / 2, 0),
  );
  return prism
    .union(tip)
    .rotate(s.tiltX, 0, s.tiltZ)
    .at(s.at[0], s.sink, s.at[1]);
}

// Every crystal rises from inside the rock: feet pulled toward the center root and sunk deep,
// tilts fanning outward from one root like the reference.
const SPIKES: Spike[] = [
  { r: 0.055, shaft: 0.32, apex: 0.45, tiltX: 4, tiltZ: -4, rot: 8, apexOff: [0.006, 0.0], at: [0.0, 0.0], sink: 0.055 },
  { r: 0.044, shaft: 0.23, apex: 0.33, tiltX: -8, tiltZ: 10, rot: 30, apexOff: [-0.005, 0.004], at: [-0.07, 0.02], sink: 0.05 },
  { r: 0.04, shaft: 0.19, apex: 0.28, tiltX: 4, tiltZ: -12, rot: 52, apexOff: [0.004, -0.004], at: [0.07, -0.015], sink: 0.05 },
  { r: 0.036, shaft: 0.17, apex: 0.25, tiltX: 12, tiltZ: 3, rot: 20, apexOff: [0.0, -0.005], at: [-0.01, -0.07], sink: 0.045 },
  { r: 0.03, shaft: 0.13, apex: 0.21, tiltX: -13, tiltZ: -5, rot: 44, apexOff: [0.003, 0.003], at: [0.03, 0.06], sink: 0.045 },
];

export default defineAsset({
  name: 'crystal-cluster',
  description:
    'Riven Lands cluster of five deep-water crystal spikes on a cool stone foot, tallest tip 0.45 m; faceted flat-shaded glow with pale tips.',
  reference: 'packs/riven-lands/mockups/game-set/crystal-cluster.jpg',
  detail: 0.008,
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------------ crystals
    const gems = sdf.union(...SPIKES.map(spike));

    // Two broken shards lie flat on the ground against the foot of the rock.
    const lying = (x: number, z: number, ry: number, sc: number): Sdf =>
      spike({ r: 0.016 * sc, shaft: 0.07 * sc, apex: 0.1 * sc, tiltX: 0, tiltZ: 0, rot: 30, apexOff: [0.002, 0.0], at: [0, 0], sink: 0 })
        .rotateZ(88)
        .rotateY(ry)
        .at(x, 0.017 * sc, z);
    const shards = sdf.union(lying(-0.14, 0.09, 24, 1), lying(0.13, 0.1, -142, 0.85), lying(0.02, -0.16, 96, 0.9));
    const gemPaint = (x: number, y: number, z: number, base: Rgb): Rgb => {
      // Dark root fading to pale tips; slight per-face variation from angular noise.
      const t = clamp01(y / 0.45);
      let c = mixRgb(DEEP, base, clamp01(0.15 + t * 1.1));
      c = mixRgb(c, PALE, clamp01((t - 0.55) / 0.45) * 0.75);
      const face = noise.fbm(x * 40 + 7, y * 6, z * 40, 2, 3);
      c = mixRgb(c, DEEP, clamp01(-face) * 0.25);
      return c;
    };
    k.body('crystal', sdf.union(gems, shards).paintFn(gemPaint), {
      color: MID,
      roughness: 0.12,
      metalness: 0,
      emissive: '#34495a',
      emissiveIntensity: 0.45,
      flat: true,
      detail: 0.01,
      maxTriangles: 1400,
      paintWeight: 2,
    });

    // ------------------------------------------------------------------ rock base
    const footMass = sdf
      .ellipsoid([0.17, 0.085, 0.15])
      .at(0, 0.05, 0)
      .smoothUnion(0.03, sdf.ellipsoid([0.1, 0.055, 0.09]).at(0.11, 0.032, 0.05))
      .smoothUnion(0.03, sdf.ellipsoid([0.09, 0.05, 0.08]).at(-0.11, 0.028, -0.04))
      .displace(0.007, (x, y, z) => noise.fbm(x * 9, y * 9, z * 9, 3, 4));
    // The base is broken rock: hard flat cuts, dark slate, no doughy roundness.
    const foot = footMass
      .smoothIntersect(0.006, sdf.halfSpace([0, 1, 0], 0.1))
      .smoothIntersect(0.007, sdf.halfSpace(norm([0.85, 0.45, 0.35]), 0.12))
      .smoothIntersect(0.007, sdf.halfSpace(norm([-0.8, 0.5, -0.3]), 0.115))
      .smoothIntersect(0.007, sdf.halfSpace(norm([0.2, 0.5, -0.9]), 0.115))
      .smoothIntersect(0.007, sdf.halfSpace(norm([-0.3, 0.4, 0.9]), 0.1))
      .smoothIntersect(0.007, sdf.halfSpace(norm([0.6, 0.55, 0.65]), 0.105))
      .smoothIntersect(0.007, sdf.halfSpace(norm([-0.65, 0.6, 0.45]), 0.1))
      .smoothIntersect(0.007, sdf.halfSpace(norm([0.45, 0.65, -0.6]), 0.11))
      .intersect(sdf.halfSpace([0, -1, 0], 0));
    const footPaint = (x: number, y: number, z: number, base: Rgb): Rgb => {
      const t = clamp01(y / 0.12);
      let c = mixRgb(ROCK_DARK, base, clamp01(0.3 + t * 0.7));
      c = mixRgb(c, ROCK_LIGHT, clamp01((t - 0.6) / 0.4) * 0.5);
      const patch = noise.fbm(x * 6, y * 6, z * 6, 3, 2);
      c = mixRgb(c, ROCK_DARK, clamp01(-patch) * 0.35);
      // Soft cool glow spilling from the crystals onto the stone.
      const d = Math.hypot(x, z);
      const glow = clamp01(1 - d / 0.22) * clamp01((y - 0.02) / 0.08);
      c = mixRgb(c, MID, glow * 0.35);
      return c;
    };
    k.body('rock', foot.paintFn(footPaint), {
      color: ROCK,
      roughness: 0.9,
      metalness: 0,
      detail: 0.012,
      maxTriangles: 800,
      bump: (x, y, z) => 0.0022 * noise.fbm(x * 30, y * 30, z * 30, 3, 7),
    });
  },
});
