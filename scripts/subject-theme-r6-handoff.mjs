#!/usr/bin/env node
// Hand-off of the subject theme art (subject_theme_art_20261215, Task 6).
//
//   node scripts/subject-theme-r6-handoff.mjs [--root <folder>]
//
// For each theme folder (`math`, `zhongwen`) under the root, the script:
//   1. reads `manifest-result-1.tsv` to `manifest-result-5.tsv`, and `manifest-result-9.tsv` when it
//      exists (Task 9, the Ink Blot boss files of `zhongwen/boss/`);
//   2. recomputes bytes, pixels and sha256 from each file on disk and reports every mismatch with
//      the result manifest;
//   3. writes `manifest.tsv` (file, bytes, pixels, sha256, result, prompt_id), one row for each file
//      on disk, sorted by file;
//   4. writes `check-table.md`: one row for each file, one column for each rule.
// The automatic columns hold PASS or FAIL. The visual columns repeat the look lines of the plan
// (`measure/tracks/subject_theme_art_20261215/plan.md`). The script does not look at a picture.
// The result manifests stay in place.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const THEMES = ['math', 'zhongwen'];
const SUBFOLDERS = ['characters', 'backdrops', 'items', 'covers'];
/** Subfolders of a later result: they count in a theme folder only when the folder exists. */
const OPTIONAL_SUBFOLDERS = ['boss'];
/** The result numbers whose manifest is required, and the results whose manifest is optional. */
const REQUIRED_RESULTS = [1, 2, 3, 4, 5];
const OPTIONAL_RESULTS = [9];
const BACKDROP_LIMIT = 250000;
const MIN_TRANSPARENT = 0.05;

/** Files that the orchestrator sampled (file name without extension). */
const SAMPLED = new Set([
  'abacus-shield', 'folding-ruler', 'name-seal', 'festival-drum', 'paper-kite', 'enamel-cup',
  'tik-3d-poses', 'lin-flat-poses', 'mimi-flat-poses', 'ink-blot-3d-poses',
  'market-square-portrait-day', 'shophouse-lane-portrait-night', 'counting-house-landscape-day',
  'fresh-market-landscape-night', 'festival-street-landscape-night', 'clock-tower-portrait-day',
  'tally-hall-landscape-day', 'tea-house-portrait-day',
  'math-p3-cover', 'math-p4-cover', 'zhongwen-book1-cover',
]);

/**
 * Files replaced by the skin tone rework (Task 7, 2026-12-15). The builder look cell of these files
 * names the rework. The old orchestrator sample does not apply to the new file.
 */
const REWORKED = new Set([
  'lin-3d-turnaround', 'lin-3d-poses', 'lin-flat-turnaround', 'lin-flat-poses',
  'math-p3-cover', 'math-p4-cover', 'zhongwen-book1-cover',
]);
const REWORK_TAG = 'skin-tone rework 2026-12-15';

/** The visual rule columns: key and header. */
const VISUAL = [
  ['text', 'no readable text or digits'],
  ['chinese', 'no Chinese characters'],
  ['flags', 'no flags or emblems'],
  ['thai', 'all people Thai by hair and clothes'],
  ['temple', 'no temple or shrine'],
  ['lantern', 'lanterns only on festival-street'],
  ['quantity', 'no drawn quantity or diagram'],
  ['palette', 'palette'],
];

/**
 * Weak points that the plan names. Each entry has a test on the file name (without extension), the
 * visual columns that the weak point touches, and the text. A touched column shows the weak point;
 * the text also goes in the notes column.
 */
const WEAK = [
  { test: (b) => /^tik-(3d|flat)-poses$/.test(b), cols: ['quantity'],
    text: 'the ten tail bands of Tik are close to ten, not counted by a tool' },
  { test: (b) => /^ink-blot-(3d|flat)-poses$/.test(b), cols: ['text'],
    text: 'the looming pose is the weakest pose; the defeated pose shows spiral eyes (no text, no digit)' },
  { test: (b) => b === 'shophouse-lane-landscape-day', cols: [],
    text: 'the street layout differs from the portrait day file (replacement try)' },
  { test: (b) => /^sign-shop-/.test(b), cols: ['text'],
    text: 'the wall frames hold faint paint smudges, no marks that read as text' },
  { test: (b) => b === 'tea-house-landscape-day' || b === 'tea-house-landscape-night', cols: [],
    text: 'the landscape repeats the shelves in a mirror layout; the portrait has one shelf wall and a framed abstract swirl panel that the landscape drops' },
  { test: (b) => /^river-pier-/.test(b), cols: ['lantern'],
    text: 'one tiny porch lamp (about 10 px) at the middle house door in the day and night files' },
  { test: (b) => /^festival-street-/.test(b), cols: ['text'],
    text: 'the shop fronts carry carved fretwork that is not readable as text; lanterns are allowed here' },
  { test: (b) => /^clock-tower-.*-night$/.test(b), cols: ['quantity'],
    text: 'the night calendar frame shows a sunset sky in the grid (reads as a window)' },
  { test: (b) => b === 'math-p3-cover', cols: [],
    text: 'print file upscaled from the 1344x1792 Muse original; May (warm tan skin) has a black ponytail, a yellow star clip, a yellow t-shirt and a blue pleated skirt; skin-tone rework 2026-12-15' },
  { test: (b) => b === 'math-p4-cover', cols: [],
    text: 'print file upscaled from the 1344x1792 Muse original; the kite tip starts at 24% of the height, so the clear title field is the top 24%; the face of May (warm tan skin) is a little older and rounder than on P3; skin-tone rework 2026-12-15' },
  { test: (b) => b === 'zhongwen-book1-cover', cols: ['thai'],
    text: 'print file upscaled from the 1344x1792 Muse original; skin-tone rework 2026-12-15 (same layout, roofs and sky as the earlier cover): Lin has warm tan skin; her mother is medium brown, deeper than the light brown that was asked for, so the two people differ clearly; the hair clip is light fuchsia and the apron plum purple; the left roof starts at 19% of the height, so the clear title field is the top 19%; no text, no Chinese character, no flag, no lantern, blank sign' },
  { test: (b) => /^ink-blot-(front|(idle|hit|death)-strip)$/.test(b), cols: [],
    text: 'Task 9 (2026-12-15): one Muse front picture on a green key ground, cut out; every strip frame is made by code (scripts/subject-theme-r9-strips.mjs) from that one cut-out, 8 frames of 160x160 on one baseline; the flash frames of the hit and death strips lift the colours toward white; no text, no digit, no Chinese character, no flag' },
  { test: (b) => /^lin-(3d|flat)-(poses|turnaround)$/.test(b), cols: [],
    text: 'skin-tone rework 2026-12-15: warm tan skin, a plain light fuchsia hair clip (pixel hue about 290, theme #e879f9 hue 292) and a plum purple apron (pixel hue 291 to 298, theme #86198f hue 296)' },
];

/** Files whose subject holds no person (the people column reads n/a). */
const NO_PERSON = (category, base) =>
  category === 'items' || /^(tik|mimi|ink-blot)-/.test(base);

/**
 * The options of one run.
 *
 * @param {string[]} argv the arguments
 * @returns {{root: string}} the options
 */
const parseArgs = (argv) => {
  const options = { root: join(homedir(), 'Desktop/handoff/subject-themes/art') };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root') options.root = resolve(argv[(i += 1)]);
    else throw new Error(`unknown argument: ${argv[i]}`);
  }
  return options;
};

/**
 * Reads one result manifest.
 *
 * @param {string} path the manifest path
 * @returns {Array<{file: string, bytes: number, pixels: string, sha256: string, promptId: string}>} the rows
 */
const readResultManifest = (path) => {
  const lines = readFileSync(path, 'utf8').split('\n').filter((line) => line.length > 0);
  return lines.slice(1).map((line) => {
    const [file, bytes, pixels, sha256, , promptId] = line.split('\t');
    return { file, bytes: Number(bytes), pixels, sha256, promptId };
  });
};

/**
 * Lists the files of the four subfolders.
 *
 * @param {string} themeDir the theme folder
 * @returns {string[]} the file paths, relative to the theme folder, sorted
 */
const listFiles = (themeDir) => {
  const files = [];
  for (const sub of [...SUBFOLDERS, ...OPTIONAL_SUBFOLDERS]) {
    const dir = join(themeDir, sub);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) files.push(`${sub}/${name}`);
  }
  return files.sort();
};

/**
 * Measures one file on disk.
 *
 * @param {string} path the file path
 * @returns {Promise<{bytes: number, sha256: string, width: number, height: number, format: string, hasAlpha: boolean, transparent: number|null}>} the facts
 */
const measure = async (path) => {
  const buffer = readFileSync(path);
  const meta = await sharp(buffer).metadata();
  let transparent = null;
  if (meta.format === 'png' && meta.hasAlpha) {
    const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let clear = 0;
    for (let i = 3; i < data.length; i += info.channels) if (data[i] === 0) clear += 1;
    transparent = clear / (info.width * info.height);
  } else if (meta.format === 'png') transparent = 0;
  return {
    bytes: statSync(path).size,
    sha256: createHash('sha256').update(buffer).digest('hex'),
    width: meta.width,
    height: meta.height,
    format: meta.format,
    hasAlpha: Boolean(meta.hasAlpha),
    transparent,
  };
};

/**
 * Checks format and exact pixel size for one file.
 *
 * @param {string} category the subfolder name
 * @param {string} file the file name
 * @param {{width: number, height: number, format: string, transparent: number|null}} m the facts
 * @returns {{ok: boolean, detail: string}} the result
 */
const checkFormat = (category, file, m) => {
  const size = `${m.width}x${m.height}`;
  if (category === 'backdrops') {
    const portrait = file.includes('-portrait-');
    const want = portrait ? '1080x1920' : '1920x1080';
    return { ok: m.format === 'webp' && size === want, detail: `${m.format} ${size}` };
  }
  if (category === 'items') {
    const pct = ((m.transparent ?? 0) * 100).toFixed(1);
    const ok = m.format === 'png' && size === '256x256' && m.transparent !== null && m.transparent >= MIN_TRANSPARENT;
    return { ok, detail: `${m.format} ${size}, ${pct}% transparent` };
  }
  if (category === 'covers') {
    const longSide = Math.max(m.width, m.height);
    const exact = m.width * 285 === m.height * 210;
    return { ok: m.format === 'png' && longSide >= 3000 && exact, detail: `${m.format} ${size}, ratio 210:285 ${exact ? 'exact' : 'not exact'}` };
  }
  if (category === 'boss') {
    const want = file.endsWith('-strip.webp') ? '1280x160' : '512x512';
    return { ok: m.format === 'webp' && m.hasAlpha && size === want, detail: `${m.format} ${size}, alpha ${m.hasAlpha ? 'yes' : 'no'}` };
  }
  return { ok: m.format === 'png', detail: `${m.format} ${size}` };
};

/**
 * Checks the file name pattern.
 *
 * @param {string} category the subfolder name
 * @param {string} file the file name
 * @returns {boolean} true when the name fits the pattern
 */
const checkName = (category, file) => {
  const patterns = {
    backdrops: /^[a-z0-9]+(-[a-z0-9]+)*-(portrait|landscape)-(day|night)\.webp$/,
    items: /^[a-z0-9]+(-[a-z0-9]+)*\.png$/,
    characters: /^(tik|lin|mimi|ink-blot)-(3d|flat)-(poses|turnaround)\.png$/,
    covers: /^(math-p3|math-p4|zhongwen-book1)-cover\.png$/,
    boss: /^ink-blot-(front|(idle|hit|death)-strip)\.webp$/,
  };
  return patterns[category].test(file);
};

/**
 * Builds the text of one visual cell.
 *
 * @param {string} key the column key
 * @param {string} category the subfolder name
 * @param {string} base the file name without extension
 * @param {boolean} sampled true when the orchestrator sampled the file
 * @param {boolean} touched true when a plan weak point touches this column
 * @returns {string} the cell text
 */
const visualCell = (key, category, base, sampled, touched) => {
  if (key === 'thai' && NO_PERSON(category, base)) return 'n/a (no person in the subject)';
  const reworked = REWORKED.has(base);
  const parts = [touched ? 'builder look: weak point (see notes)' : 'builder look: pass'];
  if (reworked) parts[0] += ` (${REWORK_TAG})`;
  if (sampled && !reworked) parts.push('orchestrator sampled');
  return parts.join('; ');
};

/**
 * Runs the hand-off of one theme folder.
 *
 * @param {string} theme the theme name
 * @param {string} root the delivery root
 * @returns {Promise<{mismatches: string[], fails: number, count: number, perSub: Record<string, number>}>} the report
 */
const handoffTheme = async (theme, root) => {
  const themeDir = join(root, theme);
  const mismatches = [];

  // 1. The result manifests.
  const expected = new Map();
  for (const n of [...REQUIRED_RESULTS, ...OPTIONAL_RESULTS]) {
    const path = join(themeDir, `manifest-result-${n}.tsv`);
    if (!existsSync(path)) {
      if (REQUIRED_RESULTS.includes(n)) mismatches.push(`${theme}: missing ${path}`);
      continue;
    }
    for (const row of readResultManifest(path)) {
      if (expected.has(row.file)) {
        mismatches.push(`${theme}: ${row.file} is listed twice (result ${expected.get(row.file).result} and ${n})`);
      }
      expected.set(row.file, { ...row, result: n });
    }
  }

  // 2. The files on disk.
  const files = listFiles(themeDir);
  const facts = new Map();
  for (const file of files) facts.set(file, await measure(join(themeDir, file)));
  for (const file of expected.keys()) {
    if (!facts.has(file)) mismatches.push(`${theme}: ${file} is in a result manifest but not on disk`);
  }

  // 3. manifest.tsv.
  const manifestLines = ['file\tbytes\tpixels\tsha256\tresult\tprompt_id'];
  const verdict = new Map();
  for (const file of files) {
    const m = facts.get(file);
    const row = expected.get(file);
    const pixels = `${m.width}x${m.height}`;
    if (!row) {
      mismatches.push(`${theme}: ${file} is on disk but in no result manifest`);
    } else {
      if (row.sha256 !== m.sha256) mismatches.push(`${theme}: ${file} sha256 differs (manifest ${row.sha256}, disk ${m.sha256})`);
      if (row.bytes !== m.bytes) mismatches.push(`${theme}: ${file} bytes differ (manifest ${row.bytes}, disk ${m.bytes})`);
      if (row.pixels !== pixels) mismatches.push(`${theme}: ${file} pixels differ (manifest ${row.pixels}, disk ${pixels})`);
    }
    verdict.set(file, {
      hash: Boolean(row) && row.sha256 === m.sha256,
      facts: Boolean(row) && row.bytes === m.bytes && row.pixels === pixels,
    });
    manifestLines.push([file, m.bytes, pixels, m.sha256, row ? row.result : '', row ? row.promptId : ''].join('\t'));
  }
  writeFileSync(join(themeDir, 'manifest.tsv'), `${manifestLines.join('\n')}\n`);

  // Re-read manifest.tsv from disk for the "present" column.
  const inManifest = new Set(
    readFileSync(join(themeDir, 'manifest.tsv'), 'utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split('\t')[0]),
  );

  // 4. check-table.md.
  const header = [
    'file', 'result', 'format and exact pixel size', 'size limit', 'file name pattern',
    'hash matches result manifest', 'bytes and pixels match result manifest', 'present in manifest.tsv',
    ...VISUAL.map(([, title]) => title), 'notes', 'independent look',
  ];
  const rows = [];
  let fails = 0;
  const pf = (ok) => {
    if (!ok) fails += 1;
    return ok ? 'PASS' : 'FAIL';
  };
  for (const file of files) {
    const [category, name] = file.split('/');
    const base = name.replace(/\.[^.]+$/, '');
    const m = facts.get(file);
    const fmt = checkFormat(category, name, m);
    const sizeCell = category === 'backdrops' ? `${pf(m.bytes <= BACKDROP_LIMIT)} (${m.bytes} bytes)` : 'n/a (limit applies to backdrops)';
    const sampled = SAMPLED.has(base);
    const weak = WEAK.filter((w) => w.test(base));
    const touchedCols = new Set(weak.flatMap((w) => w.cols));
    const notes = weak.map((w) => w.text).join('; ') || '-';
    const row = expected.get(file);
    rows.push([
      file,
      row ? String(row.result) : '-',
      `${pf(fmt.ok)} (${fmt.detail})`,
      sizeCell,
      pf(checkName(category, name)),
      pf(verdict.get(file).hash),
      pf(verdict.get(file).facts),
      pf(inManifest.has(file)),
      ...VISUAL.map(([key]) => visualCell(key, category, base, sampled, touchedCols.has(key))),
      notes,
      'pending',
    ]);
  }
  const perSub = {};
  for (const sub of [...SUBFOLDERS, ...OPTIONAL_SUBFOLDERS]) perSub[sub] = files.filter((f) => f.startsWith(`${sub}/`)).length;
  const shown = [...SUBFOLDERS, ...OPTIONAL_SUBFOLDERS.filter((s) => perSub[s] > 0)];
  const md = [
    `# Check table: ${theme}`,
    '',
    'The columns from "format and exact pixel size" to "present in manifest.tsv" are computed by',
    '`scripts/subject-theme-r6-handoff.mjs` from the file on disk (PASS or FAIL). The visual columns',
    'repeat the look lines that the builder recorded in the plan (the script does not look at a picture);',
    'a file in the orchestrator sample says "orchestrator sampled". The last column, "independent look",',
    'is pending: the independent non-Claude, non-Muse vision check has no GO route yet, and the',
    'orchestrator fills it later.',
    '',
    `Files: ${files.length} (${shown.map((s) => `${s} ${perSub[s]}`).join(', ')}).`,
    '',
    `| ${header.join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
    '',
  ].join('\n');
  writeFileSync(join(themeDir, 'check-table.md'), md);
  return { mismatches, fails, count: files.length, perSub, shas: new Map(files.map((f) => [f, facts.get(f).sha256])) };
};

const main = async () => {
  const { root } = parseArgs(process.argv.slice(2));
  const all = [];
  const reports = {};
  for (const theme of THEMES) {
    reports[theme] = await handoffTheme(theme, root);
    all.push(...reports[theme].mismatches);
    console.log(`${theme}: ${reports[theme].count} files`, JSON.stringify(reports[theme].perSub), `FAIL cells: ${reports[theme].fails}`);
  }
  const a = reports.math.shas.get('items/abacus-shield.png');
  const b = reports.zhongwen.shas.get('items/abacus-shield.png');
  console.log(`shared abacus: math ${a}, zhongwen ${b}, ${a && a === b ? 'same' : 'DIFFERENT'}`);
  if (!a || a !== b) all.push('the shared abacus differs between the two folders');
  for (const line of all) console.log(`MISMATCH: ${line}`);
  console.log(all.length === 0 ? 'mismatches: none' : `mismatches: ${all.length}`);
  const fails = reports.math.fails + reports.zhongwen.fails;
  process.exit(all.length > 0 || fails > 0 ? 1 : 0);
};

main().catch((error) => {
  console.error(error);
  process.exit(2);
});
