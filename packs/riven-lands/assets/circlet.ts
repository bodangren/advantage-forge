import { defineAsset, mixRgb, noise, rgb, sdf, Sdf } from '../../../src/index.js';

/**
 * Design note — circlet, ported from the Chibi Quest circlet for Riven Lands.
 *
 * Role: head wear of the Riven avatar; `head` socket at fit scale 1, over the full hair.
 * One idea: an aged bronze-gold band of two twined rods with beaten olive-style leaves swept back
 *   from a pointed front setting, holding one deep teal stone.
 * Fit: the band follows the built hair and forehead of the frozen body
 *   (`packs/riven-lands/fit.md`, Frozen body), high on the brow (y 1.53) and lower at the back
 *   (y 1.50), above the eyes and over the ears.
 * Frame: the lowest point stands on y = 0; the head socket point sits at `HC`.
 */

const GOLD = rgb('#b08c42');
const GOLD_DARK = rgb('#6b5126');
const GOLD_HI = rgb('#dcc27c');

/** The band path per heading (0 = front, 180 = back): worn height and distance from the head axis. */
const PATH: readonly (readonly [number, number, number])[] = [
  [0, 1.532, 0.1065],
  [20, 1.531, 0.1055],
  [40, 1.529, 0.1045],
  [60, 1.525, 0.1005],
  [80, 1.519, 0.098],
  [100, 1.513, 0.1005],
  [120, 1.508, 0.107],
  [140, 1.504, 0.114],
  [160, 1.501, 0.121],
  [180, 1.5, 0.1235],
];

const BOTTOM = 1.49;
const HC = 1.44 - BOTTOM;
const P = (wornY: number) => wornY - BOTTOM;

/** The band point at a heading in degrees, lifted out by `out` meters and up by `up` meters. */
const onBand = (deg: number, out = 0, up = 0): [number, number, number] => {
  const d = Math.abs(((((deg + 180) % 360) + 360) % 360) - 180);
  const i = Math.min(PATH.length - 2, Math.max(0, PATH.findIndex((row) => row[0] > d) - 1));
  const at = d >= 180 ? PATH.length - 2 : i;
  const [a, b] = [PATH[at]!, PATH[at + 1]!];
  const t = (d - a[0]) / (b[0] - a[0]);
  const y = a[1] + (b[1] - a[1]) * t;
  const r = a[2] + (b[2] - a[2]) * t + out;
  const rad = (deg * Math.PI) / 180;
  return [Math.sin(rad) * r, P(y) + up, Math.cos(rad) * r];
};

export default defineAsset({
  name: 'circlet',
  description:
    'Aged bronze-gold circlet for Riven Lands: a twined band, beaten leaves swept back from a pointed front setting, and a deep teal stone.',
  detail: 0.003,
  reference: 'docs/item-mockups/circlet-mock.jpg',
  texture: { size: 512 },
  equip: { slot: 'head', origin: [0, HC, 0], fullHair: true },

  build(k) {
    const rod = (up: number, radius: number): Sdf =>
      sdf.chain(
        Array.from({ length: 73 }, (_, i) => [...onBand(i * 5, 0, up), radius] as const),
        0.001,
      );
    const band = sdf.smoothUnion(0.004, rod(0.0042, 0.0036), rod(-0.0042, 0.0036));

    // Leaves: pointed blades with a midrib, two pairs to a side, the second pair smaller.
    const leaf = (deg: number, up: number, lean: number, size: number) => {
      const blade = sdf
        .smoothUnion(
          0.004,
          sdf.cone([-0.016, 0, 0], [0, 0, 0], 0.0022, 0.0068),
          sdf.cone([0, 0, 0], [0.018, 0, 0], 0.0068, 0.0014),
        )
        .scale([1, 1.1, 0.55])
        .subtract(sdf.capsule([-0.012, 0, 0.0047], [0.012, 0, 0.0047], 0.0016))
        .scale(size);
      return blade.rotateZ(lean).rotateY(deg).at(...onBand(deg, 0.0042, up));
    };
    // A positive lean lifts the +x end; on the left side (+x) the leaf tip sweeps back and up.
    const leaves = [
      [23, 0.0078, 21, 1.08],
      [27, -0.0072, -19, 0.98],
      [47, 0.0072, 18, 0.9],
      [51, -0.0066, -16, 0.8],
    ].flatMap(([deg, up, lean, size]) => [leaf(deg!, up!, lean!, size!), leaf(-deg!, up!, -lean!, size!)]);

    const front = onBand(0, 0.003, 0.002);
    const bezel = sdf.smoothUnion(
      0.006,
      sdf.ellipsoid([0.0175, 0.0195, 0.0068]).at(...front),
      sdf.cone([front[0], front[1] + 0.012, front[2]], [0, front[1] + 0.031, front[2] - 0.004], 0.0085, 0.0018),
      sdf.cone([front[0], front[1] - 0.012, front[2]], [0, front[1] - 0.024, front[2] - 0.001], 0.0065, 0.0018),
    );
    const seat = sdf.ellipsoid([0.0112, 0.0135, 0.008]).at(front[0], front[1], front[2] + 0.0065);
    const metal = sdf
      .smoothUnion(0.0025, band, ...leaves)
      .smoothUnion(0.004, bezel)
      .subtract(seat)
      .paintFn((x, y, z) => {
        const n = noise.fbm(x * 70, y * 70, z * 70, 3);
        let c = mixRgb(GOLD, GOLD_DARK, Math.min(1, Math.max(0, 0.25 + 1.3 * n)));
        c = mixRgb(c, GOLD_HI, Math.min(1, Math.max(0, -1.6 * n - 0.1)));
        // Dark in the groove between the two rods.
        const rad = (Math.atan2(x, z) * 180) / Math.PI;
        if (Math.abs(y - onBand(rad)[1]) < 0.0012) c = mixRgb(c, GOLD_DARK, 0.75);
        return c;
      })
      .paintWhere(sdf.union(...leaves).round(0.0004), GOLD_HI, 0.002);
    k.body('gold', metal, {
      color: '#b08c42',
      roughness: 0.38,
      metalness: 0.9,
      detail: 0.0026,
      textureDensity: 2,
      paintWeight: 1.5,
      maxTriangles: 5000,
      bump: (x, y, z) => 0.00025 * noise.fbm(x * 260, y * 260, z * 260, 2),
    });

    const stone = sdf.ellipsoid([0.0118, 0.0142, 0.0072]).at(front[0], front[1], front[2] + 0.0042);
    k.body('gem', stone, {
      color: '#1f6b73',
      roughness: 0.14,
      metalness: 0.15,
      detail: 0.002,
      maxTriangles: 320,
    });
  },
});
