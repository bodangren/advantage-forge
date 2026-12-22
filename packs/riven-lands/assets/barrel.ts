import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands barrel, from mockups/game-set/barrel.jpg.
 *
 * Same footprint as Chibi Quest: 0.9 m rim, 0.65 m belly, stands on y = 0.
 * One idea: a weathered cask of separate dark staves, bound by wide riveted iron bands.
 * Detail: 15 staves with deep seams and knot holes, 4 hoops, domed rivets, a pale plank lid
 * inside the stave ends, and a dark iron knob.
 */

const TIMBER = rgb('#6c594a');
const TIMBER_WARM = rgb('#7a6350');
const TIMBER_COOL = rgb('#5e5346');
const TIMBER_DEEP = rgb('#42342a');
const WORN = rgb('#a08e74');
const SEAM = rgb('#1f1812');
const LID = rgb('#94805c');
const LID_DARK = rgb('#6e5338');
const IRON = '#46494d';

const TOP = 0.902;
const LID_TOP = 0.893;
const STAVES = 15;
const STEP = (Math.PI * 2) / STAVES;
const SEAM_0 = (-5 * Math.PI) / 180;
const rad = (y: number) => 0.325 - 0.06 * Math.pow((y - 0.445) / 0.445, 2);

const HOOPS = [
  { y: 0.038, h: 0.064, rivets: 12, first: -6, holes: false },
  { y: 0.182, h: 0.064, rivets: 8, first: 7, holes: true },
  { y: 0.71, h: 0.064, rivets: 8, first: 7, holes: true },
  { y: 0.846, h: 0.064, rivets: 12, first: -6, holes: false },
];

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const HOLES = Array.from({ length: STAVES }, (_, i) => {
  const hole = (n: number, y: number) => ({
    y,
    s: (noise.random(i, n, 5) - 0.5) * 0.05,
    rx: 0.0062 + 0.0032 * noise.random(i, n, 6),
    ry: 0.012 + 0.012 * noise.random(i, n, 7),
    tilt: (noise.random(i, n, 8) - 0.5) * 0.7,
  });
  const list = [hole(1, 0.54 + 0.11 * noise.random(i, 1, 2))];
  if (noise.random(i, 2, 4) > 0.2) list.push(hole(2, 0.27 + 0.16 * noise.random(i, 2, 2)));
  return list;
});

const stave = (x: number, y: number, z: number) => {
  const u = (Math.atan2(x, z) - SEAM_0) / STEP;
  const n = Math.floor(u);
  const i = ((n % STAVES) + STAVES) % STAVES;
  const f = u - n;
  const width = rad(y) * STEP;
  return { i, f, s: Math.min(f, 1 - f) * width, across: (f - 0.5) * width };
};

const holeAt = (i: number, across: number, y: number) => {
  let e = 9;
  for (const h of HOLES[i]!) {
    const dx = across - h.s;
    const dy = y - h.y;
    const c = Math.cos(h.tilt);
    const s = Math.sin(h.tilt);
    e = Math.min(e, Math.hypot((dx * c - dy * s) / h.rx, (dx * s + dy * c) / h.ry));
  }
  return e;
};

const CARVE = 0.024;
const carve = (x: number, y: number, z: number) => {
  const { i, s, across } = stave(x, y, z);
  let c = 0.011 * (1 - smooth(0.002, 0.012, s));
  c += 0.006 * Math.pow(1 - clamp(s / 0.04), 2);
  c += 0.004 * noise.random(i, 9, 1);
  c += 0.012 * noise.random(i, 3, 3) * smooth(0.874, 0.886, y);
  const e = holeAt(i, across, y);
  if (e < 1) c += 0.009 * (1 - e * e);
  return Math.min(1, c / CARVE);
};

const stavePaint = (x: number, y: number, z: number) => {
  const { i, f, s, across } = stave(x, y, z);
  const pick = noise.random(i, 4, 4);
  let c = mixRgb(TIMBER_COOL, TIMBER_WARM, pick);
  c = mixRgb(c, TIMBER, 0.4);
  const wob = noise.fbm(i * 3.1, y * 5, 0.5, 2) * 0.12;
  const streak = noise.fbm((f + wob) * 9 + i * 7.3, y * 3.2, i * 1.7, 3);
  c = mixRgb(c, TIMBER_DEEP, 0.85 * smooth(0.0, 0.45, streak));
  c = mixRgb(c, WORN, 0.5 * smooth(0.08, 0.5, -streak));
  const fine = noise.fbm((f + wob) * 28 + i * 3.7, y * 8, i * 2.9, 2);
  c = mixRgb(c, SEAM, 0.28 * smooth(0.22, 0.55, fine));
  const chip = smooth(-0.1, 0.35, noise.fbm(i * 5.5, y * 11, f * 2, 2));
  c = mixRgb(c, WORN, 0.75 * chip * smooth(0.008, 0.012, s) * (1 - smooth(0.015, 0.022, s)));
  let shade = 0;
  for (const h of HOOPS) shade = Math.max(shade, 1 - smooth(h.h / 2, h.h / 2 + 0.055, Math.abs(y - h.y)));
  c = mixRgb(c, SEAM, 0.45 * shade);
  c = mixRgb(c, TIMBER_DEEP, 0.6 * (1 - smooth(0.1, 0.42, y)));
  c = mixRgb(c, WORN, 0.16 * (1 - smooth(0.06, 0.2, Math.abs(y - 0.46))));
  c = mixRgb(c, SEAM, 1 - smooth(0.0045, 0.009, s));
  const e = holeAt(i, across, y);
  c = mixRgb(c, WORN, 0.45 * (1 - smooth(1.3, 1.75, e)) * smooth(0.95, 1.2, e));
  c = mixRgb(c, SEAM, 1 - smooth(0.9, 1.15, e));
  if (y > TOP - 0.022 && Math.hypot(x, z) < rad(y) - 0.006) c = mixRgb(WORN, LID_DARK, 0.45 + 0.3 * streak);
  return c;
};

const around = (deg: number, r: number, y: number): [number, number, number] => {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * r, y, Math.cos(a) * r];
};

export default defineAsset({
  name: 'barrel',
  description:
    'Weathered timber barrel with dark knotted staves, four wide riveted iron hoops, a pale plank lid, and an iron knob.',
  detail: 0.006,
  texture: { size: 1024 },

  build(k) {
    const pts: [number, number][] = [[0, 0]];
    for (let j = 0; j <= 30; j++) pts.push([rad((j / 30) * TOP), (j / 30) * TOP]);
    pts.push([0, TOP]);
    const staves = sdf
      .revolve(profile.polygon(pts))
      .displace(CARVE, carve, 3)
      .intersect(sdf.box([0.8, 0.95, 0.8], 0.004).at(0, 0.475, 0))
      .subtract(sdf.cylinder(0.247, 0.06, 0.004).at(0, LID_TOP + 0.022, 0));

    k.body('staves', staves.paintFn(stavePaint), {
      color: '#6c594a',
      roughness: 0.84,
      metalness: 0,
      detail: 0.0055,
      paintWeight: 1,
      textureDensity: 1.3,
      maxTriangles: 8400,
      bump: (x, y, z) => {
        const { i, f } = stave(x, y, z);
        return 0.001 * noise.fbm(f * 14 + i * 3, y * 6, i, 3) + 0.0006 * noise.fbm(x * 40, y * 40, z * 40, 2);
      },
    });

    const bands: ReturnType<typeof sdf.sphere>[] = [];
    const rivets: ReturnType<typeof sdf.sphere>[] = [];
    const holes: ReturnType<typeof sdf.sphere>[] = [];
    for (const hoop of HOOPS) {
      const y0 = hoop.y - hoop.h / 2;
      const y1 = hoop.y + hoop.h / 2;
      const ym = hoop.y;
      bands.push(
        sdf.revolve(
          profile.polygon([
            [rad(y0) - 0.014, y0],
            [rad(y0) + 0.009, y0],
            [rad(y0) + 0.013, y0 + 0.006],
            [rad(ym) + 0.013, ym],
            [rad(y1) + 0.013, y1 - 0.006],
            [rad(y1) + 0.009, y1],
            [rad(y1) - 0.014, y1],
          ]),
        ),
      );
      const step = 360 / hoop.rivets;
      for (let n = 0; n < hoop.rivets; n++) {
        const deg = hoop.first + n * step;
        rivets.push(sdf.sphere(0.0165).at(...around(deg, rad(ym) + 0.009, ym)));
        if (hoop.holes) holes.push(sdf.sphere(0.0095).at(...around(deg + step / 2, rad(ym) + 0.017, ym)));
      }
    }

    const iron = sdf
      .union(...bands)
      .subtract(...holes)
      .paintFn((x, y, z) => {
        const n = noise.fbm(x * 14, y * 30, z * 14, 3);
        let c = mixRgb(rgb(IRON), rgb('#323335'), smooth(0.0, 0.5, n));
        c = mixRgb(c, rgb('#74716a'), 0.7 * smooth(0.2, 0.6, -n));
        return mixRgb(c, rgb('#5a4032'), 0.6 * smooth(0.25, 0.55, noise.fbm(x * 9 + 4, y * 14, z * 9, 2)));
      })
      .paintWhere(sdf.union(...holes).round(0.0015), '#15120f', 0.002);
    k.body('hoops', iron, {
      color: IRON,
      roughness: 0.52,
      metalness: 0.7,
      detail: 0.0055,
      paintWeight: 1,
      maxTriangles: 4500,
      bump: (x, y, z) => 0.0009 * noise.fbm(x * 45, y * 45, z * 45, 2),
    });

    k.body('rivets', sdf.union(...rivets), {
      color: '#8d877a',
      roughness: 0.34,
      metalness: 0.85,
      detail: 0.0045,
      maxTriangles: 2000,
    });

    const groove = (z: number) => {
      const u = (z + 0.04) / 0.135;
      return 1 - smooth(0.002, 0.007, Math.abs(u - Math.round(u)) * 0.135);
    };
    const lid = sdf
      .cylinder(0.25, 0.04, 0.003)
      .at(0, LID_TOP - 0.02, 0)
      .paintFn((x, y, z) => {
        const board = Math.floor((z + 0.04) / 0.135);
        const grain = noise.fbm(x * 6, board * 3.3, z * 70, 3);
        let c = mixRgb(LID, LID_DARK, 0.55 * smooth(-0.1, 0.45, grain) + 0.18 * noise.random(board + 7, 2, 2));
        c = mixRgb(c, LID_DARK, 0.6 * smooth(0.19, 0.245, Math.hypot(x, z)));
        return mixRgb(c, TIMBER_DEEP, groove(z));
      });
    k.body('lid', lid, {
      color: '#94805c',
      roughness: 0.8,
      metalness: 0,
      detail: 0.005,
      textureDensity: 1.4,
      maxTriangles: 600,
      bump: (x, y, z) => -0.003 * groove(z) + 0.0008 * noise.fbm(x * 6, y, z * 70, 2),
    });

    const knobZ = -0.035;
    const knobY = LID_TOP - 0.005;
    const knob = sdf
      .smoothUnion(
        0.006,
        sdf.cylinder(0.04, 0.02, 0.006).at(0, knobY + 0.008, knobZ),
        sdf.ellipsoid([0.049, 0.029, 0.049]).at(0, knobY + 0.036, knobZ),
      )
      .subtract(sdf.torus(0.049, 0.0045).at(0, knobY + 0.033, knobZ))
      .paintWhere(sdf.torus(0.048, 0.006).at(0, knobY + 0.033, knobZ), '#17150f', 0.002);
    k.body('knob', knob, {
      color: '#3a3936',
      roughness: 0.55,
      metalness: 0.55,
      detail: 0.0045,
      maxTriangles: 450,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 60, y * 60, z * 60, 2),
    });
  },
});
