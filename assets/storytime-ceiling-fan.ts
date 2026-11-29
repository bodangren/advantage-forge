import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — classroom ceiling fan (Chibi Sprouts).
 * Role: a simple ceiling fixture. The generator lifts it to the ceiling.
 * Size: 0.9 m across, 0.34 m tall, 0.18 m deep. It stands on y = 0 and faces +Z.
 * One idea: four broad rounded blades around a low motor dome.
 * Shape language: radial soft rectangles with one round center.
 * Palette: white #fffdf6, motor #e7e3d8, collar #d8b98a.
 * Materials: painted metal and matte plastic.
 * Detail: ceiling collar, drop rod, motor dome, and four blades.
 * Rig/animation: none.
 */
const WHITE = rgb('#fffdf6');
const MOTOR = rgb('#e7e3d8');
const COLLAR = rgb('#d8b98a');

export default defineAsset({
  name: 'storytime-ceiling-fan',
  description: 'A four-blade classroom ceiling fan with a low motor dome.',
  detail: 0.01,
  texture: false,
  build(k) {
    k.body('collar', sdf.cylinder(0.07, 0.05, 0.01).at(0, 0.317, 0), {
      color: COLLAR,
      roughness: 0.7,
      detail: 0.008,
      maxTriangles: 140,
    });
    k.body('rod', sdf.cylinder(0.018, 0.22, 0.006).at(0, 0.192, 0), {
      color: MOTOR,
      roughness: 0.55,
      metalness: 0.25,
      detail: 0.006,
      maxTriangles: 100,
    });
    k.body('motor', sdf.sphere(0.11).scale([1, 0.55, 1]).at(0, 0.062, 0), {
      color: MOTOR,
      roughness: 0.55,
      detail: 0.008,
      maxTriangles: 300,
    });
    const blade = sdf.box([0.36, 0.025, 0.12], 0.01).at(0.25, 0.012, 0);
    k.body('blades', sdf.union(blade, blade.rotateY(90), blade.rotateY(180), blade.rotateY(270)), {
      color: WHITE,
      roughness: 0.72,
      detail: 0.01,
      maxTriangles: 600,
    });
  },
});
