import { defineAsset, mixRgb, noise, rgb, sdf, Sdf } from '../../../src/index.js';
import { BELT_Y, chestShell, HEM, hemY, S, ss } from './parts/chest-shell.js';

/**
 * Design note — studded leather vest, the Riven Lands port of equipment/armor/studded-leather.
 * Role: chest armor on the 1.6 m avatar, read at 128 px and 51 px.
 * One idea: a dark umber vest with a narrow open front over a black lining, a standing collar,
 *   round shoulder caps, and rows of dull brass studs. The sides are laced.
 * Fit: the shared Riven chest shell (`parts/chest-shell.ts`), rigid on the chest bone.
 * Palette: leather #654431, dark #3f2a1e, lining #2a211d, brass #b0904e, lace #b39a72.
 * Focal point: the two stud rows beside the opening. No crossed marks.
 */
const LEATHER = rgb('#654431');
const LIT = rgb('#805a40');
const DARK = rgb('#3f2a1e');
const LINING = rgb('#2a211d');
const BRASS = rgb('#b0904e');
const LACE = rgb('#b39a72');
const STITCH = rgb('#a88f6a');

export default defineAsset({
  name: 'studded-leather',
  description: 'Open dark leather vest with a standing collar, round shoulder caps, dull brass studs, and side laces.',
  detail: 0.005,
  texture: { size: 1024 },
  equip: { slot: 'chest', fitScale: S, origin: [0, HEM, 0], hides: ['undershirt'] },

  build(k) {
    const c = chestShell();
    // The front opening: a dark strip from the collar to the skirt hem between two raised edges. The
    // wall is not cut, so it keeps its full depth over the belly in a walk.
    const slot = sdf.box([0.03, 0.9, 0.4]).at(0, 1.25, 0.24);
    const front = sdf.union(c.shell, c.peplum);
    const edges = front
      .round(0.006)
      .subtract(c.room.round(-0.001))
      .intersect(sdf.box([0.011, 0.9, 0.4]).at(0.0205, 1.25, 0.24).mirror('x', 0));
    const capCut = c.capStencil([0.064, 0.05, 0.064], [0.146, 1.212, -0.008]);
    const caps = c.caps(0.001, 0.011, capCut);
    const collar = c.collar(0.01, 1.288, 0.075).subtract(c.trunkRoom).subtract(slot);
    const paint = (x: number, y: number, z: number, base: typeof LEATHER): typeof LEATHER => {
      let col = mixRgb(base, LIT, 0.45 * ss(1.3, 1.55, y) * (0.5 + 0.5 * noise.fbm(x * 9, y * 9, z * 9, 2)));
      col = mixRgb(col, DARK, 0.45 * ss(0.13, 0.175, Math.abs(x)) * (1 - ss(1.42, 1.48, y)));
      col = mixRgb(col, DARK, 0.3 * ss(-0.02, -0.11, z));
      const ax = Math.abs(x);
      if (z > 0.04 && y < BELT_Y + 0.62) {
        if (ax < 0.0165) col = mixRgb(col, LINING, 0.9);
        if (Math.abs(ax - 0.033) < 0.0032 && Math.sin((y * Math.PI * 2) / 0.022) > -0.2) col = mixRgb(col, STITCH, 0.85);
      }
      if (y < HEM + 0.03) col = mixRgb(col, DARK, 0.75 * (1 - ss(0.008, 0.02, y - HEM - hemY(x))));
      return col;
    };
    // A plain belt gives the belly more depth for a walk and breaks the long vest in two.
    const belt = c.band(BELT_Y, 0.055, 0.0065).subtract(c.room).subtract(slot);
    const vest = sdf.union(c.vest, edges, collar, caps, belt.paint(DARK));
    k.body('leather', vest.paintFn(paint), {
      color: LEATHER,
      roughness: 0.65,
      metalness: 0,
      detail: 0.005,
      textureDensity: 2,
      maxTriangles: 4000,
      bump: (x, y, z) => 0.0007 * noise.fbm(x * 36, y * 36, z * 36, 2),
    });
    // The lining lies just proud of the leather between the two edges.
    const lining = front
      .round(0.0015)
      .subtract(front.round(-0.004))
      .subtract(c.room)
      .intersect(slot)
      .intersect(sdf.box([0.1, 0.72, 0.5]).at(0, 1.16, 0.24));
    k.body('lining', lining, { color: LINING, roughness: 0.85, metalness: 0, detail: 0.004, maxTriangles: 350 });

    // Studs: probe the leather face, then set each stud proud of it.
    const studs: Sdf[] = [];
    const outer = sdf.union(c.shell, c.peplum, caps, belt);
    const stud = (from: [number, number, number], to: [number, number, number], r = 0.0105) => {
      const dir: [number, number, number] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      const n = Math.hypot(...dir);
      const d: [number, number, number] = [dir[0] / n, dir[1] / n, dir[2] / n];
      const hit = sdf.raycast(outer, from, d);
      if (hit) studs.push(sdf.sphere(r).at(hit[0] - d[0] * 0.003, hit[1] - d[1] * 0.003, hit[2] - d[2] * 0.003));
    };
    for (const sx of [1, -1]) {
      for (const y of [1.45, 1.39, 1.33, 1.27, 1.21, 1.15]) stud([0.062 * sx, y, 0.7], [0.062 * sx, y, 0]);
      for (const y of [1.39, 1.27, 1.15]) stud([0.12 * sx, y, 0.7], [0.12 * sx, y, 0]);
      for (const deg of [16, 34, 52]) {
        const t = (deg * Math.PI) / 180;
        stud([Math.sin(t) * 0.7 * sx, BELT_Y, Math.cos(t) * 0.7], [0, BELT_Y, 0]);
        stud([Math.sin(t) * 0.7 * sx, 0.9, Math.cos(t) * 0.7], [0, 0.9, 0]);
      }
      // Three studs on each shoulder cap.
      for (const z of [0.03, -0.01, -0.05]) stud([0.42 * sx, 1.72, z], [0.19 * sx, 1.5, z], 0.009);
    }
    k.body('studs', sdf.union(...studs), { color: BRASS, roughness: 0.35, metalness: 1, detail: 0.0035, maxTriangles: 1200 });

    // Side laces: a zigzag down each flank.
    const pts = (sx: number) => {
      const out: [number, number, number, number][] = [];
      for (let i = 0; i <= 8; i++) {
        const y = 1.36 - i * 0.037;
        const z = i % 2 ? 0.018 : -0.026;
        const hit = sdf.raycast(c.shell, [0.6 * sx, y, z], [-sx, 0, 0]);
        out.push([(hit ? hit[0] : 0.16 * sx) + 0.001 * sx, y, z, 0.0055]);
      }
      return out;
    };
    k.body('laces', sdf.chain(pts(1), 0.003).union(sdf.chain(pts(-1), 0.003)).subtract(c.room), {
      color: LACE,
      roughness: 0.8,
      metalness: 0,
      detail: 0.0035,
      maxTriangles: 450,
    });
  },
});
