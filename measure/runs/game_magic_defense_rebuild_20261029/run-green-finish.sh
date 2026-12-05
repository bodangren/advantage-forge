#!/usr/bin/env bash
# Finish the bounded M10 proof and the clean gates under one lock.
set -u
for attempt in 1 2 3 4 5 6; do
  printf 'attempt: %s\n' "$attempt"
  bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'python3 measure/runs/game_magic_defense_rebuild_20261029/green-mutation-batch.py M10 && bash measure/runs/game_magic_defense_rebuild_20261029/run-green-final-gates.sh'
  code=$?
  printf 'finish_exit_code: %s\n' "$code"
  if [ "$code" -ne 75 ] && [ "$code" -ne 201 ]; then exit "$code"; fi
  if [ "$attempt" -lt 6 ]; then sleep 300; fi
done
exit "$code"
