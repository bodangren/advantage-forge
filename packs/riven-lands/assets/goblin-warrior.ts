import { goblinAsset } from './parts/goblin-kind.js';

/**
 * Riven Lands goblin warrior (Route B: a hand-rigged kind). The pack copy of the Chibi Quest goblin
 * warrior, built from `packs/riven-lands/assets/parts/goblin-kind.ts`. The reference is the
 * turnaround in reference-designs/riven-goblin-warrior-20260925/: a wiry, hunched adult with big
 * ears, a tuft of hair, and a dagger.
 *
 * The rig and the clips match the Chibi Quest goblin warrior: the same 21 bones, the same 7 clips,
 * and the same slots and presets. The joints come from `RIVEN_GOBLIN.joints`, at the Riven scale.
 * The goblin stands about 1.55 m tall. The Chibi Quest source `assets/goblin-warrior.ts` stays
 * unchanged. The adult proportions follow the turnaround: long legs, long arms that reach the
 * knee, a head about one sixth of the height, and a forward lean.
 */
export default goblinAsset({
  name: 'goblin-warrior',
  description: 'Riven Lands goblin warrior with huge leaf ears, a tuft of hair, a scarf, and a dagger.',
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
