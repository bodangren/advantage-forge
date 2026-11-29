# Explicit state machines: audit the highest-risk flows and fix the top three

Status: shelved, not done (PM board record 2026-11-30). The second remediation failed review-a. The canonical round limit stops automatic work. Reopen only on a new PM decision. The track folder stays in `measure/tracks/`.

Gates: light; one review pass; every role model from ra-quota pick.

Order: Primary Advantage code stays last (Daniel's rule for platform changes).

## Phase 1: Audit (report only; one role; model from ra-quota pick review-a)

- [x] Task: Find the implicit state machines in Forge product code, ranked by risk (money and payments, enrollment and class status, lesson/game flow, jobs and sync, multi-step forms, loading/error/success); for each: files, flags or status strings, the impossible combinations allowed today, and the explicit form (discriminated union plus one transition function or table, exhaustive switch with never, or XState only for large machines); report in measure/reports/state-machines-<date>.md
  - Evidence: `measure/reports/state-machines-2026-11-29.md`, commit `d084d8251c62b675b6594c288596e6822fb949e9`. The source audit ranks 19 machines. No product code changed.
- [x] Task: Report the top 3 to the PM
  - Evidence: `measure/reports/state-machines-2026-11-29.md` (Phase 2 first failing tests), commit `d084d8251c62b675b6594c288596e6822fb949e9`. The three recommendations go to the assigning agent in the final report.
  - Order: Storytime paid calls, standalone host route and mount, Dragon Flight pause and input.

## Phase 2: Fix the top 3 (Red/Green)

- [ ] Task: Write the failing tests for the three machines (Red).
- [ ] Task: Storytime paid calls. First test two delayed calls against one remaining reservation. Then make reservation and settlement explicit.
- [ ] Task: Standalone host route and mount. First test a delayed mount that resolves after navigation to select. Then make the route and run lifecycle explicit.
- [ ] Task: Dragon Flight pause and input. First test a keyboard answer during look-back. Then make the input lifecycle explicit.

Each fix uses one transition function and preserves valid behavior. Keep the Magic Defense view paths outside these three tasks.

## Phase 2 review outcome: audit complete, work stopped (2026-11-30)

Status: the review-a audit is complete and reads **fail**. Green implementation work happened on branch `explicit-state-machines` in worktree `/home/daniebo/Desktop/forge-worktrees/state-machines` and is **not accepted**. No task below is marked done on the strength of that work. No third remediation runs; the canonical round limit stops the track. The branch, worktree and evidence stay intact. No merge, no archive and no product change happens on master.

- Branch: `explicit-state-machines`; audited HEAD SHA `c0f6ad54a0bc0e905d550d146513fe2d80281325` (role base and audited head are equal). Phase base SHA `689ceb045a065332aefa53ccc2ed40e0d9ca0d99`.
- Audit result JSON: worktree `measure/runs/explicit_state_machines_20261129/review-a-c0f6ad5.json`; log: worktree `measure/runs/explicit_state_machines_20261129/review-a-c0f6ad5.log`. Both paths stay in that worktree; master does not copy them.
- Role gate: `review-a` exit 1; `status: fail`; `retry_recommendation: escalate_human`. Earlier review-a rounds (`c242a8c`, `810b236`) also read fail and stay historical evidence only.
- Test evidence at audited HEAD: targeted 17 tests, focused 619 tests and wide 2741 tests pass. Local fake fixtures still disprove closure. Typecheck holds 53 pre-existing diagnostics. Doctor exit 1 with five unrelated errors plus one pre-closeout error.

Open findings retained after the second remediation (F1 and F7 are withdrawn):

- **F2 [Blocker]**: `scripts/storytime-l2u2-lineart-r2r3-muse.mjs:217-222` discards a reported charge on a non-OK response. A local fake HTTP 502 with `usage.cost=0.03` records only `0.01`. No `unknownCharge` state or reconciliation record exists.
- **F3 [Blocker]**: `src/host/main.ts:324-332` retires every normal leave without restoring a paused 3D stage; retire at `src/apk3d/factory/three-factory.ts:130-142` and `showLobby`/`Lobby.show` do not resume it. `guardOrientation` at `src/apk3d/factory/mount.ts:306-307` can pause the shared stage on a late portrait mount. Resource ownership is unresolved.
- **F4 [Blocker]**: `src/host/main.ts` keeps `mounted` and `look-back` outside `RunState`; navigation and result transitions discard the running game instead of returning it for teardown. No event owns look-back.
- **F5 [Blocker]**: the real kit pauses answer audio before the game (`src/apk3d/factory/mount.ts:239-245`, `src/apk3d/factory/phaser-factory.ts:111-119`); the view guard fires after that order. The cancellation microtask can restart a cancelled clip. Tests reverse the production order and do not verify a completed valid resume.
- **F6 [Blocker]**: atomic rename does not lock read, admission, start and settlement. Three fake child processes shared reservation token `r1:color:0`, reached spend `0.07` against cap `0.061`, and produced duplicate attempt 2. `otherLog` ignores held reservations; the unchecked JSDoc table does not implement the spec static exhaustiveness check.

No deferred owner is set and no task is classified completed. The board records the audit as stopped under the round limit.
