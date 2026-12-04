"""Run isolated P1 mutations. Keep the repository and the Red tests unchanged."""
import difflib
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import time

REPO = Path('/home/daniebo/Desktop/advantage-forge')
RUN = REPO / 'measure/runs/game_paladins_twin_soul_rebuild_20261029'
ROOT = Path('/tmp/opencode/paladin-p1-mutations')
HEAVY = str(Path.home() / 'Desktop/advantage-pr/scripts/jobs/heavy-run.sh')
BASE = 'src/games/paladins-twin-soul/'
SIM = BASE + 'core/sim.ts'
CONTENT = BASE + 'core/content.ts'
TYPES = BASE + 'core/types.ts'
DRIVER = BASE + 'view/driver.ts'
BOT = BASE + 'qc/bot.ts'
mutations = []

def add(number, path, before, after):
    mutations.append((number, path, before, after))

add(1, SIM, "    helper: options.helper,", "    helper: options.helper,\n    monster: null,")
add(2, SIM, "    word.solved = true;", "    word.solved = true;\n    events.push({ type: 'heroStrike', hero: 'knight', damage: 1 } as never);")
add(3, TYPES, "export const SHADE_KINDS", "export const MONSTER_KINDS = [] as const;\nexport const SHADE_KINDS")
add(4, SIM, "    return waveEvents();", "    return [{ type: 'monsterAppeared', kind: 'skeleton' } as never, ...waveEvents()];")
add(5, SIM, "    state.twins += 1;", "    state.twins += 0;")
add(6, SIM, "s !== shade && !s.fallen", "true")
add(7, SIM, "state.targetIndex + 1, rng)", "1, rng)")
add(8, SIM, "  pointsPerSoul: 100,", "  pointsPerSoul: 101,")
add(9, SIM, "      shade.fallen = true;", "      shade.fallen = false;")
add(10, SIM, "state.courage - 1", "state.courage - 2")
add(11, SIM, "      dive(events);", "      dive(events);\n      state.targetIndex += 1;")
add(12, SIM, "    events.push({ type: 'shadeDived', shade: diver.id, courage: state.courage });", "    // The dive event is omitted.")
add(13, SIM, "    const diver = rng.pick(standing);", "    const diver = state.shades.find((s) => s.fallen)!;")
add(14, SIM, "    const diver = rng.pick(standing);", "    const diver = standing[0]!;")
add(15, SIM, "    const diver = rng.pick(standing);", "    const diver = rng.pick(standing);\n    diver.fallen = true;")
add(16, SIM, "    const diver = rng.pick(standing);", "    const diver = rng.pick(standing);\n    state.shades = state.shades.filter((s) => s !== diver);\n    state.shades.unshift(diver);")
add(17, SIM, "    const diver = rng.pick(standing);", "    const decoys = standing.filter((s) => s.wordId !== currentTarget()!.id);\n    if (!decoys.length) return;\n    const diver = rng.pick(decoys);")
add(18, SIM, "term: s.term, kind: s.kind", "term: s.term")
add(19, CONTENT, "kind: kinds[i]!", "kind: 'specter'")
add(20, CONTENT, "const kinds = rng.shuffle(words.map((_, i) => SHADE_KINDS[i % SHADE_KINDS.length]!));", "const kinds = words.map((_, i) => SHADE_KINDS[i % SHADE_KINDS.length]!);")
add(21, CONTENT, "kind: kinds[i]!", "kind: SHADE_KINDS[Math.floor(Math.random() * SHADE_KINDS.length)]!")
add(22, CONTENT, "kind: kinds[i]!", "kind: w.id === targetId ? 'specter' : kinds[i]!")
add(23, CONTENT, "kind: kinds[i]!", "kind: w.id === targetId ? 'specter' : (i % 2 ? 'wraith' : 'ghost')")
add(24, CONTENT, "const words = rng.shuffle([target, ...others.slice(0, decoys)]);", "const words = [target, ...rng.shuffle(others.slice(0, decoys))];")
add(25, SIM, "  const dive = (events: TwinSoulEvent[]): void => {", "  const dive = (events: TwinSoulEvent[]): void => {\n    currentTarget()!.attempts += 1;")
add(26, SIM, "    if (!word || !shade || shade.fallen) return [{ type: 'strikeRejected', shade: shadeId }];", "    if (!word || !shade || shade.fallen) {\n      if (word) word.attempts += 1;\n      return [{ type: 'strikeRejected', shade: shadeId }];\n    }")
add(27, SIM, "    if (word.attempts === 1) word.correctFirstTry = true;", "    word.correctFirstTry = true;")
add(28, SIM, "    const diver = rng.pick(standing);", "    const diver = standing[Math.floor(Math.random() * standing.length)]!;")
add(29, SIM, "    const diver = rng.pick(standing);", "    const stamp = Date.now();\n    while (Date.now() === stamp) {}\n    const diver = standing[Date.now() % standing.length]!;")
add(30, DRIVER, "        await p.shadeDived(ev.shade);", "        // The driver omits the dive.")
add(31, DRIVER, "      case 'waveShown':", "      case 'waveShown':\n        await (p as any).spawn({});")
add(32, DRIVER, "        await p.bolt(ev.shade);", "        // The driver omits the bolt.")
add(33, DRIVER, "({ id: s.id, term: s.term, kind: s.kind })", "({ id: s.id, term: s.term, kind: s.kind, wordId: s.wordId })")
add(34, DRIVER, "        p.captured();", "        (p.captured as any)(ev.shade);")
add(35, SIM, "  helperDecoys: 3,", "  helperDecoys: 5,")
add(36, CONTENT, "wordId: w.id, term: w.term", "wordId: i === 1 ? targetId : w.id, term: w.term")
add(37, SIM, "  restCourage: 3,", "  restCourage: 5,")
add(38, SIM, "    if (state.courage === 0) {", "    if (state.courage === 0) {\n      state.phase = 'gameOver' as never;")
add(39, SIM, "      events.push({ type: 'rest', courage: state.courage });", "      events.push({ type: 'rest', courage: state.courage });\n      events.push({ type: 'rest', courage: state.courage });")
add(40, SIM, "return [{ type: 'strikeRejected', shade: shadeId }];", "return [{ type: 'boltFired', shade: shadeId }, { type: 'strikeRejected', shade: shadeId }];")
add(41, SIM, "const events: TwinSoulEvent[] = [{ type: 'boltFired', shade: shade.id }];", "const events: TwinSoulEvent[] = [{ type: 'boltFired', shade: shade.id }, { type: 'boltFired', shade: shade.id }];")
add(42, SIM, "    if (!word || !shade || shade.fallen) return [{ type: 'strikeRejected', shade: shadeId }];", "    if (!word || !shade || shade.fallen) {\n      state.courage -= 1;\n      return [{ type: 'strikeRejected', shade: shadeId }];\n    }")
add(43, BOT, "s.wordId === targetId", "(state.targets[state.targetIndex]!.attempts === 0 ? s.wordId !== targetId : s.wordId === targetId)")
add(44, BOT, "const targetId = state.target.itemId;", "const targetId = (state as any).currentTargetId;\n  if (!targetId) throw new Error('Missing currentTargetId');")
add(45, TYPES, "export const SHADE_KINDS", "const MONSTER_KINDS = ['skeleton', 'mimic', 'dragon-fire'];\nexport const SHADE_KINDS")

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def gate(command, log_path):
    for attempt in range(1, 7):
        with log_path.open('a') as log:
            log.write(f'\nAttempt: {attempt}\nCommand: bash {HEAVY} -c {command!r}\n')
            log.flush()
            result = subprocess.run(['bash', HEAVY, '-c', command], cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
            log.write(f'\nExit code: {result.returncode}\n')
        if result.returncode not in (75, 201):
            return result.returncode
        if attempt != 6:
            time.sleep(300)
    return result.returncode

def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    # Only isolated sources receive mutations. The Red files are copied without edits.
    shutil.copytree(REPO / 'src', ROOT / 'src', dirs_exist_ok=True)
    shutil.copytree(REPO / 'tests/games/paladins-twin-soul', ROOT / 'tests/games/paladins-twin-soul', dirs_exist_ok=True)
    shutil.copytree(REPO / 'tests/fixtures/stories', ROOT / 'tests/fixtures/stories', dirs_exist_ok=True)
    for file in ('package.json', 'vitest.config.ts', 'tsconfig.json'):
        shutil.copy2(REPO / file, ROOT / file)
    if not (ROOT / 'node_modules').exists():
        (ROOT / 'node_modules').symlink_to(REPO / 'node_modules', target_is_directory=True)
    originals = {p: (REPO / p).read_text() for _, p, _, _ in mutations}
    test_hashes = {str(p.relative_to(REPO)): digest(p) for p in (REPO / 'tests/games/paladins-twin-soul').glob('*.ts')}
    baseline_command = 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/paladins-twin-soul --maxWorkers=1'
    baseline_log = RUN / 'green-mutation-baseline.log'
    baseline_log.write_text(f'Isolated root: {ROOT}\n')
    if gate(baseline_command, baseline_log) != 0:
        raise RuntimeError('The isolated baseline did not pass.')
    results = []
    for number, path, before, after in mutations:
        suite = 'driver' if 30 <= number <= 34 else 'bot' if number in (43, 44) else 'replay' if number in (28, 29) else 'rules'
        command = f'timeout -k 30 300 node_modules/.bin/vitest run tests/games/paladins-twin-soul/{suite}.test.ts --maxWorkers=1'
        original = originals[path]
        if original.count(before) != 1:
            raise RuntimeError(f'M{number}: expected exactly one anchor in {path}, got {original.count(before)}')
        mutated = original.replace(before, after, 1)
        diff = ''.join(difflib.unified_diff(original.splitlines(True), mutated.splitlines(True), fromfile=f'a/{path}', tofile=f'b/{path}'))
        log_path = RUN / f'green-mutation-M{number:02d}.log'
        log_path.write_text(f'Mutation: M{number}\nIsolated root: {ROOT}\nDiff:\n{diff}\n')
        target = ROOT / path
        try:
            target.write_text(mutated)
            code = gate(command, log_path)
        finally:
            target.write_text(original)
            with log_path.open('a') as log:
                log.write(f'\nRestored: {digest(target) == digest(REPO / path)}\n')
        text = log_path.read_text()
        assertion = 'AssertionError' in text
        test_failure = code == 1 and 'Tests ' in text and ' failed' in text
        results.append({'mutation': f'M{number}', 'exit': code, 'assertion_failure': assertion, 'test_failure': test_failure, 'log': str(log_path.relative_to(REPO))})
        print(f'M{number}: exit={code} assertion_failure={assertion}', flush=True)
        if code in (75, 201):
            break
    for file, value in test_hashes.items():
        assert digest(REPO / file) == value, f'Red test changed: {file}'
        assert digest(ROOT / file) == value, f'Isolated Red test changed: {file}'
    for path, original in originals.items():
        assert (REPO / path).read_text() == original, f'Production source changed: {path}'
        assert (ROOT / path).read_text() == original, f'Isolated source not restored: {path}'
    restored_log = RUN / 'green-mutation-restored.log'
    restored_log.write_text(f'Isolated root: {ROOT}\nRed tests and production sources match their initial contents.\n')
    restored_code = gate(baseline_command, restored_log)
    (RUN / 'green-mutations-summary.json').write_text(json.dumps(results, indent=2) + '\n')
    print(f'Mutations: {len(results)}. Killed: {sum(r["test_failure"] for r in results)}.', flush=True)
    raise SystemExit(0 if restored_code == 0 and len(results) == 45 and all(r['test_failure'] for r in results) else 1)

if __name__ == '__main__':
    main()
