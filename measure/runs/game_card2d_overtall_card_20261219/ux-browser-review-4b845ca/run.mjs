// One script for the whole UX browser re-run (run 13373). Run it ONLY inside heavy-run.sh:
//   heavy-run.sh -c "timeout -k 10 1800 node <this file> [--gate-only]"
// It starts the vite demo server (serve.mjs: vite.demo.config.ts, hmr off, watch null), sets PROJECT_DEV_URL,
// runs the browser pass (review.mts, one pass), the summary, the result builder, and the role gate, then stops
// the server and checks that no process of this run is left. With --gate-only it skips the browser pass and
// only rebuilds the result files and runs the role gate (server started for the gate, as the PM rule asks).
//
// Retry rule: the vite dependency cache (node_modules/.vite) is shared with every other vite server of this
// checkout. When another session re-optimizes it, the page of this server fails to import phaser.js (the hash
// changed on disk) and review.mts crashes before it holds all states. Such a crash (fewer than EXPECTED states
// in results.json) is an environment fault, not a product result: the server restarts and the pass runs again,
// at most MAX_ATTEMPTS times. Every attempt is recorded in attempts.json. A pass that holds all states and has
// failed rows is a product result and is never retried.
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = '/home/daniebo/Desktop/advantage-forge';
const RUN = 'measure/runs/game_card2d_overtall_card_20261219';
const D = join(ROOT, RUN, 'ux-browser-review-4b845ca');
const HEAD = '4b845cad522e7701038aad4460f090202016b64c';
const PHASE_BASE = 'aa3a74df182e3f667b6a43fc479694a5ae1e98ff';
const PHASE = `Phase 1: Fix the over-tall card [phase_base_sha: ${PHASE_BASE}]`;
const GATE = join(process.env.HOME, '.agents/skills/measure-orchestrator/scripts/measure_interphase_checks.py');
const gateOnly = process.argv.includes('--gate-only');
const EXPECTED = 21; // 3 devices x 7 injected states
const MAX_ATTEMPTS = 3;
const log = (m) => console.log(`[run] ${m}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
log(`git rev-parse HEAD = ${head}`);
if (head !== HEAD) {
  log(`HEAD moved: expected ${HEAD}; stop`);
  process.exit(3);
}
const pwBefore = spawnSync('pgrep', ['-c', '-f', 'ms-playwright'], { encoding: 'utf8' }).stdout.trim();

// The dev server (a child of this job; stopped at the end of each attempt).
async function startServer(tag) {
  const urlFile = join(D, 'dev-url.txt');
  rmSync(urlFile, { force: true });
  const proc = spawn('node', [join(D, 'serve.mjs'), urlFile], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  const state = { proc, exit: null, text: '' };
  proc.stdout.on('data', (b) => (state.text += b));
  proc.stderr.on('data', (b) => (state.text += b));
  proc.on('exit', (code, sig) => (state.exit = `${code}/${sig}`));
  let url = '';
  for (let i = 0; i < 150 && !url; i++) {
    if (existsSync(urlFile)) url = readFileSync(urlFile, 'utf8').trim();
    else await sleep(200);
  }
  state.url = url;
  state.stop = async () => {
    if (state.exit === null) {
      proc.kill('SIGTERM');
      for (let i = 0; i < 50 && state.exit === null; i++) await sleep(100);
      if (state.exit === null) proc.kill('SIGKILL');
    }
    writeFileSync(join(D, `serve${tag}.log`), state.text);
  };
  return state;
}
let current = null;
process.on('SIGTERM', async () => {
  if (current) await current.stop();
  process.exit(143);
});

const countStates = () => {
  try {
    return JSON.parse(readFileSync(join(D, 'results.json'), 'utf8')).records.length;
  } catch {
    return 0;
  }
};

const attempts = [];
let reviewExit = 0;
let gateText = '';
let gateExit = null;
try {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const server = await startServer(`-attempt${attempt}`);
    current = server;
    if (!server.url) {
      log('the dev server did not write its URL');
      attempts.push({ attempt, url: null, note: 'server did not start' });
      await server.stop();
      continue;
    }
    const status = await fetch(server.url).then((r) => r.status, () => 0);
    log(`attempt ${attempt}: PROJECT_DEV_URL=${server.url} HTTP ${status}`);
    const env = { ...process.env, PROJECT_DEV_URL: server.url };
    let states = 0;
    let note = '';
    if (!gateOnly) {
      rmSync(join(D, 'results.json'), { force: true });
      // The browser pass: one pass, all injected states and the live flows; screenshots only for the tallest-card states.
      const out = createWriteStream(join(D, `review-attempt${attempt}.out.txt`));
      const review = spawn(join(ROOT, 'node_modules/.bin/tsx'), [join(D, 'review.mts')], {
        cwd: ROOT,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...env, UX_SHOT_STATES: '1-first-draw,2-after-clear,3-after-token,4b-overtall-after-clear', UX_LIVE_SHOTS: '2-after-clear' },
      });
      review.stdout.on('data', (b) => {
        out.write(b);
        process.stdout.write(b);
      });
      review.stderr.on('data', (b) => {
        out.write(b);
        process.stdout.write(b);
      });
      const killer = setTimeout(() => review.kill('SIGKILL'), 1500_000);
      reviewExit = await new Promise((res) => review.on('exit', (code) => res(code ?? 99)));
      clearTimeout(killer);
      out.end();
      states = countStates();
      log(`attempt ${attempt}: review.mts exit ${reviewExit}, states in results.json ${states}`);
      if (reviewExit !== 0 && states < EXPECTED && attempt < MAX_ATTEMPTS) {
        note = `crash before all ${EXPECTED} states (${states} states); the vite dependency cache was probably rewritten by another session; server restarted`;
        attempts.push({ attempt, url: server.url, reviewExit, states, note });
        await server.stop();
        current = null;
        continue;
      }
      note = reviewExit === 0 ? 'pass complete' : states < EXPECTED ? `crash (${states} states), no attempt left` : 'pass complete with failed rows (a product result)';
      attempts.push({ attempt, url: server.url, reviewExit, states, note });
      writeFileSync(join(D, 'attempts.json'), JSON.stringify(attempts, null, 2) + '\n');
      const sum = spawnSync('node', [join(D, 'summarize.mjs'), join(D, 'results.json'), join(D, 'summary.txt')], { cwd: ROOT, encoding: 'utf8' });
      writeFileSync(join(D, 'summarize.out.txt'), sum.stdout + sum.stderr);
      log(`summarize exit ${sum.status}`);
    }
    // The result files, then the role gate (it reads the result file and the log file; the server runs meanwhile).
    // A gate-only run keeps the attempts.json of the browser pass.
    if (!gateOnly) writeFileSync(join(D, 'attempts.json'), JSON.stringify(attempts, null, 2) + '\n');
    const runGate = (roleGateText) => {
      const args = [join(D, 'build-result.mjs')];
      if (roleGateText) args.push('--role-gate', roleGateText);
      const build = spawnSync('node', args, { cwd: ROOT, encoding: 'utf8' });
      log(`build-result exit ${build.status}: ${(build.stdout + build.stderr).trim().slice(0, 600)}`);
      const gate = spawnSync(
        'python3',
        [GATE, 'role-gate', '--repo', ROOT, '--role', 'measure-ux-browser-review', '--track', 'game_card2d_overtall_card_20261219', '--phase', PHASE, '--baseline', HEAD, '--result-file', join(ROOT, RUN, 'ux-browser-review-4b845ca.json'), '--log-file', join(ROOT, RUN, 'ux-browser-review-4b845ca.log')],
        { cwd: ROOT, encoding: 'utf8', env },
      );
      const text = (gate.stdout + gate.stderr).trim();
      log(`role gate exit ${gate.status}: ${text}`);
      return { exit: gate.status, text };
    };
    let g = runGate(null);
    if (gateOnly) {
      // The log of a gate-only run names the result of the gate: gate 1 on the files, then the log gets the result, then gate 2 on the final files.
      const first = g;
      const named = `exit ${first.exit}, ${first.text} (role-gate --role measure-ux-browser-review, phase "${PHASE}", --baseline ${HEAD}, PROJECT_DEV_URL=${server.url})`;
      g = runGate(named);
      writeFileSync(join(D, 'role-gate-final.txt'), `gate 1 (log role_gate pending): exit ${first.exit}\n${first.text}\ngate 2 (log role_gate filled): exit ${g.exit}\n${g.text}\n`);
    } else {
      writeFileSync(join(D, 'role-gate-provisional.txt'), `exit ${g.exit}\n${g.text}\n`);
    }
    gateExit = g.exit;
    gateText = g.text;
    await server.stop();
    current = null;
    log(`server exit ${server.exit}`);
    break;
  }
} finally {
  if (current) await current.stop();
  const named = spawnSync('pgrep', ['-af', 'ux-browser-review-4b845ca'], { encoding: 'utf8' })
    .stdout.split('\n')
    .filter((l) => l && !/run\.mjs|heavy-run|node -e/.test(l));
  const pw = spawnSync('pgrep', ['-c', '-f', 'ms-playwright'], { encoding: 'utf8' }).stdout.trim();
  log(`other processes that name this folder: ${named.join(' | ') || 'none'}; playwright browser processes of the machine: ${pw} (before: ${pwBefore}; other sessions run browsers too)`);
}
process.exit(gateOnly ? (gateExit ?? 1) : reviewExit);
