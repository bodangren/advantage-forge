# Specification: Subject theme art

Portfolio outcome: `subject-themes-art`.

This light card has no specification review. The hand-off of the PM of 2026-12-15 and the six tasks
in the plan are the whole scope. No review role and no gate run.

## Goal

Math Advantage and Zhongwen Advantage each get one theme inside the Chibi Quest skin. Math Advantage
is "Tally Town". Zhongwen Advantage is "Shophouse Lane". Workbooks and the monorepo wait for the
art. This card makes the art and delivers it as two folders, one for each theme.

Source: PM hand-off of 2026-12-15 (Daniel, chat, 13:00: "I want you to synthesize them and
implement"). Daniel approved this art until it is live, picture generation included, inside the
paid plans. The PM order "Stay parked" of 2026-12-10 is lifted for this card only. Every other
Forge card stays parked.

The build sources are `~/Desktop/handoff/subject-themes/theme-math.md` and
`~/Desktop/handoff/subject-themes/theme-zhongwen.md`. They stay read-only.

## Scope

1. Make five results: character sheets, wave 1 backdrops, items, covers, and wave 2 backdrops.
2. Deliver to `~/Desktop/handoff/subject-themes/art/<math|zhongwen>/`. Each folder holds the
   subfolders `characters/`, `backdrops/`, `items/` and `covers/`, and one `manifest.tsv`.
3. Make each picture with the Muse path of `scripts/primary-covers-muse.mjs`: model
   `meta/muse-image` through OpenRouter, a requests JSON file, a `costs.tsv`, and a `--cap`.
4. Keep each request JSON file and its prompts under `docs/subject-themes/`, one
   `requests-<result>.json` for each result.
5. Keep the work files under `out/subject-themes/<result>/`. They are not delivered and not
   committed.

## Rules

- All people are Thai. A prompt describes hair and clothes only. It uses no ethnic word and no skin
  word.
- No picture holds readable text, a digit, a Chinese character, a flag, or an emblem. Signs, price
  boards, notices, books, rulers, clocks, and the name seal stay blank or show plain marks only. A
  ruler shows ticks without numbers. A clock shows ticks without numerals. The name seal face is
  plain and holds no character.
- No temple and no shrine backdrop. Lanterns appear only on `festival-street`, as street light.
- An image model never draws a quantity, a digit, or a diagram. Code draws the count of lit tail
  bands and every diagram later. The tail of Tik shows ten equal bands, unlit.
- Palette. Math: orange 400 `#fb923c`, navy `#1e3a8a`, cream `#fff7ed`. Zhongwen: fuchsia 400
  `#e879f9`, plum `#86198f`, shutter teal `#115e59`, cream `#fffbeb`. Each prompt states its
  palette.
- Cost caps: result 1 USD 2, result 2 USD 4, result 3 USD 3, result 4 USD 1, result 5 USD 5. A
  picture gets at most 3 tries. At a cap, the session stops and reports to the orchestrator.
- No `openchamber_image` tool and no other paid route.
- The shared abacus is one item. It exists in both theme folders with the same SHA-256.

## Exclusions

- No Thai text and no Chinese text in any picture. The card has no Thai review.
- No change to an existing asset source, script, or test.
- No push and no history rewrite.
- No lit-band count pictures for Tik. The app draws the counts 1 to 10 with code.

## Acceptance

- Results 1 to 4 exist in the delivery folders by 2027-01-08. Result 5 follows results 1 to 4.
- Each theme folder holds a `manifest.tsv` with the columns: file, bytes, pixels, sha256, result,
  prompt_id. Every SHA-256 equals the file on disk.
- Each theme folder holds a `check-table.md` that lists each file against each rule.
- Each result has a look review by a family other than Muse and other than Claude, and the review
  passes.
- The record of each result names the files, the pixel sizes, the byte sizes, the SHA-256 values,
  the cost in USD, and the look result.
