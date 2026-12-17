import { rivenHumanoid } from './parts/humanoid-kind.js';

/**
 * Avatar base — the Riven Lands player avatar, 1.6 m tall without hair, faces +Z.
 * Built on the Riven humanoid kind: the 1.6 m, 5-head adult proportions of
 * `packs/riven-lands/fit.md`, the shared skeleton, and the shared clips. Design reference:
 * `reference-designs/riven-base-mockups-20261216/c-sheet-try1.png` (design C try 1).
 *
 * Bodies: skin, hair, undershirt, pants, shoes.
 * Color slots: skin, hair, eyes, cloth (the tunic). The default options keep the chibi names.
 * Value plan: muted earth palette; dark hair frames the face, the tunic holds the body, the dark
 * trousers and brown shoes ground it.
 */
export default rivenHumanoid({
  name: 'avatar-base',
  description: 'The Riven Lands player avatar: the 1.6 m adult base in a muted tunic, belt, trousers, and shoes, ready for equipment.',
  reference: 'reference-designs/riven-base-mockups-20261216/c-sheet-try1.png',
  variants: {
    skin: { fair: '#d9b79b' },
    hair: { brown: '#40332b' },
    eyes: { brown: '#5a4030' },
    cloth: { sky: '#6a7f8c' },
  },
  pants: '#3f4448',
  shoes: '#5f4b36',
});
