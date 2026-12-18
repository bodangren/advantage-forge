// Acceptance scratch check (run_id 11901). Equivalent of the CO3 command in
// test-strategy.md section 12: compares every Thai string of the 13 pack files
// at HEAD against a base commit. Usage: node co3-thai-unchanged.mjs <base_sha>
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const base = process.argv[2];
const THAI = /[\u0E00-\u0E7F]/;
const walk = (v, path, out) => {
  if (typeof v === 'string') { if (THAI.test(v)) out.push(`${path}\u0000${v}`); }
  else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, out));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`, out);
  return out;
};
let files = 0, strings = 0, diffs = 0;
for (const dir of ['demo/public/stories', 'tests/fixtures/stories']) {
  const ids = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  for (const id of ids) {
    const path = `${dir}/${id}/story.json`;
    if (!existsSync(path)) continue;
    let before = null;
    try { before = JSON.parse(execFileSync('git', ['show', `${base}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })); } catch { before = null; }
    const a = walk(JSON.parse(readFileSync(path, 'utf8')), '', []);
    const b = before === null ? [] : walk(before, '', []);
    files += 1; strings += b.length;
    if (!(a.length === b.length && a.every((s, i) => s === b[i]))) { diffs += 1; console.log(`DIFF ${path}: base ${b.length} Thai strings, head ${a.length}`); }
  }
}
console.log(`thai_files_checked: ${files}`);
console.log(`thai_strings_compared: ${strings}`);
console.log(`thai_pack_diffs: ${diffs}`);
process.exit(diffs === 0 && strings > 0 ? 0 : 1);
