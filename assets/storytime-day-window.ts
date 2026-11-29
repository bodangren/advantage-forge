import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — daytime classroom window wall (Chibi Sprouts).
 *
 * Role: a 2 m wall module for the temporary classroom shell. It reads at 128 px.
 * Size: 2.0 m wide, 1.5 m tall, 0.12 m deep. It stands on y = 0 and faces +Z.
 * One idea: a pale wall with one broad sky-blue pane and a clean white frame.
 * Shape language: square wall mass with soft bevels and one bright focal pane.
 * Palette: plaster #f4f1e8, trim #fffdf6, sky #9ed8ee, sill #e7ddc7.
 * Materials: matte plaster, painted wood, softly glowing sky glass.
 * Detail: broad pane, cross bar, deep sill, and one pale wall field.
 * Rig/animation: none.
 */
const PLASTER = rgb('#f4f1e8');
const TRIM = rgb('#fffdf6');
const SKY = rgb('#9ed8ee');
const SILL = rgb('#e7ddc7');
const W = 2;
const H = 1.5;
const CY = 0.95;
const OPEN = 0.62;

export default defineAsset({
  name: 'storytime-day-window',
  description: 'A pale 2 m classroom wall module with a broad sky-blue window, white frame, and deep sill.',
  detail: 0.014,
  texture: { size: 512 },
  build(k) {
    const hole = sdf.box([OPEN + 0.04, OPEN + 0.04, 0.4], 0.012).at(0, CY, 0);
    const wall = sdf.box([W, H, 0.12], 0.02).at(0, H / 2, 0).subtract(hole);
    k.body('plaster', wall, { color: PLASTER, roughness: 0.95, detail: 0.018, maxTriangles: 900 });

    const side = sdf.box([0.075, OPEN + 0.16, 0.16], 0.012).at(OPEN / 2 + 0.0375, CY, 0.015);
    const head = sdf.box([OPEN + 0.15, 0.075, 0.16], 0.012).at(0, CY + OPEN / 2 + 0.0375, 0.015);
    const sill = sdf.box([OPEN + 0.26, 0.09, 0.25], 0.015).at(0, CY - OPEN / 2 - 0.045, 0.055);
    const vertical = sdf.box([0.045, OPEN, 0.05], 0.006).at(0, CY, 0.055);
    const horizontal = sdf.box([OPEN, 0.045, 0.05], 0.006).at(0, CY, 0.055);
    k.body('frame', sdf.union(side, side.mirror('x', 0), head, sill, vertical, horizontal), {
      color: TRIM,
      roughness: 0.78,
      detail: 0.01,
      maxTriangles: 1200,
    });

    k.body('sky', sdf.box([OPEN - 0.02, OPEN - 0.02, 0.035], 0.006).at(0, CY, -0.025), {
      color: SKY,
      emissive: SKY,
      emissiveIntensity: 0.16,
      roughness: 0.32,
      metalness: 0,
      detail: 0.02,
      maxTriangles: 80,
    });
  },
});
