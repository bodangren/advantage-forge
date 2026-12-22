import { goblinAsset } from './parts/goblin-kind.js';

/**
 * Riven Lands goblin warrior (Route B: a hand-rigged kind). The pack copy of the Chibi Quest goblin
 * warrior, built from `packs/riven-lands/assets/parts/goblin-kind.ts`. The reference is the
 * turnaround in reference-designs/riven-goblin-warrior-20260925/: a wiry, hunched adult with big
 * ears, a tuft of hair, and a dagger.
 *
 * The rig and the clips match the Chibi Quest goblin warrior: the same 21 bones, the same 7 clips,
 * and the same slots and presets. The joints come from `RIVEN_GOBLIN.joints`.
 * The goblin stands about 1.55 m to the ear tips. The Chibi Quest source `assets/goblin-warrior.ts`
 * stays unchanged. The adult crouch follows the turnaround: a hunched back, a low forward head, bent
 * knees, wide feet, and long arms. The left shoulder keeps the guard of the Chibi Quest source.
 */
export default goblinAsset({
  name: 'goblin-warrior',
  description: 'Riven Lands goblin warrior: a hunched, wiry adult with long ears, a hooked nose, a dark cowl, and a dagger.',
  reference: 'reference-designs/riven-goblin-warrior-20260925/riven-goblin-warrior-turnaround.png',
  // Color slots for individual goblins (the first option is the default look).
  variants: {
    eyes: { amber: '#5e2812', yellow: '#8f7010', red: '#7a0e0a' },
    skin: { olive: '#7f8752', moss: '#6b7c34', grey: '#8a9676' },
    clothing: { brown: '#4a3b2e', slate: '#3b4046', crimson: '#5a2624' },
    scarf: { ember: '#3e3a34', purple: '#4a3350', teal: '#2f4f4c' },
  },
  presets: {
    bog: { eyes: 'yellow', skin: 'moss', clothing: 'brown', scarf: 'teal' },
    cave: { eyes: 'red', skin: 'grey', clothing: 'slate', scarf: 'purple' },
    raider: { eyes: 'yellow', skin: 'olive', clothing: 'crimson', scarf: 'teal' },
  },
});
