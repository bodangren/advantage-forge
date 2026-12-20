import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';
import { RIVEN } from './parts/humanoid-kind.js';

/**
 * Design note — leather cuirass, ported from the Chibi Quest leather-armor (equipment/armor/
 * leather-armor) as the Riven fit proof.
 *
 * Role: chest armor for the Riven Lands avatar; worn in the `chest` socket at the Riven fit scale
 *   1.25 (`packs/riven-lands/sockets.ts`), and shown as a shop display piece at the same scale.
 * Fit rule (docs/equipment-fit.md, Rules that the reworks found): the worn piece is built around
 *   the Riven body that it covers. The display shape is the Riven torso revolve
 *   (`RIVEN.torso.profile`, the `Torso revolve` table of `packs/riven-lands/fit.md`) scaled by
 *   1.25 and grown 0.006 m, with a neck opening cut for the Riven neck and jaw. Worn, the scale
 *   about the hem origin returns the shell to the torso profile plus 0.0048 m, so the shell hugs
 *   the skin torso (which sits 0.008 m inside the profile) with a clear gap.
 * One idea, kept from the Chibi Quest piece: a smooth brown leather vest with a scoop neck, a
 *   rounded chest flap where two shoulder straps meet in a V, a flared peplum with a shallow
 *   front point, rimmed pauldron tubes over the upper arms, and a belt with brass studs and
 *   buckles. The armor stand of the Chibi Quest display is left out (no displayOnly body).
 * Shape language: round dominant (rolled rims, rounded flap), square secondary (belt, plates).
 * Palette (60/30/10): leather #a0613a, dark edge #6e3f22, strap #8a5230, cream stitch #e6cfa3,
 *   brass #d9a93a (accent).
 * Materials: leather (rough 0.65), strap leather (0.65), brass (0.3, metal 1).
 */

const LEATHER = rgb('#a0613a');
const EDGE = rgb('#6e3f22');
const STRAPC = rgb('#8a5230');
const STITCH = rgb('#e6cfa3');
const BRASS = rgb('#d9a93a');

// ------------------------------------------------------------------ fit-scale frame

/** The Riven chest fit scale (the first worn scale of the `chest` socket). */
const S = 1.25;
/** Worn hem y: the last row of the Riven torso revolve (fit.md, `Torso revolve`). */
const HEM_W = RIVEN.torso.profile[RIVEN.torso.profile.length - 1]![1];
/** Display hem y: the equip origin sits on the chest socket point (worn hem 0.715). */
const HEM = HEM_W * S;
/** The Riven torso revolve at the fit scale: the display shape the piece is built around. */
const PROFILE = RIVEN.torso.profile.map(([r, y]): [number, number] => [r * S, HEM + (y - HEM_W) * S]);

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

export default defineAsset({
  name: 'leather-armor',
  description:
    'Brown leather cuirass for the Riven Lands avatar: a vest over the torso revolve, a pointed chest flap, crossed straps, a studded belt, and pauldron tubes, at the Riven chest fit scale 1.25.',
  detail: 0.005,
  texture: { size: 1024 },
  equip: { slot: 'chest', fitScale: S, origin: [0, HEM, 0], hides: ['undershirt'] },

  build(k) {
    // ------------------------------------------------------------------ vest shell (leather)
    const torsoD = sdf.revolve(profile.polygon(PROFILE, { smooth: true, samples: 8 })).scale([1, 1, 0.78]);
    // Neck opening: a worn opening of radius 0.075 m about the Riven neck axis (z -0.01), so the
    // neck, the carved jaw, and the chin stay outside the shell.
    const neckCut = sdf.cylinder(0.075 * S, 0.7).at(0, HEM + (1.2 - HEM_W) * S + 0.35, -0.01 * S);
    const shell = torsoD.round(0.006).smoothSubtract(0.004, neckCut);

    // Peplum: a flared ring below the hem; the front half is cut by a shallow V so it ends in a point.
    const ring = (lo: number) =>
      sdf
        .revolve(
          profile.polygon([
            [0.1575, 0.025],
            [0.1875, 0.025],
            [0.2075, lo],
            [0.1875, lo],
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
    const peplum = sdf.union(ring(-0.0625), ring(-0.1125).intersect(vCut)).round(0.004);

    // Pauldrons: tubes built around the Riven upper arm (shoulder 0.165, 1.26, 0 to the elbow),
    // grown 0.016 m worn, so the arm skin stays 0.004 m inside the tube wall. The bottom is cut
    // flat (the rounded cone end would dip into the arm skin).
    const PAUL_BOT = HEM + (1.156 - HEM_W) * S;
    const pauldron = (m: 1 | -1): sdf.Shape => {
      const top: [number, number, number] = [0.20625 * m, HEM + (1.3 - HEM_W) * S, 0];
      const bot: [number, number, number] = [0.21625 * m, PAUL_BOT, 0.005 * S];
      return sdf
        .cone(top, bot, 0.066, 0.0585)
        .subtract(sdf.cone(top, bot, 0.05, 0.044))
        .intersect(sdf.halfSpace([0, -1, 0], -PAUL_BOT));
    };
    const padsBoth = sdf.union(pauldron(1), pauldron(-1));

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
      return c;
    };
    k.body('leather', sdf.union(shell, peplum, padsBoth).paintFn(leatherPaint), {
      color: LEATHER,
      roughness: 0.65,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 6000,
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
