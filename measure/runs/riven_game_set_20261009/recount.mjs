// Phase 1 recount for track riven_game_set_20261009.
// Reads the sources, counts the game rows, the 2D pack actors and presets, and the avatar pieces.
// Writes recount.json and recount-report.md next to this script.
// Run from the repository root: node measure/runs/riven_game_set_20261009/recount.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RUN_DIR = 'measure/runs/riven_game_set_20261009';
const SPEC = 'measure/tracks/riven_game_set_20261009/spec.md';
const GAMES_DIR = 'src/games';
const PACK_2D = 'demo/public/assets/apk/primary-chibi-2d/v1/pack.json';
const AVATAR = 'docs/avatar-catalog.tsv';
const CATALOG = 'docs/fantasy-world-asset-catalog.tsv';
const HAMLET = 'docs/hamlet-mockups/components.tsv';
const REF_DIR = 'reference-designs';
const out = (p) => path.join(ROOT, p);
const exists = (p) => fs.existsSync(out(p));
const read = (p) => fs.readFileSync(out(p), 'utf8');

// ---------------------------------------------------------------- the spec
const specText = read(SPEC);
const specFamilies = [];
for (const line of specText.split('\n')) {
  const m = line.match(/^\| (heroes|enemies|npcs|monsters|props|architecture|nature|equipment) \| (\d+) \| (.*) \|$/);
  if (!m) continue;
  const raw = m[3].split(',').map((s) => s.trim());
  const names = raw.map((s) => s.replace(/\s*\((?:2D pack only|kit piece)\)$/, ''));
  const kits = raw.filter((s) => /\(kit piece\)$/.test(s)).map((s) => s.replace(/\s*\(kit piece\)$/, ''));
  specFamilies.push({ family: m[1], count: Number(m[2]), names, kits });
}
const specRows = specFamilies.flatMap((f) => f.names.map((name) => ({ name, family: f.family })));
const specTotal = specRows.length;

const avatarLine = specText.match(/the (\d+) `ready` rows[^\n]*\(([^)]*)\)/);
const specAvatarTotal = Number(avatarLine[1]);
const specAvatarSlots = {};
for (const m of avatarLine[2].matchAll(/([a-z-]+) (\d+)/g)) specAvatarSlots[m[1]] = Number(m[2]);

const specTotalRow = specText.match(/\| \*\*Total\*\* \| \*\*(\d+)\*\* \| (.*) \|/);
const specLoaded = Number((specTotalRow[2].match(/(\d+) models that the game manifests load/) || [])[1]);
const spec2dOnly = Number((specTotalRow[2].match(/(\d+) heroes for the 2D pack only/) || [])[1]);

// ---------------------------------------------------------------- game manifests
const gameDirs = fs.readdirSync(out(GAMES_DIR)).filter((d) => fs.statSync(out(`${GAMES_DIR}/${d}`)).isDirectory());
const games = [];
const modelUses = new Map();
for (const d of gameDirs) {
  const p = `${GAMES_DIR}/${d}/manifest.ts`;
  if (!exists(p)) continue;
  const text = read(p);
  const m = text.match(/export const MODELS_3D[^=]*=\s*\[([\s\S]*?)\];/);
  if (!m) continue;
  const models = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  games.push({ id: d, models });
  for (const n of models) {
    if (!modelUses.has(n)) modelUses.set(n, []);
    modelUses.get(n).push(d);
  }
}
const loadedNames = [...modelUses.keys()].sort();
const loadedSet = new Set(loadedNames);
const specSet = new Set(specRows.map((r) => r.name));

// ---------------------------------------------------------------- the 2D sprite pack
const pack2d = JSON.parse(read(PACK_2D));
const fileIds = Object.keys(pack2d.files);
const baseActors = new Set();
const presets = new Map();
for (const id of fileIds) {
  const [actorPart] = id.split('.');
  const [actor, preset] = actorPart.split('@');
  baseActors.add(actor);
  if (preset) {
    if (!presets.has(actor)) presets.set(actor, new Set());
    presets.get(actor).add(preset);
  }
}
const presetCount = [...presets.values()].reduce((n, s) => n + s.size, 0);

// ---------------------------------------------------------------- avatar catalog
const avatarLines = read(AVATAR).trim().split('\n');
const avatarHeader = avatarLines[0].split('\t');
const avatarRows = avatarLines.slice(1).map((l) => {
  const cells = l.split('\t');
  return Object.fromEntries(avatarHeader.map((h, i) => [h, cells[i] ?? '']));
});
const avatarReady = avatarRows.filter((r) => r.status === 'ready');
const avatarBySlot = new Map();
for (const r of avatarReady) {
  if (!avatarBySlot.has(r.slot)) avatarBySlot.set(r.slot, []);
  avatarBySlot.get(r.slot).push(r.id);
}
const avatarOther = {};
for (const r of avatarRows) if (r.status !== 'ready') avatarOther[r.status] = (avatarOther[r.status] || 0) + 1;

// ---------------------------------------------------------------- catalog and hamlet
const catalogByName = new Map();
for (const line of read(CATALOG).trim().split('\n').slice(1)) {
  const cells = line.split('\t');
  const n = cells[0].split('/').pop();
  if (!catalogByName.has(n)) catalogByName.set(n, []);
  catalogByName.get(n).push({ id: cells[0], family: cells[1] });
}
const hamletIds = new Set(read(HAMLET).trim().split('\n').slice(1).map((l) => l.split('\t')[0]));
const hamletNames = new Set([...hamletIds].map((id) => id.split('/').pop()));
const refDirs = fs.readdirSync(out(REF_DIR)).filter((d) => fs.statSync(out(`${REF_DIR}/${d}`)).isDirectory());
const specificRef = (name) => {
  const n = name.split('-');
  const hit = refDirs.filter((d) => {
    const t = d.split('-');
    for (let i = 0; i + n.length <= t.length; i++) {
      if (n.every((x, j) => t[i + j] === x)) return true;
    }
    return false;
  });
  return hit.length ? `reference-designs/${hit.sort()[0]}` : null;
};

// ---------------------------------------------------------------- the Riven palette
const RIVEN_COLORS = [
  ['stone-grey', '#7d7a72'],
  ['dark-slate', '#3c4248'],
  ['slate-blue', '#4a5560'],
  ['moss-green', '#5a6b45'],
  ['deep-forest', '#39483a'],
  ['olive', '#6b6b45'],
  ['dried-grass', '#8a7a4a'],
  ['earth-brown', '#6b5540'],
  ['dark-earth', '#4a3b2c'],
  ['clay', '#8a5a44'],
  ['timber', '#7a5a3a'],
  ['dark-timber', '#4e3826'],
  ['bronze', '#8a6a3a'],
  ['dark-bronze', '#5e4728'],
  ['dark-cloth', '#33302e'],
  ['charcoal', '#262626'],
  ['bone', '#b5a98a'],
  ['iron', '#5a5a5c'],
  ['rust', '#7a4a34'],
  ['deep-water', '#34495a'],
  ['burgundy', '#5e3434'],
  ['muted-gold', '#9a8a55'],
  ['pale-linen', '#a89a80'],
];
const hexToRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const RIVEN_RGB = RIVEN_COLORS.map(([n, h]) => [n, hexToRgb(h)]);
const nearestRiven = (hex) => {
  const [r, g, b] = hexToRgb(hex);
  let best = null;
  let bestD = Infinity;
  for (const [n, [r2, g2, b2]] of RIVEN_RGB) {
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
};
const FAMILY_DEFAULTS = {
  heroes: ['earth-brown', 'dark-slate', 'bronze', 'dark-cloth'],
  enemies: ['earth-brown', 'dark-slate', 'bronze', 'dark-cloth'],
  npcs: ['earth-brown', 'dark-slate', 'bronze', 'dark-cloth'],
  monsters: ['earth-brown', 'dark-slate', 'bronze', 'dark-cloth'],
  props: ['timber', 'dark-earth', 'bronze'],
  architecture: ['stone-grey', 'dark-slate', 'timber', 'dark-earth'],
  nature: ['moss-green', 'dark-earth', 'stone-grey'],
  equipment: ['bronze', 'dark-timber', 'muted-gold'],
};
const paletteOf = (src, family) => {
  const counts = new Map();
  for (const m of src.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
    const h = m[0].toLowerCase();
    counts.set(h, (counts.get(h) || 0) + 1);
  }
  const byName = new Map();
  for (const [h, c] of counts) {
    const n = nearestRiven(h);
    byName.set(n, (byName.get(n) || 0) + c);
  }
  const ranked = [...byName.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([n]) => n);
  const names = ranked.slice(0, 6);
  for (const d of FAMILY_DEFAULTS[family] || FAMILY_DEFAULTS.props) {
    if (names.length >= 3) break;
    if (!names.includes(d)) names.push(d);
  }
  return names;
};

// ---------------------------------------------------------------- one row
const sourcePath = (name) => {
  if (exists(`assets/${name}.ts`)) return `assets/${name}.ts`;
  if (exists(`assets/parts/${name}.ts`)) return `assets/parts/${name}.ts`;
  return null;
};
const kindOf = (srcPath) => {
  if (!srcPath) return 'no source';
  const parts = [...read(srcPath).matchAll(/from '\.\/parts\/([^']+)\.js'/g)].map((m) => m[1]);
  const kinds = parts.filter((p) => p.endsWith('-kind'));
  if (kinds.length) return kinds.join(', ');
  if (parts.length) return `own shapes (parts: ${parts.join(', ')})`;
  return 'own shapes';
};
const budgetOf = (name) => {
  const p = `out/${name}/stats.json`;
  if (!exists(p)) return null;
  return JSON.parse(read(p)).triangles;
};
const familyOf = (name, prefer) => {
  if (prefer) return prefer;
  const rows = catalogByName.get(name);
  return rows ? rows[0].family : 'uncatalogued';
};
const rowOf = (name, family) => {
  const src = sourcePath(name);
  return {
    id: name,
    family: familyOf(name, family),
    source: src,
    sourceExists: Boolean(src),
    kind: kindOf(src),
    palette: src ? paletteOf(read(src), family) : [],
    triangles: budgetOf(name),
    loadedBy: modelUses.get(name) || [],
    catalogFamilies: (catalogByName.get(name) || []).map((r) => r.family),
    rivenReference: null,
  };
};

const rows = specRows.map((r) => rowOf(r.name, r.family));
const kitNames = new Set(specFamilies.flatMap((f) => f.kits));
const worldRows = rows.filter((r) => !['heroes', 'enemies', 'npcs', 'monsters'].includes(r.family));
for (const r of worldRows) {
  const specific = specificRef(r.id);
  r.rivenReference = specific || (hamletNames.has(r.id) ? 'docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)' : null);
}

// ---------------------------------------------------------------- review batches
const FAMILY_ORDER = ['props', 'architecture', 'nature', 'equipment'];
const CHUNKS = { props: [12, 8, 7], architecture: [9, 8, 8], nature: [8, 7] };
const sortedWorld = [];
for (const fam of FAMILY_ORDER) {
  const list = worldRows
    .filter((r) => r.family === fam)
    .sort((a, b) => (kitNames.has(a.id) - kitNames.has(b.id)) || a.id.localeCompare(b.id));
  sortedWorld.push(...list.map((r) => ({ id: r.id, family: fam })));
}
const batches = [];
let i = 0;
for (const fam of ['props', 'architecture', 'nature']) {
  for (const size of CHUNKS[fam]) {
    const take = sortedWorld.slice(i, i + size).filter((r) => r.family === fam);
    i += size;
    if (take.length) batches.push(take);
  }
}
const rest = sortedWorld.slice(i);
if (rest.length) {
  const last = batches[batches.length - 1];
  if (last && last.length + rest.length <= 12) last.push(...rest);
  else batches.push(rest);
}
const numberedBatches = batches.map((b, k) => ({ batch: k + 1, rows: b }));

// ---------------------------------------------------------------- extras
const extraNames = loadedNames.filter((n) => !specSet.has(n));
const extraRows = extraNames.map((n) => rowOf(n, null));

// ---------------------------------------------------------------- differences
const differences = [];
const notLoaded = specRows.filter((r) => !loadedSet.has(r.name)).map((r) => r.name);
differences.push({
  item: 'game rows',
  spec: specTotal,
  actual: `${loadedNames.length} loaded (+${loadedNames.length - specLoaded})`,
  detail: `the spec lists ${specLoaded} loaded models and ${spec2dOnly} heroes for the 2D pack only. The manifests load ${loadedNames.length} distinct models. ${extraNames.length} loaded models are not in the spec: ${extraNames.join(', ')}. The ${notLoaded.length} heroes are not loaded, as the spec says.`,
  file: 'src/games/*/manifest.ts',
});
differences.push({
  item: 'game manifests',
  spec: 28,
  actual: games.length,
  detail: `${games.length} game manifests declare MODELS_3D. The spec says 28 games.`,
  file: 'src/games/*/manifest.ts',
});
const specSlotSum = Object.values(specAvatarSlots).reduce((a, b) => a + b, 0);
const extraSlots = [...avatarBySlot.keys()].filter((s) => !(s in specAvatarSlots));
differences.push({
  item: 'avatar pieces',
  spec: specAvatarTotal,
  actual: avatarReady.length,
  detail: `the spec slot table sums to ${specSlotSum} and names ${Object.keys(specAvatarSlots).length} slots. The catalog has ${avatarReady.length} ready rows. Rows in slots outside the spec table: ${extraSlots.map((s) => `${s} ${avatarBySlot.get(s).length}`).join(', ')}.`,
  file: AVATAR,
});
differences.push({
  item: '2D pack',
  spec: 'no count in the spec',
  actual: `${fileIds.length} files, ${baseActors.size} actors, ${presetCount} presets on ${presets.size} actors`,
  detail: `the spec names presets only. The pack holds ${fileIds.length} files over ${baseActors.size} actor names and ${presets.size} preset actors.`,
  file: PACK_2D,
});

// ---------------------------------------------------------------- write the outputs
const result = {
  date: new Date().toISOString().slice(0, 10),
  spec: {
    gameRows: specTotal,
    families: specFamilies.map((f) => ({ family: f.family, count: f.count, rows: f.names.length })),
    loadedModels: specLoaded,
    heroes2dOnly: spec2dOnly,
    avatarReady: specAvatarTotal,
    avatarSlots: specAvatarSlots,
  },
  games: { count: games.length, distinctModels: loadedNames.length, perGame: games.map((g) => ({ id: g.id, models: g.models.length })) },
  pack2d: { files: fileIds.length, actors: baseActors.size, presetActors: [...presets.keys()].sort(), presets: Object.fromEntries([...presets].map(([a, s]) => [a, [...s].sort()])) },
  avatar: { totalRows: avatarRows.length, ready: avatarReady.length, other: avatarOther, bySlot: Object.fromEntries([...avatarBySlot].map(([s, ids]) => [s, ids])) },
  rows,
  extras: extraRows,
  batches: numberedBatches,
  differences,
};
fs.writeFileSync(out(`${RUN_DIR}/recount.json`), JSON.stringify(result, null, 2) + '\n');

const L = [];
L.push('# Phase 1 recount', '');
L.push(`Date: ${result.date}. Source files: \`src/games/*/manifest.ts\`, \`${PACK_2D}\`, \`${AVATAR}\`, \`${SPEC}\`.`, '');
L.push('## Counts', '');
L.push(`- Game rows in the spec: ${specTotal} (${specFamilies.map((f) => `${f.family} ${f.names.length}`).join(', ')}).`);
L.push(`- Distinct models loaded by the game manifests: ${loadedNames.length} over ${games.length} manifests.`);
L.push(`- Spec heroes that no manifest loads: ${notLoaded.join(', ')} (${notLoaded.length}).`);
L.push(`- Loaded models outside the spec list: ${extraNames.length} (${extraNames.join(', ')}).`);
L.push(`- 2D pack: ${fileIds.length} files, ${baseActors.size} actor names, ${presetCount} presets on ${presets.size} actors.`);
L.push(`- Avatar catalog ready rows: ${avatarReady.length} (the spec says ${specAvatarTotal}). Not ready: ${JSON.stringify(avatarOther)}.`);
L.push(`- Sunken vault scene: ${exists('scenes/sunken-vault.ts') ? 'present at `scenes/sunken-vault.ts`' : 'MISSING'}.`);
L.push('');
L.push('## Differences', '');
L.push('| Item | Spec | Source today | Detail | File |', '| --- | --- | --- | --- | --- |');
for (const d of differences) L.push(`| ${d.item} | ${d.spec} | ${d.actual} | ${d.detail} | \`${d.file}\` |`);
L.push('');
L.push('## Slots of the ready avatar rows', '');
L.push('| Slot | Ready rows | In the spec table |', '| --- | ---: | --- |');
for (const [s, ids] of [...avatarBySlot].sort((a, b) => b[1].length - a[1].length)) {
  L.push(`| ${s} | ${ids.length} | ${s in specAvatarSlots ? specAvatarSlots[s] : 'no'} |`);
}
L.push('');
fs.writeFileSync(out(`${RUN_DIR}/recount-report.md`), L.join('\n'));

console.log(`game rows: spec ${specTotal}, loaded ${loadedNames.length}, 2D-only ${notLoaded.length}, extra loaded ${extraNames.length}`);
console.log(`games with MODELS_3D: ${games.length}; distinct models: ${loadedNames.length}`);
console.log(`2D pack: ${fileIds.length} files, ${baseActors.size} actors, ${presetCount} presets`);
console.log(`avatar ready: ${avatarReady.length} (spec ${specAvatarTotal}); slots: ${[...avatarBySlot].map(([s, ids]) => s + ' ' + ids.length).join(', ')}`);
console.log(`batches: ${numberedBatches.length}`);
