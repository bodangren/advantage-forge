# v4 to v7 diff of the Storytime L2 picture list

Compared `git show 87ecc6aa:content/storytime/l2/print/pictures.json` (v4)
against the live `content/storytime/l2/print/pictures.json` (v7), read-only.
v4 SHA-256 `6d05dfc596c7f1891577a800a9375228136acc332c7c8b975c9df0bf6c062a58`
(196 rows) and v7 SHA-256
`ba3956fc10de8f0c37ccdbd6cd70b1c11d35a1a67608e0aa3d0fe3d410078ddf`
(227 rows) both verified with `sha256sum`.

## Rows added (35)

31 card rows: 5 in week 1 (boy, girl, goodbye, hello, teacher), 2 in week 2
(astronaut, fan), 3 in week 3 (cap, pineapple, sheep), 9 in week 4 (brother,
dad, family, grandma, grandpa, ham, jam, mom, sister), 3 in week 5 (dress, sad,
sandwich), 2 in week 6 (boat, tomato), 7 in week 7 (car, doll, mop, otter, pot,
teddy, train). 2 d4-prompt rows: `l2-w05-d4-prompt-face`
and `l2-w07-d4-prompt-ball`. 2 check-row replacements: `l2-w02-check-row-axe`
and `l2-w07-check-row-ostrich`.

Full added id list: `l2-w01-card-boy`, `l2-w01-card-girl`,
`l2-w01-card-goodbye`, `l2-w01-card-hello`, `l2-w01-card-teacher`,
`l2-w02-card-astronaut`, `l2-w02-card-fan`, `l2-w02-check-row-axe`,
`l2-w03-card-cap`, `l2-w03-card-pineapple`, `l2-w03-card-sheep`,
`l2-w04-card-brother`, `l2-w04-card-dad`, `l2-w04-card-family`,
`l2-w04-card-grandma`, `l2-w04-card-grandpa`, `l2-w04-card-ham`,
`l2-w04-card-jam`, `l2-w04-card-mom`, `l2-w04-card-sister`,
`l2-w05-card-dress`, `l2-w05-card-sad`, `l2-w05-card-sandwich`,
`l2-w05-d4-prompt-face`, `l2-w06-card-boat`, `l2-w06-card-tomato`,
`l2-w07-card-car`, `l2-w07-card-doll`, `l2-w07-card-mop`, `l2-w07-card-otter`,
`l2-w07-card-pot`, `l2-w07-card-teddy`, `l2-w07-card-train`,
`l2-w07-check-row-ostrich`, `l2-w07-d4-prompt-ball`.

## Rows removed (4)

`l2-w01-practice-line-nut`, `l2-w02-check-row-alligator`,
`l2-w07-check-row-olive`, `l2-w08-check-row-ostrich` (moved to week 7 as
`l2-w07-check-row-ostrich`).

## Rows changed (0)

The 192 ids present in both lists hold byte-identical fields: no text, prompt,
caption, objectCounts, use, sizeClass, fileName, lineArtFileName, width, or
height change. The four renamed `-b` ids of the v4 re-pin are untouched.

## Counts

| Scope | v4 | v7 |
| --- | --- | --- |
| List rows | 196 | 227 |
| Week 1 / 2 / 3 / 4 / 5 / 6 / 7 / 8 | 30 / 27 / 27 / 27 / 27 / 27 / 27 / 4 | 34 / 29 / 30 / 36 / 31 / 29 / 35 / 3 |
| Class A / B / C | 112 / 14 / 70 | 112 / 14 / 101 |
| Weeks 2 to 7 rows (A / B / C) | 162 (96 / 12 / 54) | 190 (96 / 12 / 82) |
| Week 1 (A / B / C) | 30 (16 / 2 / 12) | 34 (16 / 2 / 16) |
| Week 1 uses (story-page / cover / check-row / practice-line / card) | 16 / 2 / 9 / 3 / 0 | 16 / 2 / 9 / 2 / 5 |

## What changes for Forge

- No existing picture maps to a changed row: changed rows are zero, so every
  Forge picture, spec, and delivery for the 192 common ids still matches the
  list bytes.
- New rows with no Forge unit-1 row picture yet: all 35 added ids. They are
  card, d4-prompt, and replacement check rows owned by other tracks (card
  pictures, unit 2 prep); this card makes no picture and spends no money.
  No test in this card needs pictures for the new rows, so no case stays
  skipped for missing pictures.
- Removed rows with orphaned Forge files: the week 1, 2, and 7 muse specs and
  approved entries for `l2-w01-practice-line-nut`,
  `l2-w02-check-row-alligator`, and `l2-w07-check-row-olive` stay on disk as
  history; the live list no longer names them. `l2-w08-check-row-ostrich`
  continues as `l2-w07-check-row-ostrich`.
- `docs/storytime/l2-unit1/w01` to `w07` and `cover` `approved.json` files keep
  their v4 `pictureListSha256` pin as history and are not edited by this card.
  (`w08/muse/approved.json` pins an unrelated `327f805f...` value and is also
  untouched.)
- `pictures.md` moved with the list: v4 SHA
  `7cc4c20178abbddae3ae0904b9e0e08ced09c6e95d6f9e365fcce932cf81ad56`,
  v7 SHA `3232a33bbc6a49aa651f7eeb544caef6b4ba8430ebdd1295dbb3e66e5cc2c8be`.
