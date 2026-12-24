import { defineAsset, mixRgb, noise, rgb, sdf, Sdf } from '../../../src/index.js';
import { BELT_Y, chestShell, HEM, S, ss } from './parts/chest-shell.js';

/**
 * Design note — steel plate, the Riven Lands port of equipment/armor/plate-armor.
 * Role: tier 3 chest armor on the 1.6 m avatar, read at 128 px and 51 px.
 * One idea: smooth grey steel with a raised breast, wide stepped shoulder plates, short arm cuffs,
 *   and grooved hip plates, edged in dull brass.
 * Fit: the shared Riven chest shell (`parts/chest-shell.ts`), rigid on the chest bone.
 * Palette: steel #858b93, shade #5b6068, light #b4b9bf, brass #aa8c4e, strap #3f2d20.
 * Focal point: the brass diamond on the breast.
 */
const STEEL = rgb('#858b93');
const DARK = rgb('#5b6068');
const HI = rgb('#b4b9bf');
const BRASS = rgb('#aa8c4e');

export default defineAsset({
  name: 'plate-armor',
  description: 'Grey steel breastplate with stepped shoulder plates, arm cuffs, grooved hip plates, and dull brass edges.',
  detail: 0.005,
  texture: { size: 1024 },
  equip: { slot: 'chest', fitScale: S, origin: [0, HEM, 0], hides: ['undershirt'] },

  build(k) {
    const c = chestShell();
    // A raised breast: a second skin over the chest only, so the plate has a clear lower edge.
    const breast = c.panel(0.011, [[-0.17, 1.47], [-0.1, 1.54], [0.1, 1.54], [0.17, 1.47], [0.15, 1.24], [0, 1.18], [-0.15, 1.24]]);
    const belt = c.band(BELT_Y, 0.058, 0.009).subtract(c.room);
    const caps: Sdf = sdf.union(
      c.caps(0.008, 0.017, c.capStencil([0.092, 0.064, 0.084], [0.148, 1.198, -0.008])),
      c.caps(0.016, 0.026, c.capStencil([0.064, 0.048, 0.064], [0.124, 1.23, -0.008])),
    );
    const steel = sdf.union(c.vest, c.sleeves, breast, belt, caps);
    const paint = (x: number, y: number, z: number, base: typeof STEEL) => {
      let col = mixRgb(base, HI, 0.45 * ss(1.28, 1.56, y));
      col = mixRgb(col, DARK, 0.35 * ss(1.05, 0.85, y));
      col = mixRgb(col, DARK, 0.3 * ss(-0.02, -0.12, z));
      col = mixRgb(col, DARK, 0.15 * (0.5 + 0.5 * noise.fbm(x * 8, y * 8, z * 8, 2)));
      return col;
    };
    const groove = (y: number, at: number) => Math.exp(-(((y - at) / 0.006) ** 2));
    k.body('steel', steel.paintFn(paint), {
      color: STEEL,
      roughness: 0.42,
      metalness: 0.75,
      detail: 0.005,
      textureDensity: 2,
      maxTriangles: 5400,
      bump: (_x, y) => -0.004 * (groove(y, 0.905) + groove(y, 0.955)),
    });

    // Brass: the neck ring, the cuff rings, the hem edge, the diamond, and rivets. No bar runs
    // through the diamond, so that it cannot read as a sign.
    const ring = c.collar(0.0115, 1.288, 0.076).subtract(c.trunkRoom);
    const hit = (from: [number, number, number], dir: [number, number, number]) => sdf.raycast(sdf.union(c.shell, breast, belt), from, dir);
    const zAt = (x: number, y: number) => hit([x, y, 0.6], [0, 0, -1])?.[2] ?? 0.14;
    const diamond = sdf.box([0.05, 0.05, 0.02], 0.007).rotateZ(45).at(0, 1.39, zAt(0, 1.39) + 0.004);
    const rivets = [-0.12, -0.06, 0.06, 0.12].map((x) => sdf.sphere(0.0085).at(x, BELT_Y, zAt(x, BELT_Y)));
    k.body('gold', sdf.union(ring, c.cuffs(0.0065), c.hemBand(0.017), diamond, ...rivets), {
      color: BRASS,
      roughness: 0.35,
      metalness: 0.95,
      detail: 0.004,
      maxTriangles: 2200,
    });
  },
});
