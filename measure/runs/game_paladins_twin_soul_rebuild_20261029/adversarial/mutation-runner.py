"""Adversarial mutation runner for Paladin's Twin Soul P1.

Copies the game and its tests into /tmp/opencode/pts-adv and mutates only that copy. The checkout
src/ never changes. The script does not call heavy-run.sh: run it as one command through
heavy-run.sh. Each mutation runs the whole test folder, including rules.adversarial.test.ts.
"""
import importlib.util
import json
import re
import shutil
import subprocess
from pathlib import Path

REPO = Path('/home/daniebo/Desktop/advantage-forge')
RUN = REPO / 'measure/runs/game_paladins_twin_soul_rebuild_20261029'
OUT = RUN / 'adversarial'
ROOT = Path('/tmp/opencode/pts-adv')
BASE = 'src/games/paladins-twin-soul/'
SIM = BASE + 'core/sim.ts'
CONTENT = BASE + 'core/content.ts'
DRIVER = BASE + 'view/driver.ts'
COMMAND = ['timeout', '-k', '30', '300', 'node_modules/.bin/vitest', 'run', 'tests/games/paladins-twin-soul', '--maxWorkers=1']
ANSI = re.compile(r'\x1b\[[0-9;]*m')

# The Green mutations that die in one row only (read from the Green runner, not retyped).
spec = importlib.util.spec_from_file_location('green_runner', RUN / 'green-mutation-runner.py')
green = importlib.util.module_from_spec(spec)
spec.loader.exec_module(green)
GREEN_ONE_ROW = [7, 14, 20, 24, 35, 37, 39, 42, 45]

REJECT = "if (!word || !shade || shade.fallen) return [{ type: 'strikeRejected', shade: shadeId }];"
REST = "      state.courage = TUNING.restCourage;\n      events.push({ type: 'rest', courage: state.courage });"
SORTED = (
    "shades: [...wave.shades.filter((s) => !s.fallen)]\n"
    "          .sort((a, b) => Number(b.wordId === wave.target?.itemId) - Number(a.wordId === wave.target?.itemId))\n"
    "          .map("
)

OWN = [
    ('A1', SIM, 'state.targetIndex + 1, rng)', 'Math.min(state.targetIndex + 1, 2), rng)', 'wave ids repeat after wave 2'),
    ('A2', SIM, REJECT, "if (!word || !shade || shade.fallen) {\n      rng.shuffle([1, 2, 3]);\n      return [{ type: 'strikeRejected', shade: shadeId }];\n    }", 'a rejected strike draws a random number'),
    ('A3', SIM, REST, "      events.push({ type: 'rest', courage: TUNING.restCourage });", 'the rest event says 3 but the state stays at 0'),
    ('A4', SIM, REST, "      state.courage = TUNING.maxCourage;\n      events.push({ type: 'rest', courage: TUNING.restCourage });", 'the rest event says 3 but the state refills to 5'),
    ('A5', SIM, '      state.misses += 1;', '      if (word.attempts === 1) state.misses += 1;', 'only the first wrong strike of a wave counts as a miss'),
    ('A6', SIM, '      firstTry: word.correctFirstTry,', '      firstTry: true,', 'soulFreed.firstTry is always true'),
    ('A7', SIM, "events.push({ type: 'shadeFaded', shade: shade.id, wordId: shade.wordId });", "events.push({ type: 'shadeFaded', shade: shade.id, wordId: word.id });", 'shadeFaded.wordId is the target word'),
    ('A8', SIM, '    state.score += TUNING.pointsPerSoul;', '    state.score += word.attempts === 1 ? TUNING.pointsPerSoul : 0;', 'a soul freed after a retry gives no points to the score'),
    ('A9', SIM, 'const shade = state.shades.find((s) => s.id === shadeId);', 'const shade = state.shades.find((s) => String(s.id) === String(shadeId));', 'the shade id is matched after string coercion'),
    ('A10', SIM, REJECT, "if (!word || !shade || shade.fallen) {\n      state.misses += 1;\n      return [{ type: 'strikeRejected', shade: shadeId }];\n    }", 'a rejected strike counts as a miss'),
    ('A11', SIM, '    tick: () => [],', '    tick: () => {\n      rng.shuffle([1, 2, 3]);\n      return [];\n    },', 'tick draws a random number'),
    ('A12', DRIVER, 'shades: wave.shades.filter((s) => !s.fallen).map(', SORTED, 'the ask payload lists the captor first'),
    ('A13', CONTENT, 'id: `w${wave}s${i + 1}`', "id: `w${wave}s${i + 1}${w.id === targetId ? 'x' : ''}`", 'the captor shade id has a suffix'),
    ('A14', SIM, "if (state.phase !== 'playing') return [];", "if ((state.phase as string) === 'never') return [];", 'a strike after the end gives strikeRejected instead of no event'),
]


def parse(text):
    clean = ANSI.sub('', text)
    fails = sorted({m.group(1).strip() for m in re.finditer(r'^\s*FAIL\s+(.+)$', clean, re.M)})
    summary = re.search(r'Tests\s+(?:(\d+) failed \| )?(\d+) passed', clean)
    failed = int(summary.group(1) or 0) if summary else None
    passed = int(summary.group(2)) if summary else None
    files = sorted({f.split(' > ')[0] for f in fails})
    return fails, files, failed, passed


def run(label, log):
    result = subprocess.run(COMMAND, cwd=ROOT, capture_output=True, text=True)
    text = result.stdout + result.stderr
    fails, files, failed, passed = parse(text)
    log.write_text(f'{label}\nexit {result.returncode}\nfailed {failed} passed {passed}\nfiles {files}\n\n' + '\n'.join(fails[:60]) + '\n\n--- tail ---\n' + ANSI.sub('', text)[-1500:])
    return {'label': label, 'exit': result.returncode, 'failed': failed, 'passed': passed, 'files': files, 'rows': len(fails), 'log': str(log.relative_to(REPO))}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ROOT.mkdir(parents=True, exist_ok=True)
    shutil.copytree(REPO / 'src', ROOT / 'src', dirs_exist_ok=True)
    shutil.copytree(REPO / 'tests/games/paladins-twin-soul', ROOT / 'tests/games/paladins-twin-soul', dirs_exist_ok=True)
    shutil.copytree(REPO / 'tests/fixtures/stories', ROOT / 'tests/fixtures/stories', dirs_exist_ok=True)
    for file in ('package.json', 'vitest.config.ts', 'tsconfig.json'):
        shutil.copy2(REPO / file, ROOT / file)
    if not (ROOT / 'node_modules').exists():
        (ROOT / 'node_modules').symlink_to(REPO / 'node_modules', target_is_directory=True)
    jobs = []
    by_number = {n: (p, b, a) for n, p, b, a in green.mutations}
    for n in GREEN_ONE_ROW:
        path, before, after = by_number[n]
        jobs.append((f'M{n}', path, before, after, 'Green set mutation that dies in one row only'))
    jobs.extend(OWN)
    originals = {}
    results = [run('control', OUT / 'control.log')]
    print('control', results[0]['exit'], results[0]['failed'], results[0]['passed'], flush=True)
    for label, path, before, after, note in jobs:
        target = ROOT / path
        original = (REPO / path).read_text()
        if original.count(before) != 1:
            raise RuntimeError(f'{label}: expected exactly one anchor in {path}, got {original.count(before)}')
        try:
            target.write_text(original.replace(before, after, 1))
            r = run(label, OUT / f'{label}.log')
        finally:
            target.write_text(original)
        r['note'] = note
        r['adversarial_file_failed'] = any('rules.adversarial' in f for f in r['files'])
        r['other_files_failed'] = [f for f in r['files'] if 'rules.adversarial' not in f]
        results.append(r)
        print(label, r['exit'], r['failed'], r['passed'], r['files'], flush=True)
    results.append(run('restored-control', OUT / 'restored-control.log'))
    (OUT / 'results.json').write_text(json.dumps(results, indent=2) + '\n')
    print('restored', results[-1]['exit'], results[-1]['failed'], results[-1]['passed'], flush=True)
    for path in {j[1] for j in jobs}:
        assert (ROOT / path).read_text() == (REPO / path).read_text(), f'copy not restored: {path}'


if __name__ == '__main__':
    main()
