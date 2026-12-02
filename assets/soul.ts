import { defineAsset, motion, sdf } from '../src/index.js';

/**
 * Design note: Soul (fx-geometry/magic/soul), the freed twin soul of Paladin's Twin Soul.
 * Role: a small glowing wisp that floats beside the paladin; it must read at 24 px as a bright dot with a tail.
 * Size: 0.2 m core, about 0.3 m tall, standing on y = 0 (the tail tip), centered on the Y axis, faces +Z.
 * One idea: a round, bright core with one soft tail below it.
 * Palette: white-cyan #d8f6ff core, cyan #7fd8ff halo and tail. Materials: emissive, roughness 0.4, metalness 0.
 * Rig/clips: root and tail bones; one looping 1.6 s `float` clip (a slow bob and a tail sway).
 */

const C = [0, 0.2, 0] as const;

export default defineAsset({
  name: 'soul',
  description: 'A glowing cyan wisp: a bright round core with one soft tail.',
  detail: 0.006,
  texture: { size: 256 },

  build(k) {
    k.skeleton({
      root: { at: C },
      tail: { parent: 'root', at: [0, 0.16, 0], tail: [0, 0.01, 0], split: 0.05 },
    });
    k.body('core', sdf.sphere(0.1).at(...C), {
      color: '#d8f6ff',
      roughness: 0.4,
      metalness: 0,
      emissive: '#bff0ff',
      emissiveIntensity: 1,
      bone: 'root',
    });
    k.body('halo', sdf.sphere(0.145).at(...C), {
      color: '#7fd8ff',
      roughness: 0.4,
      metalness: 0,
      opacity: 0.28,
      emissive: '#7fd8ff',
      emissiveIntensity: 0.8,
      bone: 'root',
    });
    k.body(
      'tail-mesh',
      sdf.chain(
        [
          [0, 0.15, 0, 0.07],
          [0, 0.09, 0, 0.045],
          [0, 0.04, 0, 0.022],
          [0, 0.01, 0, 0.008],
        ],
        0.03,
      ),
      {
        color: '#7fd8ff',
        roughness: 0.4,
        metalness: 0,
        emissive: '#7fd8ff',
        emissiveIntensity: 0.7,
        bone: 'tail',
      },
    );
    k.animation('float', {
      duration: 1.6,
      ground: false,
      pose: (_t, p) => ({
        root: { move: [0, 0.02 * motion.wave(p, 1, 0), 0] },
        tail: { rotate: [10 * motion.wave(p, 1, 0.25), 0, 6 * motion.wave(p, 1, 0)] },
      }),
    });
  },
});
