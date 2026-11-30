import { defineAsset, mixRgb, rgb, sdf, type Rgb } from '../src/index.js';

/**
 * Design note — low hill line (Chibi Sprouts sky and weather set).
 *
 * Role: the soft green horizon behind a sky shot. No face, no text.
 * Size: about 25 m wide, 1.6 m tall, and 4 m deep, with a flat bottom on y = 0. The set places it
 *   at z = -10 so the domes' lower edge never shows.
 * One idea: six overlapping rounded green mounds, lighter on top and deeper green at the foot.
 * Shape language: soft humps, no rock face and no soil band.
 * Palette: #5c9b4a at the foot, #8ec96b on the crowns.
 * Materials: matte, faint lift from emissive so the hill line stays green in a night shot.
 * Rig/animation: none.
 */

const FOOT = rgb('#5c9b4a');
const CROWN = rgb('#8ec96b');

/** [x, y, z, rx, ry, rz] */
const MOUNDS: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [-10.5, 0.35, 0.0, 3.6, 0.9, 2.0],
  [-6.5, 0.50, 0.2, 3.4, 1.1, 2.1],
  [-2.5, 0.42, -0.1, 3.2, 0.95, 2.0],
  [1.5, 0.55, 0.1, 3.5, 1.15, 2.1],
  [5.5, 0.40, -0.2, 3.3, 0.9, 2.0],
  [9.5, 0.45, 0.1, 3.6, 1.0, 2.1],
];

export default defineAsset({
  name: 'storytime-hill-line',
  description: 'A soft green ridge of six rounded mounds, flat on the ground, for a Sprouts sky shot.',
  detail: 0.05,
  texture: false,

  build(k) {
    const mounds = MOUNDS.map(([x, y, z, rx, ry, rz]) => sdf.ellipsoid([rx, ry, rz]).at(x, y, z));
    const ridge = sdf.smoothUnion(0.35, ...mounds).intersect(sdf.halfSpace([0, -1, 0], 0));
    const paint = (_x: number, y: number, _z: number): Rgb => mixRgb(FOOT, CROWN, Math.min(1, Math.max(0, y / 1.5)));
    k.body('hill-line', ridge.paintFn(paint), {
      color: '#7fbb63',
      emissive: '#7fbb63',
      emissiveIntensity: 0.25,
      roughness: 1,
      metalness: 0,
      detail: 0.05,
      maxTriangles: 12000,
    });
  },
});
