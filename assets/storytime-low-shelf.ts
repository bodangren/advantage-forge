import { defineAsset, rgb, sdf } from '../src/index.js';

/**
 * Design note — low classroom shelf (Chibi Sprouts).
 * Role: one open shelf that a child can reach.
 * Size: 1.0 m wide, 1.05 m tall, 0.35 m deep. It stands on y = 0 and faces +Z.
 * One idea: three low shelves with a quiet row of colorful books.
 * Shape language: rounded rectangles with open space.
 * Palette: wood #e6bd7d, books red #d94b43, blue #3f6fa8, green #4f9a4a, yellow #f2c230.
 * Materials: matte wood and painted paper.
 * Detail: side panels, three shelves, and six book blocks.
 * Rig/animation: none.
 */
const WOOD = rgb('#e6bd7d');
const BOOKS = [rgb('#d94b43'), rgb('#3f6fa8'), rgb('#4f9a4a'), rgb('#f2c230')];

export default defineAsset({
  name: 'storytime-low-shelf',
  description: 'A 1.05 m low open classroom shelf with three shelves and colorful books.',
  detail: 0.01,
  texture: false,
  build(k) {
    const side = sdf.box([0.055, 1.05, 0.35], 0.018).at(0.4725, 0.525, 0);
    k.body('sides', sdf.union(side, side.mirror('x', 0)), {
      color: WOOD,
      roughness: 0.82,
      detail: 0.012,
      maxTriangles: 400,
    });
    const boards = [0.08, 0.4, 0.72, 1.02].map((y) => sdf.box([1, 0.05, 0.35], 0.015).at(0, y, 0));
    k.body('shelves', sdf.union(...boards), {
      color: WOOD,
      roughness: 0.82,
      detail: 0.012,
      maxTriangles: 500,
    });
    const books = [];
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 6; i++) {
        const h = 0.18 + 0.035 * ((i + row) % 3);
        books.push(sdf.box([0.09, h, 0.22], 0.006).at(-0.34 + i * 0.135, 0.105 + row * 0.32 + h / 2, 0.015).paint(BOOKS[(i + row) % BOOKS.length]!));
      }
    }
    k.body('books', sdf.union(...books), { color: BOOKS[0]!, roughness: 0.75, detail: 0.008, maxTriangles: 1400 });
  },
});
