import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — louvre classroom window wall (Chibi Sprouts).
 * Role: a 2 m wall module with a child-height louvre window.
 * Size: 2.0 m wide, 3.0 m tall, 0.22 m deep. It stands on y = 0 and faces +Z.
 * One idea: a broad sky-blue window behind eight clean white louvre slats.
 * Shape language: square wall, bright rectangular opening, repeated soft slats.
 * Palette: cream #f7f3e8, blue #cfe3e4, sky #9ed8ee, white #fffdf6.
 * Materials: matte plaster, painted frame, softly glowing sky glass.
 * Detail: frame, sill, eight slats, and a pale wall field.
 * Rig/animation: none.
 */
const CREAM = rgb('#f7f3e8');
const BLUE = rgb('#cfe3e4');
const SKY = rgb('#9ed8ee');
const WHITE = rgb('#fffdf6');
const CY = 1.22;
const OPEN_W = 1.08;
const OPEN_H = 1.34;

export default defineAsset({
  name: 'storytime-louvre-window',
  description: 'A pastel 2 m classroom wall module with a sky-blue louvre window.',
  detail: 0.014,
  texture: false,
  build(k) {
    const hole = sdf.box([OPEN_W + 0.04, OPEN_H + 0.04, 0.5], 0.015).at(0, CY, 0);
    const wall = sdf.box([2, 3, 0.12], 0.025).at(0, 1.5, 0).subtract(hole);
    k.body('wall', wall.paintFn((_x, y) => (y < 1.05 ? BLUE : CREAM)), {
      color: CREAM,
      roughness: 0.95,
      detail: 0.02,
      maxTriangles: 700,
    });

    const side = sdf.box([0.09, OPEN_H + 0.18, 0.18], 0.014).at(OPEN_W / 2 + 0.045, CY, 0.025);
    const top = sdf.box([OPEN_W + 0.18, 0.09, 0.18], 0.014).at(0, CY + OPEN_H / 2 + 0.045, 0.025);
    const sill = sdf.box([OPEN_W + 0.3, 0.1, 0.3], 0.018).at(0, CY - OPEN_H / 2 - 0.05, 0.075);
    k.body('frame', sdf.union(side, side.mirror('x', 0), top, sill), {
      color: WHITE,
      roughness: 0.78,
      detail: 0.012,
      maxTriangles: 650,
    });

    k.body('sky', sdf.box([OPEN_W, OPEN_H, 0.035], 0.008).at(0, CY, -0.03), {
      color: SKY,
      emissive: SKY,
      emissiveIntensity: 0.14,
      roughness: 0.35,
      detail: 0.02,
      maxTriangles: 80,
    });

    const slats = Array.from({ length: 8 }, (_, i) =>
      sdf.box([OPEN_W - 0.04, 0.045, 0.12], 0.008)
        .rotateX(24)
        .at(0, CY - OPEN_H / 2 + 0.11 + i * 0.16, 0.075),
    );
    k.body('louvres', sdf.union(...slats), {
      color: WHITE,
      roughness: 0.8,
      detail: 0.01,
      maxTriangles: 900,
    });
  },
});
