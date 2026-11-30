import { defineAsset, sdf } from '../src/index.js';

/**
 * Design note — the night moon (Chibi Sprouts weather set).
 *
 * Role: the named object in a night sky shot. No face, no text.
 * Size: about 0.5 m across and 0.55 m tall, standing with the lowest rim on y = 0. The shot
 *   scales it up so the crescent fills a third of the frame height.
 * One idea: a soft cream crescent cut out of a round disc, with two faint craters.
 * Shape language: round disc, one clean bite, no rays and no face.
 * Palette: cream #f7efc8, faint crater shade #e2d5a6.
 * Materials: matte with a gentle glow so the moon reads on the deep indigo dome.
 * Rig/animation: none.
 */

const CY = 0.28;

export default defineAsset({
  name: 'storytime-moon',
  description: 'A soft cream crescent moon with two faint craters, upright and facing +Z.',
  detail: 0.006,
  texture: false,

  build(k) {
    const disc = sdf.cylinder(0.25, 0.1, 0.02).round(0.02).rotateX(90);
    const bite = sdf.sphere(0.225).at(0.105, 0.075, 0);
    const crescent = disc.subtract(bite).rotateZ(-12).at(0, CY, 0);

    // Craters are paint, not bumps: the stencils cross the front face of the disc.
    const craterA = sdf.sphere(0.032).at(-0.085, 0.075, 0.05).rotateZ(-12).at(0, CY, 0);
    const craterB = sdf.sphere(0.021).at(-0.04, -0.075, 0.05).rotateZ(-12).at(0, CY, 0);
    const painted = crescent.paintWhere(craterA, '#e2d5a6', 0.006).paintWhere(craterB, '#e2d5a6', 0.006);

    k.body('moon', painted, {
      color: '#f7efc8',
      emissive: '#fff3c4',
      emissiveIntensity: 0.35,
      roughness: 0.9,
      metalness: 0,
      detail: 0.006,
      maxTriangles: 4000,
    });
  },
});
