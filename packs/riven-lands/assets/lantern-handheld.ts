import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — handheld lantern, ported from the Chibi Quest lantern-handheld for Riven Lands.
 *
 * Role: off-hand item of the Riven avatar and a pickup. Display 0.36 m, worn 0.26 m (the hand
 *   fit 1/0.72 of `packs/riven-lands/fit.md`).
 * One idea: a tall square iron lantern with a steep slate-like roof; the warm candle behind the
 *   horn panes is the only bright spot.
 * Frame: `body`, so the lantern hangs level from the fist. The origin is the top of the ring.
 *   The offset seats the ring in the built fingers of the sculpted hand.
 */

const IRON = rgb('#404449');
const IRON_DARK = rgb('#292c30');
const IRON_LIGHT = rgb('#85888a');
const WAX = '#d9ceb4';

const GLASS_LO = 0.046;
const GLASS_HI = 0.228;
const POST = 0.052;

export default defineAsset({
  name: 'lantern-handheld',
  description:
    'Tall square iron hand lantern for Riven Lands with horn panes, a candle flame, a steep pointed roof, and a ring handle.',
  detail: 0.005,
  reference: 'docs/item-mockups/lantern-handheld-mock.jpg',
  texture: { size: 1024 },
  equip: { slot: 'offhand', fitScale: 1 / 0.72, frame: 'body', origin: [0, 0.354, 0], offset: [0.024, -0.012, 0.006] },

  build(k) {
    const slab = (w: number, h: number, y: number) => sdf.box([w, h, w], 0.006).at(0, y, 0);
    const base = sdf.union(slab(0.142, 0.022, 0.011), slab(0.12, 0.026, 0.035));
    const sill = slab(0.128, 0.016, GLASS_HI + 0.006);
    const posts = sdf.union(
      ...[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => sdf.box([0.015, GLASS_HI - GLASS_LO + 0.012, 0.015], 0.004).at(sx * POST, (GLASS_LO + GLASS_HI) / 2, sz * POST)),
      ),
    );
    const mid = sdf.box([0.119, 0.008, 0.119], 0.003).subtract(sdf.box([0.1, 0.05, 0.1])).at(0, 0.093, 0);
    const pyramid = sdf
      .extrude(
        profile.polygon([
          [-0.08, 0.238],
          [0.08, 0.238],
          [0.012, 0.3],
          [-0.012, 0.3],
        ]),
        0.2,
      );
    const roof = pyramid.intersect(pyramid.rotateY(90));
    const knop = sdf.smoothUnion(0.004, sdf.sphere(0.012).at(0, 0.304, 0), sdf.cylinder(0.006, 0.016, 0.002).at(0, 0.314, 0));
    const handle = sdf.torus(0.024, 0.0062).rotateX(90).at(0, 0.338, 0);
    const paint = (x: number, y: number, z: number) => {
      const rust = 0.5 + 0.5 * noise.fbm(x * 40, y * 40, z * 40, 3);
      const c = mixRgb(IRON, IRON_DARK, 0.65 * rust);
      return mixRgb(c, IRON_LIGHT, 0.4 * Math.min(1, Math.max(0, (y - 0.25) / 0.08)));
    };
    k.body('iron-frame', sdf.union(base, sill, posts, mid, roof, knop, handle).paintFn(paint), {
      color: '#404449',
      roughness: 0.55,
      metalness: 0.75,
      detail: 0.0045,
      maxTriangles: 2500,
      bump: (x, y, z) => 0.0006 * noise.fbm(x * 60, y * 60, z * 60, 2),
    });

    const panes = sdf
      .box([0.098, GLASS_HI - GLASS_LO, 0.098], 0.006)
      .subtract(sdf.box([0.088, GLASS_HI - GLASS_LO + 0.05, 0.088], 0.004))
      .at(0, (GLASS_LO + GLASS_HI) / 2, 0);
    k.body('glass', panes, {
      color: '#d6bd86',
      roughness: 0.25,
      metalness: 0,
      opacity: 0.26,
      detail: 0.0045,
      maxTriangles: 900,
    });

    const candle = sdf.smoothUnion(
      0.006,
      sdf.cylinder(0.028, 0.012, 0.004).at(0, 0.053, 0),
      sdf.cylinder(0.018, 0.058, 0.005).at(0, 0.086, 0),
    );
    k.body('candle', candle.paint(WAX), { color: WAX, roughness: 0.65, metalness: 0, detail: 0.004, maxTriangles: 400 });

    const flame = sdf.smoothUnion(
      0.006,
      sdf.sphere(0.017).at(0, 0.134, 0),
      sdf.cone([0, 0.13, 0], [0, 0.19, 0], 0.015, 0.002),
    );
    k.body('flame', flame, {
      color: '#4a1a05',
      roughness: 0.3,
      metalness: 0,
      emissive: '#ffa24a',
      emissiveIntensity: 1.5,
      detail: 0.0035,
      maxTriangles: 400,
    });

    const knob = sdf.capsule([0, 0.034, 0.058], [0, 0.034, 0.07], 0.009);
    k.body('knob', knob, { color: '#96783f', roughness: 0.4, metalness: 0.9, detail: 0.004, maxTriangles: 220 });
  },
});
