import { rivenHumanoid } from './parts/humanoid-kind.js';

/**
 * Avatar base — the Riven Lands player avatar, 1.6 m tall without hair, faces +Z.
 * Built on the Riven humanoid kind: the 1.6 m, 5-head adult proportions of
 * `packs/riven-lands/fit.md`, the shared skeleton, and the shared clips. Design reference:
 * `reference-designs/riven-base-mockups-20261216/c-sheet-try1.png` (design C try 1).
 *
 * Bodies: skin, hair, undershirt, pants, shoes.
 * Color slots: skin, hair, eyes, cloth (the tunic). The option names and their order equal the
 * chibi base. The four default option names stay the chibi names (fair, brown, brown, sky in that
 * order); the cloth default named `sky` now carries the muted sage of design C (#7a826c, near the
 * #7a8467 example). Every option stays in the muted earth family and has an HSL saturation at or
 * below the chibi option of the same name.
 * Presets: sunny, forest, night, and frost, with the chibi picks. The starter sets resolve on the
 * Riven option names.
 * Value plan: muted earth palette (warm tan skin, dark brown hair, sage tunic, brown belt, dark
 * low-saturation trousers, dark brown shoes).
 */
export default rivenHumanoid({
  name: 'avatar-base',
  description: 'The Riven Lands player avatar: the 1.6 m adult base in a muted sage tunic, belt, dark trousers, and dark brown shoes, ready for equipment.',
  reference: 'reference-designs/riven-base-mockups-20261216/c-sheet-try1.png',
  variants: {
    skin: { fair: '#c99a78', light: '#bfa083', tan: '#a9866a', brown: '#7d5c46', deep: '#5a4032' },
    hair: { brown: '#3d2f26', black: '#211b18', blond: '#9c8760', auburn: '#7a4a38', silver: '#a6a4ad', teal: '#3f6461' },
    eyes: { brown: '#5a4030', blue: '#465f78', green: '#4f6445', hazel: '#6f5c3c', violet: '#5c5068' },
    cloth: { sky: '#7a826c', linen: '#b3a68a', moss: '#5e6b48', rose: '#8f6a6e', slate: '#596066' },
  },
  presets: {
    sunny: { skin: 'fair', hair: 'blond', eyes: 'blue', cloth: 'rose' },
    forest: { skin: 'tan', hair: 'auburn', eyes: 'green', cloth: 'moss' },
    night: { skin: 'deep', hair: 'black', eyes: 'brown', cloth: 'slate' },
    frost: { skin: 'light', hair: 'silver', eyes: 'violet', cloth: 'linen' },
  },
  pants: '#3a3f43',
  shoes: '#544a3e',
});
