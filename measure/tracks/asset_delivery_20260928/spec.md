# Complete asset exports and game delivery

## Purpose

Give every delivered asset file a source revision, a review record, and a scale check. A consumer
must know which source produced a file and who reviewed it.

## Delivered before this track

The pipeline below is delivered. This track does not rebuild it.

| Delivered part | Where it lives |
| --- | --- |
| 3D pack entries carry `provenance.source` and `provenance.forgeCommit` | [scripts/apk3d-models.ts](../../../scripts/apk3d-models.ts), [chapel/1.0.0/pack.json](../../../demo/public/packs/chapel/1.0.0/pack.json) |
| The release command lists stale and missing outputs | [scripts/apk-release.ts](../../../scripts/apk-release.ts), the `--check` flag |
| The 2D sprite pack matches the 3D packs one to one | [tests/apk3d/sprite-parity.test.ts](../../../tests/apk3d/sprite-parity.test.ts) |
| The monorepo sync records each pack delivery | [scripts/monorepo-handoff.ts](../../../scripts/monorepo-handoff.ts), [measure/monorepo-syncs.md](../../monorepo-syncs.md) |
| The P0 and P1 outputs have a source-revision record | [evidence.md](../../archive/asset_p0p1_completion_20261002/evidence.md), [rebuilds.tsv](../../archive/asset_p0p1_completion_20261002/rebuilds.tsv) |

## Decisions

The orchestrator set D1 to D6 on 2026-12-05. The PM can reverse each one.

### D1 Scope

This track owns the open remainder only.

1. A 2D-pack provenance record. It has the shape of the 3D `sourceRevision`: the source path and the
   forge commit of the source.
2. TD-04. A source-revision record for the P2 and P3 outputs.
3. TD-10. Read the debt row and record the decision.
4. A review-evidence field for each delivered model.
5. A definition and a check for "reviewed sprite output" and for "scale mismatch".

Work that is already delivered moves to the table above. It keeps its evidence path and becomes no
task.

### D2 The smoke GLB has no task

`out/smoke/smoke.glb` is untracked, gitignored, and unreferenced. Its source `assets/smoke.ts` was
never committed, so no recovery is possible. The file stays. No deletion happens, so no deletion gate
opens. The debt row TD-10 stays Open in [measure/tech-debt.md](../../tech-debt.md).

### D3 Every task names its design

Each task names its files, its schema, its command shape, and its test cases with ids. The Red unit
gate is:

```
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run <files> --exclude "**/*.browser.test.ts" --maxWorkers=1'
```

Each run names its files in place of `<files>`. No browser test joins the gate.

### D4 Phase 4 names its samples

Phase 4 checks two samples: the 3D model `knight` of the `heroes` pack and the 2D sprite of
`adventurer` in the `primary-chibi-2d` pack. The command shape and the evidence path sit in
[plan.md](./plan.md).

### D5 The sources list and the commands

The source list names the release pipeline and the pack tests. The last task names
`./measure/generate.sh` and `./measure/doctor.sh`.

### D6 The record files live outside measure/

The record files sit at a stable path outside `measure/` and outside the pack folders:
`docs/delivery/reviews.tsv` (authored), `docs/delivery/outputs.tsv` (generated), and
`docs/delivery/delivery.json` (generated). The track folder moves to `measure/archive/` at
closeout, so a record there would break the generator output paths. Two of the files are product
outputs, not Measure records. The APK pack contract stays unchanged, and nothing new ships to the
monorepo.

## Definitions

### Reviewed sprite output

A delivered file of the `primary-chibi-2d` pack is a reviewed sprite output when all four parts
hold.

1. **Reviewer.** The identity that reviewed the source of the model. It is the track that accepted
   the source, taken from the `track_id` column of [measure/scope-map.tsv](../../scope-map.tsv), or
   the judge that scored it in [bench/sonnet/log.tsv](../../../bench/sonnet/log.tsv).
2. **Bar.** The score bar of the owning track. [review.md](../../../.claude/skills/forge-assets/references/review.md)
   sets 7.5 for a P0 row and 7.0 for every other row. A judge row must meet the bar.
3. **Evidence path.** A path in the repository that shows the review: the mockup of the model under
   `docs/<group>-mockups/`, its judge row in `bench/sonnet/log.tsv`, or the acceptance record of the
   owning track under `measure/`. The path must exist.
4. **Required clips.** The model has a sheet for every clip of its 3D pack entry. A model of
   `PRESET_MODELS` in [scripts/apk-pack-models.ts](../../../scripts/apk-pack-models.ts) has a sheet
   for every clip of every color preset. A model with no clip has one still. The pack holds no file
   without a model.

### Scale mismatch

A delivered 2D file has a scale mismatch when its pixels per meter differs by 1 or more from the
pixels per meter of a background camera. The shared camera holds 64 pixels per meter in
[scripts/apk2d-sprites.ts](../../../scripts/apk2d-sprites.ts) and in
[scripts/apk2d-bake.ts](../../../scripts/apk2d-bake.ts). Each game camera sits in
`src/games/<game>/view2d/projection.gen.ts`. The elevation of `magic-defense` (12) and of
`paladins-twin-soul` (25) is a camera choice, not a scale mismatch. Every mismatch has a
disposition in the delivery record: `fixed`, `accepted`, or `open`.

## The records

| File | Owner | Shape |
| --- | --- | --- |
| `docs/delivery/reviews.tsv` | authored | `model`, `reviewer`, `bar`, `score`, `evidence` |
| `docs/delivery/outputs.tsv` | generated | `name`, `source`, `forgeCommit`, `priority`, `track`, `outputs`, `evidence` |
| `docs/delivery/delivery.json` | generated | `schemaVersion`, `camera`, `packs`, `reviews`, `scaleMismatches` |

All three files sit in `docs/delivery/`. The path stays when the track folder moves to
`measure/archive/` at closeout. The APK pack contract stays unchanged, so no record enters a pack
folder.

## Acceptance criteria

- Every file of every pack has a source path and a forge commit in the delivery record.
- The 3D rows of the record equal the `provenance` of the 3D pack manifest.
- Every P2 and P3 catalog asset with a source has a row in the source-revision record.
- Every delivered model has a review row with a reviewer, a bar, and an evidence path that exists.
- Every delivered 2D file covers a required clip of its model.
- Every scale mismatch has a disposition.
- The check command exits 0.

## Sources

- [docs/color-variants.md](../../../docs/color-variants.md)
- [docs/apk-2d3d-program.md](../../../docs/apk-2d3d-program.md)
- [docs/apk-port.md](../../../docs/apk-port.md)
- [docs/apk3d-cartridge.md](../../../docs/apk3d-cartridge.md)
- [scripts/apk2d-pack.ts](../../../scripts/apk2d-pack.ts)
- [scripts/apk2d-sprites.ts](../../../scripts/apk2d-sprites.ts)
- [scripts/apk2d-bake.ts](../../../scripts/apk2d-bake.ts)
- [scripts/apk-pack-models.ts](../../../scripts/apk-pack-models.ts)
- [scripts/apk3d-models.ts](../../../scripts/apk3d-models.ts)
- [scripts/apk-release.ts](../../../scripts/apk-release.ts)
- [scripts/monorepo-handoff.ts](../../../scripts/monorepo-handoff.ts)
- [tests/apk3d/sprite-parity.test.ts](../../../tests/apk3d/sprite-parity.test.ts)
- [measure/tech-debt.md](../../tech-debt.md)
- [.claude/skills/forge-assets/references/review.md](../../../.claude/skills/forge-assets/references/review.md)

## Scope control

The APK pack contract stays unchanged. The 2D pack keeps its schema, so the delivery record sits in
`docs/delivery/`. Catalog IDs define scope. A file name match shows a source only. The delivery
record adds no field to any pack.
