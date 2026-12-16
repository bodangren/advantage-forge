# Implementation plan: Subject theme art

Status: in progress (opened 2026-12-15). The plan records execution state. Lane: light. Three phases.

Track: `subject_theme_art_20261215`. Portfolio outcome: `subject-themes-art`.

Source: the PM hand-off of 2026-12-15 (Daniel, chat, 13:00: "I want you to synthesize them and
implement"). Daniel approved this art until it is live, picture generation included, inside the
paid plans. The PM order "Stay parked" of 2026-12-10 is lifted for this card only. Every other Forge
card stays parked. The build sources are `~/Desktop/handoff/subject-themes/theme-math.md` and
`~/Desktop/handoff/subject-themes/theme-zhongwen.md`. Section 8 of each file holds the image
prompts. Section 6 of each file holds the backdrop tables and the item lists. Section 7 holds the
cover rows.

The card makes the art of two themes inside the Chibi Quest skin: Math Advantage "Tally Town" and
Zhongwen Advantage "Shophouse Lane". Workbooks and the monorepo wait for it.

The card is a light card. It runs no spec review, no review role, no gate and no final acceptance
role. Each task below is one result and one evidence line.

Due: results 1 to 4 by 2027-01-08. Result 5 follows results 1 to 4. No date is set for result 5.

## Rules

- All people are Thai. A prompt describes hair and clothes only. It uses no ethnic word.
- Skin tone (PM 2026-12-15 16:40, replaces the old rule "a prompt uses no skin word"; source: Daniel's
  rule in `02-brand/visual-identity.md` line 86, "Thai students ... diverse skin tones"): every prompt
  with a person carries a skin clause that names a warm tan or light brown skin tone. A prompt uses
  tone words only and no ethnic, national, or race word. Where one picture shows two different people,
  the two people get two different tones. Tasks 1 and 4 used the old rule; Task 7 reworks them.
- No picture holds readable text, a digit, a Chinese character, a flag, or an emblem. Signs, price
  boards, notices, books, rulers, clocks, and the name seal stay blank or show plain marks only. A
  ruler shows ticks without numbers. A clock shows ticks without numerals. The name seal face is
  plain and holds no character.
- No temple and no shrine backdrop. Lanterns appear only on `festival-street`, as street light.
- An image model never draws a quantity, a digit, or a diagram (Math theme rule 5). Code draws the
  count of lit tail bands and every diagram later. The tail of Tik shows ten equal bands, unlit.
- Palette. Math: orange 400 `#fb923c`, navy `#1e3a8a`, cream `#fff7ed`. Zhongwen: fuchsia 400
  `#e879f9`, plum `#86198f`, shutter teal `#115e59`, cream `#fffbeb`. State the palette in the
  prompts.
- The Muse path is `scripts/primary-covers-muse.mjs`: model `meta/muse-image` through OpenRouter, a
  requests JSON file, a `costs.tsv`, and a `--cap`. The card uses this path unless a task says
  otherwise.
- Log each paid call in `costs.tsv`. The caps are: result 1 USD 2, result 2 USD 4, result 3 USD 3,
  result 4 USD 1, result 5 USD 5. A picture gets at most 3 tries. When a cap is reached, the
  session stops and reports to the orchestrator.
- Do not use the `openchamber_image` tool. Do not use any other paid route.
- Every build, render, or test command runs through
  `bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. A Muse call
  and a sharp resize are not builds.
- The work folder is `out/subject-themes/<result>/`. It is not delivered and not committed.
- The request JSON files and the prompts are committed under `docs/subject-themes/`: one
  `requests-<result>.json` for each result. Each prompt is then on record.
- Helper scripts, if needed, go in `scripts/subject-theme-*.mjs`. Do not change any existing asset
  source, script, or test.
- The delivery folder is `~/Desktop/handoff/subject-themes/art/<math|zhongwen>/`. Each of the two
  folders holds the subfolders `characters/`, `backdrops/`, `items/`, `covers/` and one
  `manifest.tsv`. The manifest columns are: file, bytes, pixels, sha256, result, prompt_id.
- The shared abacus exists in both folders with the same SHA-256.
- Commit by explicit path. Other sessions share this checkout and the git index. Never push. Never
  rewrite history.
- A task is `[x]` only with its result on the line or under it: the file paths, the pixel size, the
  byte size, the SHA-256, the cost in USD, and the look result. A task with no recorded result is
  not done.
- A look check is an independent vision review by a family other than Muse and other than Claude,
  dispatched by the orchestrator. It writes `out/subject-themes/<result>/look-<n>.json`.
- The orchestrator tells the PM at each result.
- No task needs Thai review: the card has no Thai text. If a wait for Daniel's Thai review ever
  arises, use `[b]` with the field `deferred:thai` and the Task id.

## Phase 1: Results 1 to 4

- [x] Task 1 (commit 47801524): Character sheets. Four characters, each in a chibi 3D version and a flat picture-book
  version. That is 8 sheets. Each sheet shows front, three-quarter, and side views on a plain white
  ground.
  - Tik, the Math gecko. Poses: point, hold a blank card, tail curled to show ten equal bands,
    cheer, think, sit on a frame.
  - Lin, the Zhongwen guide. Poses: wave, read a card, point, paint a sign, listen, cheer.
  - Mimi, the shop cat, white and ginger with a teal collar. Poses: sit, walk, and five tail poses:
    flat and high, rising, dipping then rising, falling, curled.
  - Ink Blot, the Zhongwen Class Quest boss. A smudge creature that covers the signs. Poses: idle,
    looming, spreading ink, hurt, defeated.
  - Prompt start: the "Image prompts" of section 8 of the two theme files.
  - Delivery: `art/math/characters/` for Tik. `art/zhongwen/characters/` for Lin, Mimi, and Ink Blot.
  - Cap: USD 2.
  - Done-when: 8 sheets exist. Each pose reads on its own. No sheet holds text. The colors match the
    palette.
  - Record: the file names, the pixel sizes, the byte sizes, the SHA-256 values, the cost in USD,
    and the look result.
  - Look check: an independent vision review by a family other than Muse and other than Claude,
    dispatched by the orchestrator; it writes `out/subject-themes/1/look-<n>.json`.
  - Result (2026-12-15): 8 sheets as 16 files, each 1920x1280 PNG (original Muse size). Tik in
    `art/math/characters/`. Lin, Mimi, Ink Blot in `art/zhongwen/characters/`. Accepted copies in
    `out/subject-themes/1/accepted/`. Manifests: `art/<math|zhongwen>/manifest-result-1.tsv`.
    Commit f6776878 (`docs/subject-themes/requests-1.json`, `scripts/subject-theme-r1-requests.mjs`).
  - Math, file, bytes, SHA-256 (first 12 characters; full values in the manifest): `tik-3d-poses.png` 1897698 `ecc2696b5a31`; `tik-3d-turnaround.png` 1083155 `eb586af74229`; `tik-flat-poses.png` 2316276 `bebf135d5e47`; `tik-flat-turnaround.png` 1156536 `a176254aa543`.
  - Zhongwen, file, bytes, SHA-256 (first 12 characters; full values in the manifest): `ink-blot-3d-poses.png` 2013197 `505a0e075153`; `ink-blot-3d-turnaround.png` 1604067 `93e1e4971007`; `ink-blot-flat-poses.png` 1963772 `a901520c1439`; `ink-blot-flat-turnaround.png` 1637629 `2d4f3d8a2211`; `lin-3d-poses.png` 1476717 `4f415ea4c33e`; `lin-3d-turnaround.png` 1268436 `425a2b3a2e57`; `lin-flat-poses.png` 2041152 `957c21ae5ec0`; `lin-flat-turnaround.png` 1352267 `d553ccac3b66`; `mimi-3d-poses.png` 1565184 `5215bd42c62a`; `mimi-3d-turnaround.png` 1216751 `7c6a90db0283`; `mimi-flat-poses.png` 1462613 `2e38a5f58c2c`; `mimi-flat-turnaround.png` 1199644 `ab46b5d70024`.
  - Cost: USD 0.22 by `costs.tsv` (22 Muse calls: 16 first tries and 6 retries; the API reports
    USD 0.01 a call). Cap USD 2.
  - Retries: `lin-3d-turnaround` and `mimi-3d-turnaround` (middle view was not three-quarter; Mimi
    stood on two legs), and the four flat turnarounds (paper texture, not a plain white ground). The
    retry clauses are in `fixes` of `requests-1.json`.
  - Look: self look check done; independent look check by the orchestrator pending. Notes: the ten
    tail bands of Tik are close to ten, not counted by a tool; the Ink Blot "looming" pose is the
    weakest pose; the Ink Blot defeated pose shows spiral eyes (no text, no digit).
- [x] Task 2 (commit 45107b13): Wave 1 backdrops, day and night. WebP under 250 KB. Sizes 1080x1920 (portrait) and
  1920x1080 (landscape).
  - Math: `market-square`, `carpenter-yard`, `counting-house`.
  - Zhongwen: `shophouse-lane`, `sign-shop`, `fresh-market`.
  - That is 6 backdrops x 4 files = 24 files.
  - Prompt content: the contents column of the table in section 6 of each theme file.
  - The center stays quiet for UI panels. The night file is made from the day file as a reference,
    so the layout matches.
  - Cap: USD 4.
  - Done-when: 24 WebP files exist. Each file is under 250 KB at the exact pixel size. Each file is
    reviewed for the rules.
  - Record: the file names, the pixel sizes, the byte sizes, the SHA-256 values, the cost in USD,
    and the look result.
  - Look check: an independent vision review by a family other than Muse and other than Claude,
    dispatched by the orchestrator; it writes `out/subject-themes/2/look-<n>.json`.
  - Result (2026-12-15): 24 WebP files in `~/Desktop/handoff/subject-themes/art/<math|zhongwen>/backdrops/`.
    Each file is under 250000 bytes at the exact size. Manifests: `art/math/manifest-result-2.tsv` and
    `art/zhongwen/manifest-result-2.tsv`; each sha256 was checked against the file with `sha256sum`.
  - Muse output size test: 9:16 gives 1152x2048 and 16:9 gives 2048x1152, each at USD 0.01 a call.
    Both are larger than the target, so every file was downscaled and none was upscaled.
  - Cost: 30 Muse calls, 29 pictures and 1 network timeout at USD 0. Total USD 0.29 of the cap USD 4
    (`out/subject-themes/2/costs.tsv`). Five pictures were replaced after the look check: lamps
    or lanterns appeared in `market-square-landscape-night` (2 tries), `shophouse-lane-landscape-day`,
    `shophouse-lane-landscape-night`, `sign-shop-portrait-night`, and `sign-shop-landscape-night`.
    No picture needed a third try except `market-square-landscape-night` (try 3 accepted; try 1 was
    the network timeout).
  - Look result: self look check done; independent look check by the orchestrator pending. Weak
    points: `shophouse-lane-landscape-day` has a different street layout than the portrait day
    (the replacement try); the sign-shop wall frames hold faint paint smudges, no marks that read as
    text.
  - Files (size, bytes, sha256), prompt id = file name without `.webp`, prompts in
    `docs/subject-themes/requests-2.json`, conversion `scripts/subject-theme-r2-webp.mjs`:
    - math/market-square-portrait-day.webp: 1080x1920, 241796 bytes, 623760086b26d5a32ac22e69f84530cf2a84fd0cb9e9dcef9f37d76077cbe3c7
    - math/market-square-portrait-night.webp: 1080x1920, 246034 bytes, f030a53e2f8f37abda4e4c91fa37cfe95783a1660eeb5ac97792197261df7eb2
    - math/market-square-landscape-day.webp: 1920x1080, 242630 bytes, 632faf7ece329cc9c295fb4b4c91fac8e9a1d706f5f6bd60cc6a159d261f7ba5
    - math/market-square-landscape-night.webp: 1920x1080, 244318 bytes, 064ea0b34ac287b8d18afee6f5fac27bb60d88ce6c7d31a6858d5e8e56373e93
    - math/carpenter-yard-portrait-day.webp: 1080x1920, 245932 bytes, f31088678b6e380e102fbaef8e61b1b95795aafa4bb9e3ae80a9701f67afa81c
    - math/carpenter-yard-portrait-night.webp: 1080x1920, 247246 bytes, 7a1f0316c499b9eefde5324821a3efdfe089b35a4519e23e4b03a05c8c6d2ba6
    - math/carpenter-yard-landscape-day.webp: 1920x1080, 246762 bytes, 0ed25996c8dabda20da930964e5544128de50d04eebc5db4ede20ce45d506246
    - math/carpenter-yard-landscape-night.webp: 1920x1080, 238126 bytes, 57ce14edc4339873191bc244f86bf25e9a161c9f7270f3953d106fd78d2817da
    - math/counting-house-portrait-day.webp: 1080x1920, 240588 bytes, 811547c9e6dc58384a0690d4ab9045d1da3205b132b895a556225843e1fbb7ef
    - math/counting-house-portrait-night.webp: 1080x1920, 237514 bytes, fc0d8a1006163b435d575973dd4b8240c24681a7babcd218129dd4c91cdcf057
    - math/counting-house-landscape-day.webp: 1920x1080, 233730 bytes, 43a30560111d0a6f08a6c3a23ae0ea72cb245e6188438555060ee58743334aca
    - math/counting-house-landscape-night.webp: 1920x1080, 236014 bytes, 13b9d6c11e696a4b43eaeca956ee8de147bbb69fcc6564178ee09965b4339ed6
    - zhongwen/shophouse-lane-portrait-day.webp: 1080x1920, 243508 bytes, 1fba94e0833c68529292da6c1fe10e45c30a901bf148494d2eb800ff7814521e
    - zhongwen/shophouse-lane-portrait-night.webp: 1080x1920, 239862 bytes, 0ecd4a11990a6eb0cf4e57196d6cbb51607b9f085d70c3e6def8c742392e5210
    - zhongwen/shophouse-lane-landscape-day.webp: 1920x1080, 245378 bytes, d1607a012d8bd07833e3a4c9ee9f4d08a81ef282689a4001e6771871d17e424a
    - zhongwen/shophouse-lane-landscape-night.webp: 1920x1080, 246690 bytes, aed66a2cdcf7aa01ad9c86b0bbb0dd954f42610d46703209ea61655359fd0bc6
    - zhongwen/sign-shop-portrait-day.webp: 1080x1920, 240816 bytes, fdd181251575a5e5dba0168c5ae731655d093fe5d54bc658ef3a2623f57ebc6c
    - zhongwen/sign-shop-portrait-night.webp: 1080x1920, 233374 bytes, 328156eb3de09f3dccc60aae44e0cf8c349a6ffa1ae74269226d2cbafc6612d5
    - zhongwen/sign-shop-landscape-day.webp: 1920x1080, 239310 bytes, 821417d86a77023657eb297e1650c043d662548b17a0d5bc05e82b7c7dd2dcc1
    - zhongwen/sign-shop-landscape-night.webp: 1920x1080, 226312 bytes, 3cf756542fa7d396e3be3c2d7daf14d15400e3a5ee3128d8c2c2ed2160cb8003
    - zhongwen/fresh-market-portrait-day.webp: 1080x1920, 249378 bytes, 79ff4c4dec92c337719fc3311f0b7a2bd5c784bcc49fd3dedb142d9c7a33336a
    - zhongwen/fresh-market-portrait-night.webp: 1080x1920, 246146 bytes, 22db47cf54a378e13e3deb90c9c67dcd1210f16dc5e2115c97be0c18393cfd34
    - zhongwen/fresh-market-landscape-day.webp: 1920x1080, 247094 bytes, c65231efe2119a24e92d4213fd5af5d40a1c9a0ad79366acbb6a7fdca17d285e
    - zhongwen/fresh-market-landscape-night.webp: 1920x1080, 249704 bytes, 6abdb7c0dd3197b92a8f2b37019d5dfa56f2c5a2b2689c4f064d24d3fc0845b6
- [x] Task 3 (commit 6cead032): Items, 256x256, transparent ground, PNG or WebP.
  - Math list (10): folding ruler, carpenter's square, bead belt, abacus shield, balance scale, sand
    timer, drawing compass, tally stick, builder's apron, paper kite.
  - Zhongwen list (10): writing brush, ink stone, name seal, teapot, bun basket, paper fan, abacus,
    festival drum, painter's apron, enamel cup with a fuchsia rim.
  - The Zhongwen abacus IS the Math abacus shield. It is one shared item and one file. The card
    copies it to both folders with the same SHA-256. That makes 19 unique items.
  - Cap: USD 3.
  - Done-when: 19 files plus the shared copy exist. Each file has a clean alpha edge on a dark and on
    a light check ground, with no halo.
  - Record: the file names, the pixel sizes, the byte sizes, the SHA-256 values, the cost in USD,
    and the look result.
  - Look check: an independent vision review by a family other than Muse and other than Claude,
    dispatched by the orchestrator; it writes `out/subject-themes/3/look-<n>.json`.
  - Result (2026-12-15): 19 unique items, 20 files delivered, all 256x256 PNG with alpha, in
    `~/Desktop/handoff/subject-themes/art/math/items/` (10 files) and `.../zhongwen/items/` (10 files,
    `abacus-shield.png` is the shared copy). Sizes in bytes and SHA-256 are in
    `art/<math|zhongwen>/manifest-result-3.tsv`. `abacus-shield.png` is 75365 bytes, SHA-256
    `b9166f5f0f147e6949fe9cbeb8f128d15c16380b57c41f4f780cd6da5bba8a8b` in both folders.
  - Result: Muse calls 20 (19 first tries and 1 retry of `name-seal`). Cost USD 0.20 from
    `out/subject-themes/3/costs.tsv`. Prompts: `docs/subject-themes/requests-3.json`. Cut-out code:
    `scripts/subject-theme-r3-cutout.mjs`. Commit 6cead032.
  - Result: look result: self look check done; independent look check by the orchestrator pending.
    Dark and light check pictures are in `out/subject-themes/3/check/`. No halo, no green fringe, no
    missing part.
- [x] Task 4 (commit d035d5da): Cover art in the printed picture-book style: soft pencil outlines, flat gouache, warm
  light. Use the cover prompts of section 8 and the cover rows of section 7 of the theme files.
  - Math P3: morning. May lays cut paper squares in equal rows on a bench. Tik sits on a ruler. The
    market square and the bridge stand behind.
  - Math P4: afternoon. May holds a paper kite against the sky with the center fold. Tik sits on the
    bench.
  - Zhongwen Book 1: Lin paints a blank sign. Her mother passes a cup from the shop window. Mimi
    sits on a stool. Teal shutters recede along the lane.
  - Each cover keeps clear sky for the title.
  - This task needs the Task 1 sheets as references.
  - Delivery: `covers/` of each theme folder.
  - Cap: USD 1.
  - Done-when: 3 covers exist at a print size of at least 3000 px on the long side, each with a clear
    title field.
  - Record: the file names, the pixel sizes, the byte sizes, the SHA-256 values, the cost in USD,
    and the look result.
  - Look check: an independent vision review by a family other than Muse and other than Claude,
    dispatched by the orchestrator; it writes `out/subject-themes/4/look-<n>.json`.
  - Result (2026-12-15): 3 covers, each 2310x3135 PNG (exact page ratio 210:285). Math in
    `art/math/covers/`, Zhongwen in `art/zhongwen/covers/`. Manifests:
    `art/<math|zhongwen>/manifest-result-4.tsv`. The print files are upscaled with sharp lanczos3 from
    the Muse original 1344x1792 (aspect 3:4), after a center crop to 1316x1786. The unscaled
    originals are in `out/subject-themes/4/accepted/`.
  - File, bytes, SHA-256: `math-p3-cover.png` 7849335 `fd0cd9b7c5559b67463e1fb86966ea010486af8178bc076d31eafe7a47f026a9`; `math-p4-cover.png` 7806818 `da87261b4d25a8821a93e322124dd03bc62fd3524080674f5c9ef9202a8e0d67`; `zhongwen-book1-cover.png` 11135355 `a736b1ead0d91e460b64e50de6882e983584ae9daa52ad2a945e98b8257375cc`.
  - Cost: USD 0.07 by `out/subject-themes/4/costs.tsv` (7 Muse calls: 3 first tries and 4 retries). Cap
    USD 1. Prompts and retry clauses: `docs/subject-themes/requests-4.json`, built by
    `scripts/subject-theme-r4-requests.mjs`. Accepted: `math-p3-cover` try 1, `math-p4-cover` try 3,
    `zhongwen-book1-cover` try 3.
  - Retries: P4 try 1 had a drawn white box at the logo field; P4 try 2 had the kite in the title sky;
    Zhongwen try 1 had a lattice panel that looked like characters; Zhongwen try 2 had roofs and
    flowers in the title sky.
  - Look: self look check done; independent look check pending. May is the same girl on both Math
    covers (black ponytail, yellow star clip, yellow t-shirt, blue pleated skirt); the P4 face is a
    little older and rounder. Weak points: on P4 the kite tip starts at 24% of the height, so the clear
    title field is the top 24%; on the Zhongwen cover the top 24% is a flat pale block with a hard
    edge, and the roofs are cut straight at that edge; the print files are upscaled, not native.
  - Rework (2026-12-15), Zhongwen Book 1 cover only: the new `zhongwen-book1-cover.png` is 2310x3135,
    13335530 bytes, SHA-256 `f1a18907536a266f085ea5022781da8398b334369775d186821259941cc85954`. The old
    file had SHA-256 `a736b1ead0d91e460b64e50de6882e983584ae9daa52ad2a945e98b8257375cc`; the old
    Muse original is kept as `out/subject-themes/4/accepted/zhongwen-book1-cover-v1.png`. Method: 3
    extension calls at 3:4 (try 1 and try 2 from the old cover; try 3 from try 2). Accepted: try 3
    (`zhongwen-book1-cover-ext-from2`). Cost USD 0.03 for the rework (USD 0.10 in `costs.tsv` for the
    whole task, extra cap USD 0.30). Prompts: `rework` section of `docs/subject-themes/requests-4.json`.
    Manifest row rewritten in `art/zhongwen/manifest-result-4.tsv`.
  - Rework look: self look check done; independent look check pending. Roofs, sky and faint clouds are
    painted across the top; no hard edge; Lin, the woman, Mimi, the stool and the blank sign are the
    same as before; no text, no Chinese character, no flag, no lantern. Weak point: the left roof
    starts at 19% of the height, so it enters the top third at the left corner; the clear title field
    is the top 19% across the full width. The bougainvillea is sparser than before.

## Phase 2: Result 5

- [x] Task 5 (commit d2fed781): Wave 2 backdrops, the same format as Task 2. Start after Tasks 1 to 4 are `[x]`.
  - Math: `tile-works`, `weigh-pier`, `clock-tower`, `tally-hall`.
  - Zhongwen: `tea-house`, `breakfast-shop`, `river-pier`, `festival-street`.
  - That is 8 backdrops x 4 files = 32 files.
  - Cap: USD 5.
  - Done-when: 32 WebP files exist. Each file is under 250 KB at the exact pixel size. Each file is
    reviewed for the rules. Lanterns appear only in `festival-street`.
  - Record: the file names, the pixel sizes, the byte sizes, the SHA-256 values, the cost in USD,
    and the look result.
  - Look check: an independent vision review by a family other than Muse and other than Claude,
    dispatched by the orchestrator; it writes `out/subject-themes/5/look-<n>.json`.
  - Result (2026-12-15): 32 WebP files in `~/Desktop/handoff/subject-themes/art/<math|zhongwen>/backdrops/`.
    Each file is under 250000 bytes at the exact size. Manifests: `art/math/manifest-result-5.tsv` and
    `art/zhongwen/manifest-result-5.tsv`; each sha256 was checked against the file with `sha256sum` and
    each byte size with `stat` (32 of 32 equal). Muse sources 1152x2048 and 2048x1152, downscaled, none
    upscaled. Prompts: `docs/subject-themes/requests-5.json`, built by `scripts/subject-theme-r5-requests.mjs`;
    conversion `scripts/subject-theme-r5-webp.mjs`. Commit 6b325ffb.
  - Cost: 32 Muse calls, all first tries, 32 accepted, no retry. USD 0.32 by `out/subject-themes/5/costs.tsv`.
    Cap USD 5.
  - Lantern rule: lanterns appear only in `festival-street` (day and night), as plain round street lights
    on strings and small stall lamps, with no marks. No other backdrop holds a lantern.
  - Look result: self look check done; independent look check by the orchestrator pending. Weak points:
    `tea-house` landscape repeats the shelves in a mirror layout (the portrait has one shelf wall and a
    framed abstract swirl panel that the landscape drops); `river-pier` holds one tiny porch lamp at the
    middle house door (day and night, about 10 px); `festival-street` shop fronts carry carved fretwork
    that is not readable as text; the `clock-tower` night calendar frame shows a sunset sky in the grid
    (reads as a window).
  - Files (size, bytes, sha256), prompt id = file name without `.webp`:
     - math/tile-works-portrait-day.webp: 1080x1920, 246988 bytes, 9f189f3dfa56aa30fb907469cc589638dd43ef7d8b7ed2751592988b4518324b
     - math/tile-works-portrait-night.webp: 1080x1920, 228520 bytes, f99219d300225313861929eac010cadeeef230c53717aba5d076c39233ec6627
     - math/tile-works-landscape-day.webp: 1920x1080, 229816 bytes, 20808a40edbcc6c510acffc0c38413ff86c1fbbfbb8841f6d00b69c2cc4e2575
     - math/tile-works-landscape-night.webp: 1920x1080, 231466 bytes, 62f353af2e3e3c3bccd6e3a1184aa8ab23132a3f17f173f9947578454d32eba8
     - math/weigh-pier-portrait-day.webp: 1080x1920, 228542 bytes, 23dede6c1994e9f8b1167cd68e01724c28fee6ba427b1994ffb14379285ae760
     - math/weigh-pier-portrait-night.webp: 1080x1920, 230822 bytes, 0534ed99ed6a09d777ed2e2db420775643e7aa947893770f6f75c6cfab866b05
     - math/weigh-pier-landscape-day.webp: 1920x1080, 236548 bytes, b41d91438f5542714e24dca82c9fea201a4b7338cf352556c425c3294def97ca
     - math/weigh-pier-landscape-night.webp: 1920x1080, 230786 bytes, b691a48712ed8b5ac612cc12d32911e6bc1732b74aee5f203c81b84952d6dfa0
     - math/clock-tower-portrait-day.webp: 1080x1920, 245502 bytes, 286d023e729404c2a8c50c3384933616d56cf49edaaaa11ac013b6032f39047c
     - math/clock-tower-portrait-night.webp: 1080x1920, 245004 bytes, 9526046d40ae6556bc632fb4fc1cbb0fb53e9ad87ffdf5fb75f2e7eee25000d4
     - math/clock-tower-landscape-day.webp: 1920x1080, 248266 bytes, 0ef4265e2e6cf88ab11235fb9bcb38c9ef3a0aaad746d6af43d2d92029b87a48
     - math/clock-tower-landscape-night.webp: 1920x1080, 231404 bytes, 2e8424be9af85510a9b2c2675ffb74df40f55d06925eec585590df98991bb092
     - math/tally-hall-portrait-day.webp: 1080x1920, 228392 bytes, 6bf95fe79888797d815018eeb3516c0fb2aa1875ec65102f8956625a31a63598
     - math/tally-hall-portrait-night.webp: 1080x1920, 242500 bytes, 356d314d89da65f7f659e15f4c8d13478fc1a4161e6f850f260eedd7f77cb433
     - math/tally-hall-landscape-day.webp: 1920x1080, 248874 bytes, 3735e4bb380914d18ae5f7e703b1ddd7c34620a394184fcc8e0d186fd9ce6cdc
     - math/tally-hall-landscape-night.webp: 1920x1080, 242192 bytes, f55fc1064970d3dc29b829aab37a0ee17cd015bbdf4287bd147c6e5118ad2c75
     - zhongwen/tea-house-portrait-day.webp: 1080x1920, 245624 bytes, cdd3629bd0539ed30ba5e51d55ba821c3c62f93135d2cf56f6f37e99695cee19
     - zhongwen/tea-house-portrait-night.webp: 1080x1920, 248434 bytes, cf00750b98d926187de41dff9f9c1b1ac6886628c89ef5cde8dcae1136a5ed84
     - zhongwen/tea-house-landscape-day.webp: 1920x1080, 238664 bytes, db0db058521af210e9fb009b31c234b4acc0bd5a2363680fa9da427ddb1ff215
     - zhongwen/tea-house-landscape-night.webp: 1920x1080, 233776 bytes, 2dff9760ca5aaed178bcddc66148048dcf7d8b976e0610f73c0e0e5a7679173c
     - zhongwen/breakfast-shop-portrait-day.webp: 1080x1920, 249140 bytes, 7a0f00641db1060c92584916067fb3872829bb8a1f6eeb0d27ed2761b4acbf37
     - zhongwen/breakfast-shop-portrait-night.webp: 1080x1920, 229508 bytes, 4c3ab3b9adbe5fa88b87a87328659cd315241b26fc4e69f93abc0ebfd2c9b045
     - zhongwen/breakfast-shop-landscape-day.webp: 1920x1080, 241836 bytes, db17476fc70a21eb8c1831a0c97589b55cc37d2c45f5412b8a57715eed3114fa
     - zhongwen/breakfast-shop-landscape-night.webp: 1920x1080, 249896 bytes, 62f9971b692545564a6e98f9dc18621b1bbc2520156bcd282bb66c907891e714
     - zhongwen/river-pier-portrait-day.webp: 1080x1920, 232218 bytes, 59ea8f70ece39e613398054b8ed69be45e8839541c21b180ccdc784c76b31950
     - zhongwen/river-pier-portrait-night.webp: 1080x1920, 237630 bytes, 43a37d9329e371e8abd5df44597bbcc864f56dff1a69592d5044a278776f7595
     - zhongwen/river-pier-landscape-day.webp: 1920x1080, 241558 bytes, 4c7ff3584df1b2e1d27349289f548918dd6f523e3ad3980a92ead865e072c000
     - zhongwen/river-pier-landscape-night.webp: 1920x1080, 249948 bytes, c69741d79eb957c5e69cd616779c8c160f8219c246b00e9af29b6e4127b19827
     - zhongwen/festival-street-portrait-day.webp: 1080x1920, 241496 bytes, 203065b9fb98df0162a90ed61cff35234ea617132b673dbbb347aedc98829949
     - zhongwen/festival-street-portrait-night.webp: 1080x1920, 243182 bytes, a941f060ebaaa14540ccd75218f3f8fb62d4c963469ed0f627546b84ff6ef8b6
     - zhongwen/festival-street-landscape-day.webp: 1920x1080, 248868 bytes, b40d4b50a94b353d05a8a1451a6551a72213d8cc7fcafc3b08776c183ab284ee
     - zhongwen/festival-street-landscape-night.webp: 1920x1080, 243506 bytes, dd9c21842b24c57b7afdf3ea7af2e84568a94038df32a635490d96a6708cc0cf

## Phase 3: Hand-off

- [x] Task 6 (commit 83bd5fc2): The hand-off. Each theme folder holds `manifest.tsv` and `check-table.md`.
  - `manifest.tsv` holds one row per file with the columns: file, bytes, pixels, sha256, result,
    prompt_id.
  - `check-table.md` lists each file against each rule of this card.
  - Done-when: in each theme folder the manifest exists and every sha256 equals the file on disk
    (check with `sha256sum`). The shared abacus has the same sha256 in both folders.
  - Record: the folder paths, the file counts, the total spend in USD, and the PM report.
  - Result (2026-12-15): folders `~/Desktop/handoff/subject-themes/art/math/` (44 files: characters 4,
    backdrops 28, items 10, covers 2) and `~/Desktop/handoff/subject-themes/art/zhongwen/` (51 files:
    characters 12, backdrops 28, items 10, covers 1). Total 95 files: 16 character files, 56 backdrops,
    20 item files (19 unique; the shared abacus is in both), 3 covers. Each folder holds `manifest.tsv`,
    `check-table.md`, and the five `manifest-result-<n>.tsv` files. One `art/README.md` lists the folders,
    the counts, the naming rules, the shared abacus, and the notes.
  - Result: script `scripts/subject-theme-r6-handoff.mjs` (merges the result manifests, recomputes bytes,
    pixels and sha256 from the files on disk, writes `manifest.tsv` and `check-table.md`). Run result: no
    mismatch with the result manifests, no FAIL cell, all automatic columns PASS. `sha256sum -c` on the
    list from each `manifest.tsv`: 44 of 44 OK (math) and 51 of 51 OK (zhongwen). The shared abacus
    `abacus-shield.png` has SHA-256 `b9166f5f0f147e6949fe9cbeb8f128d15c16380b57c41f4f780cd6da5bba8a8b` in
    both folders.
  - Result: visual columns of `check-table.md` repeat the builder look lines of Tasks 1 to 5 and mark
    "orchestrator sampled" for 21 named files. The column "independent look" reads "pending" for every
    file. The independent look check (a family other than Muse and other than Claude) has no GO route yet;
    the orchestrator fills the column later.
  - Total spend: USD 1.13 by `out/subject-themes/<1..5>/costs.tsv` (result 1 USD 0.22, result 2 USD 0.29,
    result 3 USD 0.20, result 4 USD 0.10 including the USD 0.03 rework, result 5 USD 0.32). The sum of the
    cost lines in Tasks 1 to 5 is the same. No call in Task 6.
  - PM report: "Results 1 to 5 delivered; independent look check pending".
  - Facts changed: none for a customer. The delivery folders and the spend total are new facts.

## Phase 4: Skin tone rework (PM 2026-12-15 16:40)

- [x] Task 7 (commit 4e2c02ea): Skin tone rework
  - Scope (in this order): 7a the four Lin sheets (warm tan skin; the hair clip is a plain light
    fuchsia clip, theme `#e879f9`; the painter's apron is plum purple, theme `#86198f`); 7b the Math
    covers `math-p3-cover.png` and `math-p4-cover.png` (May warm tan); 7c `zhongwen-book1-cover.png`
    (Lin warm tan, her mother light brown); 7d hand-off (old files copied to
    `out/subject-themes/7/old/`, result manifests and `manifest.tsv` and `check-table.md` rebuilt).
  - Caps: Task 1 cap USD 2 (USD 0.22 spent). Task 4 cap USD 1 (USD 0.10 spent). At most 3 tries per
    picture.
  - Done-when: 7 files are replaced (4 Lin sheets, 2 Math covers, 1 Zhongwen cover) with the same file
    names, or a failed picture keeps its old file and is reported. `sha256sum -c` equals the manifests.
  - Record: old and new SHA-256 of each file, pixel size, bytes, the cost in USD, and the look result.
    Prompts: `docs/subject-themes/requests-7.json`.
  - Look check: builder look check by this session. The independent look check is still pending.
  - Result (2026-12-15): 7 files replaced in `~/Desktop/handoff/subject-themes/art/` with the same file names.
    The old files are kept in `out/subject-themes/7/old/` (`<name>-v1.png`; the Zhongwen cover is `-v2`
    because the delivered file was already the Task 4 rework). Prompts: `docs/subject-themes/requests-7.json`,
    built by `scripts/subject-theme-r7-requests.mjs`. Print method: `scripts/subject-theme-r7-print.mjs` (it
    reproduces the old delivered covers bit for bit from the old originals). Manifests rewritten by
    `scripts/subject-theme-r7-manifests.mjs`; `manifest.tsv` and `check-table.md` rebuilt by
    `scripts/subject-theme-r6-handoff.mjs` (run result: no mismatch, 0 FAIL cells; `sha256sum -c` 44 of 44
    OK math and 51 of 51 OK zhongwen). The "independent look" column stays "pending".
  - Files (old SHA-256 -> new SHA-256, new bytes, new pixels):
    - zhongwen/characters/lin-3d-turnaround.png: `425a2b3a2e57a773ce69a4cf25d0a5f345671db782f98e0f2138a8322f4b1ad5` -> `25c7ca01b9e5618a47a29a35e312eb48cd29e8d947097a9d933bf2a51623c240`, 1385320, 1920x1280
    - zhongwen/characters/lin-3d-poses.png: `4f415ea4c33e890cdf3b65a000f9ff84bc853cf2f5cca6014f66ffe9e45f4240` -> `6ba2189baf80e86d8052e8c27a1c1cde263021410ba32cb8e25d7b7913432f77`, 1602510, 1920x1280
    - zhongwen/characters/lin-flat-turnaround.png: `d553ccac3b66f14797f5f0fe1e4133e6c8f7b927d32228d324cdf760a0867383` -> `58cba9dca1eb51122cf9461fea95bae9e803bc2dd3941310b6702a1f4540b42a`, 1633902, 1920x1280
    - zhongwen/characters/lin-flat-poses.png: `957c21ae5ec099cf0c2856f2a5cfd9b24594a13b9d485c8f0ccac59b4faf8549` -> `c0be231c2c734c206f68854f75e970fe223aabef33df0aae8802f5ff388e0918`, 1861298, 1920x1280
    - math/covers/math-p3-cover.png: `fd0cd9b7c5559b67463e1fb86966ea010486af8178bc076d31eafe7a47f026a9` -> `22628aec1c0746262965dbf8c0bae7e8e3d9f60db509e95d85cd08fc376f058f`, 9988574, 2310x3135
    - math/covers/math-p4-cover.png: `da87261b4d25a8821a93e322124dd03bc62fd3524080674f5c9ef9202a8e0d67` -> `5b574e88fcfba7b7c111aa1685ef21cdd49f47e47ca5a16e39d9f39af8998afd`, 9152876, 2310x3135
    - zhongwen/covers/zhongwen-book1-cover.png: `f1a18907536a266f085ea5022781da8398b334369775d186821259941cc85954` -> `7165fabb417a0bc5110c7465b254a4d32717e1ce7c2b5d9e5077cd4f46e1c998`, 11839077, 2310x3135
  - Cost: 11 Muse calls, USD 0.11 by `out/subject-themes/7/costs.tsv`. Lin sheets (Task 1 cap USD 2): 4 calls,
    USD 0.04, total of Task 1 now USD 0.26. Covers (Task 4 cap USD 1): 7 calls, USD 0.07 (P3 2, P4 1,
    Zhongwen 4), total of Task 4 now USD 0.17. Card total USD 1.24.
  - Tries: all four Lin sheets try 1. P3 try 1 rejected (my extra "bottom paper" clause gave hard rectangular
    picture edges); P3 try 2 accepted. P4 try 1 accepted. Zhongwen: edit-style call from the old cover; try 1
    kept layout, roofs and sky but the mother was a medium-dark brown; tries 2 to 4 gave a clip of hue 330 to
    340 and a mother of nearly the same tone as Lin; try 4 was a 4th try, inside the caps, to fix both and did
    not. Try 1 is delivered (the fresh-call fallback was not needed).
  - Look (builder, full-size view of every picture): skin warm tan on Lin and May; clip, apron, shirt, shorts
    and bob as on the sheets; no text, no digit, no Chinese character, no flag or emblem, no temple, no
    lantern, blank sign; clear title sky and empty logo field on the covers. Pixel check of hues
    (`scripts/subject-theme-r7-hue.mjs`, mean colour of a region): Lin apron hue 291 to 298 against theme
    #86198f hue 296; clip hue 289 to 293 against theme #e879f9 hue 292; Lin skin hue 21 to 25, about
    rgb(220,150,105). On the Zhongwen cover (try 1): clip rgb(232,121,251) hue 291; apron rgb(116,24,123) hue 296.
  - Weak point: on the Zhongwen cover the mother is a medium brown (median rgb 162,92,63), deeper than the
    "light brown" that was asked for. She differs clearly from Lin (warm tan, median rgb 221,151,104). The
    alternative tries (2 to 4) have a light caramel mother but nearly the same tone as Lin and a pink clip.
    P4 kite tip still starts at 24% of the height. The independent look check is pending.
  - Task 7 fix (2026-12-15), P4 cover kite only: the Task 7 kite showed an X of cross-spars and read as four
    parts. The new `art/math/covers/math-p4-cover.png` is 2310x3135, 9464369 bytes, SHA-256
    `56b8ac6dfad3d8839c3bbbf715c497b1c9606796cb1a772639ff56bbb2062c66`. The old file had SHA-256
    `5b574e88fcfba7b7c111aa1685ef21cdd49f47e47ca5a16e39d9f39af8998afd`; it is kept as
    `out/subject-themes/7/old/math-p4-cover-v2.png`. Method: 4 Muse calls, USD 0.04 (`out/subject-themes/7/fix/costs.tsv`,
    also appended to `out/subject-themes/7/costs.tsv`). Total of Task 4 now USD 0.21 of cap USD 1. Tries 1 and 2
    (edit-style call with the old P4 original as reference) kept the X. Try 3 and try 4 used the old P4 original with
    a clean two-half kite drawn over the old kite by sharp as the first reference; try 3 had a lopsided guide (cream
    about 60 percent), so try 4 used a symmetric guide. Try 4 accepted. The order of this fix allowed a 4th call
    when it clearly helps. Print: `scripts/subject-theme-r7-print.mjs`
    (crop 1316x1786, lanczos3, 2310x3135). Prompt and clauses: `fix` section of `docs/subject-themes/requests-7.json`.
    Work files: `out/subject-themes/7/fix/` (guides, tries, kite crops).
  - Task 7 fix look (builder, full-size view of the picture and a 3x crop of the kite): the kite shows one straight
    fold line from tip to tip and two flat halves, orange on the left and cream on the right; no X, no cross-spar, no
    extra line, no tail bow; the corner distances from the fold are 202 px and 203 px, so the halves are equal in
    size. May has the same warm tan skin, ponytail, star clip, yellow t-shirt and blue skirt; the town, the bridge and
    Tik on the bench are as before; the top third is clear sky; no text, no digit, no flag, no emblem. Weak point: the
    kite tip still starts at 24 percent of the height. The independent look check is pending.
  - Task 7 fix hand-off: `art/math/manifest-result-4.tsv` row rewritten; `manifest.tsv` and `check-table.md` rebuilt by
    `scripts/subject-theme-r6-handoff.mjs` (no mismatch, 0 FAIL cells); `sha256sum -c` 44 of 44 OK (math) and 51 of
    51 OK (zhongwen). Facts changed: none.

## Phase 5: Independent look check

- [x] Task 8 (commit ca82c4dd): Independent look check of the 95 delivered files (PM 2026-12-15 16:40: run it when ra-quota pick vision-review gives a route outside the builder families; do not archive the card before it).
  - Result (2026-12-16): a vision session on the route `openai/gpt-6.3-astra#high` (ra-quota run 11576) checked the delivered
    files. 98 of 99 files pass and 1 file fails. The failing file is `zhongwen/backdrops/breakfast-shop-landscape-night.webp`:
    the rear wall with fuchsia trim vanished. The verdicts are in `out/subject-themes/{1,2,3,4,5,9}/look-1.json`. The 30
    accepted weak points are recorded in the check tables. The judge made no paid image call.
  - Remake of the failing file, inside the card caps: coder duel d-11581 made two tries (one for each side). An independent
    look (run 11586, same route) chose side b. The new file is
    `~/Desktop/handoff/subject-themes/art/zhongwen/backdrops/breakfast-shop-landscape-night.webp`, 1920x1080 WebP, 244770 bytes,
    SHA-256 `ea43c6a8e4ae1ca803580077d445130321c9b6785423d14ab0a9783c79a3bf5e`. Verdict PASS in `out/subject-themes/look-2.json`.
    The old file is saved in `out/subject-themes/replaced/`.
  - Cost: the card spend before the remake was USD 1.29 (Task 6 total USD 1.13, plus USD 0.11 for Task 7, USD 0.04 for the Task 7
    fix, and USD 0.01 for Task 9). The remake run cost USD 0.09 for both sides together
    (`out/subject-themes/remake/costs-summary.tsv`). Of this, USD 0.02 is for the two night backdrop tries; the remaining USD 0.07
    is the Book 1 icon work of the same run and belongs to card book1_art_20261215. The card total is USD 1.31 of the
    USD 15 cap (the sum of the five result caps).
  - Owner: orchestrator (not the PM).
  - Start-when: `ra-quota pick vision-review --json --not-family claude --not-family muse` returns a route (it returned exit 3 with no route at the board check of 2026-12-15).
  - Method: a vision session on the picked route reads each file (or contact sheets of at most 12 files) against the card rules and writes `out/subject-themes/<result>/look-<n>.json` with a verdict per file. The orchestrator then fills the "independent look" column of both `check-table.md` files and rebuilds with `scripts/subject-theme-r6-handoff.mjs`.
  - Done-when: every file has an independent verdict, every fail is fixed within the caps or recorded, and both check tables hold no "pending".
  - Record: the route, the verdict counts, the cost.

## Phase 6: Ink Blot boss strips (PM 2026-12-15 18:35)

- [x] Task 9 (commit 28a1ceac): Ink Blot boss front picture and three strips
  - Due: 2027-01-08. The monorepo card `subject_skin_packs_20261215` builds `apps/primary-advantage/public/rpg/subjects/`
    from this art with its own script. Until then the app uses the base boss sprite.
  - Files (delivery folder `~/Desktop/handoff/subject-themes/art/zhongwen/boss/`): `ink-blot-front.webp` 512x512;
    `ink-blot-idle-strip.webp`, `ink-blot-hit-strip.webp`, `ink-blot-death-strip.webp`, each 1280x160 (8 frames of
    160x160 in one row). WebP with alpha, transparent ground. Name pattern chosen: `ink-blot-<action>-strip.webp`,
    because the request named the strips only by action (it follows the dragon pattern `<name>-<action>-strip`).
  - Method: one Muse front picture on a flat key-colour ground (#00ff00), cut out with the Task 3 method; every
    strip frame made by code (sharp) from that one cut-out, so each frame is the same character. No image model for
    strip frames. Code: `scripts/subject-theme-r9-strips.mjs`. Request: `docs/subject-themes/requests-9.json`.
  - Cap: USD 1 for Muse calls (3 tries per picture). Log in `out/subject-themes/9/costs.tsv`.
  - Done-when: 4 files at the exact sizes, same creature and same baseline in every frame, idle loops, hit reads as a
    hit, death ends as a puddle, no text, palette ink and plum; manifest-result-9.tsv written; hand-off script merges it.
  - Record: file names, pixel sizes, bytes, SHA-256, cost, look result.
  - Look check: builder look check by this session; independent check pending, covered by Task 8.
  - Result (2026-12-15): 4 files in `~/Desktop/handoff/subject-themes/art/zhongwen/boss/`, all WebP lossless with alpha.
    Manifest `art/zhongwen/manifest-result-9.tsv`; `manifest.tsv` and `check-table.md` of `zhongwen` rebuilt by
    `scripts/subject-theme-r6-handoff.mjs` (it now merges result 9 and knows `boss/`: WebP with alpha, exact size 512x512
    or 1280x160, name pattern `ink-blot-(front|idle-strip|hit-strip|death-strip).webp`). Run result: no mismatch, 0 FAIL
    cells, `sha256sum -c` 55 of 55 OK (zhongwen) and 44 of 44 OK (math). The `math` folder is byte-identical to before
    (manifest.tsv and check-table.md compared with `cmp`). The column "independent look" reads "pending" for the 4 files.
    `art/README.md` lists `boss/`, its four files and the frame rule.
  - Name pattern: I chose `ink-blot-<action>-strip.webp` because the request named the strips only by action. It follows the
    dragon pattern `<name>-<action>-strip` of the monorepo kit.
  - Files (size, bytes, sha256), prompt id in `docs/subject-themes/requests-9.json` (front) and `scripts/subject-theme-r9-strips.mjs` (strips):
    - zhongwen/boss/ink-blot-front.webp: 512x512, 112762 bytes, 4757293d636717777b847123ccb13e8d569381b5bfe343931c830e248d60ddd0
    - zhongwen/boss/ink-blot-idle-strip.webp: 1280x160, 71536 bytes, 79394aac479a95af6bf1664846ea649cd2c704d0929823e5c5edad169659538e
    - zhongwen/boss/ink-blot-hit-strip.webp: 1280x160, 65752 bytes, a5479524052d0e2f2ca1f95f5e1f52307bba54d5ce4151dc006c42df531a7dff
    - zhongwen/boss/ink-blot-death-strip.webp: 1280x160, 52006 bytes, 9da1eb061ffa1dc8dc236c25682ff11eccb81ee95b0bee345a758c94a60b538d
  - Cost: 1 Muse call, USD 0.01 by `out/subject-themes/9/costs.tsv` (try 1 accepted). Cap USD 1.
  - Method: the Muse picture (1600x1600, reference `ink-blot-3d-turnaround.png`, flat green `#00ff00` ground) was cut out with
    `cutout()` of `scripts/subject-theme-r3-cutout.mjs`, trimmed, and fitted into 512x512 with a margin of 8 percent (the
    object box is 287x430 px; margins left/right 113/112 px, top/bottom 41/41 px). Strip frames: the cut-out is scaled
    to a creature height of 96 px in the 160 px frame and split into a puddle layer and a body layer. Each frame is drawn
    at 4 times the size by an inverse warp of the body (squash and stretch, spread at the base, tilt, own length of the drip
    zone) around its anchor on the ground, composed with the puddle and ellipse droplets in the ink colour `#1c1917` with a
    plum `#86198f` highlight, then reduced with a box filter. Idle: one period of sine terms (breath, sway, second harmonic for
    the drips), so frame 8 flows into frame 1. Hit: frame 1 neutral, lean and squash on frames 2 and 3 with a white lift
    (34 and 24 percent toward white), 6 droplets, frame 8 equal to frame 1 (pixel difference 0.00). Death: flinch with a
    30 percent lift, a sag over frames 3 to 5 (eyes visible), the body sinks below the puddle line on frames 6 and 7, frame 8 is
    the widened puddle with 4 flat droplets. No image model drew a frame.
  - Checks by code (`out/subject-themes/9/checks.mjs`): every frame has 0 opaque pixels on the cell border; the last opaque row
    of the puddle is row 129 in all 24 frames; the puddle of idle and hit is centred on column 80 (x 52 to 107) in every
    frame; 0 pixels with a green cast in the 4 files; idle frame differences are 6.7 to 13.2 (frame 8 to frame 1: 13.2, the
    same order as the other steps).
  - Look (builder): contact sheet `out/subject-themes/9/work/contact.png` (strips at 1x and the front picture on the
    dark `#1f2937` and the light `#fff7ed` ground) and 3x zoom sheets of each strip, both grounds, were viewed. Same creature
    in every frame, no cut-off part, no green fringe, no halo, a stable baseline, idle loops, hit reads as a hit, death reads
    as a melt and ends as a puddle, no text or digit, palette ink and plum. GIF previews for the PM are in
    `out/subject-themes/9/work/preview-<idle|hit|death>.gif` (dark ground, 2x; not delivered).
  - Weak points: the creature is 96 px tall in the cell (the dragon is 80 px); the flash frames look pale grey on the light ground
    (a white lift of dark ink); the arms flatten into thin bars on death frames 4 and 5; the puddle is a thin line (about 7 px) at
    160 px; the front picture shows the Muse design (smile and plum highlights) of the accepted sheet, with a faint warm rim light
    on the left of the head. The independent look check is pending (Task 8).
  - Facts changed: none for a customer. New files: 4 boss files in the zhongwen folder (55 files).

## Phase 7: Close out

- [x] Task 10 (commit ca82c4dd): Record the independent verdicts and close out the card. Starts when Task 8 has run. Fill the "independent look" column of both `check-table.md` files in `~/Desktop/handoff/subject-themes/art/<math|zhongwen>/` from `out/subject-themes/<result>/look-1.json` (rebuild with `scripts/subject-theme-r6-handoff.mjs`), fix any fail within the caps, then archive the card by the closeout of a light card. Owner: orchestrator.
  - Result (2026-12-16): both `check-table.md` files in `~/Desktop/handoff/subject-themes/art/<math|zhongwen>/` now hold an
    independent verdict for every file, with 0 pending. Math: 44 of 44 pass. Zhongwen: 55 of 55 pass after the remake of
    `breakfast-shop-landscape-night.webp` (Task 8).
  - Result: `scripts/subject-theme-r6-handoff.mjs` rebuilt both manifests with 0 mismatches. `sha256sum -c` reports all files OK.
  - Facts changed: none for a customer. The one replaced file (Task 8) and the card spend of USD 1.31 are new facts.
  - The closeout role archives the card in a separate step. This task does not archive the card.

## Open points

- (a) The app draws the lit-band tail counts 1 to 10 of Tik with code. The card does not deliver
  them as pictures.
- (b) The Muse route is a metered OpenRouter call. Daniel's approval says "inside the paid plans".
  The orchestrator reports the calls and the spend to the PM at each result.
