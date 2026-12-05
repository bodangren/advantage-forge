#!/usr/bin/env node
// Mausoleum map designer: a 12 m x 12 m pale stone terrace, after docs/map-mockups/mausoleum.jpg.
// North = -Z, east = +X. The look: a cream marble tile floor, a low cream marble balustrade
// with pale marble slab pillars, a cream sandstone north wall with a dark iron gate on a
// stepped platform, a cream marble tomb on a three-step plinth in the centre, pale statues,
// and candles at the tomb and the gatehouse. Front steps descend from a gap in the south
// balustrade.
import { writeFileSync } from 'node:fs';

const places = [];
const tally = {};
const put = (asset, x, z, o = {}) => {
  const p = { asset, at: [x, o.y ?? 0, z] };
  if (o.yaw) p.yaw = o.yaw;
  if (o.scale && o.scale !== 1) p.scale = o.scale;
  places.push(p);
  tally[asset] = (tally[asset] ?? 0) + 1;
};
const slab = (x, z, y, s, yaw) => put('marble-floor', x, z, { y, scale: s, yaw });
// A pale square pillar built from marble slabs on a surface at surfY. Each course is one
// full slab thick, so the top of course k sits 0.3 m above the surface below it. A wider
// cap slab closes the top. The pillar top is surfY + 0.3 * (n + 1).
const pillar = (x, z, surfY, w, n, capW) => {
  for (let k = 0; k < n; k++) slab(x, z, surfY + 0.3 * (k + 1), w);
  slab(x, z, surfY + 0.3 * (n + 1), capW);
};

// Floor: cream marble tiles, 2 m slabs on a 2 m grid, six by six, so the hall spans
// x -6..6 and z -6..6. A floor slab top sits at the placed y.
for (const x of [-5, -3, -1, 1, 3, 5]) for (const z of [-5, -3, -1, 1, 3, 5]) slab(x, z, 0, 1);

// Central plinth: three cream marble steps, then the tomb. A marble slab is 0.3 m thick
// with its top at the placed y, so a course at y = 0.15 stands 0.15 m above the floor.
for (const x of [-1.8, -0.6, 0.6, 1.8]) for (const z of [-1.2, 0, 1.2]) slab(x, z, 0.15, 0.6);
for (const x of [-1.2, 0, 1.2]) for (const z of [-0.6, 0.6]) slab(x, z, 0.3, 0.6);
for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) slab(x, z, 0.45, 0.6);
// Tomb: a cream marble coffin, 2.4 m long, with a wider lid, on the top step.
for (const dx of [-0.6, 0.6]) slab(dx, 0, 0.63, 0.6);
for (const dx of [-0.5, 0.5]) slab(dx, 0, 0.78, 0.5);
for (const dx of [-0.62, 0.62]) slab(dx, 0, 0.93, 0.62);
// Four candle clusters on the top step, beside the tomb.
for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) put('candle-cluster', x, z, { y: 0.45, scale: 1.4 });

// Two small cream tombs in the south half, where the mockup shows its side tombs.
for (const [tx, tz, yaw] of [[-3.5, 3.5, 10], [3.6, 3.8, -10]]) {
  for (const c of [{ s: 0.6, y: 0.3 }, { s: 0.5, y: 0.55 }, { s: 0.62, y: 0.75 }]) {
    for (const dx of [-c.s, c.s]) slab(tx + dx, tz, c.y, c.s, yaw);
  }
}

// Balustrade: a low cream marble parapet (two courses, top at 0.6 m) with pale marble
// pillars on the cap. The north side is the sandstone wall, so the parapet runs on the
// south, west and east only. The south parapet keeps a centre gap for the entry steps.
const par = (x, z) => { slab(x, z, 0.3, 0.52); slab(x, z, 0.6, 0.58); };
for (let x = -5.4; x <= 5.41; x += 1.0) { if (x > -0.9 && x < 1.1) continue; par(x, 5.4); }
for (let z = -5.0; z <= 4.51; z += 1.0) { par(-5.4, z); par(5.4, z); }
// Pillars on the parapet cap every 1.35 m, with a pair flanking the south entry gap,
// plus tall north corners. The mockup balustrade pillars stand close with wide caps.
for (const x of [-5.4, -4.05, -2.7, -1.35, 1.45, 2.8, 4.1, 5.4]) pillar(x, 5.4, 0.6, 0.28, 1, 0.38);
for (const z of [-4.05, -2.7, -1.35, 0, 1.35, 2.7, 4.05]) { pillar(-5.4, z, 0.6, 0.28, 1, 0.38); pillar(5.4, z, 0.6, 0.28, 1, 0.38); }
for (const x of [-5.5, 5.5]) pillar(x, -5.5, 0, 0.34, 4, 0.44);

// North wall: two courses of cream sandstone wall. The gate bay piece at x = 3 (spans
// x 2..4) has no ground course piece, so the dark iron gate stands in a pale opening
// under the upper course. Pale marble jamb pillars flank the gate at the opening edges.
for (const x of [-5, -3, -1, 1, 3, 5]) { if (x !== 3) put('sandstone-wall', x, -5.85); }
for (const x of [-5, -3, -1, 1, 3, 5]) put('sandstone-wall', x, -5.85, { y: 1.5 });
for (const x of [1.95, 4.05]) pillar(x, -5.85, 0, 0.4, 4, 0.5);
// Gatehouse: a cream platform two courses tall in front of the gate, with candle
// clusters on it and statues at its foot.
for (const x of [2.4, 3.6]) for (const z of [-5.2, -4.6, -4.0]) { slab(x, z, 0.15, 0.6); slab(x, z, 0.3, 0.6); }
put('gate', 3.0, -5.85, { y: 0.3, scale: 1.15 });
for (const x of [2.1, 3.9]) put('candle-cluster', x, -4.3, { y: 0.3, scale: 1.2 });
for (const x of [2.0, 4.0]) put('statue', x, -3.0, { scale: 0.6 });

// Pale statues: four at the plinth corners and rows along the side balustrades, facing
// the hall centre as the mockup figures face the central tomb.
for (const x of [-1.8, 1.8]) for (const z of [-1.2, 1.2]) put('statue', x, z, { y: 0.15, yaw: x < 0 ? 90 : 270, scale: 0.5 });
for (const z of [-2.4, 0, 2.4]) put('statue', -4.5, z, { yaw: 90, scale: 0.6 });
for (const z of [0, 2.4]) put('statue', 4.5, z, { yaw: 270, scale: 0.6 });

// Front steps: two wide cream marble steps descend south from the terrace edge at the
// south gap. Each step is a pair of slabs across the gap width.
for (const dx of [-0.6, 0.6]) slab(dx, 6.25, -0.2, 0.6);
for (const dx of [-0.6, 0.6]) slab(dx, 7.25, -0.4, 0.6);

const total = places.length;
const src = `// GENERATED by scripts/design-mausoleum.mjs — edit the generator, not this file.\nimport type { Place } from '../chibi-quest.js';\nexport function places(): Place[] { return ${JSON.stringify(places)}; }\n`;
writeFileSync('scenes/maps/mausoleum.ts', src);
const doc = `# Mausoleum map

Generated by scripts/design-mausoleum.mjs. 12 m x 12 m pale stone terrace (x -6..6, z -6..6),
after docs/map-mockups/mausoleum.jpg.

## Layout
- Floor: 6x6 cream marble-floor tiles, each 2 m.
- Plinth: three cream marble steps in the centre, then a cream marble tomb with a wider lid.
  Four candle clusters stand beside the tomb on the top step.
- Side tombs: two small cream tombs in the south half.
- Balustrade: a low cream marble parapet (two courses, top at 0.6 m) on the south, west and
  east, with pale marble slab pillars on the cap every 1.35 m and a pair at the entry gap. A centre gap
  in the south parapet carries two wide cream steps down from the terrace edge.
- North wall: two courses of cream sandstone wall. The gate bay stands open under the upper
  course. Marble jamb pillars flank the dark iron gate on its platform.
- Gatehouse: a cream platform two courses tall, the dark iron gate, candle clusters on the
  platform, and two statues at its foot.
- Statues: pale grey knights at the plinth corners and along the side balustrades.

## Palette
Cream marble floor, balustrade, pillars, plinth and tombs; cream sandstone north wall with a
thin teal band; pale grey statues; one dark iron gate; warm candle flames. The mockup is pale
cool grey-blue with white caps and soft pink accents. The kit has no pink piece.

## Limits
No placed asset offers a colour slot. The palette comes from the choice of assets only.
No pale stone wall exists. The plaster wall is timber framed with brown beams. The city wall
is a full 3.1 m section with a back stair, so it blocks the hall cutaway. The sandstone wall
is the pale wall piece, so the north wall uses it and the low sides use the balustrade.
No pale pillar piece exists. The column, the archway and the urn are mid grey stone on paper,
about #6f7680. In the scene light they render dark blue-grey. The pillar asset is darker
blue-grey still. So the pillars and jambs are stacks of cream marble slabs.
No pale coffin exists. The sarcophagus is dark blue, so the three tombs use marble slabs.
No pale urn exists. The grey urn renders dark at map distance, so the gatehouse uses candles.
No pink piece exists. Cream marble and warm candle flames carry the soft accents.
The floor is warm cream marble. The mockup floor is pale blue-grey tile.
The gate is a bare iron portcullis in a square opening, with no arch surround.
The mockup spiral figures have no match. Pale knight statues stand in their place.
The mockup caps are rounded pillow blocks. Slab caps carry that read only partly.
The sandstone wall shows a thin teal band. The mockup has no teal band.

## Tally (${total} pieces)
${Object.entries(tally).map(([k, v]) => `- ${k}: ${v}`).join('\n')}
`;
writeFileSync('docs/map-mockups/mausoleum.md', doc);
console.log(total, tally);
