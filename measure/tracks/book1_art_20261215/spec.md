# Specification: Book 1 art

This light card has no specification review. The PM hand-off of 2026-12-15 20:15 and the twelve
tasks in the plan are the whole scope. No review role and no gate run.

## Goal

The Math P3, Math P4, Science P3, Science P4 and Zhongwen Book 1 workbooks become picture-led
student workbooks. Forge makes the pictures. Daniel approved up to USD 40 for all five books.

Source: PM hand-off 2026-12-15 20:15. Daniel's word (2026-12-15): the Math, Science and Zhongwen
Book 1 workbooks become picture-led student workbooks; Forge makes the pictures, up to USD 40 for
all five books.

The build sources are
`~/Desktop/advantage-pr/measure/tracks/book1_redesign_20261215/design-book1.md` and
`~/Desktop/handoff/book1-redesign/pack-fable/design.md`. They stay read-only.

## Scope

1. Build the Science picture generator and pick the best photographic image model.
2. Make the Lesson 1 art of each book: Math P3, Science P3, Zhongwen Book 1, Math P4, Science P4.
3. Make the art of Lessons 2 to 14 of each book from the Workbooks art-request lists.
4. Deliver to `~/Desktop/handoff/book1-redesign/art/<book>/` with one `manifest.tsv` per book and
   the spend report. The book folder names are `math-p3`, `math-p4`, `science-p3`, `science-p4`
   and `zhongwen-b1`.

## Style

- Math and Zhongwen: picture book, soft pencil outlines, flat gouache, warm light. The Tally Town
  and Shophouse Lane art of card `subject_theme_art_20261215` stays in force. Use its character
  sheets and covers as references.
- Science: photorealistic photographs in daylight, Thai settings.
- People are Thai, with diverse skin tones (warm tan, light brown, brown) and real primary ages.
  No white Western teachers.
- Every prompt carries no count, no text and no hanzi.
- Every prompt ends with: "No readable text, no numbers, no Chinese characters, no flags."
- Diagrams, charts, quantities, labels and hanzi are vector parts of the Workbooks build. They
  never appear in a picture.
- A prompt with a person carries a skin clause (warm tan, light brown or brown) and names hair and
  clothes. Vary the tones between people in one picture.

## Input

Workbooks writes the art lists to `~/Desktop/handoff/book1-redesign/art-requests/<book>-L<nn>.tsv`.
The folder does not exist yet. Lesson 1 of each book comes first and starts from the Lesson 1
prompts of `pack-fable/design.md` section 4. The book order is Math P3, Science P3, Zhongwen,
Math P4, Science P4.

## Output

- Delivery folder: `~/Desktop/handoff/book1-redesign/art/<book>/`. Each book folder holds one
  `manifest.tsv` with the columns: file, bytes, pixels, sha256, prompt_id.
- Print size: 300 dpi at the size given in the list. Pixels = mm / 25.4 x 300. When a model gives
  fewer pixels, upscale with sharp lanczos3 and state the native size in the Result lines.
- Requests and prompts are committed under `docs/book1-art/requests-<book>-L<nn>.json`.
- Helper scripts live under `scripts/book1-art-*.mjs`.
- Work folder: `out/book1-art/<book>/`. It is not delivered and not committed.
- The spend ledger of the card is the sum of the `costs.tsv` files under
  `out/book1-art/<book>/`.

## Rules

- The Muse path `scripts/primary-covers-muse.mjs` (model `meta/muse-image` through OpenRouter, a
  requests JSON, a `costs.tsv`, a `--cap`, retries named `-tryN`) is the default for Math and
  Zhongwen.
- For Science, Task 1 compares models of the OpenRouter image list and picks the best photographic
  one. A build step writes `scripts/book1-art-gen.mjs`. It takes the model id as a parameter and
  logs each paid call in `costs.tsv`.
- Route rule (PM 2026-12-15 21:40): a step that writes plans or runs scripts takes the route that
  `ra-quota pick <role>` gives (`deepseek/deepseek-flash#high` is allowed). A step that must look
  at a picture never runs on DeepSeek. It waits for a vision route from `ra-quota pick vision-review`.
- A builder makes two tries of each picture blind where it cannot look. The look check chooses
  between the tries.
- Keep the independence rules: a look check is done by a family other than the picture model and
  other than the builder.
- Cap USD 40 for the card. Report the spend at each delivery.
- Caps per task: bake-off USD 1; Lesson 1: Math P3 USD 0.5, Science P3 USD 3, Zhongwen USD 1,
  Math P4 USD 0.5, Science P4 USD 3; Lessons 2 to 14: Math P3 USD 5, Math P4 USD 5, Science P3
  USD 8, Science P4 USD 8, Zhongwen USD 5. The sum of all caps is USD 40.
- No `openchamber_image` tool and no other paid route.
- Do not change existing asset sources, scripts or tests of other cards.
- Every build, render or test runs through
  `bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. A Muse call
  and a sharp resize are not builds.
- Commit by explicit path. Other sessions share the checkout and the git index. Never push.
- A task is `[x]` only with its result on the line or under it: the file paths, the pixel size, the
  byte size, the SHA-256, the cost in USD, and the look result.

## Due dates

- Lesson 1 art: 2026-12-20.
- All lessons: 2027-01-12.

## Acceptance

- Each book folder holds the Lesson 1 and Lessons 2 to 14 art and one `manifest.tsv`. Every
  sha256 equals the file on disk and every pixel size is the print size.
- Each book folder holds a `check-table.md` that lists each file against each rule.
- Each look check comes from a family other than the picture model and other than the builder.
- The report names the spend per book and the total against the USD 40 cap.
