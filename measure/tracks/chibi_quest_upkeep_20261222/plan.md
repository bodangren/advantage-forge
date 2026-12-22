# Implementation plan: Chibi Quest upkeep

Status: planned (opened 2026-12-22). The plan records execution state. Lane: light.

Track: `chibi_quest_upkeep_20261222`.

Source: PM to Forge, two messages of 2026-12-22 (Daniel's long-term project).

This card is a light card. It runs no spec review, no review role, no gate and no final acceptance role. Each task below is one result and one evidence line.

## Order rule

- This card never goes before the Book 1 pictures or the Riven acceptance.
- The game phase never goes before the asset list (Task 1).

## Rules

- No paid picture generation.
- Build and asset tests run by script.
- Every build, render or test runs through `bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`.
- Commit by explicit path. Other sessions share the git checkout and the git index. Never push.
- A task is `[x]` only with its result on the line or under it: the file paths, the score or count, and the evidence. A task with no recorded result is not done.

## Phase 1: Assets

- [ ] Task 1 (due 2026-12-24): Build the asset list.
  - List the first 40 characters, monsters and maps that children see most.
  - Select them by screen time and use: used by most games, largest on screen, on store and video pictures.
  - Build the list by script where possible.
  - Give each item a look score from its current render, one judge and one rubric.
  - Order the list by effect = screen time x (9 - score).
  - Done-when: one list file exists in the repo with the 40 items, the score, the judge, the rubric, and the effect order.

- [ ] Task 2 (due 2026-12-26): Improve the first asset.
  - The first asset has a before/after picture at game size.
  - Done-when: the before and after pictures exist and the result records the judge decision.

Rotation rules (apply to Task 2 and to each later asset):

- Take one asset each day from the top of the list.
- Do one maker run, one before/after picture at game size, and one blind judge. The judge does not know which picture is new.
- Put the new one in only when it wins. Else keep the old one, write one line, and move on.
- Use at most 3 model runs for one asset. No phases, review set or acceptance run for an asset.
- If an asset needs more than 3 runs, stop and tell the PM. (The Riven base used about 166 runs.)
- Limits: keep the same character; keep the same name, colours, proportions, rig and clip names, so no game changes. Run build and asset tests by script. No paid picture generation.
- Release: one batch each week.

- [ ] Task 3: Report after 7 assets.
  - After 7 assets, report to the PM how many won and the runs for each.
  - The PM then decides between one and two assets a day.
  - Done-when: the report exists with the win count and the run count for each of the 7 assets.

## Phase 2: Games

- [ ] Task 4 (due 2026-12-30): Audit each open game.
  - Audit each game that students can open now.
  - Play 3 minutes as a Grade 4 student through a scripted browser.
  - Record one short capture per game.
  - Score each game 1 to 5 on this rubric: I know what to do in 10 seconds; I have a real choice; a mistake teaches me the word; it gets harder; I want one more round.
  - Use the same judge and rubric for all games.
  - Done-when: one ranked list exists in the repo with one score and one capture per game.

- [ ] Task 5: Improve the games from the bottom.
  - Improve from the bottom of the list: one game each week until 2027-01-22, then two games each week.
  - Take the smallest change that raises the lowest score.
  - Limit: 10 runs per game.
  - A full rebuild is not upkeep. A full rebuild needs its own card and the PM's yes.
  - Release rule: a game goes out only when its score rises and its tests pass. The package goes to Monorepo through the PM.
  - Done-when: each shipped improvement records the before score, the after score, the change, and the test result.
