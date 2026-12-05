#!/usr/bin/env node
// Mausoleum map designer: a 12 m x 12 m pale stone terrace, after docs/map-mockups/mausoleum.jpg.
// North = -Z, east = +X. The look: a cream marble tile floor, a regular cream marble post
// balustrade with a low rail, a cream sandstone north wall with a dark iron gate framed by
// pale piers and a lintel, a cream marble tomb on a three-step plinth in the centre, pale
// statues, and candles at the tomb and the gatehouse. One clean flight of front steps
// descends from the centre gap in the south balustrade.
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
// Balustrade post: one clean vertical stack of marble slabs on the floor, 0.68 m square,
// 1.2 m tall with a wider cap slab on top. No rotation and no offset between courses.
const post = (x, z) => { slab(x, z, 0.3, 0.34); slab(x, z, 0.6, 0.34); slab(x, z, 0.9, 0.34); slab(x, z, 1.2, 0.42); };
// Low rail between posts: two marble slab courses, top at 0.45 m.
const rail = (x, z) => { slab(x, z, 0.3, 0.38); slab(x, z, 0.45, 0.38); };
// Gatehouse pier: a tall marble slab stack, 0.8 m square, top at 3.0 m.
const pier = (x, z) => { for (let k = 1; k <= 10; k++) slab(x, z, 0.3 * k, 0.4); };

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
for (const [tx, tz, yaw] of [[-3.6, 3.6, 0], [3.6, 3.9, 0]]) {
  for (const c of [{ s: 0.6, y: 0.3 }, { s: 0.5, y: 0.55 }, { s: 0.62, y: 0.75 }]) {
    for (const dx of [-c.s, c.s]) slab(tx + dx, tz, c.y, c.s, yaw);
  }
}

// Balustrade: a regular post balustrade on the south, west and east sides, as the mockup
// shows. Posts stand every 1.35 m on the floor line at 5.4 m. A low rail joins each pair
// of posts. The north side is the sandstone wall. The south run keeps a centre gap for
// the front steps. Corner posts are shared between runs. No slab rotates or offsets.
const RUN = [-5.4, -4.05, -2.7, -1.35, 0, 1.35, 2.7, 4.05, 5.4];
for (const z of RUN) { post(-5.4, z); post(5.4, z); }
for (let i = 0; i + 1 < RUN.length; i++) { const m = (RUN[i] + RUN[i + 1]) / 2; rail(-5.4, m); rail(5.4, m); }
for (const x of [-4.05, -2.7, -1.35, 1.35, 2.7, 4.05]) post(x, 5.4);
for (const [a, b] of [[-5.4, -4.05], [-4.05, -2.7], [-2.7, -1.35], [1.35, 2.7], [2.7, 4.05], [4.05, 5.4]]) rail((a + b) / 2, 5.4);

// North wall: two courses of cream sandstone wall. The gate bay piece at x = 3 (spans
// x 2..4) has no ground course piece, so the dark iron gate stands in a pale opening
// under the upper course. Two pale piers taller than the wall flank the gate. A pale
// lintel row across the pier tops frames the gate as a small gatehouse.
for (const x of [-5, -3, -1, 1, 3, 5]) { if (x !== 3) put('sandstone-wall', x, -5.85); }
for (const x of [-5, -3, -1, 1, 3, 5]) put('sandstone-wall', x, -5.85, { y: 1.5 });
for (const x of [1.95, 4.05]) pier(x, -5.85);
for (const x of [2.05, 3.0, 3.95]) slab(x, -5.85, 3.3, 0.5);
// Gatehouse: a cream platform two courses tall in front of the gate, one pale step row
// below the platform, candle clusters on the platform, statues flanking the steps.
for (const x of [2.4, 3.6]) for (const z of [-5.2, -4.6, -4.0]) { slab(x, z, 0.15, 0.6); slab(x, z, 0.3, 0.6); }
for (const x of [2.4, 3.6]) slab(x, -3.0, 0.15, 0.6);
put('gate', 3.0, -5.85, { y: 0.3, scale: 1.4 });
for (const x of [2.1, 3.9]) put('candle-cluster', x, -4.3, { y: 0.3, scale: 1.2 });
for (const x of [1.4, 4.6]) put('statue', x, -2.9, { scale: 0.6 });

// Pale statues: four at the plinth corners and rows along the side balustrades, facing
// the hall centre as the mockup figures face the central tomb.
for (const x of [-1.8, 1.8]) for (const z of [-1.2, 1.2]) put('statue', x, z, { y: 0.15, yaw: x < 0 ? 90 : 270, scale: 0.5 });
for (const z of [-2.4, 0, 2.4]) put('statue', -4.5, z, { yaw: 90, scale: 0.6 });
for (const z of [0, 2.4]) put('statue', 4.5, z, { yaw: 270, scale: 0.6 });

// Front steps: one clean straight flight centred in the south gap. Two wide cream marble
// treads descend south from the terrace edge. The flight width matches the gap width.
for (const dx of [-0.5, 0.5]) slab(dx, 6.3, -0.15, 0.5);
for (const dx of [-0.5, 0.5]) slab(dx, 7.1, -0.3, 0.5);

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
- Balustrade: a regular cream marble post balustrade on the south, west and east. Posts are
  0.68 m square stacks, 1.2 m tall with cap slabs, every 1.35 m. A low rail, top at 0.45 m,
  joins each pair of posts. The south run keeps a centre gap for the front steps.
- North wall: two courses of cream sandstone wall. The gate bay stands open under the upper
  course. Two pale marble piers taller than the wall flank the gate, with a lintel row across.
- Gatehouse: a cream platform two courses tall, one pale step row below it, the dark iron
  gate, candle clusters on the platform, and two statues flanking the steps.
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
blue-grey still. So the posts and piers are stacks of cream marble slabs.
No pale coffin exists. The sarcophagus is dark blue, so the three tombs use marble slabs.
No pale urn exists. The grey urn renders dark at map distance, so the gatehouse uses candles.
No pink piece exists. Cream marble and warm candle flames carry the soft accents.
The floor is warm cream marble. The mockup floor is pale blue-grey tile.
The gatehouse frame is square piers and a flat lintel, with no arch surround.
The mockup spiral figures have no match. Pale knight statues stand in their place.
The mockup caps are rounded pillow blocks. Slab caps carry that read only partly.
The sandstone wall shows a thin teal band. The mockup has no teal band.

## Tally (${total} pieces)
${Object.entries(tally).map(([k, v]) => `- ${k}: ${v}`).join('\n')}
`;
writeFileSync('docs/map-mockups/mausoleum.md', doc);
console.log(total, tally);
