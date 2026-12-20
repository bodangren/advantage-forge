// Builds SHA256SUMS.txt of the evidence folder and the result JSON of the UX browser review (run 13196).
// The screenshot list and the hashes come from the results files; the text is written here.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = '/home/daniebo/Desktop/advantage-forge';
const RUN = 'measure/runs/game_card2d_overtall_card_20261219';
const DIR = join(ROOT, RUN, 'ux-browser-review-0924901');
const rel = (p) => relative(ROOT, p);
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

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

const pass1 = JSON.parse(readFileSync(join(DIR, 'results.json'), 'utf8'));
const pass2 = JSON.parse(readFileSync(join(DIR, 'results-pass2.json'), 'utf8'));
const pass3 = JSON.parse(readFileSync(join(DIR, 'results-pass3-PL.json'), 'utf8'));
const shots = [];
for (const r of pass1.records) shots.push(`${rel(r.screenshot)} (sha256 ${r.sha256}; ${r.device}, ${r.state}, card top ${r.geo.boxTop}, bottom ${r.geo.bottom}, canvas ${r.geo.H})`);
for (const l of pass1.liveRecords) for (const s of l.steps) if (s.shot) shots.push(`${rel(s.shot.file)} (sha256 ${s.shot.sha256}; live ${l.device}, seed ${l.seed}, ${s.step})`);
shots.push(`${RUN}/ux-browser-review-0924901/shots-pass2/ (${pass2.records.length} repeat screenshots with the hit-test probe, hashes in SHA256SUMS.txt)`);
shots.push(`${RUN}/ux-browser-review-0924901/shots-pass3/ (${pass3.records.length} repeat screenshots with the chip sizes, hashes in SHA256SUMS.txt)`);

const aria = ['P', 'Q', 'L'].map((k) => `${RUN}/ux-browser-review-0924901/aria-${k}-overtall.yml (sha256 ${sha(join(DIR, `aria-${k}-overtall.yml`))}; body ariaSnapshot with the tallest card open: 0 characters, no accessible node)`);
aria.push(`${RUN}/ux-browser-review-0924901/a11y-probe.json (sha256 ${sha(join(DIR, 'a11y-probe.json'))}; DEVICES.P and DEVICES.L: 0 rendered focusable elements, 10 Tab presses leave focus on body)`);

const states = (r) => r.records.length;
const failed = (r) => r.records.filter((x) => !x.pass).length;
const liveOk = pass1.liveRecords.filter((l) => !l.error && l.steps.some((s) => s.step === 'Continue tap' && s.ended) && l.steps.some((s) => s.step === 'Look tap' && s.opened)).length;

const findings = [
  'F1 [Nit] ux-browser-review: TD-93, Open, out of scope. On DEVICES.L (853x480) the HUD strip covers the top of the card after the fix pins the card bottom to the canvas bottom. After Clear the card top lies 33 game px (49.5 css px) above the canvas top. After one token tap it lies 41 game px (61.5 css px) above it. The turn pill and the first line of the ask text sit under the strip or above the canvas (shots L-2-after-clear, L-3-after-token, L-4b-overtall-after-clear, L-live-seed2-2-after-clear, L-live-seed2-3-after-token). No target is covered: the hit test of every card target finds 0 blocked targets in these states. On the phone the same overlap shows only for a synthetic card taller than the canvas (3 game px at height H + 1). Rationale: spec.md lines 66 and 67 accept a top above the canvas; keep TD-93 Open.',
  'F2 [Nit] ux-browser-review: The default canvas-only card gives a keyboard or screen-reader user no path to Look, Continue, Clear, Check, or a word chip. With the 2D game open, the accessibility snapshot of the body is empty (0 characters), the page holds 0 rendered focusable elements, and 10 Tab presses leave the focus on the body, on DEVICES.P and DEVICES.L (a11y-probe.json). The diff does not change this, and the spec keeps the canvas-only default of the four default callers. Rationale: record in tech debt for a later track; the native-answers card of magic-defense is the existing DOM path.',
  'F3 [Nit] ux-browser-review: The action chips are 34.1 css px high and 172.3 css px wide on the phone (42 game px at the scale 0.8125). The height is under 44 px and over the 24 px minimum of WCAG 2.5.8. All real taps hit in 21 of 21 injected states and in 3 of 3 live flows. The diff does not change the chip size. Rationale: same family as TD-96 (controls under 44 px); advisory for a later touch-target pass.',
  'F4 [Nit] ux-browser-review: On DEVICES.L the label of the Look chip wraps to two lines at the card width of 359 game px. The Look chip is 58 game px high (87 css px) and the Continue chip is 42 game px high (63 css px). The two chips share a top edge, and the bottom edges differ by 16 game px (24 css px) (shots L-1 to L-6). The diff does not change the row layout. Rationale: cosmetic; record in tech debt with the touch-target pass.',
];

const evidence = [
  'Provenance: git rev-parse HEAD at the start prints 0924901aebf210c668021a3f880c99fbc6aedb60, the role base. The audited product head is db5a70e86dde23ec2546d600a47637133d188894 (fix fb543b21 in src/apk3d/view2d/card2d.ts). git diff db5a70e8..HEAD -- src prints no line, so no product path changed after the audited head; the later commits hold tests and measure records. phase_base_sha is aa3a74df182e3f667b6a43fc479694a5ae1e98ff.',
  'ux_applicability is applicable: the phase diff aa3a74df..db5a70e8 changes src/apk3d/view2d/card2d.ts (123 lines), the shared 2D card of five game views. The defect is visible only in a real browser with a real tap.',
  'Method: Playwright Chromium (not WebBridge), real pointer input (page.touchscreen.tap on DEVICES.P and PHONE_780, page.mouse.click on DEVICES.L), against the vite demo server that this role started (PROJECT_DEV_URL http://127.0.0.1:5491/, vite.demo.config.ts, file watcher off, as startRig does). Every browser job ran through heavy-run.sh. Devices: DEVICES.P 390x844 scale 2 touch (canvas 390x780 at y=32, game 480x960); PHONE_780 390x780 scale 2 touch (canvas full viewport, game 480x960); DEVICES.L 1280x720 scale 1 mouse (game 853x480). The PHONE_780 constant and the browser.newContext recipe are copied from tests/host/card2d-overtall.browser.test.ts.',
  `Pass 1 (results.json): ${states(pass1)} injected states, ${failed(pass1)} failed. Per device: tallest card first draw, after a Clear tap, after the next token tap, a synthetic over-tall card at height H + 1 (963 against 960 on the phones, 504 against 480 on DEVICES.L), the same card after Clear, a much taller card, and a control card that fits. At each state: a screenshot, reachability of look and go (point inside the canvas and the viewport, elementFromPoint returns the canvas), the gap of 8 game px between the feedback box and the action row, exactly one look and one go target, then a real tap on look (promise resolves to look), a second buttons() row, and a real tap on go (promise resolves to go).`,
  `Both action buttons stay inside the canvas and can be tapped in every state. The tallest card measures 438 game px on the phones (card top 512, bottom 950 of 960) and 479 game px on DEVICES.L (card top 1, bottom 480 of 480). After Clear the card is 472 (phones, bottom 950) and 513 game px (DEVICES.L, bottom 480). After a token tap it is 480 (phones, bottom 950) and 521 game px (DEVICES.L, bottom 480). A card that the old fit() formula would push below the canvas ends exactly at the canvas bottom: bottom equals H in ${pass1.records.filter((r) => !r.geo.fitsOld && Math.abs(r.geo.bottom - r.geo.H) <= 0.01).length} of ${pass1.records.filter((r) => !r.geo.fitsOld).length} such states (3 tallest cards on DEVICES.L and 9 synthetic over-tall cards). The look and go centres stay at game y 915 (fitting phone cards), 925 (over-tall phone cards), 437 and 429 (DEVICES.L).`,
  'A card that fits does not move: in the 9 states where the old fit() formula keeps the card inside the canvas (DEVICES.P and PHONE_780 first draw, after Clear, after token, and the control card; DEVICES.L control card) the card top equals the old formula (512, 478, 470, 637 on the phones; 66 on DEVICES.L). The control card on the phone sits at top 637 with look and go at game y 915, the literals that Red pinned.',
  'Hidden top of a moved card (game px and css px, from boxTop): DEVICES.P and PHONE_780: 3 px (2.4 css) at H + 1, where the HUD strip covers the turn pill and part of the ask line; 37 px (30.1 css) after Clear on the over-tall card, where the pill lies above the canvas and the ask line lies under the strip; 203 px (164.9 css) for the much taller card, hiding the pill, the ask line, and the 8 tray chips. No shipped card reaches these states on the phones: the tallest shipped card ends at 480 game px, which fits. DEVICES.L: 33 px (49.5 css) after Clear, 41 px (61.5 css) after a token tap (both for the tallest shipped card), hiding the turn pill and part of the ask line; 24 px (36 css) at H + 1; 58 px (87 css) after Clear on the over-tall card; 324 px (486 css) for the much taller card, hiding the tray, Clear, and Check. The much taller card (804 game px against 480) is synthetic; no shipped card is that tall. The fix policy accepts a card top above the canvas.',
  'Hit test of every card target (pass 2, results-pass2.json, targetHits): 0 targets blocked or outside the canvas in 18 of 21 states. The 3 blocked states are the much taller synthetic card: the 8 tray chips on both phones and the 8 tray chips plus Clear and Check on DEVICES.L lie above the canvas. No state has a target under the HUD strip.',
  `Pass 2 and pass 3 repeat the injected states with the hit-test probe and the chip sizes: ${states(pass2)} states, ${failed(pass2)} failed, and ${states(pass3)} states (DEVICES.P and DEVICES.L), ${failed(pass3)} failed. The three passes agree on every number above.`,
  `Live flow (the real game, real taps, story mias-balloon-animals, level A0, query ?qc=1&renderer=phaser, seed 2): on DEVICES.P, PHONE_780, and DEVICES.L the first wrong answers reach a sentence feedback card in turn 1. Steps: feedback after the look-back return (reach ok), Clear (reach ok), one token tap (reach ok), Clear, Look tap (the reader .reader.on opens), close the reader (the feedback card returns, reach ok), Continue tap (the card leaves the feedback state). ${liveOk} of 3 live flows complete every step with no page error and no console error.`,
  'Console and page errors: errors-P.json, errors-Q.json, errors-L.json hold 0 page errors and 0 console errors; the live records hold none either.',
  'Visual review (I read the screenshots with the image reader): pass 1 shots P-1 to P-6, Q-1 to Q-6, L-1 to L-6 (21), P, Q, and L live shots (15), 36 of 36 images read. Typography, spacing, and colors read well. The feedback box, the gap of 8 game px, and the action row keep their order after Clear and after a token tap. No text is clipped at the sides. Text is not clipped or shrunk in the over-tall cards; the card grows upward and the action row stays at the bottom, as the fix policy says. Findings F1 to F4 come from these images and the probes. The 35 repeat images of passes 2 and 3 come from the same code and logic; I did not read them one by one.',
  'Not in scope and not found: loading, empty, and error states of the card are untouched by the diff; the empty tray text (Tap the words in order) renders after Clear on every device.',
  'Registered Nits are not repeated: Review A F1 F2 F3, Review B RB-1 to RB-4, Review C F2 F3, adversarial F1. No CONTEST item was in the brief, so no finding is withdrawn or kept.',
  'Dev server and browsers: the vite server started with node (PID 3813894) and is stopped after the role gate; each browser ran inside a heavy-run job and closed before the job ended. The first write of the URL file under /tmp/opencode failed with errno -122, so the URL file sits in the evidence folder (dev-url.txt).',
];

const commands = [
  'git rev-parse HEAD => 0924901aebf210c668021a3f880c99fbc6aedb60',
  'git diff aa3a74df182e3f667b6a43fc479694a5ae1e98ff db5a70e86dde23ec2546d600a47637133d188894 -- src/ (card2d.ts only: +123 lines)',
  'node measure/runs/game_card2d_overtall_card_20261219/ux-browser-review-0924901/serve.mjs <url-file> (background; DEV_URL=http://127.0.0.1:5491/; HTTP 200 checked)',
  'heavy-run.sh -c "PROJECT_DEV_URL=http://127.0.0.1:5491/ timeout -k 10 1500 node_modules/.bin/tsx .../review.mts" => exit 0 (pass 1: 21 injected states, 3 live flows, 0 failed)',
  'heavy-run.sh -c "PROJECT_DEV_URL=... UX_LIVE=0 UX_SHOTS=shots-pass2 UX_TAG=-pass2 ... review.mts; UX_PROBE=1 ... review.mts" => PASS2_EXIT=0 (21 states, 0 failed), PROBE_EXIT=0',
  'heavy-run.sh -c "PROJECT_DEV_URL=... UX_ONLY=P,L UX_LIVE=0 UX_SHOTS=shots-pass3 UX_TAG=-pass3 ... review.mts" => PASS3_EXIT=0 (14 states, 0 failed)',
  'node measure/runs/game_card2d_overtall_card_20261219/ux-browser-review-0924901/summarize.mjs <results> <summary> (summary-pass1.txt, summary-pass2.txt, summary-pass3.txt)',
  'node measure/runs/game_card2d_overtall_card_20261219/ux-browser-review-0924901/build-result.mjs (writes SHA256SUMS.txt and this file)',
];

const out = {
  schema_version: 1,
  role: 'measure-ux-browser-review',
  track: 'game_card2d_overtall_card_20261219',
  phase: 'Phase 1: Fix the over-tall card',
  run_id: 13196,
  route: 'claude-agent/sonnet#xhigh',
  phase_base_sha: 'aa3a74df182e3f667b6a43fc479694a5ae1e98ff',
  role_base_sha: '0924901aebf210c668021a3f880c99fbc6aedb60',
  audited_head_sha: 'db5a70e86dde23ec2546d600a47637133d188894',
  current_head_sha: '0924901aebf210c668021a3f880c99fbc6aedb60',
  audited_head_is_current: 'true for the product path (git diff db5a70e8..HEAD -- src prints no line); the later commits are tests and measure records',
  status: 'pass',
  summary: 'The over-tall card fix passes the UX browser review on DEVICES.P, PHONE_780, and DEVICES.L with no blocking finding. In 21 of 21 injected states (tallest card first draw, after Clear, after a token tap, synthetic over-tall cards, and a control card that fits) and in 3 of 3 live look-back flows, a real tap reaches both the Look and Continue actions, both lie inside the canvas, and the gap to the feedback box stays 8 game px. A card that fits does not move. An over-tall card ends exactly at the canvas bottom. Four nonblocking Nits remain; all pre-date the diff or are accepted by the spec (TD-93 stays Open).',
  blocking_findings: [],
  nonblocking_findings: findings,
  evidence,
  commands,
  changed_files: [`${RUN}/ux-browser-review-0924901.json`, `${RUN}/ux-browser-review-0924901.log`, `${RUN}/ux-browser-review-0924901/ (screenshots, results, probes, scripts, SHA256SUMS.txt)`],
  test_strategy_violations: [],
  live_contract_violations: [],
  prod_wiring_violations: [],
  route_parity_violations: [],
  retry_recommendation: 'none',
  confidence: 'high',
  ux_applicability: 'applicable',
  webbridge_status: 'healthy',
  webbridge_evidence: {
    screenshots: shots,
    accessibility_snapshots: aria,
    interactions: [
      'Injected tallest card, 3 devices x 7 states, real taps: tap Look (promise resolves to look), second action row, tap Go (promise resolves to go): 21 of 21 states pass (results.json, results-pass2.json, results-pass3-PL.json).',
      'Live game flow, 3 devices, seed 2: wrong answers until a sentence feedback card, Clear tap, token tap, Look tap opens the reader, close, Continue ends the card: 3 of 3 pass (results.json liveRecords).',
      'Keyboard probe (a11y-probe.json): 10 Tab presses on DEVICES.P and DEVICES.L leave the focus on the body while the 2D game runs (finding F2).',
    ],
  },
};
writeFileSync(join(ROOT, RUN, 'ux-browser-review-0924901.json'), JSON.stringify(out, null, 2) + '\n');
console.log('wrote result json; sums:', files.length, 'files; screenshots listed:', shots.length, 'live ok:', liveOk);
