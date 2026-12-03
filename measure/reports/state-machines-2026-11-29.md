# Forge implicit state machine audit — 2026-11-29

| Rank | Risk group | Machine and principal location | Illegal state or transition | Evidence | Order constraint |
| --- | --- | --- | --- | --- | --- |
| 1 | Money | Storytime paid call lifecycle (`scripts/storytime-l2u2-*-muse.mjs`) | Calls in flight have no reservation; a charged call can lack a spend record. | Reachable | Phase 2 first |
| 2 | Lesson/game | Standalone host route, mount and results (`src/host/main.ts`) | The selector is current while an old mount starts; a stale result can replace the current screen. | Reachable | Phase 2 second |
| 3 | Lesson/game | Game pause and answer input (`src/games/dragon-flight/view/game.ts`, shared loop) | The reader pauses the stage but a keyboard answer changes the core. | Reachable | Phase 2 third |
| 4 | Lesson/game | Orientation cover and host pause (`src/apk3d/factory/mount.ts`) | The orientation cover resumes a game that the host still holds paused. | Reachable | After top three |
| 5 | Lesson/game | Battle event player (`src/games/rpg-battle/view/driver.ts` and peers) | Two event batches play together; a destroyed player can complete a run. | Conditional / direct call | Magic Defense variant overlaps active work |
| 6 | Lesson/game | Magic Defense storm, round and input (`src/games/magic-defense/view*/`) | The storm button or spell card accepts input when the event player cannot accept it. | Reachable in master presentation | **Active Magic Defense paths** |
| 7 | Lesson/game | Tower cover and event queue (`src/games/storm-castle-tower/view*/game.ts` and peers) | A rejected presentation leaves the queue in draining state with no worker. | Conditional | After top three |
| 8 | Lesson/game | Reader clip lifecycle (`src/host/reader.ts`, `src/apk3d/audio/clip.ts`) | A stopped clip can start on a late metadata event. | Reachable with delayed media | After top three |
| 9 | Jobs/sync | Renderer mount lifecycle (`src/apk3d/factory/mount.ts`, factories) | A destroyed mount can still accept completion or resume. | Conditional | After top three |
| 10 | Jobs/sync | Local build watch (`src/cli/forge.ts`) | A newer source revision has no queued build while an older build runs. | Reachable | After top three |
| 11 | Jobs/sync | Pack release (`scripts/apk-release.ts`) | A failed copy leaves a mixture of old and new outputs. | Conditional | After top three |
| 12 | Multi-step form | Standalone selector (`src/host/selector.ts`) | The Read button is enabled before the selected story and game are compatible. | Reachable | After top three |
| 13 | Loading/error/success | Asset viewer (`src/viewer/main.ts`) | The selected asset and rendered asset differ; loading hides before parsing ends. | Reachable | After top three |
| 14 | Loading/error/success | Host boot and content fetch (`src/host/content.ts`, `main.ts`) | A failed load leaves a permanent loading screen or no retry path. | Reachable on fetch failure | After top three |
| 15 | Loading/error/success | Model loader cache (`src/apk3d/stage/loader.ts`) | A disposed cache acquires a model from a late load. | Conditional | After top three |
| 16 | Loading/error/success | Sound file lifecycle (`src/apk3d/audio/bus.ts`) | A disposed bus can acquire a decoded buffer. | Known debt TD-44 | After top three |
| 17 | Money | Primary cover paid calls (`scripts/primary-covers-muse.mjs`, `cover-layers-r3-*.mjs`) | A paid response can fail local processing before the spend record exists. | Reachable on processing failure | **Primary Advantage last** |
| 18 | Lesson/game | Answer confirmation (`src/apk3d/audio/answer-choice.ts`, `src/games/shared/answer-audio.ts`) | A completed question can still accept a previously heard choice. | Controller API; current view reach not proved | **Monorepo owner; Primary Advantage last** |
| 19 | Jobs/sync | Primary skin and pack sync (`scripts/monorepo-sync.ts`) | The sync reports success or leaves a partial copy without all checks. | Reachable / conditional | **Primary Advantage last** |

## Scope and method

This report audits the committed Forge product files at `184a6a4e` (product source unchanged from `c05cee31`).
It covers `src/`, the game views and cores, the standalone host, and tracked scripts that produce or deliver outputs.
The search excluded tests, archived Measure content, generated assets, and QC-only code as findings.
QC entry points appear only where they call a product function that also accepts ordinary game input.
This is source evidence, not a runtime reproduction. No tests, browsers, builds, paid calls, or sync commands ran.

The risk order is money, enrollment, game flow, jobs, forms, and loading.
There is no customer payment, refund, or enrollment state machine in the audited Forge code.
The paid generation tools do spend real money. GP prices are catalog data, not purchase transactions.
`src/host/classBoss.ts:1-5,53-80` produces a simulated class report. The real enrollment and class states belong to the monorepo.
The local host persistence records preferences and cosmetic rewards only (`src/host/persistence.ts:11-55`).
Primary-specific tools and monorepo-owned contracts come last, even when their risk group would rank them earlier.

For each proposed TypeScript machine, use a discriminated union and one `transition(state, event)` function.
Use an exhaustive `switch` with a `never` check. Derive flags, labels, and allowed actions from the state.
For JavaScript, use a closed tag set with a checked transition table, or move only the state seam to TypeScript.
Reject late asynchronous events by operation identity. A union alone cannot prevent a stale completion.
Preserve valid behavior and existing public interfaces. No XState dependency is necessary for the machines in this report.
The host is the largest machine. A nested union for the run and its pause reasons is sufficient.

## 1. Storytime paid call lifecycle

**Files and state.** `scripts/storytime-l2u2-lineart-r2r3-muse.mjs:332-389,391-477` and `scripts/storytime-l2u2-audit-fix-muse.mjs:373-428,430-499`.
The workers derive `attempts`, `current`, and `currentOther` from completed spend rows.
They check `maxTries`, `margin`, `reqcap`, and `cap`, then await the provider.
The row result is `ok` or `failed: ...`. There is no `reserved`, `inFlight`, or `charged` state in the ledger.

**Illegal state.** A worker can have permission to spend while another worker has occupied the remaining allowance.
The first worker checks the settled total and awaits its call. A second worker checks the same total before the first writes its row.
Both calls start. The pool can exceed its cap even if each call costs only the reserved margin.
If a provider returns a cost but `sharp`, print processing, or a file write fails, no cost row records that call.
The same attempt can then be treated as unused on restart.
The error branch records provider errors, but the success branch records the cost after local processing.
Also, `process.exit(3)` in a worker stops other workers without waiting for their outstanding calls.

The older shared Storytime path has a stronger pool projection (`scripts/storytime-muse-guards.mjs:832-836,1050-1068`).
It still records successful calls after image processing (`scripts/storytime-muse.mjs:209-230,250-280`).
Its pool catches job errors and does not propagate them to the caller (`:361-374,417-428`).
Thus a run can exit normally with an incomplete output and no failure state at run level.
The projection protects one pool, not independent processes that share a ledger.

**Explicit form.** Use `planned | reserved | inFlight | settled | unknownCharge | rendered | failed` for each call.
Keep the charged amount in `settled` and all subsequent variants, including a failed render.
Make reservation and settlement a single ledger transition under a shared lock.
Count all outstanding reservations against the cap and attempt limit.
Persist the reservation before the call. Reconcile an unknown charge before retry.
Drain active calls before the run enters `stopped`.
Keep existing cap values, try limits, log columns, and output names.
Use a fake provider and temporary ledger for every first test.

## 2. Standalone host route, mount and results

**Files and state.** `src/host/main.ts:107-121,189-205,228-238,260-317,319-403` and `src/host/router.ts:6-11,38-67`.
`route` is already a route union. It does not contain the actual resources or lifecycle of the run.
The parallel fields are `story`, `entry`, `cartridge`, `mounted`, `lastRun`, `unlockedNow`, `lookingBack`, and `lobbyShown`.
The `Screens.current` field and DOM classes are additional representations of the current screen.

**Illegal state.** Start a game and delay its edition or factory promise. Use browser Back before the promise resolves.
`go` assigns `route`, calls `unmount`, and finds no `mounted` instance.
The old `startGame` continuation then assigns `mounted` and starts the game after the selector appears.
The stage or canvas can belong to a different screen from `route`.
During 2D preparation the briefing remains visible until `edition2dOf` resolves.
Two start clicks can therefore start two asynchronous mounts.
There is no request identity on the result callback at `:376-394`.
A callback from an abandoned run can update `lastRun`, grant a cosmetic reward, and change the route.
It reads the current global `choice.hero`, not the hero of the original run.
The same stale navigation problem exists for two `go` calls that await different stories at `:279-294`.

**Explicit form.** `selecting | loadingStory | reading | loadingBriefing | briefing | mounting | running | finishing | results | classExample | blocked | failed`.
Use a nested `running` state for normal play and look-back.
Attach a run ID, immutable launch options, and the mounted resource to the applicable variants.
One transition owns navigation, start, mount completion, result, and teardown.
A stale mount is destroyed. A stale result changes neither persistence nor navigation.
Make `route`, visible screen, and lobby visibility outputs of the transition.
Keep the demo-specific rewards and class example behavior.

## 3. Game pause and answer input

**Files and state.** `src/host/main.ts:201-205,363-369`, `src/apk3d/factory/three-factory.ts:101-112`, `src/apk3d/sim/simulation.ts:86-148`.
In `src/games/dragon-flight/view/game.ts:129-132,179-187,223-235,395-421`, the view has `atGate`, `finished`, and a window keyboard listener.
The core has `phase`, `waiting`, `round`, `round.chosen`, and `round.held` (`core/types.ts:50-99`, `core/sim.ts:163-199`).
Dragon Rider has the same structure (`view/game.ts:153-157,204-253,422-450`, `core/sim.ts:149-166`).
The core's phase transition does not own pause. The stage stops frames and the game pause hook does nothing.

**Illegal state.** Open the story reader during an unanswered Dragon Flight round. Press a supported answer key.
The window listener calls `choose`, and `loop.dispatch` calls `sim.dispatch` immediately.
The ordinary text mode records the answer and increments attempts while the game is paused.
The visual event waits in `pending` until the stage resumes.
The host believes the reader is active while the game's learning evidence changes.
This does not require the QC hook.

There is a related audio path. `ownAnswerAudio` cancels the clip on pause (`mount.ts:238-245`).
The controller reports cancellation, and the driver's microtask listener calls `tryGate(false)` (`shared/answer-audio.ts:95-118`, `dragon-flight/view/game.ts:395-398`).
The view has no paused check there, and `tryGate` retries a cancelled clip.
It can start a new clip when the game remains paused. This follows from the cancellation state in `answer-choice.ts:536-555,750-753`.
The host-owned audio controller need not change to fix this view-side transition.

**Explicit form.** `ready | running | paused | finishing | completed | destroyed` for the input lifecycle.
Within `running`, distinguish `approaching`, `waitingForChoice`, `waitingForAudio`, and `answered`.
Retain the current round and held gate in the applicable variant.
Pause preserves the prior active state but suppresses commands and audio retries.
Resume restores that state and can retry a cancelled clip once.
Route keyboard, pointer, and audio events through one local transition before dispatch.
Do not change deterministic movement rules or score calculation.

## 4. Orientation cover and host pause

**Files and state.** `src/apk3d/factory/mount.ts:179-183,273-313`.
The orientation guard has `paused`, `query.matches`, and `cover.style.display`.
The underlying mount has its own pause state, and the host has `lookingBack`.
The portrait manifests include Rune Match (`src/games/rune-match/manifest.ts:36`) and Potion Rush (`src/games/potion-rush/manifest.ts:50`).

**Illegal state.** The host pauses a portrait game in portrait orientation. The student turns the device to short landscape.
The cover sets `paused = true` and calls `game.pause` again.
The student turns back to portrait. The guard calls `game.resume` although the host did not request a resume.
The comment at line 284 describes the intended behavior, not this sequence.

**Explicit form.** `running | hostPaused | orientationPaused | hostAndOrientationPaused | destroyed`.
One transition consumes host pause/resume, orientation changes, and destroy.
Pause and resume the underlying game only when the effective running state changes.
Derive the cover from orientation, not from the pause owner.
Test all orders of the two independent reasons.

## 5. Battle event player and terminal result

**Files and state.** `src/games/rpg-battle/view/driver.ts:86-88,131-159,252-265`, `view/game.ts:101-108`, `view2d/game.ts:205-206`.
The same lifecycle appears in `src/games/archers-revenge/view/driver.ts:70-72,95-123,191-204` and its `view/game.ts:114-121`.
`src/games/castle-defense/view/driver.ts:91-93` and `src/games/rune-match/view/driver.ts:100-102` have the same flags.
Magic Defense has this pattern at `src/games/magic-defense/view/driver.ts:74-76,100-134,212-225`.
**That file and its two view callers overlap the active Magic Defense round.** Do not edit them until that round settles.

The flags are `busy`, `done`, and `destroyed`; the core separately has `phase`.
The views also store a `pending` animation promise.

**Illegal state.** The ordinary command wrapper checks all three flags, but public `play` checks only destruction.
Two direct `play` calls can overlap. The first completion clears `busy` while the second still plays.
The 3D and 2D QC dispatch adapters call `sim.dispatch` before the player checks any flag.
TD-28 records this class of problem in the RPG Battle QC run.
This is direct-call evidence; the ordinary UI command path already prevents the usual double tap.
There is also a teardown race. Enter the victory event and hold the `p.victory()` promise.
Destroy the player during that wait, then resolve it.
`finish()` checks `done` but not `destroyed`, so it emits completion after teardown.
Actual completion depends on whether the renderer resolves the pending victory promise during teardown.

**Explicit form.** `ready | presenting(batchId) | awaitingInput | completing(batchId) | completed | destroyed`.
One transition owns command admission before simulation dispatch, event batches, completion, and destroy.
The batch identity prevents an older `finally` from clearing a newer lock.
The terminal result transition must reject late presentation events.
Apply the same contract to both renderers. Start with RPG Battle, not the active Magic Defense files.
Paladin's Twin Soul uses separate `done` and `destroyed` fields (`view/driver.ts:64-65`).
Its QC hook currently dispatches only to the simulation (`view/game.ts:92`, `view2d/game.ts:169`).
Use the same admission contract if that driver enters this repair.

## 6. Magic Defense storm and round input

**Files and state.** `src/games/magic-defense/core/sim.ts:59-81,107-132,203-229` has `phase`, `started`, `round`, `activeMissileId`, and mana.
The core dispatch guards the terminal state and rejects storms without full mana.
`view/driver.ts:104-142,179-200` owns `busy` and `done`.
`view/hud.ts:65-70,93-123` derives the storm button solely from mana and locks the spell card with `onclick = null`.
`view2d/game.ts:83-102,109-139,192-208` has `awaiting`, `round`, `stormReady`, and `pending`.
**All cited `view*` paths overlap the active round.** The findings describe master, not the changes in its worktree.

**Illegal state.** A correct cast can fill mana before the animation batch ends.
`setMana` enables the storm button although `player.isBusy` remains true.
A tap reaches `storm()` and is silently ignored. The button promises an action which is not available.
In the master 3D view, a storm leaves the spell card interactive while its banner plays.
A cast tap can remove that card's handler before the driver refuses it.
The driver installs a fresh card only after the batch settles.
In 2D, `awaiting` and `stormReady` are separate from the driver state.
`Card2D.choose` has a local `done` flag, but `hide` destroys its objects without settling the choice promise (`src/apk3d/view2d/card2d.ts:91-97,165-193`).
Hiding or replacing a card can leave a pending choice without a visible owner.
No current 2D storm input sequence is asserted from the master snapshot; its renderer is under active development.

**Explicit form.** Use one presentation state: `opening | awaitingSpell(roundId, stormAllowed) | casting | storming | changingWave | completing | completed | destroyed`.
Derive the storm action from full mana and the state that permits input.
Keep card callbacks tied to the current `roundId` and cancel them on exit.
Keep the core rules. The `started` and round fields in the core merit a type refinement only if an illegal core transition has a test.
No illegal core command transition was proved in this audit.

## 7. Tower cover and event queue

**Files and state.** `src/games/storm-castle-tower/view/game.ts:212-239,261-271,345-391` and `view2d/game.ts:229-258,331-375`.
The flags are `finished`, `transition`, `covered` (or `faded`), `draining`, and the `queue`.
The simulation phase is separately `playing` or `complete` (`core/sim.ts:316-340`).
Dungeon Liberator, Shadow Gate Dungeon, and Village Guardian also hold queues and drain flags.
Their 2D views have a `faded` field (`dungeon-liberator/view2d/game.ts:164,199`, `shadow-gate-dungeon/view2d/game.ts:179,200`, `village-guardian/view2d/game.ts:164,199`).
Haunted Library has the drain flag (`view/game.ts:211`, `view2d/game.ts:204`).

**Illegal state.** The tower drain sets `draining = true`, awaits `handle`, then clears the flag.
If a presentation operation rejects, the flag stays true because the loop has no `finally`.
New events enter the queue, but later drain calls return without consuming them.
A failed fade can also retain the transition flag and stop new simulation frames.
This is conditional on a failed animation or fade. No normal successful fade sequence proves this defect.
The adjacent queue implementations are candidates for the same failure contract, not proof that each currently fails.

**Explicit form.** `showingTower | victoryBeat | fadingOut | covered | fadingIn | completing | completed | failed | destroyed`.
Use a single queue worker transition with a batch identity.
Define failure and cancellation events for every awaited presentation operation.
Do not resume core ticks until the new tower is visible.
Release the queue's ownership on rejection or destroy.

## 8. Reader clip lifecycle

**Files and state.** `src/apk3d/audio/clip.ts:5-55` and `src/host/reader.ts:23-26,85-135,170-223`.
`ClipPlayer` uses `done`, `frame`, `finished`, and an HTML audio element.
The reader stores `playing`, a button reference, along with the visible sentence marks.

**Illegal state.** Begin playback of a new recording before its metadata loads. Stop playback or leave the reader.
`finish()` resolves and removes the error handler, but does not remove the `loadedmetadata` handler.
When metadata arrives, `go()` sets the time and calls `play()` even though `finished` is true.
The frame callback checks `finished`, but the audio already started.
Browser Back also calls the host's navigation function without calling `reader.hide()` (`src/host/main.ts:400-403`).
Thus navigation can leave current reader speech or the glossary visible.

**Explicit form.** Per clip: `idle | loadingMetadata | starting | playing | stopped | failed`.
A playback identity owns listeners, the frame handle, and the resolve function.
Stop removes every listener, cancels any frame, and rejects stale start events.
Per reader: `hidden | reading | lookback`, with a clip state only while visible.
All exits from a reader must stop clip playback and speech.

## 9. Renderer mount lifecycle and result adapter

**Files and state.** `src/apk3d/factory/mount.ts:101-177,179-183,201-260`, `src/apk3d/factory/three-factory.ts:90-128`, `src/apk3d/factory/phaser-factory.ts:101-173`.
The Phaser adapter has `completed`, `destroyed`, `paused`, `pausedScenes`, and `destroyPromise`.
The 3D adapter has `destroyed`. The answer-audio wrapper separately validates result evidence.

**Illegal state.** Destroy the Phaser mount. A delayed cartridge completion calls the closure at `mount.ts:124-143`.
It checks `completed` and evidence, but not destruction.
Valid evidence can still reach the host. This is conditional on a late cartridge callback.
The wrapper also accepts `resume()` after `destroy()`; the methods do not check the destroyed state.
In 3D, failure of `instance.destroy()` skips `teardown()` at `three-factory.ts:122-128`.
The destroyed flag prevents a second cleanup attempt.
The answer-audio wrapper can reject a factory completion after the factory has set its completion latch.
This is an intentional fail-closed result rejection, but the host has no separate result-rejected state.
Keep the evidence checks; do not make an invalid result eligible.

**Explicit form.** `creating | ready | running | paused | completing | completed | resultRejected | destroying | destroyed | failed`.
One transition owns renderer resources and completion admission.
Make cleanup idempotent; release owned resources even on an instance cleanup failure.
Keep a typed outcome for an invalid result instead of treating it as a successful completion.
Preserve the factory's single-completion and evidence contract.

## 10. Build watch and build slots

**Files and state.** `src/cli/forge.ts:694-739` uses `timer`, `busy`, and `process.exitCode`.
The root `forge:7-34` script uses `heavy`, `slots`, and `told`; file locks own actual slot state.
`scripts/heavy-lock.ts:44-53` distinguishes an ancestor lock, unavailable lock, and a child under `flock`.

**Illegal state.** Save a source file during a running watch build. The debounce timer fires while `busy` is true.
The callback returns at line 704 and forgets the new revision.
When the current build ends, no new build is queued. The output can be older than the last save.
A subsequent successful build also never clears a previous `process.exitCode = 1`.
The watch process does not expose separate last-build and process status.

The slot scripts use the operating system for mutual exclusion. Their booleans do not duplicate slot ownership.
The stated no-lock modes are intentional. No double acquisition under the documented Linux lock path was proved.
These modes can remain as an explicit preflight decision rather than a new runtime machine.

**Explicit form.** `idle | debouncing(revision) | building(revision) | buildingWithPending(revision, newestRevision) | failed | stopping`.
One transition handles change, debounce, build finish, and stop.
Every change during a build updates the pending revision. A finish schedules that revision exactly once.
Keep the existing machine locks and the build failure exit semantics until a separate contract changes them.

## 11. Pack release publication

**Files and state.** `scripts/apk-release.ts:97-124,132-183`.
The release uses `--check`, `--skin`, `--bake`, `--commit`, `stale3d`, `stale2d`, `changedOutputs`, and the report file.
The inner build completes its tests before the outer copy. The copy itself has no stage or commit marker.

**Illegal state.** The release worktree can contain a valid tested pack while the target checkout holds only part of it.
If a filesystem copy fails after a previous output has changed, the script throws.
The target can contain a mixture of old and new packs and generated bindings.
The next run sees dirty release outputs and refuses. This is conditional on a copy error, not a normal release.
No release or destructive command ran in this audit.

**Explicit form.** `planned | building | verified | publishing | published | committed | failed`.
Use one transition with the source revision and expected output set.
Stage outputs before publication. Verify the complete set before marking it published.
Keep an explicit recovery record for a failed publication.
Do not let a partial publication reach a successful commit.
This is a local pack build; the Primary-specific sync is rank 19.

## 12. Standalone selector

**Files and state.** `src/host/selector.ts:47-51,77-95,182-205,231-264`; `src/host/main.ts:168-180`.
The form uses nullable `choice.story`, `choice.game`, and `loaded` alongside the disabled button and the game list.
`setStory` checks story identity and corrects the game after a fetch.

**Illegal state.** Select a story whose games differ from the current story.
The new story ID changes immediately, but the old game remains selected.
The click handler does not refresh the game list and `renderAction` checks only the two IDs.
The Read button remains enabled until the new story finishes loading.
Clicking it early can send the new story and an incompatible game to the host.
The host's story response and selector update are separate asynchronous operations.

**Explicit form.** `noStory | loadingStory(storyId) | choosingGame(story) | ready(story, game) | storyFailed`.
Use one transition for level, story, game, and fetch result.
Derive the game list and Read enablement from the same ready state.
Apply the result only when it matches the selected load identity.
Retain the hero and renderer choices as independent settings.

## 13. Asset viewer loading

**Files and state.** `src/viewer/main.ts:45-51,66-116`.
`current`, `model`, `firstFrame`, `mixer`, `busyEl.hidden`, and `errorEl.hidden` represent one asset selection.
`textures` is an independent setting but changes the requested build.

**Illegal state.** Choose asset A, then B while A is loading. Let B parse first, then A.
The older A continuation assigns `model` and stats after the selected name and URL changed to B.
The viewer shows the wrong asset for the active selection.
The loading label hides after the HTTP response, before GLTF parsing.
A rejected fetch or parse has no catch in `load`; a prior model or error can stay on screen.

**Explicit form.** `idle | loading(requestId, asset, previousModel?) | ready(asset, model) | failed(asset, error, previousModel?)`.
Use one transition for selection, build result, parse result, and failure.
Bind the texture mode to the request identity.
Dispose stale models and update the busy label only when parsing ends.

## 14. Standalone host boot and content fetch

**Files and state.** `src/host/content.ts:7-25`, `src/host/main.ts:140-159,168,413-434`.
The host uses a nullable index promise, a story-promise map, `pack2d`, the loading overlay and `__apk3dReady`.
These fields mix a pending operation and a cached result.

**Illegal state.** If the index fetch rejects, the rejected promise remains in `Content.index`.
`boot()` rejects before it removes the loading overlay or sets the ready flag.
The user receives no application retry state.
A failed story fetch deletes its map entry, but the selector's `then` has no error handler.
A subsequent call can retry a story, but the screen does not show its failure as an actionable state.

**Explicit form.** `unrequested | loading(requestId) | ready(data) | failed(error)` per content resource.
Use one resource transition for start, success, failure, and retry.
Boot derives `loading | ready | failed` from index and lobby readiness.
Keep existing 3D and 2D fallback rules.

## 15. Model loader cache

**Files and state.** `src/apk3d/stage/loader.ts:60-72,104-122,144-168`.
The loader has a promise map (`models`), a result map (`ready`), pack promises, and texture promises.
It does not record a disposed lifecycle state.

**Illegal state.** Start a model load. Call `dispose()` before the promise resolves.
The loader clears its maps. The old continuation subsequently adds the GLTF to `ready` at line 109.
The disposed cache now owns a new model whose GPU resources were not released by that disposal.
This is a direct loader API sequence. A current host disposal with a pending model load was not proved.
The cache also uses pack ID only as a key, despite the `version` parameter.
Requesting a second version of a cached ID returns the first promise.

**Explicit form.** A loader owns `active | disposed`; each resource is `loading | ready | failed`.
Include pack version in the resource identity.
Use one transition to install only results that belong to the live cache.
Dispose resources from late successful loads.
Keep an explicit retry event on a failed load.

## 16. Sound file lifecycle

**Files and state.** `src/apk3d/audio/bus.ts:86-109,111-134,156-181,238-264,267-330`.
The bus has `ctx`, `suspended`, `muted`, `formatChecked`, `format`, and separate `buffers`, `pendingDecode`, `loading`, and `failed` collections.
TD-44 already records two late completion findings.

**Illegal state.** A decode starts, `dispose()` clears all collections, and the decode resolves.
`isCurrent` checks the mapping and URL, not the bus lifetime.
The late result adds a buffer to the disposed bus.
Before unlock, a stale remapped fetch can also replace the pending bytes of its successor.
The debt record states that current hosts wire each bus once. This audit found no new normal host sequence.
Retain its existing low-risk reopen rule.

**Explicit form.** Bus: `locked | active | suspended | disposed`.
File: `unrequested | fetching | awaitingContext | decoding | ready | failed`, with a mapping generation.
One transition validates every async completion against the active bus and mapping generation.
Preserve mute as an independent setting; muted and suspended can both be valid.

## 17. Primary cover paid calls — Primary Advantage last

**Files and state.** `scripts/primary-covers-muse.mjs:256-326`, `scripts/cover-layers-r3-plate.mjs:115-168`, `scripts/cover-layers-r3-judge.mjs:121-175`.
The tools infer attempt state from files, spend rows, `result.error`, `lastError`, and verdict strings.
The plate and judge tools use the same cumulative ledger.

**Illegal state.** A valid paid response arrives, then a local image conversion or write fails.
The main cover tool appends the cost only after image output.
The plate tool also records the cost after writing and resizing the raw image.
The judge tool writes its record before it appends the cost row.
In all three, a failed local write can leave the cost absent.
Separate cover processes can also check the shared ledger before either records its outstanding call.
This is the same call lifecycle problem as rank 1, not a second independent architecture.
No paid call ran for this finding.

**Explicit form.** Reuse the settled, reserved, and unknown-charge contract from rank 1.
Keep each authorized cap and its carry-forward ledger separate.
Retain image and judge outcomes independently of financial settlement.
Port this contract to Primary cover scripts last.

## 18. Answer confirmation — monorepo owner; Primary Advantage last

**Files and state.** `src/apk3d/audio/answer-choice.ts:306-321,403-418,458-499,635-705,717-779`.
`PairState` has a `status`, `submitted`, and optional `failure`; the controller has `status`, `destroyed`, `muted`, `activePlayback`, and `activeQuestionPosition`.
The game driver also tracks `current` and a set of `done` questions (`src/games/shared/answer-audio.ts:49-93`).
The controller is a copy of monorepo-owned code (`answer-choice.ts:6-11`).

**Illegal state.** Complete playback for two choices in one question without confirming either.
Confirm the correct one, then request confirmation for the other heard choice through the controller.
`playChoice` checks whether the question is complete, but `canConfirm` and `confirmChoice` check only the pair and question identity.
They can approve a submission after the question was completed.
The driver checks `done` only on its play path, not before its confirm path.
Whether a current game exposes the old choice after correct confirmation was not proved.
The controller also calls listeners synchronously before playback, and stale catch calls restore shared ducking before testing generation (`:665-692`).
The shared driver mitigates listener re-entry with microtasks. Do not remove that control.

**Explicit form.** Question: `open | completed`; pair: `idle | loading | playing | heard | submitted | failed | cancelled`.
One transition owns question completion and pair confirmation, so a completed question permits no more submissions.
Attach the active playback and ducking token to the active operation only.
Keep the public snapshots and evidence format. Send the contract and tests to the monorepo owner for any controller change.
The local view pause repair in rank 3 does not require this owner change.

## 19. Primary skin and pack sync — Primary Advantage last

**Files and state.** `scripts/monorepo-sync.ts:181-221,224-259,261-310`.
The script uses the `--skin`, `--check`, `--skip-tests`, `--commit`, and `--push` modes, plus `drift`, `forgeDirty`, `monoDirty`, and `checks`.
The skin branch calculates `differ`, `gone`, `avatarWrite`, and `avatarGone`, then copies directly.

**Illegal state.** The skin write path can print warning drift and then exit 0 after its copy.
The same drift yields exit 1 in the check path at line 208.
The skin manifest is copied before the avatar write loop, so a failed avatar copy leaves a partial delivery.
The normal pack sync also copies before it checks. A failed check leaves uncommitted changes by design.
This state is valid for review but must not be represented as fully synced.
With `--skip-tests`, the final commit text says tests and type checks pass even though those checks did not run.
No sync, deletion, or commit in another repository ran for this audit.

**Explicit form.** `preflight | rejected | copying | copiedUnverified | verified | reviewRequired | committed | pushed | failed`.
Use one transition with an explicit set of completed checks and their outcomes.
Represent skipped checks as skipped, not pass.
Use one publication marker for the skin and its required avatar set.
Keep the monorepo session as the only writer in that repository.

## Phase 2 — first failing tests

1. **Paid call lifecycle:** two outstanding calls cannot both consume the same remaining budget. Mock two delayed calls and assert that the second cannot start without an available reservation.
2. **Host lifecycle:** a mount cannot start after its route was abandoned. Defer a fake factory result, navigate to select, then resolve it; assert destruction and no start.
3. **Pause and input:** a paused game cannot change answer evidence. Pause a Dragon Flight round, send a normal keyboard answer through the view input seam, and assert unchanged attempts and state.

Each test must fail on the existing behavior before the fix. Add the other documented transitions as focused cases in the same machine's test set.
Keep the orientation guard and battle players after these three. Recheck the Magic Defense paths against the merged view revision before any fix there.
No Primary Advantage implementation or sync is part of the recommended first three.
