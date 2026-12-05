# Complete asset exports and game delivery

Status: in_progress. This plan records execution state. The spec holds the design detail.
Decisions D1 to D6 sit in [spec.md](./spec.md) ("Decisions", 2026-12-05). The plan matches them.

## Gates

Red, Green, Review A, Review C, and phase acceptance at the end. Review B applies narrowly: the
check command reads the packs, the sources, and the evidence paths. It writes nothing outside
`docs/delivery/`.

Unit gate (each run names its files):

```
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run <files> --exclude "**/*.browser.test.ts" --maxWorkers=1'
```

Command gate (the check of this track):

```
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node --import tsx scripts/delivery-record.ts --check'
```

Render gate (Phase 4; the command starts its own Vite server):

```
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 900 node --import tsx scripts/apk3d-shot.ts portrait --game monster-encounters'
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 900 node --import tsx scripts/apk3d-shot.ts portrait --game monster-encounters --2d'
```

## The command

`scripts/delivery-record.ts` is the only new script. It holds the schema, the pure helpers, and the
command. The command shape:

```
node --import tsx scripts/delivery-record.ts --write [--root <path>]
node --import tsx scripts/delivery-record.ts --check [--root <path>]
```

- `--write` writes `docs/delivery/outputs.tsv` and `docs/delivery/delivery.json`.
- `--check` reads both files and compares them with the current state.
- `--root <path>` sets the repository root. The default is the current directory.
- Exit 0 means clean. Exit 1 means the check found a problem. Exit 2 means a usage error: no flag,
  both flags, or an unknown flag.

The script reuses `sourceRevision`, `sameRevision`, `allPackModels`, `packModels`, and
`PRESET_MODELS` of [scripts/apk-pack-models.ts](../../../scripts/apk-pack-models.ts), and
`modelPackSchema`, `assetPackSchema`, and `packVersion` of
[src/apk3d/contracts/index.ts](../../../src/apk3d/contracts/index.ts).

## The record files

| File | Owner | Columns or fields |
| --- | --- | --- |
| `docs/delivery/reviews.tsv` | authored | `model`, `reviewer`, `bar`, `score`, `evidence` |
| `docs/delivery/outputs.tsv` | generated | `name`, `source`, `forgeCommit`, `priority`, `track`, `outputs`, `evidence` |
| `docs/delivery/delivery.json` | generated | `schemaVersion`, `camera`, `packs`, `reviews`, `scaleMismatches` |

`docs/delivery/reviews.tsv` holds one row per delivered model. The 103 models are the models of the
3D packs in `demo/public/packs/` and the models of the 2D pack in
`demo/public/assets/apk/primary-chibi-2d/v1/`. Each row holds:

- `model`: the model name.
- `reviewer`: the track id that accepted the source, taken from the `track_id` column of
  [measure/scope-map.tsv](../../scope-map.tsv), or the judge that scored it.
- `bar`: a number from 7.0 to 8.0. A P0 model holds 7.5. Every other model holds 7.0.
- `score`: a number out of 10, or empty when no judge scored the model.
- `evidence`: a repository path that exists. It is the mockup of the model under
  `docs/<group>-mockups/`, its judge row in [bench/sonnet/log.tsv](../../../bench/sonnet/log.tsv), or
  the acceptance record of the owning track under `measure/`.

`docs/delivery/outputs.tsv` holds one row per P2 and P3 catalog asset with a source file. Each row
holds:

- `name`: the file stem of the source.
- `source`: the path of the source, `assets/<name>.ts`.
- `forgeCommit`: the last commit of the source and of its local imports, 7 to 40 hex characters.
- `priority`: `P2` or `P3`, the priority of the catalog row.
- `track`: the track id of the scope-map row.
- `outputs`: the output folder of the asset, `out/<name>`.
- `evidence`: the acceptance record of the owning track, the plan file of that track.

`docs/delivery/delivery.json` holds:

- `schemaVersion`: the number 1.
- `camera`: the shared 2D camera, `ppm` and `elevation` as numbers.
- `packs`: one entry per pack. Each entry holds `id`, `version`, `manifest`, and `files`. The `files`
  map holds one row per delivered file: `model`, `source`, `forgeCommit`, and the optional `ppm` and
  `elevation` of the render.
- `reviews`: one row per model, copied from `reviews.tsv`. Each row holds `reviewer`, `bar`, the
  optional `score`, and `evidence`.
- `scaleMismatches`: one row per mismatch. Each row holds `file`, `spritePpm`, `backgroundPpm`,
  `disposition` (`fixed`, `accepted`, or `open`), and `note`.

## Phase 1: Contract

- [ ] Task (Red): the record contract in `tests/apk3d/delivery-record.test.ts`. Cases: DR1 the
  record parses with `schemaVersion` 1, `camera`, `packs`, `reviews`, and `scaleMismatches`; DR2 a
  3D pack row holds the `source` and the `forgeCommit` of the manifest `provenance`; DR3 a 2D pack
  row holds the source path of the model and the forge commit of that source; DR4 a forge commit of
  the wrong shape fails to parse; DR5 a file row without a model fails to parse; DR6 a review row
  without a reviewer fails to parse and a review row without a score parses; DR7 a scale row without
  a disposition fails to parse and a disposition outside the three names fails to parse; DR8
  `barFor` returns 7.5 for `P0` and 7.0 for `P1`, `P2`, and `P3`, and `reviewProblems` reports a
  score below the bar and an empty score with a judge reviewer. The test imports
  `deliveryRecordSchema`, `barFor`, `reviewProblems`, and `scaleMismatch` from
  `scripts/delivery-record.js`. Unit gate with `<files>` =
  `tests/apk3d/delivery-record.test.ts`.
- [ ] Task (Green): the schema and the helpers in `scripts/delivery-record.ts`. The file holds the
  zod schema `deliveryRecordSchema` with the fields and types of "The record files" above, the
  helper `barFor(priority)` that returns 7.5 for `P0` and 7.0 otherwise, the helper
  `reviewProblems(row)` that returns one line per broken review rule, the helper
  `scaleMismatch(spritePpm, backgroundPpm)` that is true when the difference is 1 or more, and the
  reader `parseReviews(text)` that returns the rows of `docs/delivery/reviews.tsv` and throws with
  the line number on a malformed row. The file imports `zod` and the scripts of "The command".
  Rerun the Phase 1 unit gate. Type gate.

## Phase 2: Checks

- [ ] Task (Red): the command cases in `tests/apk3d/delivery-record-cli.test.ts`. The cases run the
  command over a fixture root. CL1 `--check` on a complete fixture exits 0 and prints one line per
  pack; CL2 `--check` on a fixture whose record holds a stale forge commit exits 1 and names the
  file; CL3 `--check` on a fixture whose record misses a review row exits 1 and names the model;
  CL4 `--check` on a fixture whose review row names an evidence path that does not exist exits 1 and
  names the path; CL5 `--check` on a fixture whose 2D row holds a `ppm` of 32 exits 1 and names the
  file, and the same fixture passes when a scale row holds the disposition `accepted`; CL6 the
  command without a flag exits 2 and prints the usage; CL7 `--write` with `--check` exits 2; CL8
  `--write` writes the two files and the later `--check` exits 0. The test spawns
  `node --import tsx scripts/delivery-record.ts` with `--root <fixture>`. Unit gate with `<files>` =
  `tests/apk3d/delivery-record.test.ts tests/apk3d/delivery-record-cli.test.ts`.
- [ ] Task (Green): the command in `scripts/delivery-record.ts`. The `--write` path reads the 3D pack
  manifests of `demo/public/packs/<id>/<version>/pack.json` and the 2D manifest of
  `demo/public/assets/apk/primary-chibi-2d/v1/pack.json`, takes the source and the forge commit of
  each file, takes the `ppm` and the `elevation` of each 2D file from the render metrics of
  `out/apk2d/sprites/<model>/<clip>/metrics.json` and the background metrics of
  `out/apk2d/backgrounds/<game>/background.json`, reads `docs/delivery/reviews.tsv`, and writes
  `docs/delivery/outputs.tsv` and `docs/delivery/delivery.json`. The `--check` path compares both
  files with the current state
  and prints one line per problem: a missing row, a stale forge commit, a missing evidence path, a
  score below the bar, a missing required clip, and a scale mismatch without a disposition. The
  check reads the shared camera from the `PPM` and the `ELEVATION` of
  [scripts/apk2d-sprites.ts](../../../scripts/apk2d-sprites.ts) and the camera of each game from
  `src/games/<game>/view2d/projection.gen.ts`. Rerun the Phase 2 unit gate. Type gate.

## Phase 3: Implementation

- [ ] Task: author `docs/delivery/reviews.tsv` with one row per delivered model. The rule for each
  row: the reviewer is the track of the `track_id` column of
  [measure/scope-map.tsv](../../scope-map.tsv) for a catalog model, and the track that accepted the
  model for a model outside the catalog; the bar is 7.5 for a P0 model and 7.0 for every other
  model; the score is the judge score of [bench/sonnet/log.tsv](../../../bench/sonnet/log.tsv) when
  the model has a judge row, and empty otherwise; the evidence is the judge row file, the mockup of
  the model under `docs/<group>-mockups/`, or the plan file of the owning track. The command gate
  must exit 0. Cases CL3 and CL4 cover this task.
- [ ] Task: write the generated records. Run `--write` to produce
  `docs/delivery/outputs.tsv` and `docs/delivery/delivery.json`. The `outputs.tsv` holds one row per
  P2 and P3 catalog asset with a source. The `delivery.json` holds the pack rows, the review rows,
  and the scale rows. The 3D rows must equal the `provenance` of the 3D pack manifest, which is
  case DR2. The command gate must exit 0. Cases CL1 and CL8 cover this task.

## Phase 4: Verification

- [ ] Task: verify the two samples in both renderers. The 3D sample is `knight`, the hero of the
  `heroes` pack. The 2D sample is `adventurer`, a hero of `PRESET_MODELS` with color presets in the
  `primary-chibi-2d` pack. Run the render gate for the 3D view and the 2D view of the
  `monster-encounters` game. Copy the shots to
  `measure/runs/asset_delivery_20260928/shots/`. The 2D sheet of `adventurer` must show no scale
  mismatch against the `monster-encounters` camera, which holds 64 pixels per meter. Rerun the unit
  gates of Phase 1 and Phase 2, plus `tests/apk3d/sprite-parity.test.ts` and
  `tests/apk3d/view2d.test.ts`.
- [ ] Task: record the acceptance and run the Measure commands. Record the commit of each file and
  the evidence of each sample in this plan. Run `./measure/generate.sh` and then `./measure/doctor.sh`.
  The doctor must exit 0. Commit the generated facts of `measure/generated/`.

## Shelved 2026-12-06

Decision D-shelve (orchestrator, 2026-12-06): this track is shelved, not done. The second spec review failed with 2 Blockers and 11 Majors. The review file is `measure/runs/asset_delivery_20260928/spec-review-4b2f05f3.json`. The remaining work is bookkeeping with no consumer. TD-04 and TD-10 stay open in `tech-debt.md`.
- [ ] Task: Reopen when a consumer needs P2 and P3 provenance; answer findings F1 and F10 to F23 first.
