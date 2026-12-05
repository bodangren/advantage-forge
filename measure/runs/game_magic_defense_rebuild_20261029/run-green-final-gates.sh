#!/usr/bin/env bash
# Run the clean gates while the caller holds the shared heavy-job lock.
set -u
run=measure/runs/game_magic_defense_rebuild_20261029
bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/magic-defense --maxWorkers=1' > "$run/jr-green-final-tests.log" 2>&1
green=$?
printf 'green_exit_code: %s\n' "$green"
tail -7 "$run/jr-green-final-tests.log"
if [ "$green" -ne 0 ]; then exit "$green"; fi
bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/shared/battle.test.ts --maxWorkers=1' > "$run/jr-green-shared-battle.log" 2>&1
shared=$?
printf 'shared_battle_exit_code: %s\n' "$shared"
tail -7 "$run/jr-green-shared-battle.log"
bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node node_modules/typescript/bin/tsc --noEmit' > "$run/jr-green-final-tsc.log" 2>&1
types=$?
printf 'type_check_exit_code: %s\n' "$types"
python3 - <<'PY'
import collections
import pathlib
import re
text = pathlib.Path('measure/runs/game_magic_defense_rebuild_20261029/jr-green-final-tsc.log').read_text()
paths = collections.Counter(re.findall(r'^(.+?)\(\d+,\d+\): error', text, re.M))
print('Total errors:', sum(paths.values()))
owned = sum(n for path, n in paths.items() if path.startswith(('src/games/magic-defense/', 'tests/games/magic-defense/')))
print('Owned errors:', owned)
for path, count in paths.items():
    print(count, path)
raise SystemExit(1 if owned else 0)
PY
owned=$?
bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'bash measure/doctor.sh' > "$run/jr-green-doctor.log" 2>&1
doctor=$?
printf 'doctor_exit_code: %s\n' "$doctor"
tail -8 "$run/jr-green-doctor.log"
if [ "$types" -ne 0 ] && [ "$types" -ne 2 ]; then exit "$types"; fi
exit "$owned"
