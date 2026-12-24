import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';
import { BELT_Y, chestShell, HEM, S, ss } from './parts/chest-shell.js';

/**
 * Design note — scale cuirass, the Riven Lands port of equipment/armor/scale-armor.
 * Role: chest armor on the 1.6 m avatar, read at 128 px and 51 px.
 * One idea: rows of dull olive-bronze scales under two stepped iron shoulder plates, with an iron
 *   neck ring and a small shield plate on the chest.
 * Fit: the shared Riven chest shell (`parts/chest-shell.ts`), rigid on the chest bone.
 * Palette: scale #67714c, lit #8a9268, shade #3f462f, iron #6d737a, leather #4f3724, gold #a98d52.
 * Focal point: the shield plate with its diamond.
 */
const SCALE = rgb('#67714c');
const LIT = rgb('#8a9268');
const DARK = rgb('#3f462f');
const IRON = rgb('#6d737a');
const IRON_DARK = rgb('#4b5056');
const BELT = rgb('#4f3724');
const GOLD = rgb('#a98d52');

const ROW = 0.072; // scale row height, display meters
const ACROSS = 0.074; // scale width, display meters

export default defineAsset({
  name: 'scale-armor',
  description: 'Olive-bronze scale cuirass with stepped iron shoulder plates, an iron neck ring, a leather belt, and dull gold trim.',
  detail: 0.005,
  texture: { size: 1024 },
  equip: { slot: 'chest', fitScale: S, origin: [0, HEM, 0], hides: ['undershirt'] },

  build(k) {
    const c = chestShell();
    const vest = sdf.union(c.vest, c.sleeves);
    const paint = (x: number, y: number, z: number, base: typeof SCALE) => {
      const row = Math.floor(y / ROW);
      const u = (Math.atan2(x, z) * 0.17) / ACROSS + (row % 2 ? 0.5 : 0);
      const fx = u - Math.floor(u) - 0.5;
      const fy = y / ROW - row; // 0 bottom .. 1 top
      let col = mixRgb(base, LIT, 0.75 * ss(0.65, 0.15, fy));
      col = mixRgb(col, DARK, 0.8 * Math.max(ss(0.32, 0.5, Math.abs(fx)), ss(0.62, 0.95, fy - 0.9 * fx * fx)));
      col = mixRgb(col, DARK, 0.2 * ss(-0.02, -0.11, z));
      return col;
    };
    k.body('scales', vest.paintFn(paint), {
      color: SCALE,
      roughness: 0.5,
      metalness: 0.55,
      detail: 0.005,
      textureDensity: 2,
      maxTriangles: 4300,
      bump: (x, y, z) => {
        const row = Math.floor(y / ROW);
        const u = (Math.atan2(x, z) * 0.17) / ACROSS + (row % 2 ? 0.5 : 0);
        const fx = u - Math.floor(u) - 0.5;
        const fy = y / ROW - row;
        return 0.004 * (1 - fy) * (1 - 3 * fx * fx) + 0.0004 * noise.fbm(x * 40, y * 40, z * 40, 2);
      },
    });

    // Two stepped iron plates on each shoulder.
    const lower = c.caps(0.008, 0.016, c.capStencil([0.082, 0.058, 0.076], [0.146, 1.202, -0.008]));
    const upper = c.caps(0.015, 0.023, c.capStencil([0.056, 0.042, 0.056], [0.122, 1.232, -0.008]));
    const iron = sdf.union(lower, upper).paintFn((x, y, z) => mixRgb(IRON, IRON_DARK, 0.5 * (0.5 + 0.5 * noise.fbm(x * 20, y * 20, z * 20, 2))));
    k.body('iron', iron, { color: IRON, roughness: 0.45, metalness: 0.75, detail: 0.0045, maxTriangles: 1400 });

    // The iron neck ring and the shield plate under it.
    const ring = c.collar(0.012, 1.288, 0.076).subtract(c.trunkRoom);
    const plate = c.panel(0.012, [[-0.062, 1.5], [0.062, 1.5], [0.062, 1.43], [0, 1.37], [-0.062, 1.43]]);
    k.body('collar', sdf.union(ring, plate), { color: IRON, roughness: 0.45, metalness: 0.75, detail: 0.0045, maxTriangles: 800 });

    const belt = c.band(BELT_Y, 0.06, 0.008).subtract(c.room);
    k.body('leather', belt, { color: BELT, roughness: 0.65, metalness: 0, detail: 0.005, maxTriangles: 650 });

    // Dull gold: the hem band, the buckle, and the diamond on the shield plate.
    const front = (y: number, lift: number) => {
      const hit = sdf.raycast(sdf.union(belt, plate, c.shell), [0, y, 0.6], [0, 0, -1]);
      return (hit ? hit[2] : 0.14) + lift;
    };
    const buckle = sdf.box([0.064, 0.048, 0.016], 0.006).at(0, BELT_Y, front(BELT_Y, 0.004));
    const diamond = sdf
      .extrude(profile.polygon([[0, 0.03], [0.022, 0], [0, -0.034], [-0.022, 0]]), 0.014, 0.003)
      .at(0, 1.45, front(1.45, 0.003));
    k.body('gold', sdf.union(c.hemBand(0.018), buckle, diamond), {
      color: GOLD,
      roughness: 0.38,
      metalness: 0.9,
      detail: 0.004,
      maxTriangles: 800,
    });
  },
});
