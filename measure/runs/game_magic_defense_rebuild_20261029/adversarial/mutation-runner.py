#!/usr/bin/env python3
"""The adversarial mutation set of Magic Defense Phase 1, on an isolated scratch copy.

The model is measure/runs/game_magic_defense_rebuild_20261029/green-mutation-r3.py.
The script copies the game and its tests into /tmp/opencode/md-adv, mutates only that copy,
runs the full magic-defense suite there, and restores each file after the run.
The checkout is never written. The script does not call heavy-run.sh: the orchestrator runs it
as one command through heavy-run.sh.

Usage: python3 measure/runs/game_magic_defense_rebuild_20261029/adversarial/mutation-runner.py
"""
from pathlib import Path
import difflib
import json
import re
import shutil
import subprocess

ROOT = Path('/home/daniebo/Desktop/advantage-forge')
RUN = ROOT / 'measure/runs/game_magic_defense_rebuild_20261029'
OUT = RUN / 'adversarial'
SCRATCH = Path('/tmp/opencode/md-adv')
OUT.mkdir(parents=True, exist_ok=True)

if SCRATCH.exists():
    shutil.rmtree(SCRATCH)
SCRATCH.mkdir(parents=True)
for name in ['package.json', 'vitest.config.ts', 'tsconfig.json']:
    shutil.copy2(ROOT / name, SCRATCH / name)
for name in ['node_modules', 'demo', 'src/apk3d', 'src/games/shared', 'tests/fixtures']:
    link = SCRATCH / name
    link.parent.mkdir(parents=True, exist_ok=True)
    link.symlink_to(ROOT / name, target_is_directory=True)
shutil.copytree(ROOT / 'src/games/magic-defense', SCRATCH / 'src/games/magic-defense')
shutil.copytree(ROOT / 'tests/games/magic-defense', SCRATCH / 'tests/games/magic-defense')

COMMAND = ['timeout', '-k', '30', '300', str(ROOT / 'node_modules/.bin/vitest'), 'run',
           'tests/games/magic-defense', '--maxWorkers=1']
SIM = 'src/games/magic-defense/core/sim.ts'
BOT = 'src/games/magic-defense/qc/bot.ts'
DRIVER = 'src/games/magic-defense/view/driver.ts'

# Each mutation is (id, file, row, edits). An edit is a (before, after) pair that must appear
# exactly once in the clean file. The row is the test title prefix that must fail.
MUTATIONS = [
    # The two mutations of the Green r3 set that die in one row only. They are re-run here.
    ('M6', SIM, 'H5', [('const pickActive = (): void => activate(rng.pick(state.missiles));',
                        'const pickActive = (): void => activate([...state.missiles].sort((a, b) => a.castle - b.castle)[0]!);')]),
    ('M18', SIM, 'H17', [('const castleOrder = rng.shuffle(Array.from({ length: castleCount }, (_, i) => i));',
                          'const castleOrder = Array.from({ length: castleCount }, (_, i) => i);')]),
    # The new mutations. One for each rule of the strategy, section 4, that the Green set
    # detects with one mutation only.
    ('A1', SIM, 'H2', [("if (!state.started || !round || !choice || choice.blocked) return [{ type: 'rejected', command: 'cast' }];",
                        "if (!state.started || !round || !choice || choice.blocked) { state.missiles = state.missiles.filter((m) => m.id !== state.activeMissileId); return [{ type: 'rejected', command: 'cast' }]; }")]),
    ('A2', SIM, 'H3', [('tick: () => [],', 'tick: () => { state.activeMissileId = null; return []; },')]),
    ('A3', SIM, 'H4', [('    state.round = card;', '    state.round = card;\n    state.activeMissileId = state.missiles[0]!.id;')]),
    ('A4', SIM, 'H6', [('      if (word) throwMissile(word, castle, events);',
                        '      if (word) throwMissile(word, (castle + 1) % castleCount, events);')]),
    ('A5', SIM, 'H7', [('      state.castles[round.castle] = Math.max(0, state.castles[round.castle]! - 1);',
                        '      state.castles[state.missiles[0]!.castle] = Math.max(0, state.castles[state.missiles[0]!.castle]! - 1);')]),
    ('A6', SIM, 'H10', [('    state.mana = 0;\n    state.castles = full();',
                         '    state.mana = 0;\n    state.castles = full();\n    state.castles = state.castles.map((h) => Math.max(0, h - 1));')]),
    ('A7', SIM, 'H11', [('    if (word.attempts === 1) word.correctFirstTry = correct;',
                         '    word.correctFirstTry = true;')]),
    ('A8', SIM, 'H12', [('  const rng: Rng = createRng(options.seed);',
                         '  const rng: Rng = createRng(options.seed + 1000 * (((globalThis as unknown as { __mdRun?: number }).__mdRun = ((globalThis as unknown as { __mdRun?: number }).__mdRun ?? 0) + 1)));')]),
    ('A9', BOT, 'H13', [('c.wordId === missile?.wordId && !c.blocked', 'c.wordId === state.missiles[0]?.wordId && !c.blocked')]),
    ('A10', DRIVER, 'H14', [('        if (enemy) await p.throwMissile(ev.missile, enemy);',
                             '        if (enemy) await p.throwMissile({ ...ev.missile, castle: ev.missile.castle === 0 ? 1 : 0 }, enemy);')]),
    ('A11', DRIVER, 'H15', [('        await p.markCast(ev.choice, ev.correct);', '        await p.markCast(ev.choice, true);')]),
    ('A12', SIM, 'H16', [("        state.phase = 'victory';\n        state.round = null;",
                          "        state.phase = 'victory';\n        // Mutation: the card stays after the victory.")]),
    ('A13', SIM, 'H17', [('        const castle = standing.find((lane) => !state.missiles.some((m) => m.castle === lane)) ?? standing[0]!;',
                          '        const castle = standing[state.casts % standing.length]!;')]),
]

COUNT = re.compile(r'Tests\s+(?:(\d+) failed \| )?(\d+) passed')


def counts(text):
    found = COUNT.findall(text)
    if not found:
        return None
    failed = sum(int(f) if f else 0 for f, _ in found)
    passed = sum(int(p) for _, p in found)
    return failed, passed


def run(label, logfile):
    with logfile.open('w') as log:
        log.write('command: ' + ' '.join(COMMAND) + '\n')
        log.flush()
        result = subprocess.run(COMMAND, cwd=SCRATCH, stdout=log, stderr=subprocess.STDOUT)
        log.write(f'\nexit_code: {result.returncode}\n')
    text = logfile.read_text()
    return result.returncode, text, counts(text)


results = []
code, output, count = run('control', OUT / 'control.log')
control_ok = code == 0 and count is not None and count[0] == 0
results.append({'id': 'control', 'exit': code, 'failed': count[0] if count else None,
                'passed': count[1] if count else None, 'valid': control_ok})
print(f'control: exit {code}; counts {count}; valid {control_ok}', flush=True)
(OUT / 'results.json').write_text(json.dumps(results, indent=2) + '\n')
if not control_ok:
    raise SystemExit(1)

for mid, relative, row, edits in MUTATIONS:
    path = SCRATCH / relative
    clean = path.read_text()
    mutated = clean
    for before, after in edits:
        assert mutated.count(before) == 1, (mid, 'mutation anchor', mutated.count(before), before)
        mutated = mutated.replace(before, after, 1)
    logfile = OUT / f'{mid}.log'
    with logfile.open('w') as log:
        log.write(f'mutation: {mid}\nfile: {relative}\nrequired_row: {row}\n')
        log.writelines(difflib.unified_diff(clean.splitlines(True), mutated.splitlines(True),
                                            fromfile=relative + ' (clean)', tofile=relative + ' (mutated)'))
        log.write('\ncommand: ' + ' '.join(COMMAND) + '\n')
        log.flush()
        path.write_text(mutated)
        try:
            result = subprocess.run(COMMAND, cwd=SCRATCH, stdout=log, stderr=subprocess.STDOUT)
            text = logfile.read_text()
        finally:
            path.write_text(clean)
    row_observed = any(f'> {row}' in line for line in text.splitlines())
    count = counts(text)
    valid = result.returncode == 1 and row_observed
    results.append({'id': mid, 'exit': result.returncode, 'row': row, 'row_observed': row_observed,
                    'failed': count[0] if count else None, 'passed': count[1] if count else None,
                    'valid': valid})
    print(f'{mid}: exit {result.returncode}; row {row} observed {row_observed}; counts {count}', flush=True)
    (OUT / 'results.json').write_text(json.dumps(results, indent=2) + '\n')
    if result.returncode in (124, 75):
        break

(OUT / 'results.json').write_text(json.dumps(results, indent=2) + '\n')
if len(results) != len(MUTATIONS) + 1 or not all(item['valid'] for item in results):
    raise SystemExit(1)
print('all mutations died with their row', flush=True)
