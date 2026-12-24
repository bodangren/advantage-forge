import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Sdf } from '../../../src/index.js';

/**
 * Design note — leather belt, ported from the Chibi Quest belt for Riven Lands.
 *
 * Role: waist piece of the Riven avatar and a pickup; display size = 1.25 x worn size.
 * One idea: a broad travel belt with one plain bronze buckle, a hanging strap end, a flapped
 *   pouch on the right hip (-X), and an iron ring on a leather tab on the left hip.
 * Fit: the ring goes round the rope belt of the frozen tunic (worn y 0.946), so the rope does
 *   not show through. The pouch stays above the pouch of the tunic.
 * Frame: the shapes are written in worn character meters, then lifted and scaled by `FIT`.
 */

const FIT = 1.25;
const BAND_Y = 0.946;
const HEIGHT = 0.064;
const XO = 0.143;
const ZO = 0.128;
const THICK = 0.0105;
const LOW = 0.848;
const WAIST_Y = 1.0;

const LEATHER = rgb('#5e432c');
const LIGHT = rgb('#8a6b4a');
const DARK = rgb('#3d2a1c');
const DEEP = rgb('#251910');
const THREAD = rgb('#a8916f');

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const show = (s: Sdf) => s.at(0, -LOW, 0).scale(FIT);
const wornY = (y: number) => y / FIT + LOW;

function onBand(deg: number, lift = 0) {
  const t = (deg * Math.PI) / 180;
  const ex = XO * Math.sin(t);
  const ez = ZO * Math.cos(t);
  const nl = Math.hypot(ex / XO ** 2, ez / ZO ** 2);
  const nx = ex / XO ** 2 / nl;
  const nz = ez / ZO ** 2 / nl;
  return { x: ex + nx * lift, z: ez + nz * lift, angle: (Math.atan2(nx, nz) * 180) / Math.PI };
}

const ellipse = (a: number, b: number) => sdf.cylinder(a, 0.3).scale([1, 1, b / a]);

function hide(x: number, y: number, z: number) {
  const patch = 0.5 + 0.5 * noise.fbm(x * 22 + 2, y * 22, z * 22, 3);
  const grain = 0.5 + 0.5 * noise.fbm(x * 110, y * 160, z * 110, 2);
  return mixRgb(mixRgb(LEATHER, LIGHT, 0.35 * patch), DARK, 0.3 * grain);
}

const grain = (x: number, y: number, z: number) => 0.0006 * noise.fbm(x * 90, y * 120, z * 90, 2);

export default defineAsset({
  name: 'belt',
  description:
    'Broad leather travel belt for Riven Lands with a plain bronze buckle, a hanging strap end, a flapped pouch on the right hip, and an iron ring on the left.',
  detail: 0.005,
  reference: 'docs/item-mockups/belt-mock.jpg',
  texture: { size: 1024 },
  equip: { slot: 'waist', fitScale: FIT, origin: [0, (WAIST_Y - LOW) * FIT, 0] },

  build(k) {
    const band = ellipse(XO, ZO)
      .subtract(ellipse(XO - THICK, ZO - THICK))
      .smoothIntersect(0.004, sdf.box([0.5, HEIGHT, 0.5], 0.004))
      .at(0, BAND_Y, 0);
    k.body('belt', show(band).paintFn((x, y, z) => {
      const h = wornY(y) - (BAND_Y - HEIGHT / 2);
      let c = hide(x, y, z);
      c = mixRgb(c, DEEP, 0.65 * Math.max(clamp01((0.009 - h) / 0.005), clamp01((h - (HEIGHT - 0.009)) / 0.005)));
      const stitched = Math.abs(h - 0.0125) < 0.0017 || Math.abs(h - (HEIGHT - 0.0125)) < 0.0017;
      if (stitched && Math.sin(Math.atan2(x, z) * 36) > -0.6) c = mixRgb(c, THREAD, 0.6);
      return c;
    }), {
      color: '#5e432c',
      roughness: 0.68,
      metalness: 0,
      detail: 0.005,
      paintWeight: 1.5,
      textureDensity: 2,
      maxTriangles: 4600,
      bump: grain,
    });

    const keep = onBand(30);
    const keeper = sdf.box([0.016, HEIGHT + 0.012, 0.014], 0.004).rotateY(keep.angle).at(keep.x, BAND_Y, keep.z);
    const tip = onBand(20, 0.004);
    const tail = sdf
      .extrude(
        profile.polygon([
          [-0.0125, 0.01],
          [0.0125, 0.01],
          [0.0125, -0.066],
          [0, -0.085],
          [-0.0125, -0.066],
        ]),
        0.0055,
        0.0018,
      )
      .rotateZ(6)
      .rotateY(tip.angle)
      .at(tip.x, BAND_Y, tip.z);
    k.body('keeper', show(sdf.union(keeper, tail)).paintFn((x, y, z) => mixRgb(hide(x, y, z), DEEP, 0.45)), {
      color: '#3d2a1c',
      roughness: 0.72,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 550,
      bump: grain,
    });

    const hip = onBand(-60, 0.012);
    const bag = sdf
      .box([0.068, 0.082, 0.031], 0.013)
      .union(sdf.box([0.018, 0.05, 0.008], 0.003).at(0, 0.052, -0.012));
    const flap = sdf.box([0.072, 0.038, 0.037], 0.012).at(0, 0.022, 0.001);
    const tongue = sdf.box([0.016, 0.036, 0.008], 0.003).at(0, -0.002, 0.019);
    const pouch = sdf.union(bag.paint(LEATHER), flap.paint(LIGHT), tongue.paint(DARK)).rotateY(hip.angle).at(hip.x, 0.892, hip.z);
    k.body('pouch', show(pouch).paintFn((x, y, z, base) => mixRgb(mixRgb(base, DARK, 0.3 * (0.5 + 0.5 * noise.fbm(x * 40, y * 40, z * 40, 3))), DEEP, 0.55 * clamp01((0.875 - wornY(y)) / 0.02))), {
      color: '#5e432c',
      roughness: 0.66,
      metalness: 0,
      detail: 0.005,
      maxError: 0.0008,
      paintWeight: 1.5,
      maxTriangles: 900,
      bump: grain,
    });

    const side = onBand(62, 0.002);
    const tab = sdf.box([0.022, HEIGHT + 0.01, 0.009], 0.0035).rotateY(side.angle).at(side.x, BAND_Y - 0.003, side.z);
    k.body('loop', show(tab).paintFn((x, y, z) => mixRgb(hide(x, y, z), DEEP, 0.4)), {
      color: '#3d2a1c',
      roughness: 0.72,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 260,
      bump: grain,
    });

    const frame = sdf
      .box([0.064, 0.072, 0.012], 0.006)
      .subtract(sdf.box([0.038, 0.046, 0.04], 0.006))
      .at(0, BAND_Y, ZO + 0.004);
    const prong = sdf.box([0.042, 0.0085, 0.009], 0.0035).at(0.008, BAND_Y, ZO + 0.009);
    const stud = onBand(62, 0.008);
    const rivet = sdf.sphere(0.0062).at(stud.x, BAND_Y + 0.012, stud.z);
    const hang = onBand(62, 0.01);
    const ring = sdf.torus(0.019, 0.0048).rotateX(90).rotateY(hang.angle).at(hang.x, BAND_Y - 0.047, hang.z);
    const flapStud = sdf.sphere(0.0065).at(0, 0.006, 0.0225).rotateY(hip.angle).at(hip.x, 0.892, hip.z);
    k.body('brass', show(sdf.union(frame, prong, rivet, ring, flapStud)), {
      color: '#96783f',
      roughness: 0.4,
      metalness: 0.9,
      detail: 0.0035,
      maxTriangles: 1400,
      bump: (x, y, z) => 0.0004 * noise.fbm(x * 90, y * 90, z * 90, 2),
    });
  },
});
