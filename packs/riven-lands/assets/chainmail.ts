import { defineAsset, mixRgb, noise, rgb, sdf } from '../../../src/index.js';
import { BELT_Y, chestShell, HEM, hemY, S, ss } from './parts/chest-shell.js';

/**
 * Design note — ring-mail shirt, the Riven Lands port of equipment/armor/chainmail.
 * Role: chest armor on the 1.6 m avatar, read at 128 px and 51 px.
 * One idea: a cool grey mail shirt to the upper thigh, framed by dark leather at the neck, the
 *   sleeve ends, the waist, and the hem.
 * Fit: the shared Riven chest shell (`parts/chest-shell.ts`), rigid on the chest bone.
 * Palette: iron #666c73, shade #474c52, light #9aa0a6, leather #5a3e2b.
 * Focal point: the leather belt with its dull iron buckle.
 */
const IRON = rgb('#666c73');
const DARK = rgb('#474c52');
const HI = rgb('#9aa0a6');
const LEATHER = rgb('#5a3e2b');
const LEATHER_DARK = rgb('#3c291c');
const PITCH = 0.018; // ring pitch, display meters

/** A staggered ring lattice for the normal map: raised wires round a low hole. */
function mail(u: number, v: number) {
  const row = Math.floor(v / PITCH);
  const s = u / PITCH + (row % 2 ? 0.5 : 0);
  const d = Math.hypot(s - Math.floor(s) - 0.5, v / PITCH - row - 0.5);
  return ss(0.12, 0.3, d) * (1 - ss(0.42, 0.6, d));
}

export default defineAsset({
  name: 'chainmail',
  description: 'Grey ring-mail shirt with short sleeves, a leather collar, cuffs, belt, and hem band.',
  detail: 0.005,
  texture: { size: 1024 },
  equip: { slot: 'chest', fitScale: S, origin: [0, HEM, 0], hides: ['undershirt'] },

  build(k) {
    const c = chestShell();
    const shirt = sdf.union(c.vest, c.sleeves);
    const paint = (x: number, y: number, z: number, base: typeof IRON) => {
      let col = mixRgb(base, DARK, 0.3 * (0.5 + 0.5 * noise.fbm(x * 7, y * 7, z * 7, 2)));
      col = mixRgb(col, HI, 0.25 * (0.5 + 0.5 * noise.fbm(x * 18 + 9, y * 18, z * 18, 2)));
      col = mixRgb(col, DARK, 0.2 * ss(-0.02, -0.11, z));
      col = mixRgb(col, HI, 0.2 * ss(1.4, 1.55, y));
      return col;
    };
    k.body('mail', shirt.paintFn(paint), {
      color: IRON,
      roughness: 0.62,
      metalness: 0.55,
      detail: 0.005,
      textureDensity: 2,
      maxTriangles: 4500,
      bump: (x, y, z) => 0.0014 * mail(Math.atan2(x, z) * Math.hypot(x, z), y),
    });

    // Leather trim: collar, cuffs, belt, hem band.
    const collar = c.collar(0.012, 1.288, 0.075).subtract(c.trunkRoom);
    const belt = c.band(BELT_Y, 0.062, 0.006).subtract(c.room);
    const trim = sdf.union(collar, c.cuffs(0.0065), belt, c.hemBand(0.028)).paintFn((x, y, z, base) => {
      let col = mixRgb(base, LEATHER_DARK, 0.4 * (0.5 + 0.5 * noise.fbm(x * 30, y * 30, z * 30, 2)));
      if (y < HEM + 0.04) col = mixRgb(col, LEATHER_DARK, 0.6 * (1 - ss(0.005, 0.02, y - HEM - hemY(x))));
      return col;
    });
    const hit = sdf.raycast(belt, [0, BELT_Y, 0.6], [0, 0, -1]);
    const z = (hit ? hit[2] : 0.14) + 0.006;
    const buckle = sdf
      .box([0.066, 0.05, 0.014], 0.006)
      .subtract(sdf.box([0.04, 0.028, 0.08]))
      .union(sdf.box([0.008, 0.052, 0.01], 0.003))
      .at(0, BELT_Y, z);
    k.body('leather', sdf.union(trim, buckle.paint(HI)), {
      color: LEATHER,
      roughness: 0.65,
      metalness: 0,
      detail: 0.0045,
      maxTriangles: 1900,
      bump: (x, y, z) => 0.0005 * noise.fbm(x * 38, y * 38, z * 38, 2),
    });
  },
});
