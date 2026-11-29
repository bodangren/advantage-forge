import { defineAsset, mixRgb, noise, profile, rgb, sdf, type Sdf } from '../src/index.js';

/**
 * Design note — flat classroom cork board (Chibi Sprouts).
 *
 * Role: a temporary free-standing notice board for the classroom song set. It reads at 128 px.
 * Size: 1.2 m wide, 1.45 m tall, 0.18 m deep. It stands on y = 0 and faces +Z.
 * One idea: one flat cork field with four simple child drawings and no roof.
 * Shape language: rounded rectangle with a quiet paper field.
 * Palette: cork #c99a62, frame #f1e7d2, paper #fffdf4, red #d94b43, yellow #f2c230,
 *   green #4f9a4a, blue #3f6fa8, and dark #5a4030.
 * Materials: matte cork, painted wood, paper, and colored crayon marks.
 * Detail: four pinned sheets, a sun, a house, a flower, and a fish. No face and no text.
 * Rig/animation: none.
 */
const CORK = rgb('#c99a62');
const CORK_DARK = rgb('#a87545');
const FRAME = rgb('#f1e7d2');
const PAPER = rgb('#fffdf4');
const RED = rgb('#d94b43');
const YELLOW = rgb('#f2c230');
const GREEN = rgb('#4f9a4a');
const BLUE = rgb('#3f6fa8');
const DARK = rgb('#5a4030');
const CY = 1.02;
const FRONT = 0.105;

const sheet = (x: number, y: number, w: number, h: number, tilt: number): Sdf =>
  sdf.box([w, h, 0.014], 0.006).rotateZ(tilt).at(x, y, FRONT);

const line = (a: [number, number], b: [number, number], width: number): Sdf =>
  sdf.capsule([a[0], a[1], 0], [b[0], b[1], 0], width);

const pin = (x: number, y: number): Sdf => sdf.sphere(0.016).at(x, y, FRONT + 0.016);

export default defineAsset({
  name: 'storytime-cork-board',
  description: 'A flat cork notice board with four child drawings: a sun, a house, a flower, and a fish.',
  detail: 0.008,
  texture: { size: 512 },
  build(k) {
    const cork = sdf.box([1.12, 0.82, 0.07], 0.025).at(0, CY, 0.045);
    k.body('cork', cork.paintFn((x, y, z, base) => {
      const grain = noise.fbm(x * 18, y * 24, z * 18, 3);
      return mixRgb(base, CORK_DARK, 0.12 + 0.18 * (0.5 + 0.5 * grain));
    }), { color: CORK, roughness: 0.98, detail: 0.014, maxTriangles: 900 });

    const side = sdf.box([0.07, 0.96, 0.13], 0.018).at(0.595, CY, 0.055);
    const top = sdf.box([1.26, 0.07, 0.13], 0.018).at(0, CY + 0.445, 0.055);
    const bottom = sdf.box([1.26, 0.07, 0.13], 0.018).at(0, CY - 0.445, 0.055);
    const foot = sdf.box([0.09, 0.62, 0.09], 0.015).at(0.48, 0.31, -0.015);
    k.body('frame', sdf.union(side, side.mirror('x', 0), top, bottom, foot, foot.mirror('x', 0)), {
      color: FRAME,
      roughness: 0.82,
      detail: 0.012,
      maxTriangles: 1000,
    });

    const papers = [
      { x: -0.3, y: 1.12, w: 0.42, h: 0.42, tilt: -3 },
      { x: 0.28, y: 1.12, w: 0.42, h: 0.42, tilt: 4 },
      { x: -0.3, y: 0.72, w: 0.42, h: 0.42, tilt: 3 },
      { x: 0.28, y: 0.72, w: 0.42, h: 0.42, tilt: -4 },
    ];
    k.body('papers', sdf.union(...papers.map((p) => sheet(p.x, p.y, p.w, p.h, p.tilt))), {
      color: PAPER,
      roughness: 0.9,
      detail: 0.01,
      maxTriangles: 500,
    });

    const sun = sdf.cylinder(0.072, 0.012).rotateX(90).at(-0.3, 1.12, FRONT + 0.014);
    const rays = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return line([Math.cos(a) * 0.09, Math.sin(a) * 0.09], [Math.cos(a) * 0.125, Math.sin(a) * 0.125], 0.009)
        .at(-0.3, 1.12, FRONT + 0.014);
    });
    k.body('sun-drawing', sdf.union(sun, ...rays), { color: YELLOW, roughness: 0.9, detail: 0.006, maxTriangles: 400 });

    const house = sdf.union(
      sdf.box([0.19, 0.14, 0.012], 0.004).at(0.28, 1.075, FRONT + 0.014),
      sdf.extrude(profile.polygon([[-0.11, 0], [0, 0.09], [0.11, 0]], { smooth: false }), 0.012).at(0.28, 1.15, FRONT + 0.008),
      sdf.box([0.045, 0.075, 0.014], 0.003).at(0.28, 1.055, FRONT + 0.016),
    );
    k.body('house-drawing', house, { color: RED, roughness: 0.9, detail: 0.006, maxTriangles: 400 });

    const flower = sdf.union(
      sdf.box([0.018, 0.16, 0.012], 0.003).at(-0.3, 0.7, FRONT + 0.014),
      ...Array.from({ length: 5 }, (_, i) => {
        const a = (i * Math.PI * 2) / 5;
        return sdf.sphere(0.045).scale([1, 0.55, 0.3]).at(-0.3 + Math.cos(a) * 0.055, 0.81 + Math.sin(a) * 0.055, FRONT + 0.014);
      }),
      sdf.sphere(0.035).scale([1, 1, 0.3]).at(-0.3, 0.81, FRONT + 0.02),
    );
    k.body('flower-drawing', flower, { color: GREEN, roughness: 0.9, detail: 0.006, maxTriangles: 500 });

    const fish = sdf.union(
      sdf.ellipsoid([0.12, 0.065, 0.012]).at(0.26, 0.72, FRONT + 0.014),
      sdf.extrude(profile.polygon([[0, -0.07], [0.09, 0], [0, 0.07]], { smooth: false }), 0.012).at(0.375, 0.72, FRONT + 0.008),
      sdf.extrude(profile.polygon([[-0.06, 0], [0, 0.06], [0.06, 0]], { smooth: false }), 0.012).at(0.26, 0.785, FRONT + 0.008),
    );
    k.body('fish-drawing', fish, { color: BLUE, roughness: 0.9, detail: 0.006, maxTriangles: 400 });

    k.body('pins', sdf.union(...papers.flatMap((p) => [pin(p.x - p.w * 0.32, p.y + p.h * 0.32), pin(p.x + p.w * 0.32, p.y + p.h * 0.32)])), {
      color: DARK,
      roughness: 0.5,
      metalness: 0.25,
      detail: 0.006,
      maxTriangles: 300,
    });
  },
});
