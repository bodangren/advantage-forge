#!/bin/bash
# One view test file at a time, each alone, through the heavy runner.
cd /home/daniebo/Desktop/forge-worktrees/md-views || exit 1
LOG=measure/runs/game_magic_defense_rebuild_20261029/green-r26-view-tests.log
: > "$LOG"
for f in tests/games/magic-defense/views-*.test.ts; do
  echo "=== FILE $f" >> "$LOG"
  HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh \
    -c "timeout -k 10 300 node_modules/.bin/vitest run $f --maxWorkers=1" >> "$LOG" 2>&1
  echo "=== EXIT $f $?" >> "$LOG"
done
echo "=== SWEEP DONE" >> "$LOG"
