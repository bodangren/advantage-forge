#!/usr/bin/env node
// Catacombs map: 8 x 7 cells of 2 m (16 x 14 m). A hall with a brazier at the centre and a
// ring of stone blocks around it, four corridors with arched mouths and iron gates, and five
// chambers around it: NW crypt, NE twin tombs, SW ossuary, SE tomb, and the south chamber.
// The north corridor is the way in, marked by an arch at the north edge.
// The look follows docs/map-mockups/catacombs.jpg: warm sandstone walls, pale cream slabs,
// a blind arcade of round arches with bones on moss in each mouth, iron gates, and a round
// cobble apron under the glowing bowl.
// Cell (c,r): x in [-8+2c, -6+2c], z in [-7+2r, -5+2r].
import { writeFileSync } from 'node:fs';

const grid = [
  'FF.F.FFF', // r0 NW crypt, north corridor, NE tombs
  'FF.F.FFF', // r1
  '.F.FF.F.', // r2 NW corridor, hall north arm, NE corridor
  '.FFFFFF.', // r3 the hall
  '.F.FF.F.', // r4 W corridor, hall south arm, E corridor
  'FFFFF.FF', // r5 SW ossuary, south chamber, SE tomb
  'FFFFF.FF', // r6
];
const NC = 8, NR = 7;
const isF = (c, r) => c >= 0 && c < NC && r >= 0 && r < NR && grid[r][c] === 'F';
const cx = (c) => -7 + 2 * c, cz = (r) => -6 + 2 * r;

const places = [];
// The floor slab top sits at y = 0, so every prop and every wall stands on it.
const put = (asset, x, z, o = {}) => {
  const p = { asset, at: [x, o.y ?? 0, z] };
  if (o.yaw) p.yaw = o.yaw;
  if (o.scale) p.scale = o.scale;
  places.push(p);
};
const FLOOR_Y = 0;

// Floor: pale cream marble slabs, the light warm tone of the mockup floor. The grey
// stone-floor reads dark against the sandstone walls.
let cells = 0;
for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) if (isF(c, r)) {
  cells++;
  put('marble-floor', cx(c), cz(r), { y: FLOOR_Y });
}

// Walls: warm sandstone blocks. The far perimeter carries a second course for room height.
const walls = []; // {x,z,yaw}
for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) if (isF(c, r)) {
  if (!isF(c, r - 1)) walls.push({ x: cx(c), z: cz(r) - 1, yaw: 0 });
  if (!isF(c, r + 1)) walls.push({ x: cx(c), z: cz(r) + 1, yaw: 180 });
  if (!isF(c - 1, r)) walls.push({ x: cx(c) - 1, z: cz(r), yaw: 90 });
  if (!isF(c + 1, r)) walls.push({ x: cx(c) + 1, z: cz(r), yaw: 270 });
}
const dir = (yaw) => [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
// Into the room, and along the wall.
const inward = (w, d) => { const [dx, dz] = dir(w.yaw); return [w.x + dx * d, w.z + dz * d]; };
const along = (w, d) => { const [dx, dz] = dir(w.yaw); return [w.x + dz * d, w.z - dx * d]; };

// The blind arcade of the mockup: a raised round arch one step in front of the wall, a bone pile
// on a moss bed in its mouth, and a candle beside it. A chain lies on the floor by each niche.
// The arch stands clear of the wall, so no stone pierces it.
const ARCADE = [
  { x: -5, z: -7 }, { x: 5, z: -7 }, { x: 7, z: -7 },
  { x: -8, z: -6 }, { x: -8, z: -4 }, { x: -2, z: -2 },
];
const arcadeAt = new Set(ARCADE.map((a) => `${a.x},${a.z}`));
const CANDLE_ARCADE = new Set(['-5,-7', '5,-7', '-8,-6', '-2,-2']);
// The north corridor is the way in. Its wall slot stays open behind the arch.
const ENTRY = { x: -1, z: -7 };
// The arch stands below the top of the wall course it stands against.
const ARCH_SCALE = 0.66;
// The outer wall is two courses tall on the far half, like the tall room of the mockup. The near
// half stays one course, so the cutaway keeps the interior visible.
const isPerimeter = (w) => w.x === -8 || w.x === 8 || w.z === -7 || w.z === 7;
for (const w of walls) {
  // The entry keeps an opening; a wall behind its arch would seal the way in.
  if (w.x === ENTRY.x && w.z === ENTRY.z) continue;
  put('sandstone-wall', w.x, w.z, { y: FLOOR_Y, yaw: w.yaw });
  if (isPerimeter(w) && w.z <= 0) put('sandstone-wall', w.x, w.z, { y: FLOOR_Y + 1.5, yaw: w.yaw });
  if (!arcadeAt.has(`${w.x},${w.z}`)) continue;
  const [ax, az] = inward(w, 0.45);
  put('archway', ax, az, { y: FLOOR_Y, yaw: w.yaw, scale: ARCH_SCALE });
  // The niche mouth: a moss bed under a bone pile, as the skull on moss of the mockup.
  const [mx, mz] = inward(w, 0.52);
  put('moss', mx, mz, { yaw: w.yaw });
  const [bx, bz] = inward(w, 0.46);
  put('bone-pile', bx, bz, { yaw: w.yaw, scale: 1.1 });
  // A chain lies flat on the floor beside the niche, on the side that stays in the room.
  const [cx2, cz2] = inward(w, 0.9);
  const chainCell = (d) => {
    const [lx, lz] = along(w, d);
    const c = Math.floor((cx2 + lx - w.x + 8) / 2);
    const r = Math.floor((cz2 + lz - w.z + 7) / 2);
    return isF(c, r);
  };
  const [lx, lz] = along(w, chainCell(-1.3) ? -1.3 : 1.3);
  put('chains', cx2 + lx - w.x, cz2 + lz - w.z, { yaw: w.yaw });
  if (!CANDLE_ARCADE.has(`${w.x},${w.z}`)) continue;
  const [ix, iz] = inward(w, 0.6);
  const [jx, jz] = along(w, 0.55);
  put('candle-cluster', ix + jx - w.x, iz + jz - w.z, { yaw: w.yaw });
}

// The gate mouths: an arch at the mouth of a corridor and an iron gate one metre in. The gate
// closes the corridor, so the arch frames a dark gate instead of a hole.
const GATES = [
  { x: -5, z: -1, yaw: 0, door: [-5, -2] },
  { x: 5, z: -1, yaw: 0, door: [5, -2] },
  { x: -5, z: 1, yaw: 180, door: [-5, 2] },
  { x: 5, z: 1, yaw: 180, door: [5, 2] },
];
for (const g of GATES) {
  put('archway', g.x, g.z, { y: FLOOR_Y, yaw: g.yaw, scale: ARCH_SCALE });
  put('iron-door', g.door[0], g.door[1], { yaw: g.yaw });
  const [dx, dz] = dir(g.yaw);
  put('candle-cluster', g.x + dz * 0.72, g.z - dx * 0.72, { yaw: g.yaw });
}
// The north corridor is the way in. A full arch marks its mouth at the north edge; its opening
// meets the portal clearance (1.1 m wide, 2.2 m tall).
put('archway', -1, -7, { y: FLOOR_Y, yaw: 180 });
put('candle-cluster', -0.4, -6.6);

// The centre of the mockup: a round cobble apron (the hamlet well pad) under the glowing bowl,
// with candles at its rim. The brazier carries the warm glow of the mockup's golden orb.
const APRON_TOP = 0.045;
put('well-apron', 0, 0);
put('brazier', 0, 0, { y: APRON_TOP, scale: 1.5 });
for (const deg of [45, 135, 225, 315]) {
  const t = (deg * Math.PI) / 180;
  put('candle-cluster', 0.8 * Math.sin(t), 0.8 * Math.cos(t), { y: APRON_TOP });
}
// Braziers at the four arms of the hall, as in the crypt.
for (const [x, z] of [[-2.6, 0], [2.6, 0], [0, -2.6], [0, 2.6]]) put('brazier', x, z);

// NW crypt: the crypt of one. The statue is the room landmark of the viewer.
put('sarcophagus', -6.2, -5.4);
put('statue', -6.2, -3.6, { yaw: 25 });
put('cell-bars', -5, -3, { yaw: 0 });
put('urn', -7.2, -4.5);
put('bone-pile', -4.6, -3.5);
put('candle-cluster', -4.5, -6.3);
put('candle-cluster', -7.4, -3.5);
put('chains', -6.6, -6.7, { yaw: 90 });
// NE chamber: two tombs.
put('sarcophagus', 4.4, -5.6); put('sarcophagus', 6.9, -4.2, { yaw: 90 });
put('gravestone', 6.2, -6.4);
put('urn', 2.4, -5.8);
put('candle-cluster', 5.6, -4.3); put('candle-cluster', 3.4, -4.4);
// The north corridor is the way in, so it stays clear except for a lamp and a bone pile.
put('bone-pile', -1.7, -4.6);
put('candle-cluster', -0.35, -5.4);
// The hall.
put('rubble', -4.8, 0.6); put('bone-pile', 4.4, -1.4);
put('candle-cluster', -4.4, 1.4); put('candle-cluster', 4.4, 1.4);
put('gravestone', -3.4, -0.4, { yaw: 90 });
// The SW ossuary.
put('bone-pile', -7, 4.0); put('bone-pile', -5.2, 4.2); put('bone-pile', -7, 6.2);
put('skeleton', -6, 5.1, { yaw: 90 });
put('urn', -7.4, 5.0);
put('candle-cluster', -5.8, 4.2); put('candle-cluster', -6.4, 6.4);
// The south chamber.
put('rubble', -1.4, 5.2); put('bone-pile', 1.4, 5.6);
put('candle-cluster', 0.4, 3.4); put('candle-cluster', -2.4, 6.4);
// The SE tomb.
put('sarcophagus', 6.2, 5.9);
put('gravestone', 7.4, 4.3);
put('skeleton', 6.6, 4.4, { yaw: 90 });
put('chains', 6.6, 3.4, { yaw: 270 });
put('candle-cluster', 7.4, 5.6); put('candle-cluster', 4.6, 4.2);
put('bone-pile', 4.4, 5.6);

const fmt = (p) => {
  const [x, y, z] = p.at;
  const num = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''));
  return `  { asset: '${p.asset}', at: [${num(x)}, ${num(y)}, ${num(z)}]${p.yaw ? `, yaw: ${p.yaw}` : ''}${p.scale ? `, scale: ${p.scale}` : ''} },`;
};
writeFileSync('scenes/maps/catacombs.ts', `// GENERATED by scripts/design-catacombs.mjs — edit the generator, not this file.
import type { Place } from '../chibi-quest.js';
export function places(): Place[] {
  return [
${places.map(fmt).join('\n')}
  ];
}
`);
const tally = {};
for (const p of places) tally[p.asset] = (tally[p.asset] ?? 0) + 1;
const ascii = grid.map((row) => row.replace(/\./g, '#')).join('\n');
writeFileSync('docs/map-mockups/catacombs.md', `# Catacombs map

Generated by scripts/design-catacombs.mjs. 16 m x 14 m, 8 x 7 cells of 2 m. F = floor.

\`\`\`
${ascii}
\`\`\`

Scale: 1 cell is 2 m. The floor slab top is y = 0. Every prop and every wall stands on it.

Entrances: the north corridor at x = -1, z = -7 is the way in. An arch marks its mouth. The
four other corridors carry an arch and an iron gate: NW (-5, -1), NE (5, -1), W (-5, 1),
E (5, 1).

Zones: the hall runs east to west with a round cobble apron at the centre, the glowing brazier
on it, and candles at its rim; the NW crypt holds one sarcophagus and a statue; the NE chamber
holds two tombs; the SW chamber is the ossuary; the SE chamber is the tomb; the south chamber is
a small store. A blind arcade of round arches stands against the walls, each with a moss bed, a
bone pile and a candle, and a chain on the floor beside it.

Palette: warm sandstone walls on pale cream marble slabs, after docs/map-mockups/catacombs.jpg.

Limits: the arch, the sarcophagus, the cell bars, the rubble and the chains keep the cool
blue-slate stone of the crypt kit, so they read cooler than the walls. No catacomb asset has a
colour option, so the palette comes from the choice of assets only.

Pieces: ${places.length}
${Object.entries(tally).map(([k, v]) => `- ${k}: ${v}`).join('\n')}
`);
console.log(ascii, '\ncells', cells, 'walls', walls.length, 'pieces', places.length);
