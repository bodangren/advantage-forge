#!/usr/bin/env python3
"""Run temporary mutations under the shared heavy-job lock."""
import difflib
import pathlib
import subprocess
import sys

ROOT = pathlib.Path('/home/daniebo/Desktop/advantage-forge')
RUN = ROOT / 'measure/runs/game_magic_defense_rebuild_20261029'
SIM = 'src/games/magic-defense/core/sim.ts'
BOT = 'src/games/magic-defense/qc/bot.ts'
DRIVER = 'src/games/magic-defense/view/driver.ts'
COMMAND = ['timeout', '-k', '30', '300', 'node_modules/.bin/vitest', 'run',
           'tests/games/magic-defense', '--maxWorkers=1']

# Each tuple specifies one exact production change and its required failing row.
MUTATIONS = [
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
    # Clear the first failed choice. Later choices still shut, so the Red loop terminates.
    ('M10', SIM, 'choice.blocked = true;', 'choice.blocked = word.attempts > 1;', 'H8'),
    ('M11', SIM, "state.castles = full();\n          events.push({ type: 'rest'",
     "state.castles = [...state.castles];\n          events.push({ type: 'rest'", 'H9'),
    ('M12', SIM, 'state.mana = 0;\n    state.castles = full();',
     'state.mana = 0;\n    state.missiles = [];\n    state.castles = full();', 'H10'),
    ('M13', SIM, 'state.casts += 1;',
     'state.casts += 1;\n    for (const held of state.missiles) state.targets.find((t) => t.id === held.wordId)!.attempts += 1;', 'H11'),
    ('M14', SIM, 'activate(rng.pick(state.missiles))',
     'activate(state.missiles[Math.floor(Math.random() * state.missiles.length)]!)', 'H5'),
    ('M15', BOT, 'c.wordId === missile?.wordId && !c.blocked', '!c.blocked', 'H13'),
    ('M16', DRIVER, """      case 'missileThrown': {
        const enemy = this.enemies.get(ev.missile.enemyId);
        if (enemy) await p.throwMissile(ev.missile, enemy);
        break;
      }
""", '', 'H14'),
    ('M17', SIM, 'state.activeMissileId = null;', '// Mutation: retain the active id after victory.', 'H16'),
]

def main():
    failed = []
    selected = [item for item in MUTATIONS if not sys.argv[1:] or item[0] in sys.argv[1:]]
    for name, relative, before, after, row in selected:
        path = ROOT / relative
        clean = path.read_bytes()
        source = clean.decode()
        if source.count(before) != 1:
            raise RuntimeError(f'{name}: expected one source match')
        mutated = source.replace(before, after, 1)
        log = RUN / f'jr-green-{name}.log'
        print(f'{name}: start', flush=True)
        try:
            path.write_text(mutated)
            with log.open('w') as output:
                output.write(f'mutation: {name}\nfile: {relative}\nrequired_row: {row}\n')
                output.writelines(difflib.unified_diff(source.splitlines(True), mutated.splitlines(True),
                                                     fromfile=relative + ' (clean)', tofile=relative + ' (mutated)'))
                output.write('\nlock_context: heavy-run.sh holds the shared lock for this batch.\n')
                output.write('command: ' + ' '.join(COMMAND) + '\n')
                output.flush()
                result = subprocess.run(COMMAND, cwd=ROOT, stdout=output, stderr=subprocess.STDOUT)
                output.write(f'\nexit_code: {result.returncode}\n')
            text = log.read_text()
            required_failed = any('FAIL ' in line and f'> {row}' in line for line in text.splitlines())
            if result.returncode != 1 or not required_failed:
                failed.append(name)
            print(f'{name}: exit {result.returncode}; required row {row}: {required_failed}', flush=True)
        finally:
            path.write_bytes(clean)
            print(f'{name}: restored', flush=True)
    print(f'mutations_completed: {len(selected)}; evidence_gaps: {failed}', flush=True)
    return 1 if failed else 0

if __name__ == '__main__':
    raise SystemExit(main())
