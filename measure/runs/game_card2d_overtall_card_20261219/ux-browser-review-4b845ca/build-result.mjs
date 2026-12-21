// Builds SHA256SUMS.txt, the result JSON, and the result log of the UX browser re-run (run 13373, HEAD 4b845cad).
// Numbers come from results.json (the one pass); the judgement text comes from verdict.json when it exists.
// Without verdict.json the output is provisional (visual review pending).
// Usage: node build-result.mjs [--role-gate "<text>"]
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = '/home/daniebo/Desktop/advantage-forge';
const RUN = 'measure/runs/game_card2d_overtall_card_20261219';
const DIR = join(ROOT, RUN, 'ux-browser-review-4b845ca');
const rel = (p) => relative(ROOT, p);
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const gateIdx = process.argv.indexOf('--role-gate');
const roleGateText = gateIdx >= 0 ? process.argv[gateIdx + 1] : 'pending';

const HEAD = '4b845cad522e7701038aad4460f090202016b64c';
const PHASE_BASE = 'aa3a74df182e3f667b6a43fc479694a5ae1e98ff';
const PRODUCT_HEAD = 'db5a70e86dde23ec2546d600a47637133d188894';
const PHASE = 'Phase 1: Fix the over-tall card';
const TRACK = 'game_card2d_overtall_card_20261219';

const verdict = existsSync(join(DIR, 'verdict.json')) ? JSON.parse(readFileSync(join(DIR, 'verdict.json'), 'utf8')) : null;
const results = existsSync(join(DIR, 'results.json')) ? JSON.parse(readFileSync(join(DIR, 'results.json'), 'utf8')) : { base: '(no results.json)', records: [], liveRecords: [] };
const attempts = existsSync(join(DIR, 'attempts.json')) ? JSON.parse(readFileSync(join(DIR, 'attempts.json'), 'utf8')) : [];
const records = results.records;
const live = results.liveRecords;
const failed = records.filter((r) => !r.pass);
const liveOk = live.filter((l) => !l.error && l.steps.some((s) => s.step === 'Continue tap' && s.ended) && l.steps.some((s) => s.step === 'Look tap' && s.opened)).length;
const r2 = (n) => (typeof n === 'number' ? Math.round(n * 100) / 100 : n);

// SHA256SUMS.txt: every file of the evidence folder except the sums file itself.
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name !== 'SHA256SUMS.txt') files.push(full);
  }
};
walk(DIR);
writeFileSync(join(DIR, 'SHA256SUMS.txt'), files.map((f) => `${sha(f)}  ${rel(f)}`).join('\n') + '\n');
const folderBytes = files.reduce((n, f) => n + statSync(f).size, 0);

const shots = [];
for (const r of records) if (r.screenshot) shots.push(`${rel(r.screenshot)} (sha256 ${r.sha256}; ${r.device}, ${r.state}, card top ${r2(r.geo.boxTop)}, bottom ${r2(r.geo.bottom)}, canvas ${r.geo.H})`);
for (const l of live) for (const s of l.steps) if (s.shot && s.shot.file) shots.push(`${rel(s.shot.file)} (sha256 ${s.shot.sha256}; live ${l.device}, seed ${l.seed}, ${s.step})`);
const aria = ['P', 'Q', 'L']
  .filter((k) => existsSync(join(DIR, `aria-${k}-overtall.yml`)))
  .map((k) => {
    const text = readFileSync(join(DIR, `aria-${k}-overtall.yml`), 'utf8');
    return `${RUN}/ux-browser-review-4b845ca/aria-${k}-overtall.yml (sha256 ${sha(join(DIR, `aria-${k}-overtall.yml`))}; body ariaSnapshot with the over-tall card open: ${text.length} characters)`;
  });

const byDevice = (d) => records.filter((r) => r.device === d);
const stateRow = (d, s) => records.find((r) => r.device === d && r.state === s);
const fitsStates = records.filter((r) => r.geo.fitsOld);
const fitsMoved = fitsStates.filter((r) => Math.abs(r.geo.boxTop - r.geo.oldTop) > 0.01);
const overStates = records.filter((r) => !r.geo.fitsOld);
const overAtBottom = overStates.filter((r) => Math.abs(r.geo.bottom - r.geo.H) <= 0.01);
const blockedStates = records.filter((r) => (r.targetHits ?? []).some((t) => !t.inCanvas || !t.hitIsCanvas));
const gaps = [...new Set(records.map((r) => r.gap))];
const errs = ['P', 'Q', 'L']
  .filter((k) => existsSync(join(DIR, `errors-${k}.json`)))
  .map((k) => JSON.parse(readFileSync(join(DIR, `errors-${k}.json`), 'utf8')));
const pageErrors = errs.reduce((n, e) => n + e.pageErrors.length, 0) + live.reduce((n, l) => n + l.pageErrors.length, 0);
const consoleErrors = errs.reduce((n, e) => n + e.consoleErrors.length, 0) + live.reduce((n, l) => n + l.consoleErrors.length, 0);

const tallest = ['DEVICES.P', 'PHONE_780', 'DEVICES.L']
  .map((d) => {
    const a = stateRow(d, '1-first-draw');
    const b = stateRow(d, '2-after-clear');
    const c = stateRow(d, '3-after-token');
    if (!a || !b || !c) return `${d}: states missing (the pass crashed before them)`;
    return `${d}: first draw top ${r2(a.geo.boxTop)} height ${r2(a.geo.height)} bottom ${r2(a.geo.bottom)}; after Clear top ${r2(b.geo.boxTop)} height ${r2(b.geo.height)} bottom ${r2(b.geo.bottom)}; after a token tap top ${r2(c.geo.boxTop)} height ${r2(c.geo.height)} bottom ${r2(c.geo.bottom)} (canvas ${a.geo.H})`;
  })
  .join('. ');
const reachLine = (d) => {
  const rows = byDevice(d);
  return `${d}: look and go inside the canvas and tapped in ${rows.filter((r) => r.pass).length} of ${rows.length} states`;
};
const livePhrase = live.map((l) => `${l.device} seed ${l.seed}: ${l.steps.filter((s) => s.reach === true || s.opened === true || s.ended === true).length} of ${l.steps.length} steps ok${l.error ? ', error ' + l.error : ''}`).join('; ');

const passAll = failed.length === 0 && liveOk === live.length && pageErrors === 0 && consoleErrors === 0;
const status = verdict ? verdict.status : passAll ? 'pass' : 'fail';
const provisionalNote = verdict ? '' : ' PROVISIONAL: the screenshots are not yet read; the verdict can change.';

const numericEvidence = [
  `Provenance: git rev-parse HEAD at the start prints ${HEAD}, the role base and the audited head. phase_base_sha is ${PHASE_BASE}. The earlier UX review (run 13196) audited the product head ${PRODUCT_HEAD}. git diff ${PRODUCT_HEAD.slice(0, 8)} HEAD --stat -- src/apk3d prints no line, so src/apk3d/view2d/card2d.ts and every caller under src/apk3d are unchanged since the audited head (fix fb543b21 is the last commit of card2d.ts). The commits since touch packs/riven-lands/**, src/equip.ts, src/asset.ts, src/pipeline.ts, src/equip-check.ts, src/cli/forge.ts, src/workers.ts, src/mesh-worker.ts, tests, and measure records (git diff ${PRODUCT_HEAD.slice(0, 8)} HEAD --name-only -- . ':!measure' ':!packs' ':!bench').`,
  `ux_applicability is applicable: the phase diff ${PHASE_BASE.slice(0, 8)}..HEAD changes src/apk3d/view2d/card2d.ts (92 insertions, 31 deletions), the shared 2D card of five game views. The defect shows only in a real browser with a real tap.`,
  `Method: the committed script review.mts of the run 13196 review, one pass at HEAD, copied to this folder with two changes: the output folder, and a screenshot filter (UX_SHOT_STATES, UX_LIVE_SHOTS) that keeps this folder under 8 MB. The checks are the same in every state. Playwright Chromium (not WebBridge), real pointer input (page.touchscreen.tap on DEVICES.P and PHONE_780, page.mouse.click on DEVICES.L). The vite demo server (vite.demo.config.ts, file watcher off, as startRig does) and the browser ran inside one heavy-run.sh job (run.mjs). The URL was ${results.base}.`,
  `Result of the pass (results.json): ${records.length} injected states, ${failed.length} failed. Per state the script checks: reach of look and go (point inside the canvas and the viewport, elementFromPoint returns the canvas), a gap of 8 game px between the feedback box and the action row, exactly one look and one go target, a card bottom at or above the canvas bottom, a card that fits does not move against the old fit() formula, then a real tap on look (promise resolves to look), a second buttons() row, and a real tap on go (promise resolves to go). ${['DEVICES.P', 'PHONE_780', 'DEVICES.L'].map(reachLine).join('; ')}.`,
  `Tallest shipped card (s-1 of aunt-anna-and-the-band, 8 tokens, 2 tray rows): ${tallest}.`,
  `Cards that the old fit() formula would push below the canvas: ${overStates.length} states, ${overAtBottom.length} end exactly at the canvas bottom (bottom equals H). Cards that fit: ${fitsStates.length} states, ${fitsMoved.length} moved against the old formula (top equals the old formula in ${fitsStates.length - fitsMoved.length}). The gap between the feedback box and the action row is ${gaps.map((g) => String(g)).join(', ')} game px in every state.`,
  `Hit test of every card target (targetHits): ${records.length - blockedStates.length} of ${records.length} states have 0 targets outside the canvas or covered by another element. The blocked states: ${blockedStates.map((r) => `${r.device} ${r.state}`).join(', ') || 'none'}.`,
  `Live flow (the real game, real taps, story mias-balloon-animals, query ?qc=1&renderer=phaser): ${liveOk} of ${live.length} flows complete every step (feedback after the look-back return, Clear, one token tap, Clear, Look tap opens the reader, close the reader, Continue ends the card). ${livePhrase}.`,
  `Console and page errors: ${pageErrors} page errors and ${consoleErrors} console errors in errors-P.json, errors-Q.json, errors-L.json, and the live records.`,
  `Attempts (attempts.json): ${attempts.map((a) => `attempt ${a.attempt}: review.mts exit ${a.reviewExit ?? 'n/a'}, ${a.states ?? 'n/a'} states, ${a.note}`).join(' ; ') || 'none recorded'}. A crash before all 21 states is an environment fault (another session rewrote the shared vite dependency cache node_modules/.vite; serve.log of the first invocation holds the vite message "Failed to fetch dynamically imported module .../phaser.js?v=50a44498" at 05:35:01 while the cache files were rewritten at 05:35:15 with a new hash, as node_modules/.vite/deps/_metadata.json showed afterwards), so the server restarts and the pass runs again. The result below comes from the last attempt only.`,
  `Size of the evidence folder: ${(folderBytes / 1048576).toFixed(2)} MB (limit 8 MB), ${shots.length} screenshots.`,
];

const defaultFindings = [];
const evidence = verdict ? [...numericEvidence, ...verdict.evidence] : [...numericEvidence, 'Visual review: PENDING (provisional result).'];
const blocking = verdict ? verdict.blocking_findings : failed.map((r) => `F-fail [Blocker] ux-browser-review: ${r.device} ${r.state} failed: ${r.notes.join('; ')}`);
const nonblocking = verdict ? verdict.nonblocking_findings : defaultFindings;
const summary = verdict
  ? verdict.summary
  : `${passAll ? 'PASS' : 'FAIL'}${provisionalNote} ${records.length - failed.length} of ${records.length} injected states and ${liveOk} of ${live.length} live flows pass on DEVICES.P, PHONE_780, and DEVICES.L at HEAD ${HEAD.slice(0, 8)}.`;

const commands = [
  `git rev-parse HEAD => ${HEAD}`,
  `git diff ${PRODUCT_HEAD.slice(0, 8)} HEAD --stat -- src/apk3d => no output (card2d.ts and its callers unchanged)`,
  `heavy-run.sh -c "timeout -k 10 1800 node ${RUN}/ux-browser-review-4b845ca/run.mjs" => starts serve.mjs (vite, port 5491, hmr off, watch null), runs tsx review.mts (UX_SHOT_STATES, UX_LIVE_SHOTS), summarize.mjs, build-result.mjs, the role gate, then stops the server`,
  `node ${RUN}/ux-browser-review-4b845ca/summarize.mjs results.json summary.txt`,
  `node ${RUN}/ux-browser-review-4b845ca/build-result.mjs (writes SHA256SUMS.txt, the result JSON, and the log)`,
];

const out = {
  schema_version: 1,
  role: 'measure-ux-browser-review',
  track: TRACK,
  phase: PHASE,
  run_id: 13373,
  route: 'claude-agent/sonnet#xhigh',
  phase_base_sha: PHASE_BASE,
  role_base_sha: HEAD,
  audited_head_sha: HEAD,
  current_head_sha: HEAD,
  audited_head_is_current: `true: git rev-parse HEAD equals audited_head_sha. src/apk3d is unchanged since ${PRODUCT_HEAD}.`,
  status,
  summary,
  blocking_findings: blocking,
  nonblocking_findings: nonblocking,
  evidence,
  commands,
  changed_files: [`${RUN}/ux-browser-review-4b845ca.json`, `${RUN}/ux-browser-review-4b845ca.log`, `${RUN}/ux-browser-review-4b845ca/ (screenshots, results, scripts, SHA256SUMS.txt)`],
  test_strategy_violations: [],
  live_contract_violations: [],
  prod_wiring_violations: [],
  route_parity_violations: [],
  retry_recommendation: status === 'pass' ? 'none' : 'escalate_human',
  confidence: verdict ? verdict.confidence : 'medium',
  ux_applicability: 'applicable',
  webbridge_status: 'healthy',
  webbridge_evidence: {
    screenshots: shots,
    accessibility_snapshots: aria,
    interactions: [
      `Injected tallest card, 3 devices x ${byDevice('DEVICES.P').length} states, real taps: tap Look (promise resolves to look), second action row, tap Go (promise resolves to go): ${records.length - failed.length} of ${records.length} states pass (results.json).`,
      `Live game flow, 3 devices: wrong answers until a sentence feedback card, Clear tap, token tap, Look tap opens the reader, close, Continue ends the card: ${liveOk} of ${live.length} pass (results.json liveRecords).`,
    ],
  },
};
writeFileSync(join(ROOT, RUN, 'ux-browser-review-4b845ca.json'), JSON.stringify(out, null, 2) + '\n');

const oneLine = (items) => (items.length ? items.join(' ; ') : '[]');
const log = [
  'MEASURE_AGENT_RESULT',
  'run_id: 13373',
  'role: measure-ux-browser-review',
  `status: ${status}`,
  `track: ${TRACK}`,
  `phase: ${PHASE}`,
  'commits: none',
  `tests_run: heavy-run.sh run.mjs: one pass of review.mts at HEAD ${HEAD.slice(0, 8)} on DEVICES.P, PHONE_780, DEVICES.L: ${records.length} injected states, ${failed.length} failed; ${live.length} live look-back flows, ${liveOk} complete; real taps only (touchscreen on the phones, mouse on DEVICES.L); ${pageErrors} page errors, ${consoleErrors} console errors`,
  `files_changed: ${RUN}/ux-browser-review-4b845ca.json, ${RUN}/ux-browser-review-4b845ca.log, ${RUN}/ux-browser-review-4b845ca/ (screenshots, results, scripts, SHA256SUMS.txt)`,
  'plan_updates: none (audit only; no implementation, test, plan, metadata, or registry file edited, nothing committed)',
  `known_failures: ${verdict ? verdict.known_failures : failed.length ? failed.map((r) => `${r.device} ${r.state}`).join(', ') : 'none'}`,
  `handoff: ${verdict ? verdict.handoff : `Provisional${provisionalNote}`}`,
  `baseline_sha: ${HEAD}`,
  `phase_base_sha: ${PHASE_BASE}`,
  `role_base_sha: ${HEAD}`,
  `audited_head_sha: ${HEAD}`,
  `current_head_sha: ${HEAD}`,
  `audited_head_is_current: true (git rev-parse HEAD equals audited_head_sha; src/apk3d is unchanged since ${PRODUCT_HEAD.slice(0, 8)})`,
  `role_gate: ${roleGateText}`,
  'contract_applicability: applicable',
  `blocking_findings: ${oneLine(blocking)}`,
  `nonblocking_findings: ${oneLine(nonblocking)}`,
  `retry_recommendation: ${out.retry_recommendation}`,
  `confidence: ${out.confidence}`,
  'route: claude-agent/sonnet#xhigh',
  'END_MEASURE_AGENT_RESULT',
];
writeFileSync(join(ROOT, RUN, 'ux-browser-review-4b845ca.log'), log.join('\n') + '\n');
console.log(`wrote result json and log; status=${status}; sums: ${files.length} files; screenshots listed: ${shots.length}; folder ${(folderBytes / 1048576).toFixed(2)} MB; verdict.json ${verdict ? 'used' : 'absent (provisional)'}`);
