import { profile, sdf, Sdf } from '../../../../src/index.js';
import { RIVEN } from './humanoid-kind.js';

/**
 * The shared shell of the Riven Lands chest armor, taken from the leather-armor fit proof: a hollow
 * vest round the frozen body with two arm holes, a peplum whose front hem clears a walking thigh, a
 * short rigid sleeve, and a shoulder line for caps. All shapes are in display meters (the worn piece
 * times `S`). The equip block of a piece is `{ slot: 'chest', fitScale: S, origin: [0, HEM, 0] }`.
 */

/** The Riven chest fit scale (the first worn scale of the `chest` socket). */
export const S = 1.25;
/** Worn hem y: the last row of the Riven torso revolve. */
const HEM_W = RIVEN.torso.profile[RIVEN.torso.profile.length - 1]![1];
/** Display hem y: the equip origin sits on the chest socket point. */
export const HEM = HEM_W * S;
/** The display y of a worn height. */
export const dy = (wornY: number) => wornY * S;
const PROFILE = RIVEN.torso.profile.map(([r, y]): [number, number] => [r * S, HEM + (y - HEM_W) * S]);

/** The inside of the piece as worn radius and y rows (z is 0.78 of x). */
const ROOM: readonly (readonly [number, number])[] = [
  [0, 1.268], [0.051, 1.264], [0.086, 1.245], [0.116, 1.238], [0.126, 1.19], [0.116, 1.1], [0.104, 1],
  [0.108, 0.9], [0.122, 0.82], [0.128, 0.77], [0.135, 0.74], [0.14, 0.71], [0.149, 0.68], [0.157, 0.65],
  [0.172, 0.62], [0.182, 0.56], [0, 0.56],
];
/** The hips band, as worn radius and y rows. It reaches up over the belly, which moves out in a walk. */
const HIPS: readonly (readonly [number, number])[] = [
  [0, 0.91], [0.112, 0.9], [0.13, 0.865], [0.136, 0.84], [0.139, 0.79], [0.141, 0.77], [0.147, 0.735], [0.15, 0.72],
  [0, 0.72],
];
/** A worn point and radius in display meters. */
export const worn = (x: number, y: number, z: number, r: number): [number, number, number, number] => [x * S, y * S, z * S, r * S];

export const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The peplum hem line, display y below HEM: a shallow point at the front center. */
export const hemY = (x: number) => -0.0625 - 0.044 * Math.max(0, 1 - Math.abs(x) / 0.375);

/** The front half of the skirt as worn (y, half-width, front depth, corner power) rows. */
const FRONT_SKIRT: readonly (readonly [number, number, number, number])[] = [
  [0.62, 0.182, 0.194, 3.4], [0.645, 0.18, 0.186, 3.4], [0.67, 0.176, 0.173, 3.3], [0.7, 0.165, 0.153, 2.8],
  [0.735, 0.154, 0.122, 2], [0.76, 0.146, 0.118, 2], [0.78, 0.14, 0.116, 2],
];
const frontSkirt = (inset: number, foot: number) => {
  const top = FRONT_SKIRT[FRONT_SKIRT.length - 1]![0] * S;
  const dist = (x: number, y: number, z: number) => {
    const wy = Math.max(FRONT_SKIRT[0]![0], Math.min(top / S, y / S));
    const i = Math.max(1, FRONT_SKIRT.findIndex(([ry]) => ry >= wy));
    const lo = FRONT_SKIRT[i - 1]!;
    const hi = FRONT_SKIRT[i]!;
    const t = (wy - lo[0]) / (hi[0] - lo[0]);
    const at = (j: 1 | 2 | 3) => lo[j] + (hi[j] - lo[j]) * t;
    const a = (at(1) - inset) * S;
    const b = (at(2) - inset) * S;
    const n = at(3);
    const f = ((Math.abs(x) / a) ** n + (Math.abs(z) / b) ** n) ** (1 / n);
    const side = f < 1e-6 ? -Math.min(a, b) : Math.hypot(x, z) * (1 - 1 / f);
    return Math.max(side, y - top, foot - y, -z - 0.004);
  };
  return new Sdf(dist, { min: [-0.3, foot - 0.01, -0.02], max: [0.3, top + 0.01, 0.3] });
};

export function chestShell() {
  const torso = sdf.revolve(profile.polygon(PROFILE, { smooth: true, samples: 8 })).scale([1, 1, 0.78]);
  const yoke = (thin: number) =>
    sdf
      .chain([worn(0.034, 1.262, -0.014, 0.031 - thin), worn(0.088, 1.242, -0.011, 0.032 - thin), worn(0.128, 1.212, -0.006, 0.031 - thin)], 0.02)
      .mirror('x', 0);
  const neckCut = sdf.cylinder(0.064 * S, 0.7).at(0, 1.215 * S + 0.35, -0.008 * S);
  const hips = sdf.revolve(profile.polygon(HIPS.map(([r, y]): [number, number] => [r * S, y * S]))).scale([1, 1, 0.78]);
  /** The outer solid above the peplum. Belts and panels hug it. */
  const shell = torso.smoothUnion(0.025, yoke(0)).round(0.006).smoothUnion(0.012, hips).smoothSubtract(0.004, neckCut);
  const roomTorso = sdf.revolve(profile.polygon(ROOM.map(([r, y]): [number, number] => [r * S, y * S]))).scale([1, 1, 0.78]);
  const armRoom = sdf
    .chain([worn(0.14, 1.19, -0.008, 0.026), worn(0.156, 1.158, -0.013, 0.034), worn(0.186, 1.085, -0.027, 0.04), worn(0.214, 1.01, -0.038, 0.038)], 0.01)
    .mirror('x', 0);
  const trunkRoom = sdf.union(roomTorso, yoke(0.007));
  const room = sdf.union(trunkRoom, armRoom);

  const ring = (lo: number) =>
    sdf
      .revolve(profile.polygon([[0.168, 0.025], [0.192, 0.025], [0.224, lo], [0.204, lo]]))
      .scale([1, 1, 0.78])
      .at(0, HEM, 0);
  const vCut = sdf
    .extrude(
      profile.polygon([
        [-0.6, 0.25], [0.6, 0.25], [0.6, hemY(0.6)], [0.375, hemY(0.375)], [0, hemY(0)], [-0.375, hemY(0.375)], [-0.6, hemY(0.6)],
      ]),
      0.6,
    )
    .at(0, HEM, 0.3);
  const backRing = sdf.union(ring(-0.0625), ring(-0.1125).intersect(vCut)).intersect(sdf.halfSpace([0, 0, 1], 0));
  const skirtWall = frontSkirt(0, 0.74).subtract(frontSkirt(0.012, 0.66)).intersect(vCut.at(0, -0.012, 0));
  const peplum = sdf.union(backRing, skirtWall).round(0.004);
  /** The vest and its skirt, hollow. */
  const vest = sdf.union(shell, peplum).subtract(room);

  /** A band along the lower edge of the skirt, `up` meters above the hem line, proud of the vest. */
  const hemBand = (up: number) => {
    const line = [-0.6, -0.375, -0.2, 0, 0.2, 0.375, 0.6].map((x): [number, number] => [x, hemY(x) + up]);
    const below = sdf.extrude(profile.polygon([[-0.6, -0.4], [0.6, -0.4], ...line.reverse()]), 0.8).at(0, HEM, 0);
    return sdf.union(shell, peplum).round(0.0035).subtract(room.round(-0.001)).intersect(below);
  };

  /** A short loose sleeve round each upper arm, `grow` meters (worn) wider than the leather one. */
  const sleeveForm = (grow: number) =>
    sdf.cone([0.142 * S, 1.2 * S, -0.008 * S], [0.178 * S, 1.11 * S, -0.022 * S], (0.035 + grow) * S, (0.043 + grow) * S);
  const sleeveEnds = sdf.halfSpace([0.37, -0.93, 0], (0.37 * 0.174 - 0.93 * 1.12) * S);
  const sleeve = sleeveForm(0.006).subtract(sleeveForm(0)).intersect(sleeveEnds);
  const sleeves = sleeve.mirror('x', 0).subtract(trunkRoom);
  /** The end ring of each sleeve, `tube` meters (worn) thick. */
  const cuffs = (tube: number) =>
    sdf.torus(0.046 * S, tube * S).rotateZ(22).at(0.174 * S, 1.12 * S, -0.02 * S).mirror('x', 0).subtract(trunkRoom);

  /** The line from the yoke down the deltoid, for shoulder caps. */
  const shoulderForm = sdf.chain(
    [worn(0.075, 1.245, -0.01, 0.037), worn(0.128, 1.214, -0.007, 0.038), worn(0.156, 1.172, -0.012, 0.043), worn(0.172, 1.13, -0.018, 0.043)],
    0.02,
  );
  /** One shoulder cap: a shell on the shoulder line between `inner` and `outer` (worn), cut by an oval of `size` (worn radii). */
  const capStencil = (size: readonly [number, number, number], at: readonly [number, number, number]) =>
    sdf.ellipsoid([size[0] * S, size[1] * S, size[2] * S]).rotateZ(-40).at(at[0] * S, at[1] * S, at[2] * S);
  const caps = (inner: number, outer: number, stencil: Sdf) =>
    shoulderForm.round(outer * S).subtract(shoulderForm.round(inner * S)).intersect(stencil).mirror('x', 0).subtract(trunkRoom);

  const front = sdf.box([0.8, 1.0, 0.4]).at(0, 1.25, 0.3);
  /** A thin layer on the front of the vest, `grow` meters proud, cut by a front-view outline. */
  const panel = (grow: number, outline: readonly (readonly [number, number])[]) =>
    shell
      .round(grow)
      .subtract(shell.round(-0.004))
      .intersect(sdf.extrude(profile.polygon(outline.map(([x, y]): [number, number] => [x, y])), 1, 0.006).at(0, 0, 0.5))
      .intersect(front);
  /** A level band round the vest at display height `y`, `h` high. */
  const band = (y: number, h: number, grow = 0.0035) =>
    shell.round(grow).subtract(shell.round(-0.012)).smoothIntersect(0.005, sdf.box([0.7, h, 0.5], 0.008).at(0, y, 0));
  /** A standing collar ring round the neck opening, the front lower than the back. */
  const collar = (tube: number, centerY = 1.285, radius = 0.072) =>
    sdf.torus(radius * S, tube * S).scale([1, 1, 1.05]).rotateX(18).at(0, centerY * S, -0.008 * S);

  return { shell, peplum, vest, room, trunkRoom, hemBand, sleeves, cuffs, shoulderForm, capStencil, caps, panel, band, collar };
}

/** The belt height of the leather armor, display y (worn 0.80). */
export const BELT_Y = HEM + (0.8 - HEM_W) * S;
