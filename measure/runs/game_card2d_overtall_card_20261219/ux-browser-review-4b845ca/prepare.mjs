// Prepares the evidence folder of the UX browser re-run (run 13373): copies the committed scripts of the
// run 13196 review and applies two small changes to review.mts (the output folder, a screenshot filter
// that keeps the evidence under 8 MB). The checks of review.mts are not changed.
// Usage: node prepare.mjs
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = '/home/daniebo/Desktop/advantage-forge';
const RUN = join(ROOT, 'measure/runs/game_card2d_overtall_card_20261219');
const OLD = join(RUN, 'ux-browser-review-0924901');
const NEW = join(RUN, 'ux-browser-review-4b845ca');

for (const f of ['serve.mjs', 'summarize.mjs']) copyFileSync(join(OLD, f), join(NEW, f));

let s = readFileSync(join(OLD, 'review.mts'), 'utf8');
const swap = (from, to) => {
  if (!s.includes(from)) throw new Error(`pattern not found: ${from.slice(0, 60)}`);
  s = s.split(from).join(to);
};
swap('ux-browser-review-0924901', 'ux-browser-review-4b845ca');
swap('run 13196', 'run 13373 (re-run of the run 13196 script at HEAD 4b845cad)');
swap(
  "const SHOTS = join(OUT, process.env.UX_SHOTS ?? 'shots');",
  `const SHOTS = join(OUT, process.env.UX_SHOTS ?? 'shots');
// Size limit of the evidence folder (8 MB): UX_SHOT_STATES and UX_LIVE_SHOTS list the states and live steps that keep a screenshot.
// An empty list keeps every screenshot (the run 13196 behaviour). The checks run in every state either way.
const SHOT_STATES = new Set((process.env.UX_SHOT_STATES ?? '').split(',').filter(Boolean));
const LIVE_SHOTS = new Set((process.env.UX_LIVE_SHOTS ?? '').split(',').filter(Boolean));`,
);
swap(
  "  const file = join(SHOTS, `${key}-${state}.png`);\n  await page.screenshot({ path: file, scale: 'css' });\n  const geo =",
  "  const shotWanted = SHOT_STATES.size === 0 || SHOT_STATES.has(state);\n  const file = join(SHOTS, `${key}-${state}.png`);\n  if (shotWanted) await page.screenshot({ path: file, scale: 'css' });\n  const geo =",
);
swap(
  'const rec: StateRecord = { device: NAMES[key], state, screenshot: file, sha256: sha(file), geo,',
  "const rec: StateRecord = { device: NAMES[key], state, screenshot: shotWanted ? file : '', sha256: shotWanted ? sha(file) : '', geo,",
);
swap(
  "  await page.waitForTimeout(250);\n  const file = join(SHOTS, `${key}-live-${name}.png`);",
  "  await page.waitForTimeout(250);\n  if (LIVE_SHOTS.size > 0 && ![...LIVE_SHOTS].some((w) => name.endsWith(w))) return { file: '', sha256: '' };\n  const file = join(SHOTS, `${key}-live-${name}.png`);",
);
writeFileSync(join(NEW, 'review.mts'), s);
console.log('prepared', NEW);
