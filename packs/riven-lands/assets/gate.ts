import { defineAsset, mixRgb, noise, profile, rgb, sdf } from '../../../src/index.js';

/**
 * Design note — Riven Lands portcullis (port of assets/gate.ts).
 *
 * Kept from the source: seven bars at the same centers and section, the spear points (the floor
 * footprint), both cross braces (position, height, end faces), the keeper, the lift ring, the
 * overall 1.21 x 1.566 x 0.1 m box and the body name `iron`.
 * Riven surface: dark forged bars with crisp arrises, rust-brown strap braces with raised end
 * lips and domed rivets, a clamp band above each point, a tarnished bronze lift ring.
 */

const W = 1.2;
const TOP = 1.34;
const SHOULDER = 0.26;
const BARS = 7;
const BAR_W = 0.078;
const BAR_D = 0.062;
const BAR_R = 0.007;
const SPAN = 0.56;
const BRACE_D = 0.1;
const STRAP_D = 0.084; // the strap face sits back so the rivet heads stay inside BRACE_D
const BAND_Y = SHOULDER + 0.045;
const BRACES = [
  { y: TOP - 0.058, h: 0.11 },
  { y: 0.46, h: 0.09 },
];
const BAR_X = Array.from({ length: BARS }, (_, i) => -SPAN + (i / (BARS - 1)) * SPAN * 2);

const IRON = rgb('#3c3c40');
const IRON_DEEP = rgb('#2a292d');
const IRON_WORN = rgb('#8e8981');
const STRAP = rgb('#5c4438');
const STRAP_DEEP = rgb('#3f302b');
const STRAP_WORN = rgb('#a1846c');
const RUST = rgb('#74482f');
const BRONZE = rgb('#8a6440');
const BRONZE_DEEP = rgb('#53402f');
const BRONZE_WORN = rgb('#c29a66');

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const step = (a: number, b: number, v: number) => clamp01((v - a) / (b - a));
const nearestBar = (x: number) => BAR_X.reduce((best, bx) => (Math.abs(x - bx) < Math.abs(x - best) ? bx : best), 0);

// every paint ramp spans two mesh cells or more: a sharper edge cuts seams into the vertex-color
// mesh, and the reduction then folds triangles
const strapColor = (x: number, y: number, patch: number) => {
  const b = y > (TOP + 0.46) / 2 ? BRACES[0]! : BRACES[1]!;
  const fromEdge = b.h / 2 - Math.abs(y - b.y);
  let c = mixRgb(STRAP, RUST, 0.45 * patch);
  // grime inside each arris, worn metal on the arrises and on the end lips
  c = mixRgb(c, STRAP_DEEP, 0.7 * step(0.006, 0.022, fromEdge) * (1 - step(0.022, 0.04, fromEdge)));
  c = mixRgb(c, STRAP_WORN, 0.85 * (1 - step(0, 0.018, fromEdge)));
  return mixRgb(c, STRAP_WORN, 0.6 * step(0.577, 0.595, Math.abs(x)));
};

const barColor = (x: number, y: number, z: number, patch: number) => {
  const dx = Math.abs(x - nearestBar(x));
  let c = mixRgb(IRON, IRON_DEEP, 0.35);
  c = mixRgb(c, RUST, clamp01(patch * (0.25 + 0.6 * (1 - step(0.1, 0.8, y)))));
  const onPoint = 1 - step(SHOULDER - 0.02, SHOULDER + 0.02, y);
  // the four long arrises of each square bar catch the wear
  const arris = step(BAR_W / 2 - 0.022, BAR_W / 2 - 0.004, dx) * step(BAR_D / 2 - 0.022, BAR_D / 2 - 0.004, Math.abs(z));
  c = mixRgb(c, IRON_WORN, 0.75 * arris * (1 - onPoint));
  // ground-bright flanks on the spear points
  c = mixRgb(c, IRON_WORN, 0.5 * onPoint * step(0.008, 0.032, dx));
  // shade under each brace
  const shade = Math.max(...BRACES.map((b) => (y < b.y ? 1 - step(b.h / 2, b.h / 2 + 0.07, b.y - y) : 0)));
  return mixRgb(c, IRON_DEEP, 0.7 * shade);
};

const ironPaint = (x: number, y: number, z: number) => {
  const patch = clamp01(noise.fbm(x * 4 + 13, y * 3 + 4, z * 4 - 9, 3) * 1.8);
  const onStrap = Math.max(...BRACES.map((b) => 1 - step(b.h / 2, b.h / 2 + 0.016, Math.abs(y - b.y))));
  if (onStrap === 0) return barColor(x, y, z, patch);
  if (onStrap === 1) return strapColor(x, y, patch);
  return mixRgb(barColor(x, y, z, patch), strapColor(x, y, patch), onStrap);
};

const fittingPaint = (x: number, y: number, z: number) => {
  const patch = clamp01(noise.fbm(x * 9, y * 9, z * 9 + 5, 2) * 1.6);
  const c = mixRgb(mixRgb(IRON, IRON_WORN, 0.5), RUST, 0.45 * patch);
  if (Math.abs(y - BAND_Y) < 0.03) return mixRgb(c, IRON_WORN, 0.6 * step(BAND_Y + 0.003, BAND_Y + 0.012, y));
  const brace = BRACES.find((b) => Math.abs(y - b.y) < b.h / 2);
  const crown = brace ? step(-0.004, 0.014, y - brace.y) : 0;
  return mixRgb(mixRgb(c, IRON_DEEP, 0.35), IRON_WORN, 0.9 * crown);
};

const ringPaint = (x: number, y: number, z: number) => {
  const patch = clamp01(noise.fbm(x * 11, y * 11, z * 11, 3) * 1.8);
  const crown = step(TOP + 0.14, TOP + 0.21, y);
  return mixRgb(mixRgb(BRONZE, BRONZE_DEEP, 0.8 * patch), BRONZE_WORN, 0.75 * crown);
};

function barPiece(x: number) {
  const top = TOP - 0.006; // ends inside the top strap, so no sliver ledge stands above it
  const shaft = sdf.box([BAR_W, top - SHOULDER, BAR_D], BAR_R).at(x, (top + SHOULDER) / 2, 0);
  const tip = sdf
    .extrude(
      profile.polygon([
        [-0.03, SHOULDER + 0.04],
        [0.03, SHOULDER + 0.04],
        [0, 0.012],
      ]),
      BAR_D - 0.02,
    )
    .round(0.012)
    .at(x, 0, 0);
  return sdf.union(shaft, tip);
}

// a flat strap with full-depth lips, so both end faces keep the source section
function braceBar(y: number, h: number) {
  const strap = sdf.box([W + 0.01, h, STRAP_D], BAR_R).at(0, y, 0);
  const lips = [-1, 1].map((s) => sdf.box([0.016, h, BRACE_D], BAR_R).at((s * (W + 0.01 - 0.016)) / 2, y, 0));
  return sdf.union(strap, ...lips);
}

const rivets = sdf.union(
  ...BAR_X.flatMap((x) =>
    BRACES.flatMap((b) => [-1, 1].map((s) => sdf.ellipsoid([0.024, 0.024, 0.015]).at(x, b.y, s * 0.035))),
  ),
);
const bands = sdf.union(...BAR_X.map((x) => sdf.box([BAR_W + 0.006, 0.034, 0.086], 0.006).at(x, BAND_Y, 0)));

export default defineAsset({
  name: 'gate',
  description:
    'Riven Lands portcullis: seven forged spear-tipped bars, two riveted rust-brown straps, and a bronze lift ring.',
  detail: 0.0055,
  texture: { size: 1024 },

  build(k) {
    const keeper = sdf.box([0.086, 0.075, 0.078], 0.01).at(0, TOP - 0.005, 0);
    const iron = sdf.union(...BAR_X.map(barPiece), ...BRACES.map((b) => braceBar(b.y, b.h)), keeper);

    k.body('iron', iron.paintFn(ironPaint), {
      color: '#3c3c40',
      roughness: 0.58,
      metalness: 0.55,
      detail: 0.007,
      paintWeight: 1,
      maxTriangles: 4600,
      bump: (x, y, z) => 0.0011 * noise.fbm(x * 30, y * 30, z * 30, 3),
    });

    k.body('fittings', sdf.union(rivets, bands).paintFn(fittingPaint), {
      color: '#66625e',
      roughness: 0.5,
      metalness: 0.6,
      detail: 0.0045,
      maxTriangles: 1200,
    });

    k.body('ring', sdf.torus(0.105, 0.022).rotateX(90).at(0, TOP + 0.1, 0).paintFn(ringPaint), {
      color: '#8a6440',
      roughness: 0.45,
      metalness: 0.7,
      detail: 0.0055,
      maxTriangles: 500,
      bump: (x, y, z) => 0.0009 * noise.fbm(x * 40, y * 40, z * 40, 2),
    });
  },
});
