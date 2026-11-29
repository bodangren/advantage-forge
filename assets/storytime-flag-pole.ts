import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — classroom Thai national flag on a pole (Chibi Sprouts).
 *
 * Role: one school flag for the Thai primary classroom. No portrait, no emblem and no text.
 * Size: 0.5 m wide, 1.8 m tall, 0.16 m deep. It stands on y = 0 and faces +Z.
 * One idea: a slim pole with the five horizontal stripes of the Thai national flag.
 * Shape language: upright cylinder with a clean rectangular cloth field.
 * Palette: pole #d8b98a, base #c99551, red #ce1f35, white #fffdf6, blue #2d4c9b.
 * Materials: painted wood and matte cloth.
 * Detail: round base, pole, finial, and five stripe bands in the national order.
 * Rig/animation: none.
 *
 * The Thai flag uses five bands with relative heights 1:1:2:1:1 (red, white, blue, white, red)
 * and a width-to-height ratio of 3:2. Daniel must check the stripe order and proportion
 * before the asset enters a customer-facing render.
 */
const POLE = rgb('#d8b98a');
const BASE = rgb('#c99551');
const RED = rgb('#ce1f35');
const WHITE = rgb('#fffdf6');
const BLUE = rgb('#2d4c9b');

// Flag field: 0.48 m wide by 0.32 m high; band unit 0.32 / 6.
const FW = 0.48;
const FH = 0.32;
const UNIT = FH / 6;
const FLAG_Y = 1.5;
const FLAG_X = FW / 2 + 0.025;
const BANDS = [
  { color: RED, y: FLAG_Y + FH / 2 - UNIT / 2, h: UNIT },
  { color: WHITE, y: FLAG_Y + FH / 2 - UNIT * 1.5, h: UNIT },
  { color: BLUE, y: FLAG_Y, h: UNIT * 2 },
  { color: WHITE, y: FLAG_Y - FH / 2 + UNIT * 1.5, h: UNIT },
  { color: RED, y: FLAG_Y - FH / 2 + UNIT / 2, h: UNIT },
];

export default defineAsset({
  name: 'storytime-flag-pole',
  description: 'A 1.8 m classroom pole carrying the five stripes of the Thai national flag.',
  detail: 0.008,
  texture: false,
  build(k) {
    k.body('base', sdf.cylinder(0.16, 0.06, 0.018).at(0, 0.03, 0), {
      color: BASE,
      roughness: 0.85,
      detail: 0.01,
      maxTriangles: 180,
    });
    k.body('pole', sdf.cylinder(0.022, 1.72, 0.006).at(0, 0.92, 0), {
      color: POLE,
      roughness: 0.65,
      detail: 0.006,
      maxTriangles: 160,
    });
    k.body('finial', sdf.sphere(0.045).at(0, 1.8, 0), {
      color: BASE,
      roughness: 0.55,
      metalness: 0.2,
      detail: 0.006,
      maxTriangles: 120,
    });
    for (const [i, band] of BANDS.entries()) {
      k.body(`flag-band-${i}`, sdf.box([FW, band.h, 0.018], 0.004).at(FLAG_X, band.y, 0), {
        color: band.color,
        roughness: 0.95,
        detail: 0.006,
        maxTriangles: 180,
      });
    }
  },
});
