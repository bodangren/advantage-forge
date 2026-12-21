import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const TREE = resolve(import.meta.dirname, 'tree');
const TEST = 'tests/riven-phase4-adversarial.test.ts';

const MUTANTS = [
  ['M1', 'packs/riven-lands/assets/parts/knight-armor.ts', "k.body('cape', cape.bone('cloak'), cloth);", "k.body('cape', cape, cloth);", 'ADV4-3 the knight bodies', 'the knight cape loses its cloak binding'],
  ['M2', 'packs/riven-lands/assets/parts/knight-armor.ts', "k.body('cape', cape.bone('cloak'), cloth);", "k.body('cape', cape.bone('chest'), cloth);", 'ADV4-3 the knight bodies', 'the knight cape binds to chest'],
  ['M3', 'packs/riven-lands/assets/parts/goblin-kind.ts', "detail: 0.003, bone: 'dagger' });", "detail: 0.003 });", 'ADV4-4 the goblin bodies', 'the goblin blade loses its dagger binding'],
  ['M4', 'packs/riven-lands/assets/parts/goblin-kind.ts', "'ear.L': { rotate: [0, 0, 4 * wave(p, 1, 0.35)] },", "'ear': { rotate: [0, 0, 4 * wave(p, 1, 0.35)] },", 'ADV4-9 the goblin clips', 'the goblin idle clip names a missing bone ear'],
  ['M5', 'packs/riven-lands/assets/parts/goblin-kind.ts', "'ear.L': { rotate: [0, 0, 4 * wave(p, 1, 0.35)] },", "'ear.L': { rotate: [0, 0, 400 * wave(p, 1, 0.35)] },", 'ADV4-9 the goblin clips', 'the goblin idle ear rotates 400 degrees'],
  ['M6', 'packs/riven-lands/assets/knight.ts', "add('hand.R', [5 * s, 0, 0]);", "add('hand.R', [5 * s, 0, 0]);\n          add('cloak', [420 * s, 0, 0]);", 'ADV4-8 the knight clips', 'the knight walk cloak rotates 420 degrees'],
  ['M7', 'packs/riven-lands/assets/parts/goblin-kind.ts', 'chest: { rotate: [2.5 * wave(p), 0, 0] },', 'chest: { rotate: [2.5 * Number.NaN, 0, 0] },', 'ADV4-9 the goblin clips', 'the goblin idle chest rotation is NaN'],
  ['M8', 'packs/riven-lands/assets/parts/goblin-kind.ts', 'placed.scale(RIVEN_SCALE), detail', 'placed.scale(RIVEN_SCALE * (1 + 0.002 * Math.random())), detail', 'ADV4-17 two vertex-colour GLB builds of goblin', 'the goblin body scale is random per build'],
  ['M9', 'packs/riven-lands/assets/knight.ts', "add('hand.R', [5 * s, 0, 0]);", "add('hand.R', [5 * s + 0.01 * Math.random() * 180, 0, 0]);", 'ADV4-17 two vertex-colour GLB builds of knight', 'the knight walk pose is random per build'],
  ['M10', 'packs/riven-lands/assets/parts/humanoid-kind.ts', "          color: k.tint('hair'),", "          color: '#3d2f26',", 'ADV4-10 all four base colour slots', 'the base hair colour is fixed, not a slot'],
  ['M11', 'packs/riven-lands/assets/parts/goblin-kind.ts', "scarf: kind.outfit ? '' : k.tint('scarf'),", "scarf: kind.outfit ? '' : '#3e3a34',", 'ADV4-11 all four goblin colour slots', 'the goblin scarf colour is fixed, not a slot'],
  ['M12', 'packs/riven-lands/assets/knight.ts', "k.body('hair', hair, { color: k.tint('hair'), roughness: 0.65, bone: 'head' });", "k.body('hair', hair, { color: '#3d2f26', roughness: 0.65, bone: 'head' });", 'ADV4-12 the knight hair', 'the knight hair colour is fixed, not a slot'],
  ['M13', 'src/asset.ts', 'c.map(r5)', 'c.map((v) => r5(v * 0.5))', 'ADV4-14 the base GLB', 'the GLB slot colours are half the source values (src)'],
  ['M14', 'packs/riven-lands/PORTING.md', ', which is 1.55.', ', which is 1.45.', 'ADV4-18 PORTING.md', 'sensitivity: the doc scale is corrected to 1.45'],
  ['M15', 'packs/riven-lands/PORTING.md', 'The result keeps the Chibi Quest head and body ratios, so it does not yet match the adult turnaround. A later task must change the shapes to match it.', 'The figure has adult proportions.', 'ADV4-19 PORTING.md', 'sensitivity: the stale ratios sentence is rewritten'],
  ['M16', 'packs/riven-lands/assets/knight.ts', ".paintWhere(iris, '#3a2a1c')", '.paintWhere(iris, h.tint.iris!)', 'ADV4-20 the knight eyes', 'sensitivity: the knight iris uses the eyes slot tint'],
  ['M17', 'tests/helpers/port-parity.ts', "    if (!this.seen.has(name)) return false;\n    this.used.add(name);\n    return true;", "    for (const s of this.seen) if (name.startsWith(s)) { this.used.add(s); return true; }\n    return false;", 'ADV4-1 an allowance', 'an allowance matches by prefix (port-parity)'],
  ['M18', 'packs/riven-lands/assets/knight.ts', 'pose: { L: { elbow: [0.19, 1.0, 0.012], wrist: [0.205, 0.77, 0.055] } },', 'pose: { L: { elbow: [0.44, 1.3, 0.012], wrist: [0.205, 0.77, 0.055] } },', 'ADV4-6 the knight joints', 'the knight guard pose moves the elbow 0.25 m and beyond the envelope'],
  ['M19', 'packs/riven-lands/assets/parts/humanoid-kind.ts', "          color: k.tint('hair'),\n          roughness: 0.6,\n          detail: 0.004,\n          bone: 'head',", "          color: k.tint('hair'),\n          roughness: 0.6,\n          detail: 0.004,", 'ADV4-5 the base bodies', 'the base hair loses its head binding'],
];

const results = [];
for (const [id, rel, find, replace, filter, desc] of MUTANTS) {
  const file = resolve(TREE, rel);
  const original = readFileSync(file, 'utf8');
  const count = original.split(find).length - 1;
  if (count !== 1) {
    results.push({ id, desc, killed: null, error: `find count ${count} in ${rel}` });
    continue;
  }
  writeFileSync(file, original.replace(find, replace));
  try {
    const out = `mut-${id}.json`;
    const r = spawnSync('node', ['node_modules/vitest/vitest.mjs', 'run', TEST, '--maxWorkers=1', '-t', filter, '--reporter=json', `--outputFile.json=${out}`], { cwd: TREE, encoding: 'utf8', timeout: 300000 });
    let details = { failed: 0, passed: 0, total: 0, failedTitles: [] };
    try {
      const j = JSON.parse(readFileSync(resolve(TREE, out), 'utf8'));
      const rows = j.testResults.flatMap((f) => f.assertionResults);
      details = { failed: j.numFailedTests, passed: j.numPassedTests, total: j.numTotalTests, failedTitles: rows.filter((t) => t.status === 'failed').map((t) => t.title.slice(0, 90)) };
    } catch {}
    results.push({ id, desc, filter, exit: r.status, killed: r.status !== 0 && details.failed > 0, ...details });
  } finally {
    writeFileSync(file, original);
  }
}
writeFileSync(resolve(import.meta.dirname, 'mutations.json'), JSON.stringify(results, null, 2));
for (const r of results) console.log(`${r.id} exit=${r.exit} failed=${r.failed} killed=${r.killed} :: ${r.desc} :: ${(r.failedTitles ?? []).join(' ; ')}${r.error ? ' ERROR ' + r.error : ''}`);
