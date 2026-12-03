import { defineAsset, profile, sdf } from '../src/index.js';

/**
 * Design note — stars (Chibi Sprouts weather set).
 *
 * Role: a small star field for the night sky shot. No face, no text.
 * Size: about 0.9 m wide and 0.7 m tall, with the lowest point on y = 0. The shot places
 *   several copies high in the sky and scales them up.
 * One idea: five soft five-point stars at uneven heights, like a child's drawing of a night sky.
 * Shape language: rounded five-point stars, no sharp spikes.
 * Palette: warm white #fff1c4, with a paler centre #fffaf0.
 * Materials: matte and gently glowing so the stars read on the deep indigo dome.
 * Rig/animation: none.
 */

const STAR = '#fff1c4';
const STAR_LIGHT = '#fffaf0';

function starProfile(): ReturnType<typeof profile.polygon> {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.085 : 0.036;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return profile.polygon(pts, { smooth: true });
}

/** [x, y, z, scale, lighter] */
const STARS: ReadonlyArray<readonly [number, number, number, number, boolean]> = [
  [-0.34, 0.10, 0, 1.0, false],
  [-0.12, 0.34, 0.04, 0.85, true],
  [0.06, 0.12, -0.03, 1.1, false],
  [0.27, 0.40, 0.02, 0.75, false],
  [0.38, 0.14, 0.05, 0.9, true],
];

export default defineAsset({
  name: 'storytime-stars',
  description: 'Five soft five-point stars at uneven heights for a Sprouts night sky.',
  detail: 0.005,
  texture: false,

  build(k) {
    const base = starProfile();
    const stars = STARS.map(([x, y, z, scale]) => sdf.extrude(base, 0.028, 0.006).scale(scale).at(x, y, z));
    const lit = STARS.map(([x, y, z, scale, lighter]) =>
      sdf.sphere(0.022 * scale).at(x, y + 0.02 * scale, z + 0.025).paint(lighter ? STAR_LIGHT : STAR),
    );
    k.body('stars', sdf.union(...stars, ...lit), {
      color: STAR,
      emissive: '#fff3d0',
      emissiveIntensity: 0.55,
      roughness: 0.85,
      metalness: 0,
      detail: 0.005,
      maxTriangles: 5000,
    });
  },
});
