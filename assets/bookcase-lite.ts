import { defineAsset, noise, rgb, sdf } from '../src/index.js';

/**
 * Real-time bookcase (Chibi Sprouts classroom).
 *
 * Role: a light stand-in for the 139,036-triangle `bookcase` in phone scenes.
 * Size: 1.28 m wide, 2.02 m tall, 0.45 m deep, on y = 0, front toward +Z.
 * One idea: the same silhouette and spine colors at a fraction of the mesh cost.
 * Shape language: beveled box shelves with books grouped by row. Only the
 * protruding books are separate meshes; the quiet rows are one painted strip.
 * Palette: walnut #6b4226 / #54331d, books red #b8402a, blue #3a6ab0, green
 *   #4a8a3a, ochre #c89a3a, purple #7a4a98, and gold #d4a93a.
 * Materials: matte wood, painted paper, and one 512 px color strip.
 * Detail: coarse grid on broad forms; no fine noise displacement.
 * Rig/animation: none.
 *
 * The close-shot `bookcase` source stays unchanged. This source is the one the
 * classroom map places for live 3D views and phone book pages.
 */
const WALNUT = rgb('#6b4226');
const DARK = rgb('#54331d');
const BOOKS = ['#b8402a', '#3a6ab0', '#4a8a3a', '#c89a3a', '#7a4a98', '#8a3a2a', '#2f7a7a'].map((c) => rgb(c));
const GOLD = rgb('#d4a93a');
const W = 1.2;
const D = 0.4;
const SHELVES = [0.45, 0.85, 1.25, 1.65];

/** Spine colour of one strip segment. Row offset keeps adjacent rows different. */
const spine = (u: number, row: number) => BOOKS[(Math.floor(u * 26) + row * 3) % BOOKS.length]!;

export default defineAsset({
  name: 'bookcase-lite',
  description: 'A real-time walnut bookcase with beveled box shelves and one painted spine strip.',
  detail: 0.02,
  texture: { size: 512 },

  build(k) {
    const parts = [
      sdf.box([W, 1.95, 0.03], 0.008).at(0, 1.0, -D / 2 + 0.015),
      ...[-1, 1].map((s) => sdf.box([0.05, 1.95, D], 0.01).at(s * (W / 2 - 0.025), 1.0, 0)),
      sdf.box([W, 0.08, D], 0.01).at(0, 0.04, 0),
      sdf.box([W + 0.08, 0.06, D + 0.05], 0.012).at(0, 1.99, 0.01),
      sdf.box([W + 0.02, 0.04, D + 0.02], 0.01).at(0, 1.94, 0.005),
      ...SHELVES.map((y) => sdf.box([W - 0.06, 0.03, D - 0.03], 0.006).at(0, y, 0.01)),
      ...[-0.2, 0.2].map((x) => sdf.box([0.03, 0.35, D - 0.04], 0.006).at(x, 0.26, 0.01)),
    ];
    k.body('case', sdf.union(...parts), {
      color: WALNUT,
      roughness: 0.68,
      detail: 0.018,
      maxTriangles: 6000,
    });

    // One painted strip per row carries the spine colours and the two gold bands.
    const strips = SHELVES.map((y0, row) => {
      const h = 0.29;
      return sdf.box([W - 0.14, h, 0.2], 0.004).at(0, y0 + 0.015 + h / 2, 0.02)
        .paintFn((x, py, _z, base) => {
          const u = Math.min(1, Math.max(0, (x + W / 2 - 0.07) / (W - 0.14)));
          const band = Math.abs(py - (y0 + h * 0.8)) < 0.008 || Math.abs(py - (y0 + h * 0.25)) < 0.008;
          return band ? GOLD : (noise.random(Math.floor(u * 26), row, 0, 41) > 0.99 ? DARK : spine(u, row));
        });
    });
    k.body('spine-strips', sdf.union(...strips), {
      color: BOOKS[0]!,
      roughness: 0.7,
      detail: 0.014,
      maxTriangles: 2400,
    });

    // Six protruding books per row keep the broken silhouette of the close-shot mesh.
    const protruding = [];
    for (const [row, y0] of SHELVES.entries()) {
      for (let i = 0; i < 6; i++) {
        const h = 0.24 + 0.08 * noise.random(i, row, 1, 41);
        const x = -0.46 + i * 0.18;
        protruding.push(
          sdf.box([0.07, h, 0.24], 0.005)
            .at(x, y0 + 0.015 + h / 2, 0.14)
            .paint(spine((i + 0.5) / 6, row)),
        );
      }
    }
    k.body('protruding-books', sdf.union(...protruding), {
      color: BOOKS[0]!,
      roughness: 0.7,
      detail: 0.014,
      maxTriangles: 1800,
    });

    const scrolls = [];
    for (const cx of [-0.4, 0, 0.4]) {
      scrolls.push(sdf.cylinder(0.035, 0.3, 0.008).rotateX(90).at(cx, 0.16, 0.02));
    }
    k.body('scrolls', sdf.union(...scrolls), {
      color: rgb('#efe0b8'),
      roughness: 0.82,
      detail: 0.014,
      maxTriangles: 400,
    });
  },
});
