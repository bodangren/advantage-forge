import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — classroom sun patch (Chibi Sprouts).
 *
 * Role: one warm daylight decal on the classroom floor. It casts no shadow.
 * Size: 1.3 m wide, 2.8 m long, and 8 mm thick. It stands on y = 0 and faces +Z.
 * One idea: a single soft warm rectangle from the left windows.
 * Shape language: long rectangle with rounded ends.
 * Palette: warm cream #ffe3a3 at low opacity.
 * Materials: unlit translucent paint.
 * Detail: one flat body with a lightly mottled center.
 * Rig/animation: none.
 */
const SUN = rgb('#ffe3a3');

export default defineAsset({
  name: 'storytime-sun-patch',
  description: 'A translucent warm sun patch for the classroom floor.',
  detail: 0.02,
  texture: false,
  build(k) {
    const patch = sdf.box([1.3, 0.008, 2.8], 0.003).at(0, 0.004, 0);
    k.body('sun-patch', patch, {
      color: SUN,
      emissive: SUN,
      emissiveIntensity: 0.2,
      roughness: 1,
      opacity: 0.38,
      detail: 0.003,
      maxTriangles: 120,
    });
  },
});
