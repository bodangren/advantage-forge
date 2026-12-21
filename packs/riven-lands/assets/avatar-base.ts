import { RIVEN, rivenHumanoid } from './parts/humanoid-kind.js';
import { sdf } from '../../../src/index.js';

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
  pants: false,
  shoes: false,
  extra(k) {
    const thigh = sdf.chain([[0.085, 0.78, 0, 0.035], [0.085, 0.668, 0, 0.035],
      [0.089, 0.581, 0, 0.081], [0.088, 0.43, 0.01, 0.068]], 0.008).bone('leg.L');
    const calf = sdf.chain([[0.088, 0.43, 0.01, 0.061], [0.094, 0.365, -0.009, 0.068],
      [0.09, 0.311, 0, 0.052], [0.09, 0.285, 0, 0.064]], 0.012).bone('shin.L');
    const leg = sdf.smoothUnion(0.015, thigh, calf)
      .displace(0.004, (x, y, z) => Math.sin(90 * y + 2 * Math.sin(34 * x + 27 * z + 46 * y)) * Math.exp(-40 * (y - 0.4) ** 2));
    const hips = sdf.ellipsoid(RIVEN.pants.hipsSize).at(0, RIVEN.pants.hipsY, 0).bone('hips');
    k.body('pants', sdf.smoothUnion(0.019, hips, leg.mirror('x')), { color: '#414440', roughness: 0.85 });

    const sole = sdf.box([0.119, 0.025, 0.217], 0.012).at(0, 0.013, 0.053).paint('#30251f');
    const vamp = sdf.box([0.111, 0.067, 0.206], 0.03).at(0, 0.051, 0.053);
    const instep = sdf.ellipsoid([0.054, 0.054, 0.077]).at(0, 0.077, 0.025);
    const foot = sdf.union(sole, sdf.smoothUnion(0.012, vamp, instep)).rotateY(12).bone('foot.L');
    const wrap = (y: number, r: number, angle: number) =>
      sdf.cylinder(r, 0.032, 0.008).rotateZ(angle).at(0, y, 0);
    const boot = sdf.union(sdf.cone([0, 0.074, 0], [0, 0.265, 0], 0.043, 0.056),
      wrap(0.111, 0.05, 8), wrap(0.146, 0.053, -15), wrap(0.182, 0.056, 12),
      wrap(0.215, 0.059, -9), wrap(0.254, 0.068, 5).paint('#916d49')).bone('shin.L');
    k.body('shoes', sdf.union(foot, boot).at(RIVEN.ankle[0], 0, 0).mirror('x'), { color: '#624633', roughness: 0.7 });
  },
});
