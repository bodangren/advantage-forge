# Thai review record for the four demo story packs

This document records the Thai review decision for track `game_thai_localization_20260928`.
It contains counts, paths, hashes, and review metadata only. It contains no Thai text.

## Decision

- Owner decision: Daniel answered "OK".
- Relay: the PM relayed the decision on 2026-12-16 04:20.
- Google Task id: `Uk9tNm93T1lSOGx3YU9uSw`.
- Subtask id: `Unl2OVYxejAxZHIyNVZLeQ`.
- Review document: https://docs.google.com/document/d/1nm7__GkPChIWmOoxXDae_zOtAz4E5YhfWJzhhHb0RCY/edit
- Review folder: https://drive.google.com/drive/folders/1oAP31oDWsG_bmjD6lylwt3hDszyhUoVV
- The review document had no changes. The 60 lines are final as they stand.
- Corrections: no corrections.
- Unresolved terms: no unresolved terms.

## Packs

Each pack has 15 gloss entries: 3 paragraph glosses and 12 vocabulary glosses.
One change applied to each file: the `source.translationsGenerated` flag was removed.
The Thai lines did not change. The contract `src/apk3d/contracts/story-input.ts:254`
derives `reviewed: true` when the flag is not `true`.

| Pack id | Glosses | SHA-256 before | SHA-256 after | Change |
| --- | ---: | --- | --- | --- |
| `aunt-anna-and-the-band` | 15 | `aa54dbed8d5bdd8c953fede0178c927f54916f19ad5d0d46fe10f8ce030965d2` | `8195d13bdc98bfd546b06507155b85d63fa3cbbb94b82f46630b64d9f4e075fc` | `translationsGenerated` flag removed |
| `lilys-toy-box` | 15 | `f9e6812ddcc0f9bfc944a7f9fd87a557636366906e5f94c0822d01aced93095f` | `5330a33bdb70a7d783961e62422bc3b29bf6f9e80a44070b0f5e75051f307c89` | `translationsGenerated` flag removed |
| `mia-is-a-big-bear` | 15 | `7500262862d0a6f93aa2b6e5c036aa73b0d81b90917924e80295d09e4a11fd61` | `094b742dc9a401174d8a7642f3470be3a93bc872f0d7508939870002a41e7311` | `translationsGenerated` flag removed |
| `mias-balloon-animals` | 15 | `3353f9df6cc5528d426c245654885fecb358db451c94a0e1716b0f6ccd34fb6a` | `5acd79159b51d5ea47f3a49c404951aae8d9b23edc0d5d172380840e065bc27e` | `translationsGenerated` flag removed |

All paths are under `demo/public/stories/<id>/story.json`.

## Provenance note

The 60 lines were machine-generated. Daniel accepted them without change on 2026-12-16.
The flag removal records this acceptance because the contract derives `reviewed` from the flag.
Gap G5 of `docs/thai-pipeline-scope.md` keeps the provenance field for a later change.
The later change must keep provenance and must derive `reviewed` from an explicit review field.

## Verification

- Full suite through heavy-run: 1 failed test file, 347 passed, 4 skipped (352 files);
  1 failed test, 4740 passed, 29 skipped (4770 tests).
- Story and game tests through heavy-run: 218 files passed, 3245 tests passed, 2 skipped.
- Typecheck through heavy-run: exit code 2 with 53 errors in 15 pre-existing files
  (`assets/` and unrelated `tests/` files). No error names a changed file.
- Known unrelated test failure at the time of this change: tests/preset-colour.test.ts
  (science-p3-ben, science-p3-lily missing from the pin), from commit 9af37d95.

## Sentence review

- Owner decision: Daniel answered "Ok".
- Google Task id: `Z28zcy1Xa3czS1QtaFhUZw`.
- Reply subtask id: `S3V6c2NRd1VMLVliUWU1aw`.
- Date: 2026-12-17.
- Reviewer: Daniel.
- Review list: `docs/thai-sentence-review-list.md`. The list stays unchanged.
- Result: 39 sentences approved, no correction.
- Sentences per pack: `lilys-toy-box` 7, `mias-balloon-animals` 11, `mia-is-a-big-bear` 12, `aunt-anna-and-the-band` 9.
- Pack change: each translated sentence in the four demo packs has `review` set to `approved`. The `origin` stays `model`. No Thai text changed.
- Index: the four demo rows in `demo/public/stories/index.json` read `reviewed: true` after this answer.

Status note (2026-12-17): the pack `source.review.date` of 2026-12-16 is the date of the 60 gloss
answers. The 39 sentence answers carry the date 2026-12-17. The "SHA-256 after" table above is the
state at 2026-12-16 (data commit `5217c621`). The packs now carry origin and review markers that
were added later, so their whole-file hashes differ. Every Thai string is byte-identical: the hash
of the Thai text did not change (test row DM6).
