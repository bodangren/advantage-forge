// Writes game-set-draft.md from recount.json.
// Run from the repository root: node measure/runs/riven_game_set_20261009/gen-draft.mjs
import fs from 'node:fs';

const DIR = 'measure/runs/riven_game_set_20261009';
const r = JSON.parse(fs.readFileSync(`${DIR}/recount.json`, 'utf8'));

const RIVEN_COLORS = {
  'stone-grey': '#7d7a72', 'dark-slate': '#3c4248', 'slate-blue': '#4a5560',
  'moss-green': '#5a6b45', 'deep-forest': '#39483a', olive: '#6b6b45',
  'dried-grass': '#8a7a4a', 'earth-brown': '#6b5540', 'dark-earth': '#4a3b2c',
  clay: '#8a5a44', timber: '#7a5a3a', 'dark-timber': '#4e3826',
  bronze: '#8a6a3a', 'dark-bronze': '#5e4728', 'dark-cloth': '#33302e',
  charcoal: '#262626', bone: '#b5a98a', iron: '#5a5a5c', rust: '#7a4a34',
  'deep-water': '#34495a', burgundy: '#5e3434', 'muted-gold': '#9a8a55',
  'pale-linen': '#a89a80',
};
const HERO_FAMILIES = new Set(['heroes', 'enemies', 'npcs', 'monsters']);
const characters = r.rows.filter((x) => HERO_FAMILIES.has(x.family));
const world = r.rows.filter((x) => !HERO_FAMILIES.has(x.family));
const TWO_D_ONLY = new Set(r.rows.filter((x) => x.loadedBy.length === 0 && HERO_FAMILIES.has(x.family)).map((x) => x.id));
const palette = (p) => p.join(', ');
const budget = (x) => (x.triangles == null ? 'unbuilt' : `${x.triangles.toLocaleString('en-US')}`);

const L = [];
const push = (...lines) => L.push(...lines);

push(
  '# Riven Lands game set brief (draft)',
  '',
  'Status: draft. It comes from the Phase 1 recount of 2026-12-22. It becomes `packs/riven-lands/briefs/game-set.md`.',
  'Track: `riven_game_set_20261009`. The parent deliverable: the Riven Lands treatment of every asset the games and the avatar pack load.',
  '',
  '## Scope and counts',
  '',
  `- Game rows in the spec: ${r.spec.gameRows} (${r.spec.families.map((f) => `${f.family} ${f.count}`).join(', ')}). The table below has one row for each.`,
  `- Distinct models loaded by the game manifests today: ${r.games.distinctModels} over ${r.games.count} manifests.`,
  `- 2D sprite pack: ${r.pack2d.files} files, ${r.pack2d.actors} actor names, ${Object.values(r.pack2d.presets).reduce((n, p) => n + p.length, 0)} presets on ${r.pack2d.presetActors.length} actors (${r.pack2d.presetActors.join(', ')}).`,
  `- Avatar catalog: ${r.avatar.ready} ready rows. The spec says ${r.spec.avatarReady}.`,
  '- Sunken vault: `scenes/sunken-vault.ts` is present. `vault-places.ts` stays unchanged (`src/games/shared/battle/vault-places.ts`).',
  '',
  '## Differences from the spec',
  '',
  'The script `recount.mjs` writes these from the sources. Details: `recount-report.md`.',
  '',
  '| Item | Spec | Source today | Detail | File |',
  '| --- | --- | --- | --- | --- |',
  ...r.differences.map((d) => `| ${d.item} | ${d.spec} | ${d.actual} | ${d.detail} | \`${d.file}\` |`),
  '',
  'Scope note: the spec scope table lists 89 rows. The manifests load 13 models that the table does not list. This draft keeps the 89 requested rows in the main tables. The appendix gives the 13 extra models. A scope decision must say whether they join this track.',
  '',
  '## Rules used in the tables',
  '',
  '- **Source path:** `assets/<id>.ts`, or `assets/parts/<id>.ts` when the source is a part. Every path in the table exists.',
  '- **Kind:** the `*-kind` part module that the source imports. When the source imports no kind, the cell names its other part modules, or says `own shapes`.',
  '- **Palette:** `recount.mjs` maps each hex color of the source to the nearest named Riven color. It ranks the names by use, keeps up to six, and pads to three with the family default. The named Riven palette: ' +
    Object.entries(RIVEN_COLORS).map(([n, h]) => `${n} (${h})`).join(', ') + '.',
  '- **Triangle budget:** the triangle count of the built Chibi Quest GLB in `out/<id>/stats.json`. All 89 rows have that file on 2026-12-22. When a build is absent, the builder records the budget from its first fast build before the port, and the review uses that number.',
  '- **Riven reference:** `reference-designs/<folder>` when a folder names the row, else the shared hamlet mockup `docs/hamlet-mockups/riven-lands-v2.png` when `docs/hamlet-mockups/components.tsv` lists the row, else none.',
  '',
  `## Characters (${characters.length} rows)`,
  '',
  '| Id | Family | Chibi Quest source | Kind | Palette | Triangle budget |',
  '| --- | --- | --- | --- | --- | ---: |',
  ...characters.map((x) => `| ${x.id}${TWO_D_ONLY.has(x.id) ? ' (2D pack only)' : ''} | ${x.family} | \`${x.source}\` | ${x.kind} | ${palette(x.palette)} | ${budget(x)} |`),
  '',
  `## World assets (${world.length} rows)`,
  '',
  '| Id | Family | Chibi Quest source | Kind | Palette | Triangle budget | Riven reference |',
  '| --- | --- | --- | --- | --- | ---: | --- |',
  ...world.map((x) => `| ${x.id}${x.id === 'lantern' ? ' (catalog: equipment/tools and props/furniture)' : ''} | ${x.family} | \`${x.source}\` | ${x.kind} | ${palette(x.palette)} | ${budget(x)} | ${x.rivenReference ? `\`${x.rivenReference}\`` : 'none'} |`),
  '',
  '## Kinds to port, in build order',
  '',
  '1. `humanoid-kind` (`packs/riven-lands/assets/parts/humanoid-kind.ts`): present from `riven_base_character_20261009`. It serves `avatar-base` and the knight.',
  '2. `goblin-kind` (`packs/riven-lands/assets/parts/goblin-kind.ts`): present. It serves `goblin-warrior`. PORTING.md says a later task must change its shapes to match the adult turnaround.',
  '3. `dragon-kind`: for `dragon-fire`. To port.',
  '4. `bat-kind`: for `giant-bat`. To port.',
  '5. `griffin-kind`: for `griffin`. To port.',
  '6. `slime-kind`: for `slime`. To port.',
  '',
  '`mimic` imports no kind. It uses its own shapes. The other characters import no kind either. They import equipment part modules and build their figures with own shapes.',
  '',
  '## Avatar pieces by slot',
  '',
  'The order follows the plan: head, mainhand, offhand, chest, hair, hands, back, feet, waist, shoulders. Slots marked `*` are outside the spec slot table.',
  '',
  '| Slot | Ready rows | Ids |',
  '| --- | ---: | --- |',
  ...['head', 'mainhand', 'offhand', 'chest', 'hair', 'hands', 'back', 'feet', 'waist', 'shoulders', ...Object.keys(r.avatar.bySlot).filter((s) => !['head', 'mainhand', 'offhand', 'chest', 'hair', 'hands', 'back', 'feet', 'waist', 'shoulders'].includes(s))].map((slot) => {
    const ids = r.avatar.bySlot[slot] || [];
    const inSpec = slot in r.spec.avatarSlots;
    return `| ${slot}${inSpec ? '' : ' *'} | ${ids.length}${inSpec ? '' : ' *'} | ${ids.join(', ')} |`;
  }),
  '',
  `Total: ${r.avatar.ready} ready rows. The spec table covers ${r.spec.avatarReady}.`,
  '',
  '## Review batches',
  '',
  `Build order: props, architecture, nature, then the lantern. Each batch has 5 to 12 rows. ${r.batches.length} batches.`,
  '',
  '| Batch | Family | Rows | Count |',
  '| ---: | --- | --- | ---: |',
  ...r.batches.map((b) => {
    const fams = [...new Set(b.rows.map((x) => x.family))];
    return `| ${b.batch} | ${fams.join(' + ')} | ${b.rows.map((x) => x.id).join(', ')} | ${b.rows.length} |`;
  }),
  '',
  'The equipment family has one row, the lantern. It joins the last nature batch, so that batch has 8 rows. Every other batch holds one family.',
  '',
  '## Appendix: models loaded by the manifests outside the spec table',
  '',
  `These ${r.extras.length} models appear in \`MODELS_3D\`. The spec table does not list them.`,
  '',
  '| Id | Family (catalog) | Chibi Quest source | Kind | Palette | Triangle budget | Loaded by |',
  '| --- | --- | --- | --- | --- | ---: | --- |',
  ...r.extras.map((x) => `| ${x.id} | ${x.family} | \`${x.source}\` | ${x.kind} | ${palette(x.palette)} | ${budget(x)} | ${x.loadedBy.join(', ')} |`),
  '',
);

fs.writeFileSync(`${DIR}/game-set-draft.md`, L.join('\n'));
console.log(`wrote ${DIR}/game-set-draft.md with ${r.rows.length} rows, ${r.batches.length} batches`);
