#!/usr/bin/env bash
# Record one temporary production mutation against the clean Green source.
set -u
root=/home/daniebo/Desktop/advantage-forge
run="$root/measure/runs/game_magic_defense_rebuild_20261029"
id="$1"
file="$2"
log="$run/jr-green-$id.log"
{
  printf 'mutation: %s\nfile: %s\n' "$id" "$file"
  diff -u "$run/clean/$(basename "$file")" "$root/$file" || true
  printf '\ncommand: %s\n' "bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/magic-defense --maxWorkers=1'"
} > "$log"
bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/magic-defense --maxWorkers=1' >> "$log" 2>&1
code=$?
printf '\nexit_code: %s\n' "$code" >> "$log"
if [ "$code" -eq 75 ]; then
  printf 'lock wait over 600 s\n' | tee -a "$log"
fi
grep -E 'Test Files|Tests |exit_code:|FAIL .*H[0-9]+' "$log" | tail -8
exit "$code"
