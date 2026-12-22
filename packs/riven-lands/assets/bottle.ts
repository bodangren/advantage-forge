import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands bottle, from mockups/game-set/bottle.jpg.
 *
 * Role: shelf and table dressing in the Riven tavern; must read at 128 px.
 * Size: 0.22 m tall, 0.07 m max diameter at the belly, stands on y = 0, faces +Z
 * (the Chibi Quest footprint, pivot, and scale are unchanged).
 * One idea: a hand-blown oxblood wine bottle with the source cork proud at the
 * top, a dark wax capsule below it, and a torn, stained parchment label.
 * Parts keep the Chibi Quest places: glass foot on y = 0, cork dome at y = 0.222,
 *   label band y = 0.034-0.09, round ink stamp centered at (0, 0.062, front).
 * Shape language: round dominant (uneven revolved belly, wax lobes, torn paper),
 *   minor straight lines (flat foot, crisp label rims, chipped wax edge).
 * Palette: oxblood glass #4e2b30 (dominant), dark wax #33302e, cork #7a5a3a,
 *   parchment #b5a98a, earth stains #6b5540, iron-ink stamp #3a2a20.
 * Value plan: dark foot and neck, a broad window reflection on the left belly,
 *   the pale label as the focal point, the cork the light note at the top.
 * Materials: glass (roughness 0.2, opacity 0.9), wax (roughness 0.52), cork
 *   (roughness 0.85), paper (0.86).
 * Detail: primary revolved glass body; secondary wax capsule and lobes, cork,
 *   torn label; tertiary broad glass blotches, wax bloom, paper foxing, the
 *   round ink stamp.
 * Rig/animation: none (static prop).
 */

const GLASS = rgb('#4e2b30');
const GLASS_DEEP = rgb('#2b1a1e');
const GLASS_COOL = rgb('#3a2a30');
const GLASS_LIGHT = rgb('#8a5458');
const DUST = rgb('#6b5540');

const PAPER_LIGHT = rgb('#c9bda0');
const PAPER_STAIN = rgb('#8a7a4a');
const PAPER_EDGE = rgb('#6b5540');
const INK = rgb('#3a2a20');

const WAX = rgb('#33302e');
const WAX_LIGHT = rgb('#5a4f48');
const WAX_DEEP = rgb('#1a1615');
const WAX_WINE = rgb('#4a2a2c');

const LABEL_Y0 = 0.034;
const LABEL_Y1 = 0.09;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const angDiff = (a: number, b: number) => {
  const d = Math.abs(a - b) % (Math.PI * 2);
  return Math.min(d, Math.PI * 2 - d);
};
const around = (deg: number, r: number, y: number): [number, number, number] => {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * r, y, Math.cos(a) * r];
};

// Glass silhouette: [radius, height]. The foot is flattened on y = 0 below.
const BODY: [number, number][] = [
  [0, 0],
  [0.0305, 0],
  [0.033, 0.0012],
  [0.034, 0.005],
  [0.0344, 0.014],
  [0.0338, 0.03],
  [0.0344, 0.055],
  [0.0345, 0.09],
  [0.0345, 0.125],
  [0.0343, 0.133],
  [0.0328, 0.142],
  [0.0288, 0.151],
  [0.0232, 0.159],
  [0.0178, 0.165],
  [0.0138, 0.17],
  [0.012, 0.174],
  [0.0118, 0.181],
  [0.0118, 0.187],
  [0.0128, 0.1915],
  [0.0114, 0.1955],
  [0.006, 0.197],
  [0, 0.1975],
];

const bodyR = (y: number) => {
  for (let i = 1; i < BODY.length; i++) {
    const [r1, y1] = BODY[i]!;
    const [r0, y0] = BODY[i - 1]!;
    if (y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return BODY[BODY.length - 1]![0];
};

const glassPaint = (x: number, y: number, z: number) => {
  const a = Math.atan2(z, x);
  let c = GLASS;
  c = mixRgb(c, GLASS_COOL, 0.3 + 0.3 * noise.fbm(x * 30, y * 12, z * 30, 3));
  // Broad cellar blotches that read at 128 px: two mottle bands, one very wide.
  const blotch = noise.fbm(x * 13 + 7, y * 9 + 2, z * 13, 3);
  c = mixRgb(c, GLASS_DEEP, 0.45 * smooth(0.0, 0.5, blotch));
  c = mixRgb(c, GLASS_LIGHT, 0.24 * smooth(0.1, 0.55, noise.fbm(x * 21 - 4, y * 15, z * 21 + 9, 2)));
  // A broad wash stain ring under the shoulder, like an old cellar waterline.
  c = mixRgb(c, GLASS_DEEP, 0.3 * Math.exp(-((y - 0.128) * (y - 0.128)) / 0.0006));
  c = mixRgb(c, GLASS_DEEP, 0.6 * (1 - smooth(0, 0.05, y)));
  c = mixRgb(c, GLASS_DEEP, 0.5 * smooth(0.135, 0.195, y));
  // Window reflection high on the belly, and a thin rim light on the right.
  const d = angDiff(a, 2.4);
  const streak = Math.exp(-(d * d) / 0.1) * smooth(0.03, 0.09, y) * (1 - smooth(0.15, 0.19, y));
  c = mixRgb(c, GLASS_LIGHT, 0.55 * streak);
  const d2 = angDiff(a, 0.3);
  c = mixRgb(c, GLASS_LIGHT, 0.2 * Math.exp(-(d2 * d2) / 0.025) * (1 - smooth(0.12, 0.19, y)));
  // Cellar dust settled at the foot and in the shoulder hollow.
  const dust = noise.fbm(x * 22, y * 44, z * 22, 3);
  c = mixRgb(c, DUST, 0.35 * smooth(0.12, 0.6, dust) * (1 - smooth(0.008, 0.05, y)));
  c = mixRgb(c, DUST, 0.16 * smooth(0.2, 0.6, dust) * smooth(0.1, 0.14, y));
  // Small scuffs.
  c = mixRgb(c, GLASS_LIGHT, 0.18 * smooth(0.45, 0.75, noise.fbm(x * 70, y * 90, z * 70, 2)));
  return c;
};

const labelPaint = (x: number, y: number, z: number, base: ReturnType<typeof rgb>) => {
  let c = mixRgb(base, PAPER_LIGHT, 0.5 + 0.5 * noise.fbm(x * 18, y * 18, z * 18, 2));
  // Broad stains and foxing spots that read at 128 px.
  const stain = noise.fbm(x * 30 + 3, y * 22, z * 30, 3);
  c = mixRgb(c, PAPER_STAIN, 0.62 * smooth(0.0, 0.45, stain));
  c = mixRgb(c, PAPER_EDGE, 0.6 * smooth(-0.15, 0.3, noise.fbm(x * 9, y * 26, z * 9, 2)));
  c = mixRgb(c, PAPER_STAIN, 0.55 * smooth(0.55, 0.78, noise.fbm(x * 42 + 11, y * 36, z * 42, 2)));
  const edge = Math.min(y - LABEL_Y0, LABEL_Y1 - y);
  c = mixRgb(c, PAPER_EDGE, 0.8 * (1 - smooth(0.001, 0.011, edge)));
  // Grime settled along the bottom rim of the paper.
  c = mixRgb(c, PAPER_EDGE, 0.4 * (1 - smooth(0.0, 0.016, y - LABEL_Y0)));
  return c;
};

const waxPaint = (x: number, y: number, z: number) => {
  const n = noise.fbm(x * 42, y * 30, z * 42, 3);
  let c = mixRgb(WAX, WAX_LIGHT, 0.3 * smooth(-0.3, 0.55, n));
  c = mixRgb(c, WAX_WINE, 0.22);
  c = mixRgb(c, WAX_DEEP, 0.6 * smooth(0.05, 0.55, -n));
  // Broad wax bloom and a dusty top so the cap does not read as flat plastic.
  c = mixRgb(c, WAX_LIGHT, 0.4 * smooth(0.1, 0.5, noise.fbm(x * 11 + 3, y * 7, z * 11, 2)) * smooth(0.19, 0.207, y));
  c = mixRgb(c, WAX_DEEP, 0.35 * smooth(0.1, 0.5, noise.fbm(x * 6 - 5, y * 5, z * 6, 2)));
  return c;
};

export default defineAsset({
  name: 'bottle',
  description:
    'Riven Lands wine bottle: uneven oxblood glass, proud cork, dark wax capsule with lobes, torn stained parchment label with a round ink stamp.',
  detail: 0.0045,
  reference: 'packs/riven-lands/mockups/game-set/bottle.jpg',
  texture: { size: 1024 },

  build(k) {
    // ------------------------------------------------------------ glass body
    const glassProfile = profile.polygon(BODY, { smooth: true, samples: 20 });
    const bodyShape = sdf
      .revolve(glassProfile)
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .displace(0.0005, (x, y, z) => noise.fbm(x * 26, y * 9, z * 26, 2), 2);
    k.body('glass', bodyShape.paintFn(glassPaint), {
      color: '#4e2b30',
      roughness: 0.2,
      metalness: 0,
      opacity: 0.9,
      detail: 0.005,
      textureDensity: 1.2,
      paintWeight: 2,
      maxTriangles: 950,
      bump: (x, y, z) => 0.00022 * noise.fbm(x * 60, y * 22, z * 60, 2),
    });

    // ------------------------------------------------------------- wax cap
    // A crisp-edged skirt over the lip, a straight neck that stops below the
    // cork dome, and wide wax lobes hanging past the skirt edge. Every lobe is
    // embedded into the glass neck, and no raised detail is thinner than the
    // mesh cell size.
    const skirt = sdf.cylinder(0.0134, 0.02, 0.0018).at(0, 0.192, 0);
    const underRing = sdf.cylinder(0.013, 0.01, 0.0015).at(0, 0.181, 0);
    const neck = sdf.cylinder(0.01, 0.018, 0.0015).at(0, 0.2, 0);

    const LOBES = [
      { deg: 0, y: 0.178, w: 0.0066, h: 0.0075 },
      { deg: 45, y: 0.179, w: 0.0058, h: 0.006 },
      { deg: 90, y: 0.1775, w: 0.0068, h: 0.0085 },
      { deg: 135, y: 0.1785, w: 0.006, h: 0.0068 },
      { deg: 180, y: 0.177, w: 0.007, h: 0.0088 },
      { deg: 225, y: 0.179, w: 0.0058, h: 0.0062 },
      { deg: 270, y: 0.1778, w: 0.0066, h: 0.008 },
      { deg: 315, y: 0.1788, w: 0.006, h: 0.0066 },
    ];
    const lobes: ReturnType<typeof sdf.ellipsoid>[] = [];
    for (const l of LOBES) {
      lobes.push(sdf.ellipsoid([l.w, l.h, 0.004]).rotateY(l.deg).at(...around(l.deg, 0.0124, l.y)));
    }

    // Crisp chips cut out of the wax skirt's bottom rim.
    const waxChips = [
      sdf.box([0.006, 0.005, 0.007]).rotateY(60).at(...around(60, 0.013, 0.177)),
      sdf.box([0.005, 0.0042, 0.007]).rotateY(205).at(...around(205, 0.013, 0.1775)),
      sdf.box([0.0044, 0.0038, 0.007]).rotateY(288).at(...around(288, 0.013, 0.178)),
    ];

    const wax = sdf
      .smoothUnion(0.0025, skirt, underRing, neck, ...lobes)
      .subtract(...waxChips)
      .paintFn(waxPaint);
    k.body('wax', wax, {
      color: '#33302e',
      roughness: 0.52,
      metalness: 0,
      detail: 0.0032,
      textureDensity: 1.4,
      paintWeight: 1,
      maxTriangles: 480,
      bump: (x, y, z) => 0.0006 * noise.fbm(x * 50, y * 40, z * 50, 2),
    });

    // --------------------------------------------------------------- label
    // Paper wrap on the lower belly, 4 mm embedded. The profile stays sharp so
    // the rims are crisp like the mockup, and small box chips are cut out of
    // the top and bottom edges so the paper reads as torn, not as a soft band.
    const outer = (y: number) => bodyR(y) + 0.002;
    const inner = (y: number) => bodyR(y) - 0.004;
    const ys = [LABEL_Y0, 0.0478, 0.0615, 0.0752, LABEL_Y1];
    const labelPts: [number, number][] = [
      ...ys.map((y): [number, number] => [outer(y), y]),
      ...ys
        .slice()
        .reverse()
        .map((y): [number, number] => [inner(y), y]),
    ];
    const band = sdf.revolve(profile.polygon(labelPts));
    const chip = (deg: number, y: number, w: number, h: number, cut: number) =>
      sdf.box([w, h, 0.01]).rotateY(deg).at(...around(deg, outer(y) + 0.0005, y + h / 2 - cut));
    const bites = [
      chip(24, LABEL_Y1, 0.007, 0.007, 0.0035),
      chip(96, LABEL_Y1, 0.005, 0.006, 0.0028),
      chip(152, LABEL_Y1, 0.008, 0.008, 0.004),
      chip(219, LABEL_Y1, 0.0055, 0.006, 0.003),
      chip(296, LABEL_Y1, 0.0075, 0.007, 0.0036),
      chip(344, LABEL_Y1, 0.0045, 0.005, 0.0024),
      chip(64, LABEL_Y0, 0.0065, 0.007, 0.0034),
      chip(138, LABEL_Y0, 0.005, 0.006, 0.0026),
      chip(205, LABEL_Y0, 0.0075, 0.0075, 0.0038),
      chip(272, LABEL_Y0, 0.005, 0.0055, 0.0026),
      chip(330, LABEL_Y0, 0.006, 0.0065, 0.003),
    ];
    const label = band.subtract(...bites).paintFn(labelPaint);
    k.body('label', label, {
      color: '#b5a98a',
      roughness: 0.86,
      metalness: 0,
      detail: 0.0034,
      textureDensity: 2,
      paintWeight: 2,
      maxTriangles: 850,
      bump: (x, y, z) => 0.0003 * noise.fbm(x * 80, y * 80, z * 80, 2),
    });

    // ------------------------------------------------------------- stamp
    // The source's round ink stamp: a shallow relief centered on the label
    // front at (0, 0.062), same place as Chibi Quest, embedded in paper and
    // glass. Small edge radius, mottled ink.
    const stamp = sdf
      .ellipsoid([0.0135, 0.011, 0.0042])
      .at(0, 0.062, 0.0346)
      .paintFn((x, y, z) =>
        mixRgb(rgb(INK), rgb('#241a12'), 0.4 + 0.4 * noise.fbm(x * 60, y * 60, z * 60, 2)),
      );
    k.body('stamp', stamp, {
      color: '#3a2a20',
      roughness: 0.88,
      metalness: 0,
      detail: 0.002,
      textureDensity: 2,
      paintWeight: 1,
      maxTriangles: 120,
    });

    // -------------------------------------------------------------- cork
    // The source's cork, unchanged in place: shaft pressed into the neck and
    // the dome proud above the wax capsule at y = 0.222. Muted Riven timber
    // tones with a grain bump.
    const cork = sdf
      .smoothUnion(
        0.004,
        sdf.cylinder(0.0092, 0.036, 0.0025).at(0, 0.195, 0),
        sdf.sphere(0.0088).at(0, 0.213, 0),
      )
      .paintFn((x, y, z) => {
        let c = mixRgb(rgb('#7a5a3a'), rgb('#4e3826'), 0.5 + 0.5 * noise.fbm(x * 40, y * 10, z * 40, 2));
        c = mixRgb(c, rgb('#4e3826'), 0.4 * Math.max(0, (y - 0.213) / 0.012));
        return c;
      });
    k.body('cork', cork, {
      color: '#7a5a3a',
      roughness: 0.85,
      metalness: 0,
      detail: 0.003,
      textureDensity: 1.5,
      paintWeight: 1,
      maxTriangles: 160,
      bump: (x, y, z) => 0.0012 * noise.fbm(x * 46, y * 12, z * 46, 2),
    });
  },
});
