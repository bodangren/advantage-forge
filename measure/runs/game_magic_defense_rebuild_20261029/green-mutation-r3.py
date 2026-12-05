#!/usr/bin/env python3
"""Run the Magic Defense mutation set on an isolated scratch copy."""
from pathlib import Path
import difflib
import json
import shutil
import subprocess

ROOT = Path('/home/daniebo/Desktop/advantage-forge')
RUN = ROOT / 'measure/runs/game_magic_defense_rebuild_20261029'
OUT = RUN / 'mutations-r3'
SCRATCH = Path('/tmp/opencode/md-green-r3')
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
MUTATIONS = [
    ('M1', SIM, 'const missile: HeldMissile = {', 'if (state.castles.includes(0)) castle = state.castles.indexOf(0);\n    const missile: HeldMissile = {', 'H9'),
    ('M2', SIM, 'const missile: HeldMissile = {', 'castle = 0;\n    const missile: HeldMissile = {', 'H1'),
    ('M3', SIM, 'word.solved = true;\n    cards.delete(word.id);\n    state.missiles = state.missiles.filter((m) => m.id !== state.activeMissileId);',
     'word.solved = true;\n    cards.delete(word.id);\n    state.missiles = state.missiles.filter((m) => m.id !== state.activeMissileId);\n    if (state.missiles[0]) state.missiles[0].castle = (state.missiles[0].castle + 1) % castleCount;', 'H2'),
    ('M4', SIM, 'tick: () => [],', 'tick: () => { state.missiles.shift(); return []; },', 'H3'),
    ('M5', SIM, 'state.round = card;',
     'state.round = roundOf(state.targets, state.missiles[0]!.wordId, state.enemies, state.castles, choiceCount, rng);', 'H4'),
    ('M6', SIM, 'activate(rng.pick(state.missiles))',
     'activate([...state.missiles].sort((a, b) => a.castle - b.castle)[0]!)', 'H5'),
    ('M7', SIM, 'fillPlaces(events);\n    pickActive();', 'pickActive();', 'H6'),
    ('M8', SIM, 'state.castles[round.castle] = Math.max(0, state.castles[round.castle]! - 1);',
     'state.castles[0] = Math.max(0, state.castles[0]! - 1);', 'H7'),
    ('M9', SIM, 'choice.blocked = true;',
     'choice.blocked = true;\n      state.missiles = state.missiles.filter((m) => m.wordId !== word.id);', 'H8'),
    ('M10', SIM, 'choice.blocked = true;', 'choice.blocked = false;', 'H8'),
    ('M11', SIM, "state.castles = full();\n          events.push({ type: 'rest'",
     "state.castles = [...state.castles];\n          events.push({ type: 'rest'", 'H9'),
    ('M12', SIM, 'state.mana = 0;\n    state.castles = full();',
     'state.mana = 0;\n    state.missiles = [];\n    state.castles = full();', 'H10'),
    ('M13', SIM, 'state.casts += 1;',
     'state.casts += 1;\n    for (const held of state.missiles) state.targets.find((t) => t.id === held.wordId)!.attempts += 1;', 'H11'),
    ('M14', SIM, 'activate(rng.pick(state.missiles))',
     'activate(state.missiles[Math.floor(Math.random() * state.missiles.length)]!)', 'H5'),
    ('M15', BOT, 'c.wordId === missile?.wordId && !c.blocked', '!c.blocked', 'H13'),
    ('M16', DRIVER, "      case 'missileThrown': {\n        const enemy = this.enemies.get(ev.missile.enemyId);\n        if (enemy) await p.throwMissile(ev.missile, enemy);\n        break;\n      }\n", '', 'H14'),
    ('M17', SIM, 'state.activeMissileId = null;', '// Mutation: retain the active id after victory.', 'H16'),
    ('M18', SIM, 'const castleOrder = rng.shuffle(Array.from({ length: castleCount }, (_, i) => i));',
     'const castleOrder = Array.from({ length: castleCount }, (_, i) => i);', 'H17'),
]

def run(label, command, logfile):
    with logfile.open('w') as log:
        log.write('command: ' + ' '.join(command) + '\n')
        log.flush()
        result = subprocess.run(command, cwd=SCRATCH, stdout=log, stderr=subprocess.STDOUT)
        log.write(f'\nexit_code: {result.returncode}\n')
    text = logfile.read_text()
    if label == 'control':
        valid = result.returncode == 0 and '102 passed (102)' in text
    else:
        valid = result.returncode == 1
    return result.returncode, text, valid

results = []
code, output, valid = run('control', COMMAND, OUT / 'control.log')
results.append({'id': 'control', 'exit': code, 'expected': '0; 102 tests', 'valid': valid})
print(f'control: exit {code}; 102 tests: {valid}', flush=True)
if not valid:
    (OUT / 'results.json').write_text(json.dumps(results, indent=2) + '\n')
    raise SystemExit(1)

for mid, relative, before, after, row in MUTATIONS:
    path = SCRATCH / relative
    clean = path.read_text()
    assert clean.count(before) == 1, (mid, 'mutation anchor', clean.count(before))
    mutated = clean.replace(before, after, 1)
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
            failed_row = any(f'> {row}' in line for line in text.splitlines())
            if mid == 'M10':
                failed_row = failed_row and 'the row did not shut every wrong word in 6 casts' in text
            log.write(f'\nexit_code: {result.returncode}\nrequired_row_observed: {failed_row}\n')
        finally:
            path.write_text(clean)
    text = logfile.read_text()
    failed_row = any(f'> {row}' in line for line in text.splitlines())
    if mid == 'M10':
        failed_row = failed_row and 'the row did not shut every wrong word in 6 casts' in text
    valid = result.returncode == 1 and failed_row
    results.append({'id': mid, 'exit': result.returncode, 'row': row,
                    'row_observed': failed_row, 'valid': valid})
    print(f'{mid}: exit {result.returncode}; row {row}: {failed_row}', flush=True)
    (OUT / 'results.json').write_text(json.dumps(results, indent=2) + '\n')
    if result.returncode == 124 or result.returncode == 75 or not valid:
        break
(OUT / 'results.json').write_text(json.dumps(results, indent=2) + '\n')
if len(results) != len(MUTATIONS) + 1 or not all(item['valid'] for item in results):
    raise SystemExit(1)
