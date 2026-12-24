# Lessons learned

Keep this working memory within 50 lines. Evidence links retain the detailed history.

## Architecture and design

- One TypeScript source supplies models, clips, and sprites. Separate output presence from acceptance.
- One game core serves both renderers. A local game and a monorepo port require separate completion records. Forge holds the game and kit source: edit Forge, then copy with `port-game.mjs`. The next port deletes an edit made only in the monorepo copy. The server contracts and the app host stay with the monorepo.
- Stable catalog IDs define scope. Repeated filenames across families can make coverage ambiguous.
- Game-layer visibility, doors, and water behavior belong in game plans, not geometry assumptions.
- Read GPU-packed depth with the renderer's own byte order: three.js 0.185.1 `packDepthToRGBA` writes big-endian (R holds the most significant byte), and a little-endian decode collapsed every sample onto the camera near value, so a depth edge pass added no ink (found 2026-10-26).

## Recurring failures

- Shared staged files entered unrelated commits during overnight work. Commit explicitly selected paths.
- Some trial tools wrote outside their trial directory. Validate isolation before launching a batch. A successful build produced an empty mesh, and trial sources introduced type errors and unsupported paint options. Validate mesh content, types, and visual output before acceptance.
- Provider quotas and access failures interrupted batches. Record retry conditions without assuming a historical reset remains valid. Concurrent dependency replacement interrupted builds. Coordinate dependency maintenance across sessions.
- A flat `k.add` plane over a tile top baked dark blocks in textured builds. Review the textured render, not only `--fast`. Glossy water (roughness below 0.5) turned white in some sprite directions. Use roughness 0.55 where the sprite camera sees water.
- An agent ran `git stash` on the shared tree. Every brief forbids stash, reset, restore, and checkout outside the agent's own file.
- The browser QC at 1280 × 720 passed all 28 games, but the phone QC (390 × 844 and 844 × 390, touch) found covered labels, gate words off screen, and unreadable tiles. Run `qc/run.mjs --phone` and `--phone-landscape` before a game layout counts as checked.
- The answer audio controller notifies its listeners inside its own calls. A gate view that played a clip from a listener started nested plays, and each play cancelled the one before it. Unit tests passed, but the browser QC run gave more than 200 attempts per question, and the mount dropped the result. Deliver controller changes to a view in a microtask, and test a listener that plays.
- The forge tint mask is an image that no material uses. In the avatar pack, lossless WebP (no `exact`), a full `prune()`, and a lookup in `textures` each lost it. Keep it PNG, prune only nodes and meshes, read it from `images`, and check the packed GLB.
- Synchronous CPU work blocks the event loop, so the vitest test timeout cannot stop it. A recursive credential scan on a hostile deep answer held one CPU for 27 minutes inside a single test while its 120000 ms limit never fired. Move hostile scans into a worker thread with a test-owned wall clock, or keep the scan loop-free of call-stack recursion (found 2026-10-27).
- The judge does not check the delivery print gate (12 px line width, white edge frame); on unit 2 the writer refused 23 judged line prints at the delivery round, so run the print gate on each line print before the judge. A provider HTTP 400 for more than 10 references costs 0 USD but uses a try under the guard; keep each call at 10 references or less (use a group sheet).
- The frozen v6 judge treats the action of a page as a note only, so a page whose text is an action needs a separate action check (look1 D6). Run the v6 judge and the action check in separate sessions: a judge that reads the action prompt first can bias its v6 verdict (the order fault of color try 2).
- Never split a string literal to pass a scan test: pin a SHA-256 of the object instead (F1, LK13). A test must never write into a real cost file: run the CLI in a temp repository (the CVG9 defect, fix 3b22a6af). A delivered manifest version must follow the delivered file name, not the Muse try number (D18).
- Every role brief gives the full tsc and vitest only through heavy-run (PM load rule 2026-11-11).
- On 2026-11-24 the renders of the main tree `out/chibi-sprouts/redesign` were deleted during the Phase 5 audits, and only a later `measure.json` remains. The author is not proven. `out/` is git-ignored, so nothing is recoverable. `scripts/proportion-check.mjs` and `scripts/mom-kim-sheet.mjs` write `out/chibi-sprouts/redesign` of the checkout that holds the script. Every role brief now forbids probes and fixtures on a production `out/` path and demands temp copies under `/tmp`. Phase 4 acceptance ran on Kimi before the PM closed it. A separate check worktree needs real copies of `out/chibi-sprouts/`, not hard links: the sprout measure scripts refuse a file with a second hard link ("destination is a link") (found 2026-12-24).

## Effective practices

- Build a shared material reference before producing a kit. Derive dimensions from measured character bounds before writing prompts, and derive map pieces from cell edges to prevent wall and corner count errors.
- Use fast renders for shape iteration and textured output for final review: run `forge all` last, because a later `--fast` build replaces the final GLB and views (`scripts/review-cards.py` warns). Use bump detail for fine texture when displacement adds unnecessary triangles.
- Keep heavy builds within the measured machine capacity.
- Prove a shape-code move with mesh identity per body (`scripts/part-check.mjs`), not a pixel score. Exact pose expressions keep meshes identical; rounded mounts and body splits re-mesh. A kind factory (17 kinds made 80 P2 monsters) takes only default-safe options; `scripts/mesh-same.mjs` proves the older assets identical. For an edit of a kind file, pass `--part assets/parts/<kind>.ts`: without it, both builds import the working kind and the check is empty (found 2026-10-05). Chibi arms are short: solve a held item's pose with `motion.follow`, and choose actions the arms can reach.
- Change the proportions of a kind with a space warp (`assets/parts/head-swell.ts`), not with new shapes: a warped context grows a head or shortens legs and a body, and paint and bone tags follow. Map the clips' ground probes and joints with the same point map (`headSwellPoint`, `stretchPoint`), or a lying or sitting pose sinks into the ground. A negative `displace` amplitude raises bumps; a positive one cuts them in. A reviewer can ask for opposite changes in two rounds (hawk eyes: larger and white, then smaller and dark): follow the mockup when a note disagrees with it.
- Simple props and mechanical edits pass on the Sonnet low tier for about 30K tokens each. Give every agent a triangle budget. For a character, six parallel Haiku 5.5 arms did not beat one `forge-sonnet-high` arm (best 6.3 against 6.5) and read 7 to 10 times more input tokens ([trial](../bench/haiku/results.md)). Compare models in the same agent setup, and fix a base defect that caps every arm before the trial.
- Build worn equipment from the avatar body it covers. Keep it solid there: skin in a closed bore counts as show-through. Check that the display stands on y = 0.
- A blind a/b trial of maker routes on simple props found Hy4 Flash the winner of 2 of 3 assets at the 7.0 bar, with 2 of 3 passes at try 1. The miss was a floating slab in a stacked-cloth prop. Give stacked props an explicit contact rule.

## Planning practices
- Start status discovery at the Measure index. Map existing plans and every catalog row to an owning track. Preserve historical delivery evidence without inventing past estimates, tests, or approvals. Update the plan, metadata, registry, debt, and lessons before closing a track. Keep generated facts separate from design intent and acceptance judgments. After the archive move, repair every local link to the old track path; the doctor checks them. For an art or character card, record Review B as not applicable when no changed file has sign-in, user data, a network call, or outside input; otherwise review only the files that do.
- PM standing rules (2026-12-24): copy run records between the two Forge folders, and add missing SHAs on Forge cards, without a question. An update of files already in the public demo needs only a passed review. Send new public pages or words to the PM.

## Evidence

- Reconcile mutable delivery records by pinned hashes. Run mutations on copies and keep read-only sources unchanged.
- [Overnight production record](../bench/overnight/PLAN.md), [Dungeon fit and assembly review](../docs/dungeon-mockups/fit-check.md), [Forge art direction](../.agents/skills/forge-assets/SKILL.md)
- [Game program](../docs/apk-2d3d-program.md)
- [Verification baseline](./evidence/baseline-20260928.md)
