#!/usr/bin/env bash
# Per-file post-merge runner: one file at a time, serially, each through heavy-run.
cd /home/daniebo/Desktop/forge-worktrees/md-views || exit 99
for f in "$@"; do
  start=$(date +%s)
  out=$(HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "timeout -k 10 300 node_modules/.bin/vitest run tests/games/magic-defense/$f --maxWorkers=1" 2>&1)
  code=$?
  dur=$(($(date +%s) - start))
  summary=$(printf '%s' "$out" | grep -aE 'Test Files|Tests  ' | tr '\n' '|')
  echo "$f exit=$code ${dur}s $summary"
done
