import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const TREE = resolve(import.meta.dirname, 'tree');
const TEST = 'tests/riven-phase4-adversarial-r2.test.ts';

const MUTANTS = [
  ['R2-M1', 'packs/riven-lands/assets/knight.ts', '.paintWhere(iris, h.tint.iris!)', ".paintWhere(iris, '#3a2a1c')", 'ADV4-21', 'the knight iris reverts to the fixed hex #3a2a1c'],
  ['R2-M2', 'packs/riven-lands/assets/knight.ts', '.paintWhere(iris, h.tint.iris!)', ".paintWhere(iris, '#5a4030')", 'ADV4-22', 'the knight iris paints a fixed colour equal to the eyes default'],
  ['R2-M3', 'packs/riven-lands/assets/knight.ts', "eyes: { brown: '#5a4030', blue: '#465f78', green: '#4f6445' },", "eyes: { brown: '#6e4020', blue: '#465f78', green: '#4f6445' },", 'ADV4-23', 'the knight eyes default colour changes to #6e4020'],
  ['R2-M4', 'packs/riven-lands/assets/knight.ts', "eyes: { brown: '#5a4030', blue: '#465f78', green: '#4f6445' },", "eyes: { brown: '#5a4030', blue: '#5a4030', green: '#4f6445' },", 'ADV4-26', 'two knight eyes options share one colour'],
  ['R2-M5', 'packs/riven-lands/assets/knight.ts', "royal: { eyes: 'blue', hair: 'blond', skin: 'fair', cloth: 'blue' },", "royal: { hair: 'blond', skin: 'fair', cloth: 'blue' },", 'ADV4-26', 'the knight royal preset drops its eyes pick'],
  ['R2-M6', 'packs/riven-lands/assets/knight.ts', "warden: { eyes: 'green', hair: 'auburn', skin: 'tan', cloth: 'green' },", "warden: { eyes: 'brown', hair: 'black', skin: 'fair', cloth: 'red' },", 'ADV4-26', 'the knight warden preset picks every default option'],
  ['R2-M7', 'packs/riven-lands/assets/parts/goblin-kind.ts', "iris: k.tint('eyes'),", "iris: '#5e2812',", 'ADV4-25 the goblin', 'the goblin iris stops using the eyes slot tint'],
  ['R2-M8', 'packs/riven-lands/assets/avatar-base.ts', "eyes: { brown: '#5a4030', blue: '#465f78', green: '#4f6445', hazel: '#6f5c3c', violet: '#5c5068' },", "eyes: { brown: '#5a4030', blue: '#5a4030', green: '#4f6445', hazel: '#6f5c3c', violet: '#5c5068' },", 'ADV4-26', 'two base eyes options share one colour'],
  ['R2-M9', 'packs/riven-lands/assets/knight.ts', "k.body('hair', hair, { color: k.tint('hair'), roughness: 0.65, bone: 'head' });", "k.body('hair', hair, { color: k.tint('hair', 0.3 + 0.2 * Math.random()), roughness: 0.65, bone: 'head' });", 'ADV4-27', 'the knight hair colour is random per build'],
  ['R2-M10', 'packs/riven-lands/assets/parts/knight-armor.ts', "const cloth = { color: k.tint('cloth'), roughness: 0.86 };", "const cloth = { color: '#963337', roughness: 0.86 };", 'ADV4-21', 'the knight cloth bodies stop using the cloth slot tint'],
];

const results = [];
for (const [id, rel, find, replace, filter, desc] of MUTANTS) {
  const file = resolve(TREE, rel);
  const original = readFileSync(file, 'utf8');
  const count = original.split(find).length - 1;
  if (count !== 1) {
    results.push({ id, desc, filter, killed: null, error: `find count ${count} in ${rel}` });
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
