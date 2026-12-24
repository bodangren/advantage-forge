import { defineAsset, mixRgb, noise, profile, rgb, sdf, Sdf } from '../../../src/index.js';
import { RIVEN } from './parts/humanoid-kind.js';

/**
 * Design note — leather cuirass, ported from the Chibi Quest leather-armor (equipment/armor/
 * leather-armor) as the Riven fit proof.
 *
 * Role: chest armor for the Riven Lands avatar; worn in the `chest` socket at the Riven fit scale
 *   1.25 (`packs/riven-lands/sockets.ts`), and shown as a shop display piece at the same scale.
 * Fit rule (docs/equipment-fit.md, Rules that the reworks found): the worn piece is built around
 *   the frozen Riven body that it covers (`packs/riven-lands/fit.md`). The outside is the Riven
 *   torso revolve (`RIVEN.torso.profile`) scaled by 1.25 and grown 0.006 m. The piece is a hollow
 *   shell: the inside (`ROOM`) stands clear of the trunk, the trapezius, the hips, and the thighs,
 *   and two arm holes stand clear of the upper arms.
 * One idea, kept from the Chibi Quest piece: a smooth brown leather vest with a scoop neck, a
 *   rounded chest flap where two shoulder straps meet in a V, a flared peplum with a shallow
 *   front point and squarer front corners (room for a walking thigh; a run still passes through),
 *   and a belt with brass studs and buckles. One flat plate lies over each shoulder
 *   and overlaps the vest. A short loose linen sleeve shows below each plate. The armor stand of
 *   the Chibi Quest display is left out (no displayOnly body).
 * The whole piece is rigid on the chest bone, so the sleeve stays short: an arm swings under it.
 * Shape language: round dominant (rolled edges, rounded flap), square secondary (belt, plates).
 * Palette (60/30/10): leather #a0613a, dark edge #6e3f22, strap #8a5230, cream stitch #e6cfa3,
 *   brass #d9a93a (accent), sleeve linen #77765a.
 * Materials: leather (rough 0.65), strap leather (0.65), linen (0.9), brass (0.3, metal 1).
 */

const LEATHER = rgb('#a0613a');
const EDGE = rgb('#6e3f22');
const STRAPC = rgb('#8a5230');
const STITCH = rgb('#e6cfa3');
const BRASS = rgb('#d9a93a');
const LINEN = rgb('#77765a');

// ------------------------------------------------------------------ fit-scale frame

/** The Riven chest fit scale (the first worn scale of the `chest` socket). */
const S = 1.25;
/** Worn hem y: the last row of the Riven torso revolve (fit.md, `Torso revolve`). */
const HEM_W = RIVEN.torso.profile[RIVEN.torso.profile.length - 1]![1];
/** Display hem y: the equip origin sits on the chest socket point (worn hem 0.715). */
const HEM = HEM_W * S;
/** The Riven torso revolve at the fit scale: the display shape the piece is built around. */
const PROFILE = RIVEN.torso.profile.map(([r, y]): [number, number] => [r * S, HEM + (y - HEM_W) * S]);

/**
 * The inside of the piece, as worn radius and y rows (z is 0.78 of x): 4 mm inside the torso
 * revolve above the hips, then wide enough for the hips and the trousers of the frozen body.
 */
const ROOM: readonly (readonly [number, number])[] = [
  [0, 1.268], [0.051, 1.264], [0.086, 1.245], [0.116, 1.238], [0.126, 1.19], [0.116, 1.1], [0.104, 1],
  [0.108, 0.9], [0.122, 0.82], [0.128, 0.77], [0.135, 0.74], [0.14, 0.71], [0.149, 0.68], [0.157, 0.65],
  [0.172, 0.62], [0.182, 0.56], [0, 0.56],
];
/** The hips band of the vest, as worn radius and y rows (z is 0.78 of x). */
const HIPS: readonly (readonly [number, number])[] = [
  [0, 0.86], [0.11, 0.855], [0.131, 0.82], [0.138, 0.79], [0.141, 0.77], [0.147, 0.735], [0.15, 0.72], [0, 0.72],
];
/** A worn point and radius in display meters (the display is the worn piece times `S`). */
const worn = (x: number, y: number, z: number, r: number): [number, number, number, number] =>
  [x * S, y * S, z * S, r * S];

const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Distance from (x, y) to a segment, plus nothing else (the flap edge paint).
function seg(x: number, y: number, x0: number, y0: number, x1: number, y1: number) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  let t = ((x - x0) * dx + (y - y0) * dy) / (len * len);
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
}

type Pt = readonly [number, number];

// Chest flap outline (x, y display meters): a leaf with a rounded point at the lower right.
const FLAP: readonly Pt[] = [
  [-0.14, 1.368],
  [-0.098, 1.3925],
  [-0.028, 1.389],
  [0.042, 1.368],
  [0.098, 1.34],
  [0.133, 1.305],
  [0.1295, 1.27],
  [0.098, 1.2455],
  [0.056, 1.2385],
  [0, 1.2525],
  [-0.056, 1.284],
  [-0.105, 1.326],
];

// Strap quad from (x0, y0) to (x1, y1) with width w.
function strapPoly(x0: number, y0: number, x1: number, y1: number, w: number): Pt[] {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const nx = (-(y1 - y0) / len) * (w / 2);
  const ny = ((x1 - x0) / len) * (w / 2);
  return [
    [x0 + nx, y0 + ny],
    [x1 + nx, y1 + ny],
    [x1 - nx, y1 - ny],
    [x0 - nx, y0 - ny],
  ];
}

// The two chest straps meet in a V at the flap, as in the Chibi Quest piece.
const STRAP_A: readonly [number, number, number, number] = [0.11, 1.53, 0.01, 1.26];

// Peplum hem line, display y below HEM: a shallow point at the front center.
const hemY = (x: number) => -0.0625 - 0.044 * Math.max(0, 1 - Math.abs(x) / 0.375);

/**
 * The front half of the skirt as worn (y, half-width, front depth, corner power) rows. It starts as
 * the peplum ellipse under the belt and turns squarer toward the hem, so that a walking thigh stays
 * inside the leather.
 */
const FRONT_SKIRT: readonly (readonly [number, number, number, number])[] = [
  [0.62, 0.182, 0.194, 3.4], [0.645, 0.18, 0.186, 3.4], [0.67, 0.176, 0.173, 3.3], [0.7, 0.165, 0.153, 2.8],
  [0.735, 0.154, 0.122, 2], [0.76, 0.146, 0.118, 2], [0.78, 0.14, 0.116, 2],
];
/** The front skirt as a solid, `inset` meters (worn) inside its outer face, down to display y `foot`. */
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

export default defineAsset({
  name: 'leather-armor',
  description:
    'Brown leather cuirass for the Riven Lands avatar: a vest over the torso revolve, a pointed chest flap, crossed straps, a studded belt, a flat plate over each shoulder, and short linen sleeves, at the Riven chest fit scale 1.25.',
  detail: 0.005,
  texture: { size: 1024 },
  equip: { slot: 'chest', fitScale: S, origin: [0, HEM, 0], hides: ['undershirt'] },

  build(k) {
    // ------------------------------------------------------------------ vest shell (leather)
    const torsoD = sdf.revolve(profile.polygon(PROFILE, { smooth: true, samples: 8 })).scale([1, 1, 0.78]);
    // Shoulder yoke: the leather follows the shoulder line of the frozen body (`fit.md`, Frozen body).
    const yokeChain = (thin: number) =>
      sdf
        .chain([worn(0.034, 1.262, -0.014, 0.031 - thin), worn(0.088, 1.242, -0.011, 0.032 - thin), worn(0.128, 1.212, -0.006, 0.031 - thin)], 0.02)
        .mirror('x', 0);
    // Neck opening: a worn opening of radius 0.064 m about the Riven neck axis (z -0.008), so the
    // neck and the chin stay outside the shell.
    const neckCut = sdf.cylinder(0.064 * S, 0.7).at(0, 1.215 * S + 0.35, -0.008 * S);
    // The outer solid. The flap, the belt, and the straps hug it.
    // The hips band: the vest stands out here, so that a wall stays outside the room for the hips.
    const hips = sdf
      .revolve(profile.polygon(HIPS.map(([r, y]): [number, number] => [r * S, y * S])))
      .scale([1, 1, 0.78]);
    const shell = torsoD.smoothUnion(0.025, yokeChain(0)).round(0.006).smoothUnion(0.012, hips).smoothSubtract(0.004, neckCut);
    const roomTorso = sdf.revolve(profile.polygon(ROOM.map(([r, y]): [number, number] => [r * S, y * S]))).scale([1, 1, 0.78]);
    const armRoom = sdf
      .chain([worn(0.14, 1.19, -0.008, 0.026), worn(0.156, 1.158, -0.013, 0.034), worn(0.186, 1.085, -0.027, 0.04), worn(0.214, 1.01, -0.038, 0.038)], 0.01)
      .mirror('x', 0);
    const trunkRoom = sdf.union(roomTorso, yokeChain(0.007));
    const room = sdf.union(trunkRoom, armRoom);

    // Peplum: a flared ring below the hem; the front half is cut by a shallow V so it ends in a point.
    const ring = (lo: number) =>
      sdf
        .revolve(
          profile.polygon([
            [0.168, 0.025],
            [0.192, 0.025],
            [0.224, lo],
            [0.204, lo],
          ]),
        )
        .scale([1, 1, 0.78])
        .at(0, HEM, 0);
    const vCut = sdf
      .extrude(
        profile.polygon([
          [-0.6, 0.25],
          [0.6, 0.25],
          [0.6, hemY(0.6)],
          [0.375, hemY(0.375)],
          [0, hemY(0)],
          [-0.375, hemY(0.375)],
          [-0.6, hemY(0.6)],
        ]),
        0.6,
      )
      .at(0, HEM, 0.3);
    const backRing = sdf.union(ring(-0.0625), ring(-0.1125).intersect(vCut)).intersect(sdf.halfSpace([0, 0, 1], 0));
    const skirtWall = frontSkirt(0, 0.74).subtract(frontSkirt(0.012, 0.66)).intersect(vCut.at(0, -0.012, 0));
    const peplum = sdf.union(backRing, skirtWall).round(0.004);

    // Shoulder plates: one flat leather plate over each shoulder. It follows the line from the
    // yoke down the deltoid, and its inner edge lies on the vest.
    const shoulderForm = sdf.chain(
      [worn(0.075, 1.245, -0.01, 0.037), worn(0.128, 1.214, -0.007, 0.038), worn(0.156, 1.172, -0.012, 0.043), worn(0.172, 1.13, -0.018, 0.043)],
      0.02,
    );
    const plateStencil = sdf.ellipsoid([0.082 * S, 0.056 * S, 0.074 * S]).rotateZ(-40).at(0.142 * S, 1.214 * S, -0.008 * S);
    const plate = shoulderForm
      .round(0.009 * S)
      .subtract(shoulderForm.round(0.001 * S))
      .intersect(plateStencil)
      .paintFn((x, y, z, base) => mixRgb(base, EDGE, ss(-0.01 * S, -0.006 * S, plateStencil.dist(Math.abs(x), y, z))));
    const plates = plate.mirror('x', 0).subtract(trunkRoom);
    // Short linen sleeves: a loose open tube round each upper arm, wider at the end.
    const sleeveForm = (grow: number) =>
      sdf.cone([0.142 * S, 1.2 * S, -0.008 * S], [0.178 * S, 1.11 * S, -0.022 * S], (0.035 + grow) * S, (0.043 + grow) * S);
    const sleeveEnds = sdf.halfSpace([0.37, -0.93, 0], (0.37 * 0.174 - 0.93 * 1.12) * S);
    const sleeve = sleeveForm(0.006).subtract(sleeveForm(0)).intersect(sleeveEnds);
    const hem = sdf
      .torus(0.046 * S, 0.0055 * S)
      .rotateZ(22)
      .at(0.174 * S, 1.12 * S, -0.02 * S);
    const sleeves = sdf.union(sleeve, hem.paint('#5f5e47')).mirror('x', 0).subtract(trunkRoom);

    // Hugging overlays: thin shells of the vest cut by an outline, so they follow the curved front.
    const front = sdf.box([0.8, 1.0, 0.4]).at(0, 1.25, 0.3);
    const hugShell = (grow: number) => shell.round(grow).subtract(shell.round(-0.004));
    const flapOutline = sdf.extrude(profile.polygon([...FLAP]), 1, 0.01).at(0, 0, 0.5);
    const flap = hugShell(0.012).intersect(flapOutline).intersect(front);

    const leatherPaint = (x: number, y: number, z: number, base: typeof LEATHER) => {
      let c = base;
      const mottle = 0.5 + 0.5 * noise.fbm(x * 14, y * 14, z * 14, 2);
      c = mixRgb(c, EDGE, 0.06 * mottle);
      c = mixRgb(c, EDGE, 0.3 * ss(-0.02, -0.11, z)); // shaded back
      c = mixRgb(c, EDGE, 0.5 * ss(0.135, 0.16, Math.abs(x)) * (1 - ss(0, 0.02, y - HEM))); // side edge
      // Dark edge bands on the hem and neckline.
      c = mixRgb(c, EDGE, 0.7 * (1 - ss(HEM + 0.006, HEM + 0.026, y)));
      // Peplum hem edge and stitch (cream dashes 30 mm above the hem line).
      if (y < HEM + 0.03) {
        const h = HEM + hemY(x);
        const above = y - h;
        c = mixRgb(c, EDGE, 0.8 * (1 - ss(0.01, 0.02, above)) * ss(-0.025, 0, z));
        if (Math.abs(above - 0.03) < 0.0035 && z > -0.025 && Math.sin((x * Math.PI * 2) / 0.02) > -0.2) {
          c = mixRgb(c, STITCH, 1);
        }
      }
      // Panel seams: the skirt front is cut from strips of leather.
      if (y < HEM - 0.012 && z > 0.03) {
        const seam = Math.min(Math.abs(Math.abs(x) - 0.062), Math.abs(Math.abs(x) - 0.152));
        c = mixRgb(c, EDGE, 0.85 * (1 - ss(0.003, 0.006, seam)));
      }
      return c;
    };
    k.body('leather', sdf.union(sdf.union(shell, peplum).subtract(room), plates).paintFn(leatherPaint), {
      color: LEATHER,
      roughness: 0.65,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 9000,
      textureDensity: 2,
      bump: (x, y, z) => 0.0004 * noise.fbm(x * 38, y * 38, z * 38, 2),
    });
    k.body('flap', flap.paintFn((x, y, z, base) => {
      let fd = 9;
      for (let i = 0; i < FLAP.length; i++) {
        const a = FLAP[i]!;
        const b = FLAP[(i + 1) % FLAP.length]!;
        fd = Math.min(fd, seg(x, y, a[0], a[1], b[0], b[1]));
      }
      return mixRgb(base, EDGE, 0.9 * (1 - ss(0.004, 0.008, fd)));
    }), {
      color: LEATHER,
      roughness: 0.62,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 3500,
      textureDensity: 2,
      bump: (x, y, z) => 0.0004 * noise.fbm(x * 38, y * 38, z * 38, 2),
    });

    k.body('liner', sleeves, {
      color: LINEN,
      roughness: 0.9,
      metalness: 0,
      detail: 0.0045,
      maxTriangles: 2000,
      bump: (x, y, z) => 0.0005 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });

    // ------------------------------------------------------------------ belt, straps (strap leather)
    const hug = (y: number, h: number) =>
      shell
        .round(0.0035)
        .subtract(shell.round(-0.012))
        .smoothIntersect(0.005, sdf.box([0.7, h, 0.5], 0.008).at(0, y, 0));
    const BELT_Y = HEM + (0.8 - HEM_W) * S; // worn y 0.80
    const STRAP_Y = BELT_Y + 0.055;
    const belt = hug(BELT_Y, 0.0625);
    const strap = hug(STRAP_Y, 0.0475);
    const [sx0, sy0, sx1, sy1] = STRAP_A;
    const chestStrap = (m: number) =>
      hugShell(0.014)
        .intersect(sdf.extrude(profile.polygon(strapPoly(sx0 * m, sy0, sx1 * m, sy1, 0.045)), 1).at(0, 0, 0.5))
        .intersect(front);
    const chestStraps = sdf.union(chestStrap(1), chestStrap(-1));
    k.body('belt', sdf.union(belt, strap, chestStraps), {
      color: STRAPC,
      roughness: 0.65,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 2600,
      bump: (x, y, z) => 0.0004 * noise.fbm(x * 38, y * 38, z * 38, 2),
    });

    // ------------------------------------------------------------------ brass: belt buckle, studs, strap buckles
    const beltHit = sdf.raycast(belt, [0, BELT_Y, 0.6], [0, 0, -1]);
    const beltZ = (beltHit ? beltHit[2] : 0.12) + 0.0075;
    const parts = [
      sdf.box([0.0525, 0.0375, 0.0105], 0.0045).subtract(sdf.box([0.0345, 0.0225, 0.06])).at(0, BELT_Y, beltZ),
      sdf.box([0.006, 0.039, 0.00675], 0.00225).at(0, BELT_Y, beltZ),
      sdf.box([0.015, 0.006, 0.006], 0.00225).at(0, BELT_Y + 0.021, beltZ - 0.006),
    ];
    for (const deg of [-44, -30, -16, 16, 30, 44]) {
      const r = (deg * Math.PI) / 180;
      const hit = sdf.raycast(belt, [Math.sin(r) * 0.7, BELT_Y, Math.cos(r) * 0.7], [-Math.sin(r), 0, -Math.cos(r)]);
      if (hit) parts.push(sdf.sphere(0.00825).at(hit[0], hit[1], hit[2] + 0.0025));
    }
    // Small frame buckles on the crossed straps.
    const sdx = sx1 - sx0;
    const sdy = sy1 - sy0;
    const strapDeg = (Math.atan2(sdy, sdx) * 180) / Math.PI + 90;
    for (const m of [1, -1]) {
      const px = (sx0 + sdx * 0.3) * m;
      const py = sy0 + sdy * 0.3;
      const hit = sdf.raycast(shell, [px, py, 0.7], [0, 0, -1]);
      const z = (hit ? hit[2] : 0.13) + 0.015;
      const frame = sdf
        .box([0.0345, 0.024, 0.0105], 0.003)
        .subtract(sdf.box([0.0195, 0.0105, 0.05]))
        .rotateZ(strapDeg * m)
        .at(px, py, z);
      parts.push(frame);
    }
    k.body('brass', sdf.union(...parts), {
      color: BRASS,
      roughness: 0.3,
      metalness: 1,
      detail: 0.0035,
      maxTriangles: 1200,
    });
  },
});
