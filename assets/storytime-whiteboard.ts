import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — classroom whiteboard (Chibi Sprouts).
 * Role: a blank teaching board for the back wall. It carries no writing.
 * Size: 1.8 m wide, 0.9 m tall, 0.12 m deep. It stands on y = 0 and faces +Z.
 * One idea: one broad white field inside a pale wood frame.
 * Shape language: rounded rectangle with a quiet central field.
 * Palette: frame #d8b98a, white #fffdf6, tray #f1e7d2.
 * Materials: painted wood and matte board.
 * Detail: frame, lower marker tray, and two blunt markers.
 * Rig/animation: none.
 */
const FRAME = rgb('#d8b98a');
const WHITE = rgb('#fffdf6');
const TRAY = rgb('#f1e7d2');
const BLUE = rgb('#3f6fa8');
const RED = rgb('#d94b43');

export default defineAsset({
  name: 'storytime-whiteboard',
  description: 'A blank 1.8 m classroom whiteboard with a pale wood frame and marker tray.',
  detail: 0.01,
  texture: false,
  build(k) {
    const outer = sdf.box([1.8, 0.9, 0.1], 0.025).at(0, 0.45, 0);
    const inner = sdf.box([1.64, 0.74, 0.2], 0.015).at(0, 0.45, 0.01);
    k.body('frame', outer.subtract(inner), { color: FRAME, roughness: 0.78, detail: 0.014, maxTriangles: 700 });
    k.body('board', sdf.box([1.64, 0.74, 0.035], 0.012).at(0, 0.45, 0.035), {
      color: WHITE,
      emissive: WHITE,
      emissiveIntensity: 0.22,
      roughness: 0.92,
      detail: 0.016,
      maxTriangles: 300,
    });
    k.body('tray', sdf.box([1.5, 0.055, 0.18], 0.012).at(0, 0.035, 0.11), {
      color: TRAY,
      roughness: 0.8,
      detail: 0.01,
      maxTriangles: 220,
    });
    k.body('markers', sdf.union(
      sdf.box([0.16, 0.025, 0.025], 0.006).at(-0.42, 0.075, 0.16),
      sdf.box([0.14, 0.025, 0.025], 0.006).at(-0.15, 0.075, 0.16),
    ), { color: BLUE, roughness: 0.6, detail: 0.006, maxTriangles: 180 });
    k.body('marker-red', sdf.box([0.14, 0.025, 0.025], 0.006).at(0.12, 0.075, 0.16), {
      color: RED,
      roughness: 0.6,
      detail: 0.006,
      maxTriangles: 100,
    });
  },
});
