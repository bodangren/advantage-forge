import { rivenHumanoid } from './parts/humanoid-kind.js';

/**
 * Avatar base — the Riven Lands player avatar, 1.6 m tall without hair, faces +Z.
 * Built on the Riven humanoid kind: the 1.6 m, 5-head adult proportions of
 * `packs/riven-lands/fit.md`, the shared skeleton, and the shared clips. Design reference:
 * `reference-designs/riven-base-mockups-20261216/c-sheet-try1.png` (design C try 1).
 *
 * Bodies: skin, hair, undershirt, pants, shoes.
 * Color slots: skin, hair, eyes, cloth (the tunic). The default option names stay the chibi names
 * (the slot pin holds fair, brown, brown, sky in that order); the cloth default named `sky` now
 * carries the muted sage of design C (#7a826c, near the #7a8467 example).
 * Value plan: muted earth palette (warm tan skin, dark brown hair, sage tunic, brown belt, dark
 * low-saturation trousers, dark brown shoes).
 */
export default rivenHumanoid({
  name: 'avatar-base',
  description: 'The Riven Lands player avatar: the 1.6 m adult base in a muted sage tunic, belt, dark trousers, and dark brown shoes, ready for equipment.',
  reference: 'reference-designs/riven-base-mockups-20261216/c-sheet-try1.png',
  variants: {
    skin: { fair: '#c99a78' },
    hair: { brown: '#3d2f26' },
    eyes: { brown: '#5a4030' },
    cloth: { sky: '#7a826c' },
  },
  pants: '#3a3f43',
  shoes: '#544a3e',
});
