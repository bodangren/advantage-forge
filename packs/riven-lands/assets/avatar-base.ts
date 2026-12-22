import { folds, RIVEN, rivenHumanoid, STANCE_OUT, TOE_OUT } from './parts/humanoid-kind.js';
import { rgb, sdf, Sdf } from '../../../src/index.js';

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
 * The default skin `fair` carries the warm brown of design C (#8c583c), by the art review of round 1.
 * Value plan: muted earth palette (warm brown skin, dark brown hair, sage tunic, brown belt, dark
 * low-saturation trousers, dark brown shoes).
 */
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export default rivenHumanoid({
  name: 'avatar-base',
  description: 'The Riven Lands player avatar: the 1.6 m adult base in a muted sage tunic, belt, dark trousers, and dark brown shoes, ready for equipment.',
  reference: 'reference-designs/riven-base-mockups-20261216/c-sheet-try1.png',
  variants: {
    skin: { fair: '#8c583c', light: '#bfa083', tan: '#a9866a', brown: '#7d5c46', deep: '#5a4032' },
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
  body: 'sculpted',
  pants: false,
  shoes: false,
  extra(k) {
    // Loose trousers, bloused into the boot tops, creased at the knees and the hips.
    const [kx, ky, kz] = RIVEN.knee;
    const thigh = sdf.chain([[0.072, 0.765, -0.002, 0.048], [0.08, 0.69, -0.001, 0.056], [0.095, 0.61, 0, 0.063],
      [0.112, 0.52, 0.004, 0.058], [kx, ky, kz + 0.002, 0.052]], 0.012).bone('leg.L');
    const calf = sdf.chain([[kx, ky, kz + 0.002, 0.052], [0.138, 0.375, -0.002, 0.066],
      [0.145, 0.318, 0, 0.047]], 0.014).bone('shin.L');
    const leg = sdf.smoothUnion(0.018, thigh, calf).mirror('x', 0);
    const hips = sdf.ellipsoid([0.11, 0.07, 0.084]).at(0, RIVEN.pants.hipsY + 0.01, -0.002).bone('hips');
    // The x of the leg axis at height y.
    const axis = (y: number) => 0.072 + (kx - 0.072) * clamp01((0.765 - y) / (0.765 - ky)) + 0.012 * clamp01((ky - y) / 0.1);
    const trousers = sdf.smoothUnion(0.014, hips, leg).displace(0.0085, (x, y, z) => {
      const side = Math.abs(x) - axis(y);
      const a = Math.atan2(side, z);
      // The cloth bunches over the boot tops and breaks at the knee and the hip in slanted creases.
      const blouse = Math.exp(-(((y - 0.36) / 0.035) ** 2)) * Math.sin(8 * a + 75 * y);
      const drape = clamp01((0.66 - y) / 0.08) * clamp01((y - 0.49) / 0.05) * Math.sin(3 * a + 22 * y + 1.4 * Math.sin(3 * a));
      // Creases in the leg frame: x is the distance from the leg axis, outward positive.
      const front = z > 0
        ? folds([[-0.05, 0.5, 0.045, 0.455, 1], [-0.045, 0.455, 0.05, 0.43, -0.9], [-0.02, 0.425, 0.055, 0.45, 0.8],
          [-0.06, 0.7, 0.02, 0.62, 0.9], [-0.05, 0.66, 0.035, 0.555, -0.8], [0.055, 0.66, 0.005, 0.56, 0.6]], side, y)
        : folds([[-0.05, 0.47, 0.05, 0.445, 1], [-0.04, 0.43, 0.045, 0.42, -0.8], [-0.05, 0.7, 0.04, 0.66, 0.8]], side, y);
      return 0.75 * front + 0.6 * blouse + 0.3 * drape;
    });
    k.body('pants', trousers, { color: '#343a3a', roughness: 0.9 });

    // Wrapped boot shafts with a turned cuff, on open sandals: a thin sole, a leather heel cup, and
    // two broad straps over the bare foot. The foot is built at x 0 and turned out with the toes.
    const sole = sdf.smoothUnion(0.018,
      sdf.cylinder(0.037, 0.018, 0.005).at(0, 0.009, -0.012),
      sdf.cylinder(0.046, 0.018, 0.005).at(0.003, 0.009, 0.092),
      sdf.box([0.066, 0.018, 0.1], 0.005).at(0.001, 0.009, 0.04),
    ).paint('#33261c');
    // A shell round the bare foot (the foot of the skin body), cut to a heel cup and two straps.
    const round = sdf.smoothUnion(0.014,
      sdf.ellipsoid([0.0345, 0.036, 0.041]).at(0, 0.047, -0.01),
      sdf.ellipsoid([0.0405, 0.0275, 0.066]).at(0.002, 0.038, 0.044));
    const slab = (z: number, width: number, tilt: number) => sdf.box([0.2, 0.2, width], 0.003).rotateX(tilt).at(0, 0.1, z);
    const heelCup = round.intersect(sdf.box([0.2, 0.2, 0.066], 0.008).at(0, 0.1, -0.026)).paint('#5f432c');
    const straps = round.round(0.0016).intersect(sdf.union(slab(0.04, 0.024, -12), slab(0.083, 0.022, 0))).paint('#7d5a39');
    const foot = sdf.union(sole, heelCup, straps)
      .intersect(sdf.halfSpace([0, -1, 0], 0))
      .rotateY(TOE_OUT).bone('foot.L');
    const shaft = sdf.chain([[0, 0.07, -0.004, 0.0385], [0, 0.13, -0.004, 0.041], [0, 0.23, -0.004, 0.05], [0, 0.31, 0, 0.052]], 0.01)
      .displace(0.0032, (x, y, z) => {
        const a = Math.atan2(x, z);
        return Math.sin(150 * y + a) * 0.6 + Math.sin(150 * y - 2 * a) * 0.4;
      })
      .paintFn((x, y, z, base) => {
        const a = Math.atan2(x, z);
        return Math.abs(Math.sin(75 * y + a * 0.5 + 0.6)) < 0.2 || Math.abs(Math.sin(62 * y - a + 0.2)) < 0.14 ? rgb('#3d2b1c') : base;
      });
    const cuff = sdf.cylinder(0.059, 0.046, 0.016).rotateZ(5).at(0, 0.314, 0).paint('#7f6342');
    const tieBand = sdf.cylinder(0.0445, 0.016, 0.006).rotateZ(-7).at(0, 0.105, -0.004).paint('#8a6a45');
    // The shaft follows the shin, which runs in from the wide ankle to the knee.
    const lean = (x: number, y: number) => x + 0.024 * clamp01((y - 0.08) / 0.23);
    const ankleX = RIVEN.ankle[0] + STANCE_OUT;
    const straight = sdf.union(shaft, cuff, tieBand);
    const boot = new Sdf(
      (x, y, z) => straight.dist(lean(x, y), y, z) * 0.95,
      { min: [straight.bounds.min[0] - 0.03, straight.bounds.min[1], straight.bounds.min[2]], max: straight.bounds.max },
      (x, y, z, f) => straight.color(lean(x, y), y, z, f),
    ).bone('shin.L');
    k.body('shoes', sdf.union(foot, boot).at(ankleX, 0, 0).mirror('x', 0), { color: '#4a3524', roughness: 0.75 });
  },
});
