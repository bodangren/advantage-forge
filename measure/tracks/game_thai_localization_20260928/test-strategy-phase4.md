# Test strategy: Phase 4 verification of the Thai reading flow

Track: `game_thai_localization_20260928`. Phase: "Phase 4: Verification". One task: "Test the reading flow in both
renderers and review localized screenshots." This file is separate from `test-strategy.md` (Phase 3). It does not edit
that file. The Phase 3 strategy says "Phase 4 needs a vision route"; section 8 here defines that route.

Role base: `b07e779de87a39639867a14097a1c022da69d4d5`. Phase 3 is accepted at `e3f34c4b`
(`phase-acceptance-e3f34c4.json`, run 11901). Screenshots do not replace the Phase 3 assertions (spec.md, "Test evidence").

## 1. Facts that shape this phase

Read from the tree at the role base. The strategy role ran no browser (fact F6).

| Id | Fact |
| --- | --- |
| F1 | The four demo rows read `reviewed: true` since 2026-12-17 (`demo/public/stories/index.json`). The shipped demo shows no warning. |
| F2 | Three fixture packs read `reviewed: false`: `pip-the-curious-puppy-feels` (A0, 3 Thai paragraphs, 3 pictures), `the-new-student`, `the-school-garden` (A1, no translated paragraph, no picture, a few Thai word meanings). They load with `?qc=1&stories=fixtures` (`src/host/main.ts:104`). |
| F3 | The reader writes the warning as `<div class="unreviewed" role="note">` (`src/host/reader.ts:104`). The selector writes `<small class="unreviewed">` inside the card (`src/host/selector.ts:176`). `src/host/host.css` has no `.unreviewed` rule. The reader text is plain. The selector text is expected at about 10.8 px (`small` inside a 13 px card). Row WR3a measures it. |
| F4 | The reader is host DOM (`.screen.reader`). It is the same markup under both renderers. The renderer matters in look-back mode: the reader opens over a running game (`.reader.on.over-game`, `z-index: 20`) and pauses it (`src/host/main.ts:379-385`). |
| F5 | Thai shows in two places of the reader: `.para .th` (hidden until the Thai button) and `.gloss .thm`. Font stack: `Fredoka`, `Mitr`, `Noto Sans Thai`. Mitr loads from two Thai-only subsets (`src/apk3d/hud/theme.css:12-23`). The strategy role checked the cmap of both subsets: all 54 Thai code points of the 13 packs are covered. |
| F6 | The measure-guard hook blocked a browser probe because no task was `[~]`. The role does not edit plan.md. No browser timing, font result, or screenshot is measured here. Red measures them (rows HX1 to HX3). |
| F7 | `vitest.config.ts` excludes `**/*.browser.test.ts`. `vitest.browser.config.ts` runs them (`testTimeout` 120000). The full suite never runs browser rows. |
| F8 | `tsconfig.json` includes `tests/`. New test files and helpers are type-checked. It does not include `scripts/`. |
| F9 | The longest Thai paragraph of a story holds 366 characters in `aunt-anna-and-the-band` and 173 in `lilys-toy-box` (the two extremes of the four demo packs). |
| F10 | Thai text on game canvases (Phaser card options, 3D HUD cards) is not part of the reading flow. It is out of scope (default D10). |
| F11 | TD-84 to TD-86 are findings of the importers and the review list script. Phase 4 touches none of them. The late Phase 3 finding that the two warning texts differ by one word is a wording point that the PM confirms (D7 of Phase 3). Phase 4 judges legibility only. |

## 2. Hard rules and their proofs

| Id | Rule | Proof |
| --- | --- | --- |
| P4H1 | No Thai text is written or changed. A defect that only a text change fixes goes to the PM with the image id. | PC4 (CO3 command). PC5 (CO4 command). Row WR5 (served JSON equals disk). |
| P4H2 | Phase 4 changes no pack, no index, and no fixture. A test that forces a state does it in flight with `page.route`. | PC6 (empty diff on `demo/public/stories`, `tests/fixtures/stories`). Row WR5. |
| P4H3 | Production code that Green may change: `src/host/host.css`. `src/host/reader.ts` or `selector.ts` only when a failing row proves a behavior defect, only the failing line, and the old-browser pin follows. | PC6 allowlist. PC8 runs `tests/old-browser`. |
| P4H4 | No new or changed test file, helper, record, or log holds a Thai character. Tests read Thai from the packs and write marks as code point numbers such as `0x0E31`. | PC5. Row U7 scans the new files. |
| P4H5 | Tests write only in the OS temporary folder and in `out/thai-p4/` (Git ignores it). No test writes in `demo/public/stories`, `tests/fixtures/stories`, or `measure/`. | Row CP3 (tree hash before and after). PC6. |
| P4H6 | A browser row makes no request to a host other than localhost. | Row HX2 (the route aborts others and records them). |
| P4H7 | The Phase 3 stub tests stay unchanged and green: `tests/host/unreviewed-warning.test.ts`, `tests/host/demo-stories.test.ts`, `tests/host/dom-stub.ts`. | PC8 (`git diff` empty). |
| P4H8 | The warning strings stay as decided on 2026-12-18 (D7 of Phase 3). The vision gate judges legibility, not wording. | PC6 (`src/host/strings.en.ts` not in the diff). |
| P4H9 | The judge of the vision gate does not judge Thai meaning, spelling, or tone. | Section 8, rule V3. PC5 (no Thai in records). |

## 3. Risk classification

Phase 4 is `medium`. It adds no contract and changes no data. The harm direction is a Thai text that renders broken on a
student phone, or an unreviewed state that nobody sees. Both are public-facing (AGENTS.md section 6).

| Work package | Risk | Reason |
| --- | --- | --- |
| A Helpers and unit rows (`tests/host/thai-shots.ts`, U1 to U7) | low | Pure functions with synthetic controls. |
| B Read-flow rows (RF1 to RF10) | medium | A wrong check passes broken Thai. Controls and mutations guard it. |
| C Warning rows and the `.unreviewed` style (WR1 to WR7) | medium | The only production change. A CSS rule can hide the warning. |
| D Look-back rows (LB1 to LB6) | medium | Two game mounts. The reader must stay above the game. |
| E Vision gate (section 8) | medium | A judge can pass a stale image. Freshness and hash checks guard it. |

## 4. Seams and names that this strategy pins

Red can change a name. Red records each change in the plan. The behavior rows stay the same.

| Id | Seam | Default |
| --- | --- | --- |
| S6 | Browser files. Each starts its own Vite server (precedent `tests/host/selector-2d.browser.test.ts`). | `tests/host/thai-read.browser.test.ts`, `thai-warning.browser.test.ts`, `thai-lookback-3d.browser.test.ts`, `thai-lookback-2d.browser.test.ts`. |
| S7 | Shared helper. The name does not end in `.test.ts`, so vitest does not collect it. It imports `playwright` and `vite` only inside functions, so UNIT and PC7 load it with no browser. | `tests/host/thai-shots.ts`: server and context factory, `settle(page)`, case table, data samplers, font probe, line-break reader, contrast, capture writer, `checkVisionRecord`, `checkFreshness`, `checkRealRecords`. |
| S8 | Unit file for the helper (default config, node). | `tests/host/thai-shots.test.ts`. |
| S9 | Screenshot folder and round selector. | `out/thai-p4/<round>/`. The env var `THAI_P4_ROUND` names the round: `scratch` (default), `r1`, `r2`, `r3`. A file wipes only its own round folder. |
| S10 | Browser launch for 3D rows. | Chromium with `--use-angle=gl --enable-gpu --ignore-gpu-blocklist --enable-unsafe-swiftshader` and page query `?qc=1` (precedent `scripts/apk3d-shot.ts`). |
| S11 | Real-input drivers. | Red copies `answerMonsterEncounters`, `tap2d`, and `tapCard` from `scripts/apk3d-shot.ts`. That script runs on import, so Red cannot import it. |
| S12 | Page hooks that exist today. | `window.__apk3d.go`, `.route`, `.renderer`, `.game`, `.story`, `.diagnostics`; `window.__apk3dReady`. No production hook is added. |

Devices (a context each): `P` phone portrait 390 x 844, device scale 2, touch. `L` desktop landscape 1280 x 720, device
scale 1, mouse. Renderer paths: `3D` (default, `?qc=1`), `2D` (`?qc=1&renderer=phaser`), `no-webgl2` (the init script of
`selector-2d.browser.test.ts` removes `webgl2`; the host runs with no stage).

## 5. Gate commands

Each command runs through the heavy runner. The full form is
`HEAVY_MIN_AVAIL_MB=1500 bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. The table gives only
`<command>`. Exit code 75 means hold. Record `lock wait over 600 s` and stop.

| Name | `<command>` |
| --- | --- |
| UNIT | `timeout -k 30 300 node_modules/.bin/vitest run tests/host/thai-shots.test.ts --maxWorkers=1` |
| BR-READ | `timeout -k 10 300 node_modules/.bin/vitest run --config vitest.browser.config.ts tests/host/thai-read.browser.test.ts --maxWorkers=1` |
| BR-WARN | the same with `tests/host/thai-warning.browser.test.ts` |
| BR-LB3 | the same with `tests/host/thai-lookback-3d.browser.test.ts` |
| BR-LB2 | the same with `tests/host/thai-lookback-2d.browser.test.ts` |
| NEIGHBORS | `timeout -k 30 300 node_modules/.bin/vitest run tests/host/unreviewed-warning.test.ts tests/host/demo-stories.test.ts tests/apk3d/i18n.test.ts tests/apk3d/contracts.test.ts tests/old-browser --maxWorkers=1` |
| FULL | `timeout -k 30 3600 node node_modules/vitest/vitest.mjs run --maxWorkers=1` |
| TSC | `node node_modules/typescript/bin/tsc --noEmit` |
| ROUND | the four BR commands, each with `THAI_P4_ROUND=r<k>` before `node_modules/.bin/vitest` |

Per phase step:

| Step | Red command | Green gate | Closeout gate |
| --- | --- | --- | --- |
| The task | UNIT, BR-READ, BR-WARN, BR-LB3, BR-LB2, one run each, in this order | The same five, then NEIGHBORS | PC1 to PC12 (section 14) |

- The Red run records the command, the exit code, and the labeled counts `Test Files <n> failed | <m> passed` and
  `Tests <n> failed | <m> passed` of each command. It records the wall time of each browser file. A file above 240 s
  splits by row group before Green starts.
- The full suite runs before the first Red edit (the baseline) and at the closeout (PC1). The default config skips
  browser files (F7), so PC2 runs them again.
- The inner loop is `vitest run --changed HEAD~1`. A name filter such as `-t "RF6"` runs one row. Neither replaces a gate.
- Do not run `vitest` or `tsc` outside the heavy runner. Do not pass `--exclude`.

### Cost

None of these figures is measured. The strategy role ran no browser (F6).

- UNIT: seconds. It needs no browser.
- Each browser file: under `timeout -k 10 300`. One page load with the 3D lobby is the slow step under software GL, so a
  file boots one page for each device and moves between stories with `__apk3d.go`. A look-back file mounts 3 games.
  Red records the wall time. A file above 240 s splits.
- FULL: up to 3600 s (the Phase 3 strategy run stopped at 1500 s). It runs 2 times: the baseline and PC1.
- TSC: one run at Red and one at PC3.
- Mutations: 23 rows. Each runs one filtered row (`-t`) and takes about one server start plus one page. The adversarial
  role needs well under one hour. This figure is an estimate.
- Vision: 35 images in each round, at most 3 rounds. The routes are subscription routes. No paid generation occurs.
  The orchestrator checks the quota meter before round 1 (AGENTS.md section 7).
- Daniel's four gates stay closed: no money, no deletion, no new public claim or date, and no Thai text change.

### Red gate

- UNIT exits 0. The unit rows test helpers that Red writes, so they pass at Red.
- Each browser file exits 1 only for the rows marked `fail` in section 7. Each such row fails on its own labeled
  assertion. A load error, a timeout, or a missing server does not count.
- A row marked `guard` passes at Red. A guard that fails at Red is a finding (default D8): Red records it, names the
  failing assertion, and does not weaken the row.
- Red commits its owned files alone, by explicit path: the four browser files, the helper, and the unit file.

### Green gate

- Green changes `src/host/host.css` only, unless P4H3 allows more. BR-WARN exits 0. The other browser files, UNIT, and
  NEIGHBORS exit 0. Each exit quotes the labeled counts.
- The diff of the Red-owned files between the Red commit and the Green commit is empty.
- TSC reports no new key line (PC3).
- The adversarial role applies the mutations of section 9 and records the failing row of each.

## 6. Baselines (read from the repository, not measured by a browser)

- Type check: exit 2, `error TS` lines 53, files with errors 15. The key file is
  `measure/runs/game_thai_localization_20260928/strategy-tsc-baseline-078f60c.txt`. The Phase 3 gate kept it
  (`comm -13` empty) at `e3f34c4b`. New test files add no diagnostic.
- Known failure: `tests/preset-colour.test.ts` (card `tests_preset_colour_pin_20261216`). Do not fix it. Do not exclude it.
- Known flake: two Phaser import failures in `tests/games/magic-defense/` under load. The files pass alone.
- Phase 3 surface at `e3f34c4b`: 12 files, `12 passed`; `249 passed | 9 expected fail (258)` (`it.fails` pins of
  `tests/apk3d/thai-adversarial-a.test.ts`). NEIGHBORS covers part of it.
- Full suite: no count is named. The Red role records a fresh baseline before its first edit.
- Thai check (CO3): `thai_files_checked: 13`, `thai_strings_compared: 212`, `thai_pack_diffs: 0`.
- Browser files: no baseline exists. The first Red run is the baseline.
- Foreign dirty files in the tree (`scripts/cover-headroom-*.mjs`, `bench/`, `packs/riven-lands/...`) belong to other
  sessions. Commit by explicit path. Do not touch them.

## 7. Test rows

Columns: Red = `fail`, `guard` (passes and protects a rule), or `guard?` (the strategy cannot know; Red measures it).
Each row has a falsifier. Row ids go in the `it` title so that `-t` works.

Non-empty rule (A4): a row that checks each member of a list first asserts that the list is not empty. A row that
asserts an absence runs a control first, in the same `it`. Counts come from the packs and the index files (H5).
The story list is `demo/public/stories/index.json`, checked against the folder list.

Data samplers (U1, computed from the packs, never typed): for each story, `P_long` is the paragraph with the longest
Thai translation; `P_marks` is the paragraph with the highest share of Thai combining marks (U+0E31, U+0E34 to U+0E3A,
U+0E47 to U+0E4E), distinct from `P_long`; `W_long` and `W_marks` are the same for words that the reader marks as
`.vocab`. Ties take the lowest index.

### A. Helper unit rows (`tests/host/thai-shots.test.ts`, default config)

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| U1 | guard | The samplers return the argmax found by an independent sort for the four real packs. A synthetic tie gives the lowest index. Each pick exists. | A sampler that takes the first entry. |
| U2 | guard | The line-break reader gets lists of `(code point, line)`. Control: a clean list gives `break_before_nonstarter: 0` and `leading_vowel_stranded: 0`. Then a list with a mark at a line start gives 1. A list with a leading vowel (U+0E40 to U+0E44) at a line end gives 1. A space at a line end gives 0. | A reader that always returns 0. |
| U3 | guard | The contrast function gives 21 for black on white, 1 for equal colors, and a known pair within 0.01 of the WCAG value. It is symmetric. | A constant function. |
| U4 | guard | `checkVisionRecord` accepts a synthetic good record. It rejects: a missing key, an extra key, `pass` with a false key, `fail` with all keys true, the same judge and builder family, the family `minimax`, an input that does not exist, a Thai character anywhere, an empty evidence text, an evidence with no image id, a round above 3, and a round that repeats the images of the round before it. | A checker that reads `verdict` only. |
| U5 | guard | `checkFreshness` accepts fresh images. It rejects: an image older than a source file, a changed hash, a dirty tree flag, and a head that differs from the audited head in the freshness paths. | A checker that skips the time compare. |
| U6 | guard | The case table has one id for each (set, story, state) from the data. Its set sizes follow section 8. No id repeats. | A table with a hand-typed count. |
| U7 | guard | The manifest reader parses a PNG header (width, height) and rejects a file that is not PNG or is empty. The scan of the new files finds no Thai character. | A manifest that accepts any file. |

### B. Harness and read flow (`tests/host/thai-read.browser.test.ts`)

Rows RF1 to RF9 run for every story of the index, on device `P` and on device `L`, on the `3D` path. RF10 adds the
`no-webgl2` path. Screenshots follow section 8 (device `L` shoots two stories only, default D13).

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| HX1 | guard? | The server starts. The page reaches `__apk3dReady` on device `P` and device `L`. No `pageerror` and no console error occur. The selector lists the stories of the index (demo mode) and of the fixture index (fixtures mode). | A harness that tests nothing. |
| HX2 | guard | The route aborts every host other than localhost. The aborted list is empty. | A page that fetches a font or a script from outside. |
| HX3 | guard? | The font probe is live (CDP `CSS.getPlatformFontsForNode`). A Latin node and a shown Thai node return at least one font with glyph count above 0. Control: a probe node with a Thai sample and `font-family: Fredoka` only reports a font that is not Mitr. | A probe that returns an empty list and passes every font row. |
| RF1 | guard? | Real clicks on both devices, for the first story: level chip, story card, game card, `[data-read]`. The reader shows the title and the level pill of the pack. `.para` count equals the pack. Each picture has `naturalWidth` above 0 after it scrolls into view (pictures after the first are lazy). No `.unreviewed` node exists. Every other story uses `__apk3d.go({ name: 'read', story })` on the same page. | A reader that opens with missing paragraphs or pictures. |
| RF2 | guard | With nothing tapped, each `.th` has computed `display: none`. The Thai button count equals the translated paragraph count. Control (fixtures mode, `the-new-student`): a paragraph with no translation has no `.th` and no Thai button. | A CSS rule that overrides `hidden`. |
| RF3 | guard | A tap on `[data-th=i]` shows the box and its `textContent` equals the pack translation exactly (`===`). A second tap hides it. | A reader that trims, reflows, or re-encodes the text. |
| RF4 | guard | For `W_long`, `W_marks`, and the first `.vocab`: a tap opens `.gloss.on`. `.thm` equals the pack translation. `.def` equals the definition. The gloss rect lies inside the viewport. `elementFromPoint` at its center is inside `.gloss`. Close hides it. | A gloss with changed text, or hidden behind the page. |
| RF5 | guard | With every `.th` shown: no horizontal overflow on `.reader`, `.page`, and the document. Every Thai box has left at 0 or more and right at the viewport width or less. | A nowrap or fixed-width rule. |
| RF6 | guard? | With every `.th` shown and `W_long` open: the CDP font list of each `.th` and of `.thm` holds only custom font `Mitr`. The labeled integer `fallback_glyphs: 0`. HX3 must have passed in the same run. | A fallback font for any Thai glyph. |
| RF7 | guard? | The line-break reader runs on every shown `.th` (per code point rects). `break_before_nonstarter: 0` and `leading_vowel_stranded: 0`. Control: at least one box has 2 lines or more. | A rule that breaks a word or splits a vowel from its consonant. |
| RF8 | guard | Each Thai-bearing element has computed `line-height` `normal` or a number of 1.35 times the font size or more. | `line-height: 1`. |
| RF9 | guard | No Thai-bearing element and no ancestor up to `.reader` clips: with `overflow` `hidden` or `clip`, `scrollHeight` is at most `clientHeight` plus 1. The same for the open gloss. | A fixed height with `overflow: hidden`. |
| RF10 | guard | Device equivalence: for two stories (the longest and the shortest Thai paragraph) the reader markup on the `no-webgl2` device equals the markup on the `3D` device, after the `src` of pictures is removed. Both show the same Thai text. | A reader that depends on the stage. |

### C. Warning rows (`tests/host/thai-warning.browser.test.ts`)

A node is visible when its computed `display` is not `none`, `visibility` is not `hidden`, `opacity` is 0.9 or more, and its
rect has width and height above 0.

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| WR1 | guard | Control pair. Demo mode: no visible `.unreviewed` in the selector, for the story of each level. No visible `.unreviewed` in the reader of each story. Fixtures mode: the count of visible selector warnings in a level equals the count of rows with `reviewed: false` in that level (today one in A0 and two in A1; the test reads the index). The reader of each of those packs shows one visible warning. | A warning on every card, or on none. |
| WR2 | fail | Reader warning style, on device `P`, pack `pip-the-curious-puppy-feels`. Visible. Font size 14 px or more. Contrast of text color against the real background is 4.5 or more (U3; the background is sampled from a screenshot of the element with its text made transparent). Distinct: at least 2 of color, background alpha, border width, font weight, and padding differ from an unstyled `div` probe in the same parent. Control: `.hint` differs in at least 2. | The missing rule. A color equal to the background. |
| WR3a | fail | Selector warning size, device `P`, fixtures mode, level A0. Computed font size is 11 px or more (the `.pill` of the same card is 11 px). | `small` at 10.8 px. |
| WR3b | fail | Selector warning is distinct from the card text in the same sense as WR2. Contrast 4.5 or more. Its rect lies inside its card. | The missing rule. |
| WR4 | guard | The four rows of the spec table in a real browser, each in its own `it`, on one story. The route rewrites the index row and the pack independently. (false, approved): selector warns, reader does not. (true, not approved): selector does not, reader does. (false, not approved): both. (true, approved): neither. | A selector that reads the pack, or a reader that reads the row. |
| WR5 | guard | The forced rewrite changes metadata only. For each story, the served `story.json` has the same `projectionHash` as the file on disk, and the Thai strings are equal one by one. The forced pack reads unreviewed with `toStoryIndexEntry`. | A rewrite that touches a Thai string. |
| WR6 | guard | At `scrollTop` 0 the reader warning is inside the viewport and `elementFromPoint` at its center is inside it, on `P` and `L`. It comes before the first `.para` in document order and in page position. | A warning under the sticky header. |
| WR7 | guard | The text of an unreviewed card, after the exact catalog text is removed, holds no `approved` and none of the marks U+2713, U+2714, U+2705. Same for the reader page. Control: a reviewed demo card has no mark either. | An approved look on an unreviewed row. |

### D. Look-back rows (`tests/host/thai-lookback-3d.browser.test.ts`, `thai-lookback-2d.browser.test.ts`)

Story `mias-balloon-animals`, game `monster-encounters`. Saved seed as in `selector-2d.browser.test.ts` (`seedScript`).
The rows run on `P` and on `L`. The 3D file runs the `3D` path. The 2D file runs `?renderer=phaser`. LB6 lives in the 2D
file. The flow uses real input. Steps: selector clicks; `[data-next]`; `[data-start]`; a wrong answer, repeated until the
feedback card offers "Look in the story" (a bounded loop that the row asserts); a tap on that action (3D: DOM tap; 2D:
canvas tap with `tapCard`). The 3D file also opens the story once from the HUD book button.

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| LB1 | guard? | After start, `__apk3d.renderer()` is `three` (3D file) or `phaser` (2D file). Look-back opens `.reader.on.over-game`. The title is the story title. `elementFromPoint` at the viewport center and at the back button is inside `.reader`. `[data-back]` removes `on` and `over-game`. The renderer is the same. The route is still `play`. No new diagnostic of level `error`. | A reader under the game, or a game that stops after a look-back. |
| LB2 | guard? | The same page with `reviewed: false` forced (as WR4 does). The warning is visible after `scrollTop` is set to 0 (WR6 rules). The page records `advisory.warning_above_fold` (true or false) when the reader opens at a paragraph. It asserts nothing about it (D9). | A look-back with no warning. |
| LB3 | guard? | In look-back: the Thai button shows the exact pack text (RF3). `W_long` opens a gloss (RF4). The gloss is above the reader (`elementFromPoint`). RF6, RF7, RF8, and RF9 hold in this state. | A gloss under the reader. |
| LB4 | guard? | When the reader opens at paragraph `n`, `.para[data-p=n]` top is at or below the bottom of the sticky `.top` and inside the viewport after the animations stop. | `scrollTop -= 60` too small for the header. |
| LB5 | guard | The page under the reader keeps its renderer and canvas. After back, `.game-layer.on` holds a canvas. | A destroyed game. |
| LB6 | guard | `no-webgl2` device, read mode: `__apk3d.renderer()` is null. The reader shows, Thai toggles, RF6 and RF7 hold. | A reader that needs the stage. |

Red marks LB1 to LB4 `guard?` because no Red has run them. A failing guard? row is a finding (D8).

### E. Capture rows (in each browser file, after its rows)

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| CP1 | guard | Every case id of the file (U6) has a PNG in `out/thai-p4/<round>/`. Each file is valid PNG. Its size equals the viewport times the scale (crops: the element box times the scale, within 1 px). Its mtime is later than the start of the run. No two files share a SHA-256. | A capture of the same frame twice, or a stale file. |
| CP2 | guard | The file writes `manifest-<part>.json` with, per image: `id`, `set`, `file`, `sha256`, `width`, `height`, `device`, `renderer`, `story`, `lang_view` (`en` or `th`), `warning` (`none` or `shown`), `forced`, `fonts` (CDP result). The top has `round`, `head_sha` (`git rev-parse HEAD`), `dirty` (true when `git status --porcelain` lists a freshness path), and `images: <n>`. `images` equals the case count. | A manifest that omits an image. |
| CP3 | guard | The tree hash of `demo/public/stories` and `tests/fixtures/stories` is the same before and after the file. | A test that writes a pack. |

## 8. The vision gate P4V

The gate judges what a DOM row cannot see. Examples: a missing glyph, a colliding mark, a wrong face, a warning that reads
as plain text. It runs after Green and after the four browser files pass. It follows the Riven G2 to G4 pattern.

### Capture

The browser files capture the images while the rows run. An asserted state and a judged state are then the same page.
Run each BR command with `THAI_P4_ROUND=r<k>`. Files go to `out/thai-p4/r<k>/<id>.png`. Names:
`<set>-<story>-<device>-<state>.png` in lower case, for example `ph-<story>-p-th.png`. `<story>` is a story id from the index.
The images are not committed (Git ignores `out/`). The manifests are committed (section 8, "Record").

| Set | Part | Images (from the data) | Count |
| --- | --- | --- | --- |
| PH phone reader | read | for each story, device `P`: page with `P_long` shown; crop of `P_long`; crop of `P_marks` | 3 x stories |
| PG phone gloss | read | for each story, device `P`: gloss of `W_long`; gloss of `W_marks` | 2 x stories |
| WD wide reader | read | device `L`: the story with the longest and the story with the shortest Thai paragraph; for each: page with Thai shown; gloss of `W_long` | 4 |
| OG over game | lookback-3d, lookback-2d | shipped `mias-balloon-animals`: `3D` and `2D`, devices `P` and `L`, Thai shown | 4 |
| WN warning shown | warning, lookback-3d, lookback-2d | fixtures selector A0 on `P` and `L`; `pip-the-curious-puppy-feels` reader on `P`; forced `aunt-anna-and-the-band` reader on `P` and `L`; forced look-back `3D` and `2D` on `P` | 7 |

Total: 35 images when the index lists 4 stories. The count follows the data. The reader covers the game, so an OG image
does not show the renderer. The manifest field `renderer` and rows LB1 and LB5 prove it. Crops use the element box. Pages
are viewport shots, not full-page shots. Each capture waits for `settle(page)`: two animation frames, `document.fonts.ready`,
no running animation (`document.getAnimations()` is empty), and decoded pictures.

### Keys

22 keys. A key is true only when it holds for every image of its set. The evidence of a false key names the first failing
image id.

| Keys | Meaning (visual only) |
| --- | --- |
| `<S>.glyphs_complete` for S in PH, PG, WD, OG | Every Thai character shows as a real glyph. No empty box, no `?`, no dotted circle. |
| `<S>.one_face` | One Thai face in the set. No word in a visibly other face (looped against loopless forms, or a changed weight inside one word). |
| `<S>.marks_clear` | No glyph is cut at an edge. No vowel or tone mark touches the line above, the line below, or a neighbor glyph. Each mark sits on its base letter. |
| `<S>.lines_ok` | No line starts with a stacked mark or a following vowel. No leading vowel sits alone at a line end. Text stays inside its box and the page. |
| `WN.legible` | The warning text reads at normal size and contrast in every WN image. |
| `WN.distinct` | The warning reads as a notice, apart from the hint and the body text. |
| `WN.not_blocking` | It covers no paragraph, picture, button, or card, and breaks no layout. |
| `WN.not_approved_look` | Nothing near it suggests approval: no check mark, no seal, no green label. |
| `NW.none_shown` | No warning shows in the PH, WD, and OG images of shipped stories. |
| `EN.english_ok` | English text, buttons, and pictures keep their look in all 35 images. Thai does not push the English UI out of place. |

### Thai defects (what the judge reports, in these terms only)

- D-tofu: an empty box, a `?`, or a dotted circle in place of a character.
- D-face: part of a Thai text in another face than its neighbors.
- D-clip: a glyph or mark cut by an edge or hidden by another element.
- D-collide: a stacked mark that touches the line above or below, or a mark off its base letter.
- D-break: a line that starts with a mark or a following vowel; a leading vowel alone at a line end.
- D-fit: Thai text that leaves its box, or the page.
- The judge never judges meaning, spelling, word choice, or tone. A text that looks unusual is not a defect.
  Spelling and meaning belong to Daniel's Thai gate (`docs/thai-review-record.md`).

### Judge rules

| Id | Rule |
| --- | --- |
| V1 | The judge route can read PNG files. Default: `claude-agent/sonnet#xhigh` (the Riven G2 to G4 route). The judge family differs from the builder family (the family of the Green route) and is not `minimax`. The orchestrator confirms this before round 1. |
| V2 | The judge reads every image of the manifests with the Read tool. For a crop at 2x, the judge also reads a 4x nearest-neighbor enlargement of a mark-heavy region. |
| V3 | The record and the log hold no Thai character. Evidence names an image id, a box, a line number, and a character index. It never copies Thai text. |
| V4 | Rounds: at most 3. Round `k` runs on a new capture. A round with the same head and the same image hashes as the round before is invalid. |
| V5 | A fail returns to Green. Green changes `src/host/host.css` only (P4H3) and never a Thai string. After round 3 with a false key, the phase ends `partial`. The orchestrator records each false key and its last evidence in tech debt and tells the PM. |
| V6 | `advisory` entries (for example `warning_above_fold`, `lang_attribute_missing`) do not change the verdict. They go to the review and the debt list. |

### Record

One JSON file and one log for each round, in the run folder: `p4v-round<k>-<sha7>.json` and `.log`. The manifests of the round
go beside them as `p4v-round<k>-manifest-<part>.json` (a copy of `out/thai-p4/r<k>/manifest-<part>.json`).

```json
{ "gate": "P4V", "round": 1, "judge_route": "<route>", "judge_family": "<family>", "builder_family": "<family>",
  "audited_head": "<sha8>", "built_by_commit": "<sha8>",
  "capture_manifests": ["<path>"], "capture_manifest_sha256": { "<path>": "<hex>" },
  "images_read": 35, "inputs": ["<path>"], "verdict": "pass|fail",
  "checks": { "PH.glyphs_complete": true },
  "evidence": { "PH.glyphs_complete": "<text with image ids>" },
  "advisory": { "<id>": "<text>" }, "notes": "<text>" }
```

The log holds the labeled integers `keys_true: <n>`, `keys_total: <n>`, and `images_read: <n>` (A3).

### Deterministic record check

`checkVisionRecord` and `checkFreshness` (U4, U5) decide the following. PC7 runs them on the real records.

- The key set equals the 22 names above. No key is missing or extra. Each value is a boolean.
- `verdict` is `pass` if and only if every key is true. Every key has a non-empty evidence text that names an image id of
  the manifests.
- `images_read` equals the image count of the manifests. Every `inputs` path exists.
- Each image: the file exists, its SHA-256 equals the manifest value, its mtime is not older than the newest freshness
  source, and the manifest `dirty` is false.
- Freshness sources: `src/host`, `src/apk3d/hud`, `src/apk3d/contracts`, `demo/public/stories`, `demo/index.html`,
  `tests/fixtures/stories`, `vite.demo.config.ts`. `head_sha` equals `audited_head`, or
  `git diff --quiet <head_sha> <audited_head> -- <sources>` holds.
- `judge_family` is not the `builder_family` and is not `minimax`.
- No Thai character occurs in the record or the log.

## 9. Mutations for the Green gate

The adversarial role applies each mutation, runs the named row with `-t "<id>"`, records the failing row, and reverts.
CSS mutations edit `src/host/host.css` in a scratch copy of the tree or revert at once. Numbers continue the Phase 3 list.

| Id | Mutation | Row that must fail |
| --- | --- | --- |
| MU49 | Remove the reader `.unreviewed` rule. | WR2 |
| MU50 | Reader warning gets `display: none`. | WR2 (visible), WR6 |
| MU51 | Reader warning text color equals its background. | WR2 (contrast) |
| MU52 | Reader warning gets `font-size: 8px`. | WR2 (size) |
| MU53 | Selector warning gets `font-size: 8px`. | WR3a |
| MU54 | Selector warning gets `display: none`. | WR1 |
| MU55 | `.para .th { display: block }`. | RF2 |
| MU56 | `.para .th { overflow: hidden; height: 1.2em }`. | RF9 |
| MU57 | `.para .th { line-height: 1 }`. | RF8 |
| MU58 | `.para .th { font-family: sans-serif }`. | RF6 |
| MU59 | `.para .th { white-space: nowrap }`. | RF5 |
| MU60 | `.para .th { word-break: break-all }`. | RF7 (the adversarial role records whether Chromium breaks the cluster; if no row fails, the vision key `lines_ok` is the only guard) |
| MU61 | `.gloss .thm { overflow: hidden; height: 1em }`. | RF9 |
| MU62 | `.reader.over-game { z-index: 0 }`. | LB1 |
| MU63 | `.gloss { z-index: 1 }`. | LB3 (only look-back covers it) |
| MU64 | Helper: the line-break reader returns 0 always. | U2 |
| MU65 | Helper: the contrast function returns 21 always. | U3 |
| MU66 | Helper: the capture writer reuses an older PNG. | CP1 |
| MU67 | Helper: the route rewrite changes one Thai string. | WR5 |
| MU68 | Helper: the record checker ignores a family clash. | U4 |
| MU69 | Helper: the record checker accepts `pass` with a false key. | U4 |
| MU70 | Helper: the freshness checker skips the mtime compare. | U5 |
| MU71 | Helper: WR4 rewrites the index row in the case that needs the pack. | WR4 |

The adversarial role also records these probes. It asserts nothing: viewport 320 x 568; phone landscape 844 x 390;
`prefers-reduced-motion: reduce`; font files aborted (the fallback face and its glyph count); a 366-character Thai
paragraph at 320 px; text zoom at 200 percent; `forced-colors: active`.

## 10. Architecture guardrails and changed-contract risks

- No new import from `src/host` to `scripts/`. The helper imports `tests/apk3d/thai-hash.ts` for `projectionHash`
  and `thaiHash`.
- `src/host/reader.ts` and `selector.ts` keep the class `unreviewed` and the markup of Phase 3. Rows UW1 to UW13 still
  hold (P4H7).
- `tests/old-browser/index-math.test.ts:297` pins a `reader.ts` call site by line. An edit of `reader.ts` moves it. The
  Green role then repairs the pin in a separate commit, as `8dd45e73` did.
- A CSS rule for `.story-card` changes the strip of all selector cards (`src/host/host.css:114-147`, `:665`). A rule
  scoped to `.unreviewed` is the default.
- No contract, schema, or pack changes. The monorepo copy is not touched (H3 of Phase 3).
- The reader applies no `lang="th"` today. The browser rows record it as an advisory. They do not require it (D11).

## 11. Defaults and open points

The orchestrator can reverse any default. No default blocks a row.

| Id | Point | Default |
| --- | --- | --- |
| D8 | A guard row fails at Red (a real defect). | Red records the failing assertion. A fix in `host.css` goes to Green. A defect in Thai text, a font file, or a script stops Green and goes to the PM. |
| D9 | The look-back reader opens at a paragraph and scrolls the warning above the fold. | Record `advisory.warning_above_fold`. Change nothing in Phase 4. Review C decides if a later task is needed. |
| D10 | Thai text on game canvases (Phaser and 3D cards). | Out of scope. It belongs to the open decision 2 of spec.md (game strings). |
| D11 | Missing `lang="th"` on Thai elements. | Advisory. Open a Low tech-debt entry unless the PM asks for a fix now. |
| D12 | Screenshots in Git. | Not committed. The manifests and the records are committed. The orchestrator deletes `out/thai-p4/` after the PM accepts (AGENTS.md cleanup rule). |
| D13 | Landscape screenshots. | DOM rows run on `P` and `L` for every story. Device `L` shoots the longest and the shortest story only (WD). Device `P` shoots every story. |
| D14 | Font swap flash on the first Thai tap (`font-display: swap`, hidden text loads no font). | Recorded risk. No row gates it. The adversarial probe with font files aborted shows the fallback face. |
| D15 | The `ux-browser-review` role gate needs `PROJECT_DEV_URL` (TD-43). | Phase 4 has a real URL. The orchestrator starts `node_modules/.bin/vite --config vite.demo.config.ts --strictPort` (port 5190 by config) before that role, sets `PROJECT_DEV_URL=http://127.0.0.1:5190/?qc=1`, and stops the server after. |
| D16 | The measure-guard hook needs a task marked `[~]` before a role changes files outside `measure/`. | The orchestrator marks the Phase 4 task `[~]` and captures `phase_base_sha` before Red starts. |
| D17 | Look-back runs one story (`mias-balloon-animals`) in each renderer, plus the forced-unreviewed variant. Each game mount is costly. | The other three stories are covered by RF1 to RF10 (same reader code, same markup). Accepted risk: a defect that appears only in the look-back of another story. |

## 12. Fixtures, mocks, and live-behavior proof

- Real data: the four demo packs, the fixture packs and index, the Mitr font files, `src/host/host.css`, read from disk
  and served by the real Vite demo config.
- Synthetic data: the in-flight JSON rewrite of WR4, WR5, and LB2 (metadata only). Synthetic line lists and records in
  the unit file. Placeholders and escape text only (P4H4).
- Mocks: none for the host, the reader, the selector, or a game. The route only aborts non-local hosts and rewrites two JSON
  responses. No DOM stub is used in Phase 4.
- Live behavior: real Chromium, real input, real fonts, both renderers. WebGL2 comes from SwiftShader in headless mode.
- Artifact tests: U6, U7, CP2, CP3, and the record checks. They prove a property of a file. They do not prove that the
  page renders well.
- Live tests: HX, RF, WR, LB, CP1. The vision gate is a live visual proof of the captured pages. It judges nothing else.

## 13. Intentionally red suites

- At Red, the BR-WARN command exits 1 on purpose: WR2, WR3a, and WR3b fail. Other files exit 0 unless D8 applies.
- The full suite is not a gate at Red or at Green. It runs once at the closeout (PC1).
- Known failure that is not part of this track: `tests/preset-colour.test.ts`. The closeout accepts it only when it is the
  single failed file and the failed-test count equals the baseline of Red.
- Other sessions can leave other tests red. The closeout compares failed file names, not only counts.
- The browser files are outside the full suite. PC2 closes that gap.

## 14. Phase closeout gate

| Id | Check | Pass rule |
| --- | --- | --- |
| PC1 | FULL through the heavy runner. | The only failed file is `tests/preset-colour.test.ts`. `Tests <n> failed` equals the Red baseline. The plan quotes the labeled counts. |
| PC2 | BR-READ, BR-WARN, BR-LB3, BR-LB2, one run each. | Each exits 0. The plan quotes `Test Files <n> passed` and `Tests <n> passed` of each, and each wall time. |
| PC3 | TSC. Make key files with `grep 'error TS' <file> \| sed -E 's/\([0-9]+,[0-9]+\)//' \| sort`. Run `comm -13 <baseline key> <after key>`. | The `comm` output is empty. `error TS` lines are 53 or fewer. No line names a Thai path or a new test file. |
| PC4 | The CO3 command of `test-strategy.md` section 12, run with base `5217c621` and with `phase_base_sha`. | `thai_pack_diffs: 0` and `thai_strings_compared` above 0 in both runs. |
| PC5 | The CO4 command of `test-strategy.md` section 12, with the Phase 4 `phase_base_sha`. Then, with `LC_ALL=C.UTF-8`, `grep -rnP '[\x{0E00}-\x{0E7F}]'` on `tests/host/thai-*`, `test-strategy-phase4.md`, and every `p4v-*` and `strategy-p4-*` file. | CO4 prints nothing. The `grep` prints nothing. |
| PC6 | The CO5 form of the path allowlist. The commit list comes from `git log --format=%H --grep='track_id: game_thai_localization_20260928' <phase_base_sha>..HEAD`, because other sessions commit to the same branch. Allowed: `src/host/host.css`; `tests/host/thai-*`; `src/host/reader.ts`, `src/host/selector.ts`, and `tests/old-browser/index-math.test.ts` only with a recorded defect row; `measure/tracks.md`, `measure/status.md`, `measure/tech-debt.md`, `measure/generated/*`; the track folder; the run folder. Also `git diff <phase_base_sha>..HEAD -- demo/public/stories tests/fixtures/stories src/host/strings.en.ts`. | The allowlist output is empty. The second diff is empty. |
| PC7 | The record check on the real records: `node --import tsx -e "import('./tests/host/thai-shots.ts').then(async (m) => { const r = await m.checkRealRecords({ runDir: 'measure/runs/game_thai_localization_20260928', outDir: 'out/thai-p4' }); console.log(r.lines.join('\n')); process.exit(r.ok ? 0 : 1); })"` (the name `checkRealRecords` is a seam; Red may rename it). | Exit 0. Labeled lines: `p4v_latest_round: <k>`, `p4v_keys_total: 22`, `p4v_keys_true: 22`, `p4v_stale_images: 0`, `p4v_hash_mismatch: 0`, `p4v_thai_chars: 0`. Or the 3-round fail path of V5 with each false key listed. |
| PC8 | `git diff <phase_base_sha>..HEAD -- tests/host/unreviewed-warning.test.ts tests/host/demo-stories.test.ts tests/host/dom-stub.ts tests/apk3d/thai-hash.ts` and NEIGHBORS. | The diff is empty. NEIGHBORS exits 0 with its labeled counts. |
| PC9 | `./measure/doctor.sh --structural-only` and `node measure/tools/generate.mjs --check`. | Both exit 0. The orchestrator runs the generator and commits `measure/generated/*` (A10). |
| PC10 | Mutation record. | Each MU row of section 9 has a recorded failing row, or a recorded reason (MU60). |
| PC11 | Registry text (A6). `grep -nE 'verified\|resolved\|fully\|all (checks \|tests )?pass' measure/tracks.md measure/generated/status.md`. | No hit says that Thai rendering is verified without naming the `p4v` record. TD-12 does not say that the Thai work is done while TD-84 to TD-86 stay open. |
| PC12 | Cleanup report. `git worktree list` and `git branch -a`. | The plan names each item other than `master` with its plan. `out/thai-p4/` stays until the PM accepts. |

## 15. Review applicability

| Gate | Phase 4 | Reason |
| --- | --- | --- |
| Review A (spec and tests) | Yes | Check rows U1 to CP3 against the spec table "Unreviewed warning" and the mutation list. Check that no row weakens after a Red failure (D8). |
| Review B (security) | No | No parser, no network, no secret, no shell, no login, no contract change. The route rewrite runs in a test browser only. P4H6 and P4H2 cover the rest. |
| Review C (UX and API) | UX: yes. API: no | UX: the warning look and size in both views, the look-back reading flow, the Thai layout, advisory items D9 and D11. No API change. |
| Adversarial testing | Yes | Mutations MU49 to MU71 and the probes of section 9. |
| Browser review | Yes | This phase is the browser phase. DOM rows run in Chromium. The `ux-browser-review` role uses the dev URL of D15. The vision gate stays the Thai-rendering judge. |

## 16. Anti-pattern coverage

`measure/anti-patterns.md` does not exist in this repository. This strategy uses the canonical catalog in
`~/.agents/skills/measure-orchestrator/references/anti-pattern-catalog.md`. A1 and A8 are retired.

| Id | Defense in Phase 4 | Falsifier |
| --- | --- | --- |
| A2 consent-blind publish gate | The shipped state needs a documented approval and the reviewed rows (WR1 control pair). Forced states never write a file (P4H2, WR5). The judge never approves Thai text (P4H9). | A pack that reads approved because a test forced it. |
| A3 digit-only count | Gates read labeled integers: `Test Files <n> failed`, `fallback_glyphs: <n>`, `break_before_nonstarter: <n>`, `keys_true: <n>`, `p4v_*: <n>`, `images: <n>`. | A date or a stray digit satisfies a gate. |
| A4 vacuous pass | Every list row asserts a non-empty list first. HX3 has a font control. RF2 and RF7 have controls. WR1 pairs the shipped and fixture states. WR2 has a `.hint` control. CP1 rejects duplicate hashes. V4 rejects a repeated round. U2 to U5 have a clean control and a failing case. | A row that passes on an empty list, on a probe that returns nothing, or on identical images. |
| A5 false claim | The plan quotes the command, the exit code, and the labeled counts of each gate. It never says "all tests pass" while the known failure exists. It never says "verified" without the record name. | The plan claim and the output disagree. |
| A6 registry overstatement | PC11. A claim about Thai rendering names its `p4v` record. TD-12 stays open. | A note that says Thai is done. |
| A7 over-broad filter | RF7 and U2 use code point sets, not words. WR7 removes only the exact catalog text. PC4 compares whole strings. | A filter drops a real hit. |
| A9 archived track paths | No test, helper, or unit file names a `measure/` path. The closeout command passes the paths as arguments. | `grep -rn "measure/" tests/host/thai-*` prints a path. |
| A10 generated-facts drift | PC9. The orchestrator runs the generator at the closeout. | The generated facts disagree with the plan. |
| A11 doc-to-code drift | The strategy cites lines such as `reader.ts:104`, `selector.ts:176`, `main.ts:104`, `index-math.test.ts:297`. Green and the closeout refresh them if the lines move. | A cited line that holds other code. |

## 17. Phase base

The orchestrator captures the immutable `phase_base_sha` at one point: after the commit that adds this strategy and its
run files, and before Red writes the first test line. The strategy, its JSON, and its log land in one commit. The value is the
output of `git log -1 --format=%H -- measure/runs/game_thai_localization_20260928/strategy-p4-b07e779.log`. That commit
contains this file. This file names no phase base SHA, because a SHA from before the strategy commit is not the phase
base. Other sessions commit to the same branch, so `git rev-parse HEAD` can name a foreign commit. The orchestrator also
marks the Phase 4 task `[~]` in plan.md before that point (D16). The phase base stays fixed for PC4 to PC8.
