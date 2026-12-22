import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note: Riven Lands stool, from mockups/game-set/stool.jpg.
 *
 * Same footprint and seat height as Chibi Quest: 0.38 x 0.449 x 0.382 m (X, Y, Z), seat top at
 * 0.449, three splayed legs (one toward +Z) and a low ring stretcher, stands on y = 0.
 * One idea: a thick hand-hewn block of a seat, split at the rim, on three club-footed legs.
 * Detail: faceted seat with four deep rim splits, chips, a broken turned groove and two cracks;
 * turned legs with a waist, a heavy foot, one check each and a rawhide band; a dark bent hoop.
 */

const SEAT = rgb('#73492b');
const SEAT_LIGHT = rgb('#966c45');
const SEAT_DARK = rgb('#452c1c');
const WORN = rgb('#bc9a70');
const LEG = rgb('#58422f');
const LEG_PALE = rgb('#8b725a');
const LEG_DEEP = rgb('#2d2119');
const HOOP = rgb('#4a3527');
const HIDE = rgb('#87603c');
const CRACK = rgb('#1b110a');

const SEAT_R = 0.19;
const SEAT_TOP = 0.449;
const SEAT_BOTTOM = 0.374;

const LEG_TOP_Y = 0.4;
const LEG_TOP_R = 0.1;
const LEG_FOOT_R = 0.1656;
const LEG_ANGLES = [90, 210, 330];
const RING_Y = 0.14;
const BAND_Y = 0.079;

const legAxisR = (y: number) =>
  LEG_TOP_R + (LEG_FOOT_R - LEG_TOP_R) * ((LEG_TOP_Y - y) / (LEG_TOP_Y + 0.01));

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (deg: number, r: number): [number, number] => [Math.cos(rad(deg)) * r, Math.sin(rad(deg)) * r];

/** A prism through y0..y1 over a top-view (x, z) outline. */
const prism = (points: [number, number][], y0: number, y1: number) =>
  sdf
    .extrude(profile.polygon(points), y1 - y0)
    .rotateX(90)
    .at(0, (y0 + y1) / 2, 0);

// Rim radius every 22.5 degrees; the full radius stays at 0, 180 and 270 to keep the footprint.
const RIM = [1, 0.975, 0.99, 0.962, 0.985, 0.968, 0.995, 0.978, 1, 0.965, 0.988, 0.972, 1, 0.97, 0.992, 0.966];

/** Rim splits: angle, depth inward, width at the rim, sideways wander of the tip (degrees). */
const SPLITS: [number, number, number, number][] = [
  [58, 0.085, 0.017, 9],
  [137, 0.062, 0.013, -6],
  [226, 0.095, 0.016, -8],
  [317, 0.055, 0.012, 7],
];

/** Top cracks: kinked strokes of (x, z, width) that run on from the tips of two rim splits. */
const CRACKS: [number, number, number][][] = [
  [
    [-0.078, -0.064, 0.007],
    [-0.049, -0.042, 0.01],
    [-0.022, -0.052, 0.007],
    [0.014, -0.038, 0.002],
  ],
  [
    [0.044, 0.102, 0.007],
    [0.027, 0.072, 0.009],
    [0.039, 0.048, 0.006],
    [0.024, 0.019, 0.002],
  ],
];

/** Missing bites from the top edge: angle, size. */
const CHIPS: [number, number][] = [
  [22, 0.022],
  [100, 0.028],
  [162, 0.02],
  [250, 0.018],
  [292, 0.024],
  [345, 0.019],
];

const GROOVE_R = 0.137;
const grooveGap = (deg: number) => Math.abs(deg - 100) < 17 || Math.abs(deg - 285) < 24;

const splitMask = (x: number, z: number) => {
  const r = Math.hypot(x, z);
  const a = (Math.atan2(z, x) * 180) / Math.PI;
  let m = 0;
  for (const [deg, depth, width, wander] of SPLITS) {
    const t = smooth(SEAT_R - depth - 0.006, SEAT_R, r);
    const centre = deg + wander * (1 - t);
    const d = Math.abs(((a - centre + 540) % 360) - 180);
    const off = rad(d) * r;
    m = Math.max(m, (1 - smooth(width * t * 0.5, width * t * 0.5 + 0.005, off)) * smooth(0.02, 0.2, t));
  }
  return m;
};

const segmentDistance = (x: number, z: number, x0: number, z0: number, x1: number, z1: number) => {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - x0 - dx * t, z - z0 - dz * t);
};

const seatPaint = (x: number, y: number, z: number) => {
  const r = Math.hypot(x, z);
  const a = Math.atan2(z, x);
  const top = smooth(SEAT_TOP - 0.012, SEAT_TOP - 0.004, y);
  // Grain: straight along X on the end top, vertical on the sawn side.
  const flat = noise.fbm(x * 9, z * 70, 3.1, 3);
  const side = noise.fbm(a * 15, y * 9, 7.7, 3);
  const grain = flat * top + side * (1 - top);
  let c = mixRgb(SEAT, SEAT_LIGHT, smooth(0.0, 0.45, grain));
  c = mixRgb(c, SEAT_DARK, 0.65 * smooth(0.0, -0.4, grain));
  // Broad mottling and two old spills.
  const blotch = noise.fbm(x * 11 + 4, y * 11, z * 11, 3);
  c = mixRgb(c, SEAT_DARK, 0.7 * smooth(0.0, 0.4, blotch));
  c = mixRgb(c, SEAT_LIGHT, 0.45 * smooth(-0.1, -0.45, blotch));
  const spill = Math.hypot(x + 0.055, z - 0.075) + 0.018 * noise.fbm(x * 40, 0, z * 40, 2);
  c = mixRgb(c, SEAT_DARK, top * 0.6 * (1 - smooth(0.035, 0.048, spill)));
  const ringStain = Math.abs(Math.hypot(x - 0.062, z + 0.012) - 0.034);
  c = mixRgb(c, SEAT_DARK, top * 0.55 * (1 - smooth(0.003, 0.008, ringStain)));
  // Sat-on centre, grimy underside.
  c = mixRgb(c, SEAT_LIGHT, top * 0.28 * (1 - smooth(0.02, 0.12, r)));
  c = mixRgb(c, SEAT_DARK, 0.7 * smooth(0.405, 0.376, y));
  // Rubbed and chipped top edge.
  const edge = smooth(0.163, 0.181, r) * smooth(SEAT_TOP - 0.022, SEAT_TOP - 0.004, y);
  c = mixRgb(c, WORN, 0.9 * edge * smooth(-0.25, 0.25, noise.fbm(x * 26, y * 26, z * 26, 2)));
  // Shadow in the cuts.
  const groove = 1 - smooth(0.004, 0.008, Math.abs(r - GROOVE_R));
  if (!grooveGap(((a * 180) / Math.PI + 360) % 360)) c = mixRgb(c, CRACK, 0.75 * groove * top);
  for (const line of CRACKS) {
    for (let i = 1; i < line.length; i++) {
      const [x0, z0, w0] = line[i - 1]!;
      const [x1, z1, w1] = line[i]!;
      const w = (w0 + w1) / 2;
      c = mixRgb(c, CRACK, top * (1 - smooth(w * 0.35, w * 0.75, segmentDistance(x, z, x0, z0, x1, z1))));
    }
  }
  return mixRgb(c, CRACK, 0.85 * splitMask(x, z));
};

const seatShape = () => {
  const outline = RIM.map((f, i) => polar(i * 22.5, SEAT_R * f));
  const lathe = profile.polygon([
    [0, SEAT_BOTTOM],
    [0.17, SEAT_BOTTOM],
    [SEAT_R, SEAT_BOTTOM + 0.014],
    [SEAT_R, SEAT_TOP - 0.008],
    [SEAT_R - 0.008, SEAT_TOP],
    [0, SEAT_TOP],
  ]);
  const block = sdf.revolve(lathe).intersect(prism(outline, 0.3, 0.5));
  const splits = SPLITS.map(([deg, depth, width, wander]) => {
    const tip = polar(deg + wander, SEAT_R - depth);
    const mid = polar(deg - wander * 0.25, SEAT_R - depth * 0.5);
    const out = 0.215;
    const w = width / 2;
    const n = polar(deg + 90, 1);
    return prism(
      [
        [tip[0], tip[1]],
        [mid[0] - n[0] * w * 0.6, mid[1] - n[1] * w * 0.6],
        [polar(deg, out)[0] - n[0] * w * 1.3, polar(deg, out)[1] - n[1] * w * 1.3],
        [polar(deg, out)[0] + n[0] * w * 1.3, polar(deg, out)[1] + n[1] * w * 1.3],
        [mid[0] + n[0] * w * 0.6, mid[1] + n[1] * w * 0.6],
      ],
      0.3,
      0.5,
    );
  });
  const chips = CHIPS.map(([deg, size]) => {
    const [x, z] = polar(deg, SEAT_R + 0.002);
    return sdf.box([size, size, size * 1.5]).rotate(45, 0, 0).rotateY(90 - deg).at(x, SEAT_TOP + 0.001, z);
  });
  const cracks = CRACKS.map((line) => {
    const side = (sign: number) =>
      line.map(([x, z, w], i): [number, number] => {
        const [px, pz] = line[Math.max(0, i - 1)]!;
        const [nx, nz] = line[Math.min(line.length - 1, i + 1)]!;
        const len = Math.hypot(nx - px, nz - pz);
        return [x - (((nz - pz) / len) * w * sign) / 2, z + (((nx - px) / len) * w * sign) / 2];
      });
    return prism([...side(1), ...side(-1).reverse()], SEAT_TOP - 0.008, SEAT_TOP + 0.02);
  });
  const arc: sdf.Shape = sdf
    .torus(GROOVE_R, 0.0052)
    .at(0, SEAT_TOP + 0.0006, 0)
    .subtract(
      prism([[0, 0], polar(83, 0.25), polar(117, 0.25)], 0.3, 0.5),
      prism([[0, 0], polar(261, 0.25), polar(309, 0.25)], 0.3, 0.5),
    );
  return block.subtract(...splits, ...chips, ...cracks, arc);
};

const legShape = (deg: number) => {
  const at = (y: number, r: number): [number, number, number, number] => {
    const [x, z] = polar(deg, legAxisR(y));
    return [x, y, z, r];
  };
  const turned = sdf.chain(
    [at(LEG_TOP_Y, 0.033), at(0.32, 0.032), at(0.19, 0.022), at(0.095, 0.021), at(0.044, 0.035), at(0.008, 0.028)],
    0.006,
  );
  const [cx, cz] = polar(deg + 8, legAxisR(0.25) + 0.028);
  const check = sdf.box([0.007, 0.13, 0.022]).rotateY(90 - deg).at(cx, 0.262, cz);
  return turned.subtract(check).intersect(sdf.halfSpace([0, -1, 0], 0));
};

const legId = (x: number, z: number) => {
  const a = ((Math.atan2(z, x) * 180) / Math.PI + 360) % 360;
  return a >= 30 && a < 150 ? 0 : a >= 150 && a < 270 ? 1 : 2;
};

const legPaint = (x: number, y: number, z: number) => {
  const id = legId(x, z);
  const [ax, az] = polar(LEG_ANGLES[id]!, legAxisR(y));
  const around = Math.atan2(z - az, x - ax);
  const grain = noise.fbm(around * 3.2 + id * 9, y * 7, 1.3, 3);
  let c = mixRgb(LEG, LEG_PALE, smooth(0.02, 0.4, grain));
  c = mixRgb(c, LEG_DEEP, 0.9 * smooth(-0.02, -0.38, grain));
  c = mixRgb(c, id === 1 ? LEG_DEEP : LEG_PALE, id === 2 ? 0.05 : 0.18);
  const blotch = noise.fbm(x * 20, y * 14 + id * 3, z * 20, 3);
  c = mixRgb(c, LEG_DEEP, 0.55 * smooth(0.08, 0.45, blotch));
  // Kicked feet, shade under the seat, shadow in the check.
  c = mixRgb(c, WORN, 0.55 * smooth(0.05, 0.015, y) * smooth(-0.2, 0.3, noise.fbm(x * 40, y * 60, z * 40, 2)));
  c = mixRgb(c, LEG_DEEP, 0.55 * smooth(0.33, 0.375, y));
  const [kx, kz] = polar(LEG_ANGLES[id]! + 8, legAxisR(0.25) + 0.022);
  const inCheck = (1 - smooth(0.004, 0.009, Math.hypot(x - kx, z - kz))) * smooth(0.07, 0.05, Math.abs(y - 0.262));
  return mixRgb(c, CRACK, 0.85 * inCheck);
};

export default defineAsset({
  name: 'stool',
  description: 'Riven Lands stool: split hewn seat on three club-footed legs with a low hoop stretcher.',
  reference: 'packs/riven-lands/mockups/game-set/stool.jpg',
  detail: 0.005,
  texture: { size: 1024 },

  build(k) {
    k.body('seat', seatShape().paintFn(seatPaint), {
      color: '#73492b',
      roughness: 0.78,
      metalness: 0,
      detail: 0.0045,
      paintWeight: 1,
      maxTriangles: 1850,
      textureDensity: 1.4,
      bump: (x, y, z) => {
        const a = Math.atan2(z, x);
        const top = smooth(SEAT_TOP - 0.012, SEAT_TOP - 0.004, y);
        const streak = noise.fbm(x * 9, z * 70, 3.1, 3) * top + noise.fbm(a * 15, y * 9, 7.7, 3) * (1 - top);
        return 0.0016 * streak + 0.0006 * noise.fbm(x * 70, y * 70, z * 70, 2);
      },
    });

    const legs = sdf.union(...LEG_ANGLES.map(legShape));
    k.body('legs', legs.paintFn(legPaint), {
      color: '#58422f',
      roughness: 0.8,
      metalness: 0,
      detail: 0.005,
      paintWeight: 1,
      maxTriangles: 1100,
      bump: (x, y, z) => 0.0016 * noise.fbm(x * 60, y * 9, z * 60, 3),
    });

    const hoop = sdf.torus(legAxisR(RING_Y), 0.0155).at(0, RING_Y, 0);
    k.body(
      'stretcher',
      hoop.paintFn((x, y, z) => {
        const a = Math.atan2(z, x);
        const grain = noise.fbm(a * 4, y * 80, 5.5, 3);
        let c = mixRgb(HOOP, LEG_PALE, 0.7 * smooth(0.05, 0.4, grain));
        c = mixRgb(c, LEG_DEEP, 0.8 * smooth(-0.05, -0.35, grain));
        return mixRgb(c, WORN, 0.45 * smooth(RING_Y + 0.008, RING_Y + 0.015, y) * smooth(-0.1, 0.3, grain));
      }),
      {
        color: '#4a3527',
        roughness: 0.82,
        metalness: 0,
        detail: 0.006,
        paintWeight: 1,
        maxTriangles: 370,
        bump: (x, y, z) => 0.001 * noise.fbm(x * 50, y * 50, z * 50, 2),
      },
    );

    const bands = sdf
      .union(...LEG_ANGLES.map(legShape))
      .round(0.0055)
      .intersect(sdf.box([0.6, 0.016, 0.6], 0.003).at(0, BAND_Y, 0));
    k.body(
      'bands',
      bands.paintFn((x, y, z) => {
        const n = noise.fbm(x * 45, y * 45, z * 45, 2);
        const c = mixRgb(HIDE, HOOP, 0.6 * smooth(0.0, 0.4, n));
        return mixRgb(c, LEG_DEEP, 0.7 * (1 - smooth(0.0012, 0.003, Math.abs(y - BAND_Y))));
      }),
      {
        color: '#87603c',
        roughness: 0.7,
        metalness: 0,
        detail: 0.004,
        paintWeight: 1,
        maxTriangles: 300,
      },
    );
  },
});
