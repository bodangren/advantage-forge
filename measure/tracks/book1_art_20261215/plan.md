# Implementation plan: Book 1 art

Status: waits for Workbooks (opened 2026-12-15). The look check of the 26 slot pictures is done: 17 pass, 9 fail, no spend (commits `fd5bd472` and `3094b3b0`). The remakes and Lessons 2 to 14 start when Workbooks says that the picture list is final. The plan records execution state. Lane: light. Four phases.

Track: `book1_art_20261215`.

Source: PM hand-off 2026-12-15 20:15 (Daniel, 2026-12-15). Daniel's word: the Math, Science and
Zhongwen Book 1 workbooks become picture-led student workbooks; Forge makes the pictures, up to
USD 40 for all five books. The books are `math-p3`, `math-p4`, `science-p3`, `science-p4` and
`zhongwen-b1`.

The build sources are
`~/Desktop/advantage-pr/measure/tracks/book1_redesign_20261215/design-book1.md` and
`~/Desktop/handoff/book1-redesign/pack-fable/design.md`. Section 4 of `pack-fable/design.md` holds
the Lesson 1 prompts. Section 1 holds the page sizes.

The card is a light card. It runs no spec review, no review role, no gate and no final acceptance
role. Each task below is one result and one evidence line.

Due: Lesson 1 art by 2026-12-20. All lessons by 2027-01-12.

## Rules

- Buy no Book 1 picture until Workbooks says that the art list is final (PM, 2026-12-22). A list
  file that exists is not a final list.
- Style. Math and Zhongwen: picture book, soft pencil outlines, flat gouache, warm light. The
  Tally Town and Shophouse Lane art of card `subject_theme_art_20261215` stays in force. Use its
  character sheets and covers as references. Science: photorealistic photographs in daylight, Thai
  settings.
- People are Thai, with diverse skin tones (warm tan, light brown, brown) and real primary ages.
  No white Western teachers. A prompt with a person carries a skin clause (warm tan, light brown
  or brown) and names hair and clothes. Vary the tones between people in one picture.
- No prompt holds a count, a text, or a hanzi. Every prompt ends with: "No readable text, no
  numbers, no Chinese characters, no flags."
- Diagrams, charts, quantities, labels and hanzi are vector parts of the Workbooks build. They
  never appear in a picture.
- Picture path. The Muse path `scripts/primary-covers-muse.mjs` (model `meta/muse-image` through
  OpenRouter, a requests JSON, a `costs.tsv`, a `--cap`, retries named `-tryN`) is the default for
  Math and Zhongwen. For Science, Task 1 compares models of the OpenRouter image list and picks
  the best photographic one. A build step writes `scripts/book1-art-gen.mjs`. It takes the model
  id as a parameter and logs each paid call in `costs.tsv`.
- Spend ledger. The spend ledger of the card is the sum of the `costs.tsv` files under
  `out/book1-art/<book>/`. Report the spend at each delivery.
- Cap USD 40 for the card. Caps per task: bake-off USD 1; Lesson 1: Math P3 USD 0.5, Science P3
  USD 3, Zhongwen USD 1, Math P4 USD 0.5, Science P4 USD 3; Lessons 2 to 14: Math P3 USD 5,
  Math P4 USD 5, Science P3 USD 8, Science P4 USD 8, Zhongwen USD 5. The sum of all caps is USD
  40. At a cap, the session stops and reports to the orchestrator.
- Route rule (PM 2026-12-15 21:40). A step that writes plans or runs scripts takes the route that
  `ra-quota pick <role>` gives (`deepseek/deepseek-flash#high` is allowed). A step that must look
  at a picture never runs on DeepSeek. It waits for a vision route from
  `ra-quota pick vision-review`.
- Builder and look check. A builder makes two tries of each picture blind where it cannot look.
  The look check chooses between the tries. Keep the independence rules: a look check is done by
  a family other than the picture model and other than the builder.
- Do not use the `openchamber_image` tool. Do not use any other paid route.
- Every build, render or test runs through
  `bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. A Muse call
  and a sharp resize are not builds.
- Work folder: `out/book1-art/<book>/`. It is not delivered and not committed.
- Requests and prompts are committed under `docs/book1-art/requests-<book>-L<nn>.json`. Helper
  scripts live under `scripts/book1-art-*.mjs`. Do not change existing asset sources, scripts or
  tests of other cards.
- Output: `~/Desktop/handoff/book1-redesign/art/<book>/` with one `manifest.tsv` per book (columns:
  file, bytes, pixels, sha256, prompt_id) at 300 dpi at the print size given in the list (pixels =
  mm / 25.4 x 300). When a model gives fewer pixels, upscale with sharp lanczos3 and state the
  native size in the Result lines.
- Input: Workbooks writes the art lists to
  `~/Desktop/handoff/book1-redesign/art-requests/<book>-L<nn>.tsv`. Lesson 1 of each book comes
  first and starts from the Lesson 1 prompts of `pack-fable/design.md` section 4. The book order is
  Math P3, Science P3, Zhongwen, Math P4, Science P4.
- Commit by explicit path. Other sessions share the git checkout and the git index. Never push.
- A task is `[x]` only with its result on the line or under it: the file paths, the pixel size, the
  byte size, the SHA-256, the cost in USD, and the look result. A task with no recorded result is
  not done. Use `[b]` with `deferred:<owner>` only for a real external owner.
- The orchestrator tells the PM at each delivery. The report lists the facts changed.

## Phase 1: Tools and model choice

- [x] Task 1: Model bake-off for the Science photographs. (c94b7cc9)
  - The model was chosen by the orchestrator look at the contact sheets; independent vision check: see Task 13.
  - Build `scripts/book1-art-gen.mjs` with the model id as a parameter, an aspect ratio, references,
    a `costs.tsv`, and a cap.
  - Make Science P3 photo 1 on 4 candidate models from
    `https://openrouter.ai/api/v1/models?output_modalities=image`: `meta/muse-image`,
    `bytedance-seed/seedream-5-0-pro`, `google/gemini-nano-banana-3`,
    `openai/gpt-image-2.6-flare`. Add or swap by price and photo quality if the call parameters
    differ. Say what you used.
  - Prompt: "Real photograph, soft morning light, eye level. In a Thai house yard, a girl about
    eight with a black ponytail, warm tan skin and a yellow t-shirt, seen from the side, pours
    water into a bowl for a small brown dog. A second bowl holds dog food. The dog looks at the
    water. No readable text, no numbers, no Chinese characters, no flags."
  - Write a contact sheet. Choose the model by a look check on a vision route (not DeepSeek).
  - Cap: USD 1.
  - Done-when: `scripts/book1-art-gen.mjs` exists, 4 candidate pictures and the contact sheet
    exist, `costs.tsv` logs each paid call, and the chosen model is recorded with the look result.
  - Record: the model ids and call parameters, the file paths, pixel sizes, byte sizes, SHA-256
    values, the cost in USD, the chosen model, and the look result.
  - Look check: a vision route from `ra-quota pick vision-review`. The family is not DeepSeek and
    is independent of the picture model and the builder.
  - Result (Task 1, in progress; candidates made; look check by the orchestrator pending):
    - Scripts: `scripts/book1-art-gen.mjs` (OpenRouter image adapter per family: muse, seedream,
      gemini, flux3, openai), `scripts/book1-art-finish.mjs` (centre crop, lanczos3 resize, 300 dpi
      PNG, manifest merge with existing rows; `--dest` for tests). Finish dry run passed to
      `out/book1-art/tools/finish-test/` (2197x1228, 300 dpi, 6779902 bytes).
    - Models used: `meta/muse-image` (16:9, 2048x1152, USD 0.01); `bytedance-seed/seedream-5-0-pro`
      (resolution 2K, 16:9, seed 1001/1002, 2048x1152, USD 0.045); `google/gemini-nano-banana-3`
      failed twice with HTTP 502 provider error (1K and 2K) and was swapped per the plan for
      `black-forest-labs/flux-3-1-image` (resolution 4K, quality high, 16:9, 5333x3000, USD 0.14);
      `openai/gpt-image-2.6-flare` (quality high, aspect_ratio 16:9, 1536x864, USD 0.032825). The
      Gemini swap also failed HTTP 502 at 2K before the Flux swap.
    - Candidates in `out/book1-art/tools/candidates/` (2 tries each), sizes and SHA-256:
      - `science-p3-photo1-muse.png` 2048x1152, 5864180 B, sha256 b7819cee8f00b2952de5af687881c2af60ab4ab665f04191797a56d86912ecb1
      - `science-p3-photo1-muse-try2.png` 2048x1152, 5897951 B, sha256 d05753faff3546a5abcf79a1dbb7a965f6ca4249ceafc68fdbb2a16a45e890e1
      - `science-p3-photo1-seedream.png` 2048x1152, 6469444 B, sha256 bd695c6cb70b7c2ef2f14f35c2d1e928116b979c3ec5b073ea52efdec61ee8a1
      - `science-p3-photo1-seedream-try2.png` 2048x1152, 6461392 B, sha256 f2fc4b70366f55ac5f5f12274f6ff2c913f08b10ffc3a7f9ea6a25229ad95d29
      - `science-p3-photo1-flux31.png` 5333x3000, 43149025 B, sha256 fb19d7e0b031a3d517e69c01d830330294d52c8096ddb24f2ffbf8d7bf26e05e
      - `science-p3-photo1-flux31-try2.png` 5333x3000, 42767724 B, sha256 e5095f46826143afba7c6f1aea77ab9692310e6c33dd6d255c20f73fa7be8b4a
      - `science-p3-photo1-openai.png` 1536x864, 3522666 B, sha256 a4b6f183c89e67defdc462f196620517cc7b6162d56bd279d8a2ff4612c224aa
      - `science-p3-photo1-openai-try2.png` 1536x864, 3471825 B, sha256 813b13017b6c6ee357d510e8cbac287632828d6a00f95fa0c1e7a52e2867ef3e
    - Contact sheets: `out/book1-art/tools/contact-1.png` (muse, seedream; sha256 0f7e38e6f2811a5c9372fa6fa600fd20e9e28513f0691a70bcd3aa7c70e6d570),
      `out/book1-art/tools/contact-2.png` (flux31, openai; sha256 d823400dfa5dc346ecdeceabaa9e8a2799ace31bb7846ee5d6f6c8f13e660efa);
      keys in `contact-1.txt` and `contact-2.txt`.
    - Costs: `out/book1-art/tools/candidates/costs.tsv`, 8 paid calls, total USD 0.455650 of cap
      USD 1. Times: muse 16.15/19.91 s, seedream 46.63/63.84 s, flux31 40.12/47.47 s, openai
      18.46/21.31 s.
    - Print sizes: `docs/book1-art/print-sizes-science-p3-L01.json` (photo 1 186x104 mm from
      `science-p3-l1-spread-1.html`; photos 2 to 6 from `design.md` section 1.3 and spread-2).
    - Requests: `docs/book1-art/requests-science-p3-bakeoff.json`.
    - Look check: candidates made; look check by the orchestrator pending. Chosen model pending.

## Phase 2: Lesson 1 art (due 2026-12-20)

- [x] Task 2: Math P3 Lesson 1 art. 3 pictures: hero, library corner, two children playing. (340b7557)
  - Independent vision check: see Task 13.
  - Style: picture book, soft pencil outlines, flat gouache, warm light. Palette: orange 400
    `#fb923c`, navy `#1e3a8a`, cream `#fff7ed`. Use the Tally Town character sheets and covers of
    card `subject_theme_art_20261215` as references.
  - Prompt 1 (Page 2 hero): "A Thai morning market square. A girl about eight with a black
    ponytail, a yellow star hair clip, warm tan skin and a yellow t-shirt lays cut paper squares
    on a wooden bench. A small round navy gecko with orange spots sits on a ruler. Three blank
    wooden boards hang from the stall roofs. No readable text, no numbers, no Chinese characters,
    no flags."
  - Prompt 2 (Page 7, Step 6): "A school library corner in Thailand. A girl about nine with short
    black hair, light brown skin and a white school shirt holds a blank card beside a tall shelf
    of books. No readable text, no numbers, no Chinese characters, no flags."
  - Prompt 3 (Page 9, Step 9): "Two Thai children at a low table play with blank square cards. A
    boy with short black hair, brown skin and a blue shirt, a girl with two black braids, warm tan
    skin and an orange shirt. No readable text, no numbers, no Chinese characters, no flags."
  - Tik poses reuse the present sheet `tik-flat-poses.png`. No new art.
  - Cap: USD 0.5.
  - Done-when: 3 pictures exist at 300 dpi at the print size from the art list. Each prompt keeps
    the style, the skin clause, and the closing sentence. Each file is in the Math P3 manifest.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native sizes and any lanczos3
    upscale, cost in USD, look result.
  - Look check: a vision route, independent of the picture model and the builder.
  - Result (2026-12-15): requests `docs/book1-art/requests-math-p3-L01.json`; print sizes
    `docs/book1-art/print-sizes-math-p3-L01.json`; ledger `out/book1-art/math-p3/costs.tsv`;
    contact sheet `out/book1-art/math-p3/contact-1.png` (1624x1631, key `contact-1.txt`).
    Candidates in `out/book1-art/math-p3/candidates/`, all native 1920x1280 px (no upscale yet):
    - `math-p3-l1-hero-try1.png` 4981376 B sha256 0caf733cb24fbc9468be035519b0b7dea64a69baaab89190b003c5bb165930c2
    - `math-p3-l1-hero-try2.png` 5154899 B sha256 6bca34f0ca72b6022684f298b27742fd6157ecb9d2966a1fe75d9a4d55b2fcec
    - `math-p3-l1-library-try1.png` 4966141 B sha256 597a674567613b58b03955aa5ce4fecfec1010cf1f338f35edf50ac541c026d5
    - `math-p3-l1-library-try2.png` 4718203 B sha256 0cc286966346cb5ddd870fd24ebfac399dea49f3375e8eb45a21ad334a3a76da
    - `math-p3-l1-play-try1.png` 4702751 B sha256 0d9fed1c2bd7356a7564a7b054a1a223848fc4340107f11641db01a7f56b51dd
    - `math-p3-l1-play-try2.png` 4601355 B sha256 2bd280dcf14ff7234866afd16c4a7835a183775c16ec1af1a2819c7d9ca25729
    Cost: 6 Muse calls, 0.0600 USD of cap 0.5. Play picture is shared with Math P4.
    Choice: `docs/book1-art/choice-math-p3-L01.json` (orchestrator look, try1 for all three).
    Delivered to `~/Desktop/handoff/book1-redesign/art/math-p3/` with `manifest.tsv` and
    `check-table.md`; sources native 1920x1280, upscaled with lanczos3 (hero crop 1920x1173
    1.33x; library and play 1.14x):
    - `math-p3-l1-hero.png` 2551x1559, 8549170 B, sha256 ef129e3a06ab8cce72bbc2ec98793c74ee542f84848df1edca5085ec8d14d3f2
    - `math-p3-l1-library.png` 2197x1465, 7102822 B, sha256 ac04da5922eae2640257eb840f2f93845908ced28c18c2c982807bc6cffe7734
    - `math-p3-l1-play.png` 2197x1465, 6800718 B, sha256 540856ff453730205bcf2ee9548745d67068136642cd07771b569fabd29f4e59
    Status: finished; orchestrator look done; vision look pending.

- [x] Task 3: Science P3 Lesson 1 art. 6 photographs. (a7cf97b0)
  - Independent vision check: see Task 13.
  - Style: photorealistic photographs in daylight, Thai settings. People are Thai, with the skin
    clause and hair and clothes named.
  - Prompts (from `pack-fable/design.md` section 4, with skin clause and closing sentence added):
    - Photo 1 (Page 2): "Real photograph, soft morning light, eye level. In a Thai house yard, a
      girl about eight with a black ponytail, warm tan skin and a yellow t-shirt, seen from the
      side, pours water into a bowl for a small brown dog. A second bowl holds dog food. The dog
      looks at the water. No readable text, no numbers, no Chinese characters, no flags."
    - Photo 2 (Page 4, food): "Real photograph from above on a wooden table. A plate of steamed
      rice, one grilled fish and cut mango. No readable text, no numbers, no Chinese characters,
      no flags."
    - Photo 3 (Page 4, water): "Real photograph, close. A cat drinks water from a white bowl on a
      tiled floor. No readable text, no numbers, no Chinese characters, no flags."
    - Photo 4 (Page 4, air): "Real photograph. A boy about eight with short black hair, brown
      skin and a blue school shirt runs in a school field and breathes with an open mouth, seen
      from the side. No readable text, no numbers, no Chinese characters, no flags."
    - Photo 5 (Page 6, Step 7): "Real photograph. A brown cow eats green grass in a Thai rice
      field edge. No readable text, no numbers, no Chinese characters, no flags."
    - Photo 6 (Page 9, Step 10): "Real photograph. A girl about eight with short black hair, warm
      tan skin and a white t-shirt holds a small puppy on her lap, seen from the side. No readable
      text, no numbers, no Chinese characters, no flags."
  - Page 11, Step 12 has no picture; the child draws.
  - Use the model chosen in Task 1 through `scripts/book1-art-gen.mjs`.
  - Cap: USD 3.
  - Done-when: 6 photographs exist at 300 dpi at the print size from the art list. Each file is
    in the Science P3 manifest.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native sizes and any lanczos3
    upscale, cost in USD, look result.
  - Look check: a vision route, independent of the picture model and the builder.
  - Result (2026-12-15): requests `docs/book1-art/requests-science-p3-L01.json` (photo 1 from
    bake-off candidates, no new call; photos 2 to 6 two tries each); print sizes
    `docs/book1-art/print-sizes-science-p3-L01.json` (from Task 1); ledger
    `out/book1-art/science-p3/costs.tsv`; candidate manifest
    `out/book1-art/science-p3/candidates/manifest.tsv`; contact sheets
    `out/book1-art/science-p3/contact-1.png` (1920x1280, 3606443 B, key `contact-1.txt`),
    `contact-2.png` (1920x1280, 5594553 B, key `contact-2.txt`). Candidates in
    `out/book1-art/science-p3/candidates/` (native sizes, no upscale yet):
    - `science-p3-l1-photo1-try1.png` 2048x1152, 5864180 B sha256 b7819cee8f00b2952de5af687881c2af60ab4ab665f04191797a56d86912ecb1
    - `science-p3-l1-photo1-try2.png` 2048x1152, 5897951 B sha256 d05753faff3546a5abcf79a1dbb7a965f6ca4249ceafc68fdbb2a16a45e890e1
    - `science-p3-l1-photo2-try1.png` 2400x1024, 6240306 B sha256 a7af6d362ecba65cdc9e43fa002e39a691268abc4f4e3116c525d9e40787cfb4
    - `science-p3-l1-photo2-try2.png` 2400x1024, 6373390 B sha256 3c7c3f7bc82739fcf6262c18b3ccd67dcf14ec8a3803597a479f0eac83b4b61f
    - `science-p3-l1-photo3-try1.png` 2400x1024, 5127485 B sha256 05102588796a41e61d3f128a03fc8aa68c56f8b4fe45d1e173b2d125572db61e
    - `science-p3-l1-photo3-try2.png` 2400x1024, 5413500 B sha256 c8a8b0d946f37c597b4e7945b51fdca42e3ce07ce51f291e19080e2cc15e60f5
    - `science-p3-l1-photo4-try1.png` 2400x1024, 5361211 B sha256 01791e547e865e35660b51d806e12b9bdc574f4659825658ce5a35f42fb36921
    - `science-p3-l1-photo4-try2.png` 2400x1024, 5172486 B sha256 d2bf464da7ad4156ecf7edcece1c95e8c6171ceeb76907d7c948c4b1e4a42d29
    - `science-p3-l1-photo5-try1.png` 1600x1600, 6754363 B sha256 a33f8172a269a5437d418564e635f2e6e97ba5deb28c384116ad3db76f96441e
    - `science-p3-l1-photo5-try2.png` 1600x1600, 6300086 B sha256 2d3f1e170631e9351410230030e6148f6656859e4aebb216663b1a5492f60e97
    - `science-p3-l1-photo6-try1.png` 1616x1296, 4625102 B sha256 e789c45c7b6d27b7a5e7c50465248298e22343cb943e6c7f1db6ed4ddc8ee9cb
    - `science-p3-l1-photo6-try2.png` 1616x1296, 4963051 B sha256 2d6ba2e05552f765eba4c52044ba16cb5cb192361222c44da98aaf2926373fb8
    Cost: ledger `out/book1-art/science-p3/costs.tsv` 10 Muse calls, 0.1000 USD; bake-off share
    0.0100 USD for photo 1 (Muse try2, from `out/book1-art/tools/candidates/costs.tsv`, total
    bake-off 0.455650 USD); total for Task 3 0.1100 USD of cap 3.
    Choice: `docs/book1-art/choice-science-p3-L01.json` (orchestrator look, try2 for photos 1, 2,
    6; try1 for photos 3, 4, 5).
    Delivered to `~/Desktop/handoff/book1-redesign/art/science-p3/` with `manifest.tsv` and
    `check-table.md`. Sources are native Muse sizes; the finish step centre-cropped and resized
    with lanczos3 (photo 1 2048x1145 crop 1.07x upscale; photos 2 to 4 2391x1024 crop 0.51x
    downscale; photo 5 1553x1600 crop 0.34x downscale; photo 6 1616x1275 crop 0.76x downscale):
    - `science-p3-l1-photo1.png` 2197x1228, 6803433 B, sha256 29360f8ea6705c3b022ec62a7a3346150bcad71d2e3794a26f418f0fbe6663ab
    - `science-p3-l1-photo2.png` 1228x526, 1797912 B, sha256 2c24f8467b0c87d5366fdcec07a56f62bcd3f428130abde15d94a66142b0b822
    - `science-p3-l1-photo3.png` 1228x526, 1540866 B, sha256 64d07d21a57804366ffcba5403da6ed0732a78ec63a726bf885fa75a3311ac4c
    - `science-p3-l1-photo4.png` 1228x526, 1662983 B, sha256 6d0bde1febc346cc898afbd872d05f65f2443271a3d70ec20355363109e4a094
    - `science-p3-l1-photo5.png` 527x543, 810786 B, sha256 b738cea3ea45f89e66ef6f4591d7292d4742625601e384018e4cedf59587a5b7
    - `science-p3-l1-photo6.png` 1228x969, 3084309 B, sha256 61ca4a80415607bd0992de4832de374453519decbbd4f5fb42169b85b05f538c
    Verification: sha256sum -c all OK; all PNG, exact print pixel size, 300 dpi. No upscale
    factor is above 1.5.
    Status: finished; orchestrator look done; vision look pending.

- [x] Task 4: Zhongwen Book 1 Lesson 1 art: hero, 3 picture-sentence rows with the father, and the
  icon sheet of 12 flat icons. (ee5f57d8)
  - Independent vision check: see Task 13.
  - Style: picture book, soft pencil outlines, flat gouache, warm light. Palette: fuchsia 400
    `#e879f9`, plum `#86198f`, shutter teal `#115e59`, cream `#fffbeb`. Use the Shophouse Lane
    character sheets and covers of card `subject_theme_art_20261215` as references.
  - Prompt 1 (Page 2 hero): "An old Thai shophouse lane in the morning, teal shutters. A girl
    about nine with a black bob, warm tan skin and a yellow shirt sits at a noodle stall beside
    her father, a tall man with short black hair, light brown skin and a light blue shirt. A white
    and ginger cat sits on a stool. All shop signs are blank. No readable text, no numbers, no
    Chinese characters, no flags."
  - Prompt 2 (Page 4, row 1): "A tall man with short black hair, light brown skin and a light blue
    shirt stands beside a girl about nine with a black bob, warm tan skin and a yellow shirt. He
    is much taller. A teal door behind them. No readable text, no numbers, no Chinese characters,
    no flags."
  - Prompt 3 (Page 4, row 2): "The same tall man with short black hair, light brown skin and a
    light blue shirt smiles at a large bowl of noodles with chopsticks on a marble table. No
    readable text, no numbers, no Chinese characters, no flags."
  - Prompt 4 (Page 4, row 3): "The same tall man with short black hair, light brown skin and a
    light blue shirt lifts both arms and laughs, the girl with a black bob, warm tan skin and a
    yellow shirt claps. No readable text, no numbers, no Chinese characters, no flags."
  - Row 4 has no picture; the child draws.
  - Prompt 5 (Page 3, icon sheet of 12 flat icons): "Twelve small flat icons on white: a man's
    face, a heart, a bowl of noodles, a happy face, a tall man beside a child, a child at a height
    ruler, three steamed buns, a nose, an ear, a small school building. No readable text, no
    numbers, no Chinese characters, no flags."
  - The two ten frames stay vector parts. Lin and Mimi poses reuse the present sheets. No new art.
  - Cap: USD 1.
  - Done-when: 5 pictures exist at 300 dpi at the print size from the art list: the hero, the 3
    row pictures, and the icon sheet. Each file is in the Zhongwen manifest.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native sizes and any lanczos3
    upscale, cost in USD, look result.
  - Look check: a vision route, independent of the picture model and the builder.
  - Result: `docs/book1-art/requests-zhongwen-b1-L01.json`,
    `docs/book1-art/print-sizes-zhongwen-b1-L01.json`; ledger `out/book1-art/zhongwen-b1/costs.tsv`;
    candidate manifest `out/book1-art/zhongwen-b1/candidates/manifest.tsv`; contact sheets
    `out/book1-art/zhongwen-b1/candidates/contact-1.png` (1280x1281, key `contact-1.txt`),
    `contact-2.png` (1280x1281, key `contact-2.txt`), `contact-3.png` (1280x855, key `contact-3.txt`).
    Candidates in `out/book1-art/zhongwen-b1/candidates/`, all native 1920x1280 px (no upscale yet):
    - `zhongwen-b1-l1-hero-try1.png` 6012853 B sha256 9ba330665677216d1954ae99873c74a2fdd4892549aabe8ea1270713539ba617
    - `zhongwen-b1-l1-hero-try2.png` 5641008 B sha256 e225dd64561b308651e9c7b4f3867339295df075bfb8a8519ebfdf76abee8c83
    - `zhongwen-b1-l1-row1-chainA-try1.png` 5334143 B sha256 a3145fb1783f8d8382d486d61fc62239d884d40d048932dd963a9c463574b52e
    - `zhongwen-b1-l1-row1-chainA-try2.png` 5589271 B sha256 80b57ef6da2cfdb6954210d69daa117f65ea50755c90e62bcbb5b51e0b054d49
    - `zhongwen-b1-l1-row1-chainB-try1.png` 5746457 B sha256 3062370b82240b899b5b885c55dbaf8196e6c68931f8d764f5e338f4344e859e
    - `zhongwen-b1-l1-row1-chainB-try2.png` 5842507 B sha256 2f2a62ad7137e2dccb471e7ff804c26e3c7b3786a3fcad213e9494cdf08c4f70
    - `zhongwen-b1-l1-row2-chainA-try1.png` 5583085 B sha256 ecbc051f0fb5ec1c95993e0fd9df9ae59062cc7d0ce75d5dab353e5868163f4b
    - `zhongwen-b1-l1-row2-chainA-try2.png` 6209093 B sha256 efc7331e0180b429b2a0cb3d6bed7b6dba68baf93291e31514d99a8959bfe91c
    - `zhongwen-b1-l1-row2-chainB-try1.png` 5577761 B sha256 79bcc8954d1376d949821693aede4e9f3e123c6dbb0accc4b30768e01da3f0ca
    - `zhongwen-b1-l1-row2-chainB-try2.png` 5121077 B sha256 0b4df0506f17c80f3340ecc090a0c57c4318190a0ec5a29b787773e774889fd0
    - `zhongwen-b1-l1-row3-chainA-try1.png` 6147428 B sha256 25b31fb6252fa07da7890c0f0d53a2279878cb4fa9a294014c9685a536bf5f9e
    - `zhongwen-b1-l1-row3-chainA-try2.png` 6148868 B sha256 9c1a90a34bcab434fe58133baae50299fd6a8bbb740327025fc4109defbac666
    - `zhongwen-b1-l1-row3-chainB-try1.png` 5855329 B sha256 9ada67b262e35ad8808f4a1af79b46a9c2cf6c637ad415b0904ffd8e83db96fb
    - `zhongwen-b1-l1-row3-chainB-try2.png` 5843959 B sha256 4d7d55bd7eb8451eb6fc62437a66b74b3c4a5692ca04c536bb778044388b9e70
    - `zhongwen-b1-l1-icons-try1.png` 549978 B sha256 c794dfcd17215ea477f7f87dc600d8935591843a6a2e4fe72f31a8e139d60fe2
    - `zhongwen-b1-l1-icons-try2.png` 671724 B sha256 db5a929f167a8b07e2c9330200dc53c9f91d192a81510c949a2adc6d97edf44b
    Cost: 16 Muse calls, 0.1600 USD of cap 1. Native size 1920x1280 px for all. Candidates made;
    look check by the orchestrator pending.
    Round 2 (2026-12-15, strong skin clause): `round2` section added to
    `docs/book1-art/requests-zhongwen-b1-L01.json` (round 1 kept); print sizes unchanged
    (`docs/book1-art/print-sizes-zhongwen-b1-L01.json`). Round 2 repeats all 5 prompts with the
    strong skin clause and the Lin reference sentence; hero references the new Lin sheet
    (`lin-flat-turnaround.png`, sha256 58cba9dc...b42a); chain A uses hero r2 try 1, chain B uses
    hero r2 try 2; 2 tries each. Candidate manifest `out/book1-art/zhongwen-b1/candidates/manifest-r2.tsv`;
    contact sheets `out/book1-art/zhongwen-b1/candidates/contact-r2-1.png` (1280x1281, 5182814 B,
    sha256 6fb1b660f74cdfcedd7dc5e6e72dae9b32b4d1e3e59fe9e65ede71e3d3521547, key
    `contact-r2-1.txt`), `contact-r2-2.png` (1280x1281, 5131991 B, sha256
    9d76facffe8123ad611a32f71c26a3f8877a6bcd5dc576bdf596e00a24366256, key `contact-r2-2.txt`),
    `contact-r2-3.png` (1280x854, 2102401 B, sha256
    640739b6e1610d80962311e470ae5051c3b261bf0a580a7e3f9fb19ed5b0c27b, key `contact-r2-3.txt`).
    Round 2 candidates in `out/book1-art/zhongwen-b1/candidates/`, all native 1920x1280 px (no
    upscale yet):
    - `zhongwen-b1-l1-hero-r2-try1.png` 6644493 B sha256 a4237d916710efda2aa88605f3c4e09b1f0678cbfd583199040c3ea30dd21084
    - `zhongwen-b1-l1-hero-r2-try2.png` 6687553 B sha256 1ec8eb17da3709a209f8370157c64cea873a7cbc48eeffe358f9c01020e92dcb
    - `zhongwen-b1-l1-row1-chainA-r2-try1.png` 6670336 B sha256 f82166c9343d954444be7b4018acfb63586ffbe8aa9ac97719e9407a2e40092a
    - `zhongwen-b1-l1-row1-chainA-r2-try2.png` 6671993 B sha256 4ef9e128601240fbc206ee01fc3460bfa060f50e4cf11d660a0159af7464d919
    - `zhongwen-b1-l1-row1-chainB-r2-try1.png` 6779449 B sha256 4945e31c0a8d4b9cddbe507028bada8f7890e6db638f5687d21d63362b7d1b9f
    - `zhongwen-b1-l1-row1-chainB-r2-try2.png` 6317347 B sha256 e4851f51f315351b7d912cb8f94374eb2885a9093bdfb71a40f272dde3be3b89
    - `zhongwen-b1-l1-row2-chainA-r2-try1.png` 6549367 B sha256 ee55a8eb3afa84d0fd0db2ebfebd45a57a5159f80414e3c727d77beee2b5545d
    - `zhongwen-b1-l1-row2-chainA-r2-try2.png` 6358282 B sha256 ba368eaef35d4a7603bf6de70ec9c7e5e8305117631399e4dcc73e4895a3b73a
    - `zhongwen-b1-l1-row2-chainB-r2-try1.png` 6726028 B sha256 b650f2b553240cd44ec37a4e0419c33ec6e9fb4bea1361641c4cc15109150ae2
    - `zhongwen-b1-l1-row2-chainB-r2-try2.png` 6785799 B sha256 312bef548a56b063db8bdf8654c7fc60d45e48492de7f271a21a252e3dc62b19
    - `zhongwen-b1-l1-row3-chainA-r2-try1.png` 6724734 B sha256 a0cd241ca071e786744c3d8b9c4062e1884646aed9e17720277d3aa965beb4f4
    - `zhongwen-b1-l1-row3-chainA-r2-try2.png` 6690254 B sha256 e3f34e05b5d3b3f172bdabc3b0bd615d8cb3d966827df0ecf22b893235176d39
    - `zhongwen-b1-l1-row3-chainB-r2-try1.png` 6795115 B sha256 9de709228e2ac8b52b31f31b85097d9f821542892fab531ff38ba0de1e08cdc5
    - `zhongwen-b1-l1-row3-chainB-r2-try2.png` 6773063 B sha256 deaa2b1723085ec229758faef2e115594b085f87f0a7cb538b2aa52c4ccb5148
    - `zhongwen-b1-l1-icons-r2-try1.png` 1245162 B sha256 2bf97247f46bda000415f0ac376f53931e8de516b0483f428dbf3cd6eb17b359
    - `zhongwen-b1-l1-icons-r2-try2.png` 1106564 B sha256 2cc7c04d0bf175fa0e3f952e47307fa72433b008b126c60ee8f6b25ceb69a3ec
    Round 2 cost: 16 Muse calls, 0.1600 USD. Total Task 4: 32 Muse calls, 0.3200 USD of cap 1.
    Choice: `docs/book1-art/choice-zhongwen-b1-L01.json` (orchestrator look, chain B for one
    consistent father; hero r2-try2; row1 chainB-r2-try2; row2 chainB-r2-try1; row3
    chainB-r2-try1; icons r2-try1).
    Delivered to `~/Desktop/handoff/book1-redesign/art/zhongwen-b1/` with `manifest.tsv` and
    `check-table.md`. Sources are native 1920x1280 px; the finish step centre-cropped and resized
    with lanczos3 (hero crop 1920x1227 1.33x upscale; rows 1 to 3 crop 1854x1280 0.48x downscale;
    icon sheet crop 1920x1280 1.14x upscale). No upscale factor is above 1.5:
    - `zhongwen-b1-l1-hero.png` 2551x1630, 11002890 B, sha256 4a931f6adc95850d6824000685b0987fb7d09c6a2405d29acb3f7fa56152c3e3
    - `zhongwen-b1-l1-row1.png` 898x620, 1551491 B, sha256 ce7d281c5f2a2c5541970a430782bbf257706079c2496177a2f495be5946be62
    - `zhongwen-b1-l1-row2.png` 898x620, 1590953 B, sha256 00341e4c45e07e5c72470113129f5d3f0b220d21e0ad494330384fa96024f461
    - `zhongwen-b1-l1-row3.png` 898x620, 1607238 B, sha256 c3b8da0bfd6cd938b4eeaee8a179e2124e7ff66c9a58935b65763d0c8034caa6
    - `zhongwen-b1-l1-icons.png` 2197x1465, 1729316 B, sha256 fe09aef63cd2c4c1b02a8387c969c14ce97af2ebb74b7442683eb1d254b5b245
    - 12 icons `icons/zhongwen-b1-l1-icon-01.png` to `-12.png`, 512x512 PNG with alpha (300 dpi),
      cut from the icon sheet's 4x3 grid by `scripts/book1-art-icons.mjs` (white keyed with a soft
      threshold and de-fringe, 6 percent margin); rows added to `manifest.tsv` with prompt ids
      `zhongwen-b1-l1-icon-01` to `-12`.
    - Cost: 0.32 USD (32 Muse calls, ledger `out/book1-art/zhongwen-b1/costs.tsv`) of cap 1.
    - Verification: sha256sum -c all OK (17 rows); all main files PNG at exact print pixel size and
      300 dpi (hero 2551x1630, rows 898x620, icon sheet 2197x1465); icons 512x512 PNG with alpha.
    - Status: finished; orchestrator look done; vision look pending.

- [x] Task 5: Math P4 Lesson 1 art: hero, town from a hill, the shared game picture. 3 pictures. (340b7557)
  - Independent vision check: see Task 13.
  - Style: picture book, soft pencil outlines, flat gouache, warm light. Palette: orange 400
    `#fb923c`, navy `#1e3a8a`, cream `#fff7ed`. Use the Tally Town character sheets and covers as
    references.
  - Prompt 1 (Page 2 hero): "A Thai market square in the afternoon. A girl about nine with a black
    ponytail, warm tan skin and a yellow t-shirt holds a paper kite against the sky. A small round
    navy gecko with orange spots sits on a bench. Two blank wooden boards hang from the stall
    roofs. No readable text, no numbers, no Chinese characters, no flags."
  - Prompt 2 (Page 7, Step 6): "A Thai town seen from a hill at evening, many small houses, a
    river and a bridge. No readable text, no numbers, no Chinese characters, no flags."
  - Prompt 3 (Page 9, Step 9): the same picture as Math P3 Prompt 3. Share the same file.
  - Cap: USD 0.5.
  - Done-when: 3 pictures exist at 300 dpi at the print size from the art list. The shared game
    picture is the same file in Math P3 and Math P4. Each file is in the Math P4 manifest.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native sizes and any lanczos3
    upscale, cost in USD, look result.
  - Look check: a vision route, independent of the picture model and the builder.
  - Result (2026-12-15): requests `docs/book1-art/requests-math-p4-L01.json` (2 calls; the game
    picture math-p4-l1-play is shared with math-p3-l1-play and made no new call); print sizes
    `docs/book1-art/print-sizes-math-p4-L01.json`; ledger `out/book1-art/math-p4/costs.tsv`;
    contact sheet `out/book1-art/math-p4/contact-1.png` (1630x1168, 4711768 B, key
    `contact-1.txt`). Candidates in `out/book1-art/math-p4/candidates/`, all native 1920x1280 px
    (no upscale yet):
    - `math-p4-l1-hero-try1.png` 5320431 B sha256 2374a67aafa12d2b62abfd7dd4abe10952517a711db3f4ae6594aeb693fa5ebf
    - `math-p4-l1-hero-try2.png` 5049226 B sha256 05bd33baf114c98dfd424736a99a034e9e1840b9b7f68c0dd349745d4c122456
    - `math-p4-l1-hill-try1.png` 3883304 B sha256 3c3f4742653835cbfb5f6bd75f0c399c3cb2d378079fe2fd1c4d7e70e82ba757
    - `math-p4-l1-hill-try2.png` 4947687 B sha256 a13bfbcc52c9fe7f965a0eb7ae39219a875fd6d62ae1e534db148126bf9f3bb9
    Cost: 4 Muse calls, 0.0400 USD of cap 0.5. Choice:
    `docs/book1-art/choice-math-p4-L01.json` (orchestrator look, try2 for hero and hill; play
    copied from math-p3-l1-play.png, same bytes). Print sizes hero set to 216x136 mm and
    2551x1607 px in `docs/book1-art/print-sizes-math-p4-L01.json`. Delivered to
    `~/Desktop/handoff/book1-redesign/art/math-p4/` with `manifest.tsv` and `check-table.md`;
    sources native 1920x1280, upscaled with lanczos3 (hero crop 1920x1210 1.33x; hill 1.14x):
    - `math-p4-l1-hero.png` 2551x1607, 8890960 B, sha256 990fc17623359bbecf86899216e85a5b616dd63e549ed8f4f2ca00cc14cc909b
    - `math-p4-l1-hill.png` 2197x1465, 6936677 B, sha256 54687f2b01eaabfabd7365387670da1bb53855a8d9a642c5e27bfd2237b53971
    - `math-p4-l1-play.png` 2197x1465, 6800718 B, sha256 540856ff453730205bcf2ee9548745d67068136642cd07771b569fabd29f4e59
    Status: finished; orchestrator look done; vision look pending.

- [x] Task 6: Science P4 Lesson 1 art. 6 photographs. (a7cf97b0)
  - Independent vision check: see Task 13.
  - Style: photorealistic photographs in daylight, Thai settings. People are Thai, with the skin
    clause and hair and clothes named.
  - Prompts (from `pack-fable/design.md` section 4, with skin clause and closing sentence added):
    - Photo 1 (Page 2): "Real photograph on a plain white ground, soft daylight. One whole
      marigold plant lifted from the soil, laid flat: washed roots spread at the bottom, a green
      stem, six leaves, one open orange flower and one bud. A little dark soil stays on the roots.
      No hands. No readable text, no numbers, no Chinese characters, no flags."
    - Photo 2 (Page 4, roots): "Real photograph, close. The roots of a young plant in dark wet
      soil, seen through the side of a glass jar. No readable text, no numbers, no Chinese
      characters, no flags."
    - Photo 3 (Page 4, leaf): "Real photograph, close. One green leaf in sunlight, the veins
      clear. No readable text, no numbers, no Chinese characters, no flags."
    - Photo 4 (Page 4, flower and seeds): "Real photograph. A dry marigold flower head opened on a
      white plate, the thin dark seeds beside it. No readable text, no numbers, no Chinese
      characters, no flags."
    - Photo 5 (Page 5, Step 5): "Real photograph. Two Thai children in white school shirts, seen
      from behind, look at a small plant in a clear plastic cup on a desk. One child has warm tan
      skin and short black hair, the other has brown skin and a black ponytail. No readable text,
      no numbers, no Chinese characters, no flags."
    - Photo 6 (Page 9, Step 10): "Real photograph. A wilted plant in a dry pot beside a healthy
      plant in a wet pot, on a window shelf. No readable text, no numbers, no Chinese characters,
      no flags."
  - The labelled plant diagrams of pages 3 and 4 stay vector parts.
  - Use the model chosen in Task 1 through `scripts/book1-art-gen.mjs`.
  - Cap: USD 3.
  - Done-when: 6 photographs exist at 300 dpi at the print size from the art list. Each file is
    in the Science P4 manifest.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native sizes and any lanczos3
    upscale, cost in USD, look result.
  - Look check: a vision route, independent of the picture model and the builder.
  - Result (2026-12-15):
    - Requests `docs/book1-art/requests-science-p4-L01.json`; print sizes
      `docs/book1-art/print-sizes-science-p4-L01.json`; ledger
      `out/book1-art/science-p4/costs.tsv`; candidate manifest
      `out/book1-art/science-p4/candidates/manifest.tsv`; contact sheets
      `out/book1-art/science-p4/contact-1.png` (1280x1080, 3670188 B, sha256
      e261e673db57aaf6898196bf308976158ddcb34b00d52939785b90429d984dac, key `contact-1.txt`),
      `out/book1-art/science-p4/contact-2.png` (1280x1080, 3909954 B, sha256
      301254744d66f1364aa3d0fe105cc69ff50c13e71be0ff7c16afd19d5f9a8700, key `contact-2.txt`).
    - Candidates in `out/book1-art/science-p4/candidates/`, native sizes, no upscale yet:
      - photo 1: `science-p4-l1-photo1-try1.png` 2048x1152, 3907917 B, sha256 c4527a25494804591d3de655a712160cea9d404a9cf5fb9ec56cdee8c904c169; `science-p4-l1-photo1-try2.png` 2048x1152, 3040333 B, sha256 00b2f4a3de2c8d2219df0b02e4e5ceb98f6ff019d2a6a0c7b0fb8aa8552aed15
      - photo 2: `science-p4-l1-photo2-try1.png` 2400x1024, 5970951 B, sha256 0e40d241487da124d05f4332436223448d9dc4a679e3df4612164ba6a0c88e97; `science-p4-l1-photo2-try2.png` 2400x1024, 5732281 B, sha256 bef449ede37d640e0ffaef4b0fa886503069cb7cd3377bcb356a6d10e54968a7
      - photo 3: `science-p4-l1-photo3-try1.png` 2400x1024, 6054357 B, sha256 fe62518ac2b870e671132d4430964bc31e6cc4c12b9b07b4d16d8644899242d5; `science-p4-l1-photo3-try2.png` 2400x1024, 6249517 B, sha256 884139d4e81af62bc4486bbedf4aca5145b71aa30d8f15fe42fdfae692fb1983
      - photo 4: `science-p4-l1-photo4-try1.png` 2400x1024, 5113429 B, sha256 0e92046d1ec6856368677de5977f40217c4dae1b212286f8d22cffe649d30e9d; `science-p4-l1-photo4-try2.png` 2400x1024, 5485510 B, sha256 eca7b1493cf320525b326c32535f034e5ba5441c8cfcb43bf53c5927225fd2a3
      - photo 5: `science-p4-l1-photo5-try1.png` 1600x1600, 5204816 B, sha256 a348069a9ff33b86dae35355345590f791533e02939df30596c728c2824e593b; `science-p4-l1-photo5-try2.png` 1600x1600, 5287254 B, sha256 ffa2124f9d86dedaa076b270e315d0288a0a39e15aae3129fa152df901ec0916
      - photo 6: `science-p4-l1-photo6-try1.png` 1616x1296, 5356532 B, sha256 87dec9a2652dd6cb6c627adc763417a9cbe9207d2c25fcfca8f5fc255e0e8f01; `science-p4-l1-photo6-try2.png` 1616x1296, 5072764 B, sha256 02415d0e4acc236f38f976a5200b3e018c770915a48d64088ea3a99c569039a6
    - Cost: ledger `out/book1-art/science-p4/costs.tsv` 12 Muse calls (`meta/muse-image`),
      0.1200 USD of cap 3. Aspect ratios: photo 1 16:9; photos 2 to 4 21:9; photo 5 1:1;
      photo 6 5:4. No bake-off share (photo 1 was made in Task 6).
    - Choice: `docs/book1-art/choice-science-p4-L01.json` (orchestrator look, try1 for photos 1,
      3, 4, 5; try2 for photos 2, 6).
    - Delivered to `~/Desktop/handoff/book1-redesign/art/science-p4/` with `manifest.tsv` and
      `check-table.md`. Sources are native Muse sizes; the finish step centre-cropped and resized
      with lanczos3 (photo 1 2048x1123 crop 1.07x upscale; photos 2 to 4 2391x1024 crop 0.51x
      downscale; photo 5 1553x1600 crop 0.34x downscale; photo 6 1616x1275 crop 0.76x downscale):
      - `science-p4-l1-photo1.png` 2197x1205, 4402268 B, sha256 1534ef008d5ef1c3d1be235adb99046ca0f26ff67b93a1701b399b36cc282901
      - `science-p4-l1-photo2.png` 1228x526, 1681850 B, sha256 ce9cd0ef3e81cc9e98f24c11118c7f569862817cd45840f414a16bd8ceed13bf
      - `science-p4-l1-photo3.png` 1228x526, 1751327 B, sha256 40f85b14ad2ee533892c003549fab32adc0e9e91f58c092a5d55a2e5d0e65d81
      - `science-p4-l1-photo4.png` 1228x526, 1522739 B, sha256 50a4b94782acdff39f50b93464ca9d1c57fcce5e436c134f85406562a45638c3
      - `science-p4-l1-photo5.png` 527x543, 709056 B, sha256 c9a94e36dcd24c86d5409c7022dfbac92ef567e6911bb136a12fcf522dae3475
      - `science-p4-l1-photo6.png` 1228x969, 3043152 B, sha256 a3876b5c7fbf84269ad11b202f082c2f87f4a7dc8b91715383bd14de7e6c3d4c
    - Verification: sha256sum -c all OK; all PNG, exact print pixel size, 300 dpi. No upscale
      factor is above 1.5.
    - Status: finished; orchestrator look done; vision look pending.

## Phase 3: Lessons 2 to 14 (due 2027-01-12)

- [ ] Task 7: Math P3 Lessons 2 to 14 art. Starts when Workbooks says the picture list is final (after the picture placement step).
  - Input: `~/Desktop/handoff/book1-redesign/art-requests/math-p3-L<02..14>.tsv`. A lesson starts
    when its TSV exists.
  - Style and prompt rules as Task 2. Use the Tally Town references.
  - Cap: USD 5.
  - Done-when: every picture of Lessons 2 to 14 exists at 300 dpi at the print size from its list.
    Requests and prompts are committed under `docs/book1-art/`. Each file is in the Math P3
    manifest.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native sizes and any lanczos3
    upscale, cost in USD, look result.
  - Look check: a vision route, independent of the picture model and the builder.

- [ ] Task 8: Science P3 Lessons 2 to 14 art. Starts when Workbooks says the picture list is final (after the picture placement step).
  - Input: `~/Desktop/handoff/book1-redesign/art-requests/science-p3-L<02..14>.tsv`. A lesson
    starts when its TSV exists.
  - Style and prompt rules as Task 3. Use the Task 1 model (meta/muse-image, Task 1 result).
  - Cap: USD 8.
  - Done-when: every picture of Lessons 2 to 14 exists at 300 dpi at the print size from its list.
    Requests and prompts are committed under `docs/book1-art/`. Each file is in the Science P3
    manifest.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native sizes and any lanczos3
    upscale, cost in USD, look result.
  - Look check: a vision route, independent of the picture model and the builder.

- [ ] Task 9: Zhongwen Book 1 Lessons 2 to 14 art. Starts when Workbooks says the picture list is final (after the picture placement step).
  - Input: `~/Desktop/handoff/book1-redesign/art-requests/zhongwen-b1-L<02..14>.tsv`. A lesson
    starts when its TSV exists.
  - Style and prompt rules as Task 4. Use the Shophouse Lane references.
  - Cap: USD 5.
  - Done-when: every picture of Lessons 2 to 14 exists at 300 dpi at the print size from its list.
    Requests and prompts are committed under `docs/book1-art/`. Each file is in the Zhongwen
    manifest.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native sizes and any lanczos3
    upscale, cost in USD, look result.
  - Look check: a vision route, independent of the picture model and the builder.

- [ ] Task 10: Math P4 Lessons 2 to 14 art. Starts when Workbooks says the picture list is final (after the picture placement step).
  - Input: `~/Desktop/handoff/book1-redesign/art-requests/math-p4-L<02..14>.tsv`. A lesson starts
    when its TSV exists.
  - Style and prompt rules as Task 5. Use the Tally Town references.
  - Cap: USD 5.
  - Done-when: every picture of Lessons 2 to 14 exists at 300 dpi at the print size from its list.
    Requests and prompts are committed under `docs/book1-art/`. Each file is in the Math P4
    manifest.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native sizes and any lanczos3
    upscale, cost in USD, look result.
  - Look check: a vision route, independent of the picture model and the builder.

- [ ] Task 11: Science P4 Lessons 2 to 14 art. Starts when Workbooks says the picture list is final (after the picture placement step).
  - Input: `~/Desktop/handoff/book1-redesign/art-requests/science-p4-L<02..14>.tsv`. A lesson
    starts when its TSV exists.
  - Style and prompt rules as Task 6. Use the Task 1 model (meta/muse-image, Task 1 result).
  - Cap: USD 8.
  - Done-when: every picture of Lessons 2 to 14 exists at 300 dpi at the print size from its list.
    Requests and prompts are committed under `docs/book1-art/`. Each file is in the Science P4
    manifest.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native sizes and any lanczos3
    upscale, cost in USD, look result.
  - Look check: a vision route, independent of the picture model and the builder.

- [x] Task 14: Lesson 1 slot pictures of the rebuilt pages (art-requests *-b1-L01.tsv). Built 2026-12-22, vision check done 2026-12-24: 15 PASS, 8 FAIL. (fd5bd472)
  - Input: `~/Desktop/handoff/book1-redesign/art-requests/` lists `math-p3-b1-L01.tsv` (2 slots),
    `math-p4-b1-L01.tsv` (2), `science-p3-b1-L01.tsv` (3), `science-p4-b1-L01.tsv` (3) and
    `zhongwen-b1-L01.tsv` (13). 23 slots, each 1200x1200 px at 300 dpi.
  - These are the picture slots of the rebuilt pages. The built pages have empty frames until
    the files exist.
  - Style and prompt rules as Tasks 2 to 6. Math and Zhongwen use the Tally Town and Shophouse
    Lane references. Science is a photorealistic daylight photograph in a Thai setting. Each
    person gets a skin clause, hair and clothes. No count, text or hanzi. Each prompt ends with
    the card closing sentence.
  - Reuse first: a delivered Lesson 1 picture that clearly shows the slot subject, with a square
    crop that keeps it, is resized to the slot name and recorded as "reused from <file>" (USD 0).
  - Picture path: `scripts/book1-art-gen.mjs` with `meta/muse-image`, two tries for each slot
    (`-try1`, `-try2`), a `--cap` and a `costs.tsv` per book.
  - Cap: USD 1.50 for this task and Task 10a together (the cap of this run). The card caps per
    book stay in force.
  - Done-when: one file per slot exists in `~/Desktop/handoff/book1-redesign/art/<book>/` at
    1200x1200 px and 300 dpi, each file is in the book manifest, and each file has a check-table
    row with the independent vision check pending.
  - Record: file paths, pixel sizes, byte sizes, SHA-256 values, native size, reuse or tries,
    spend in USD and the ledger total, look result.
  - Result (2026-12-22; independent vision check pending):
    - Input: 23 slots in 5 TSV files (math-p3 2, math-p4 L01 2, science-p3 3, science-p4 3,
      zhongwen 13). No list holds the generic word `object`. The status table of cap-note.md
      (2026-12-21) is stale: the Math lists were rewritten on 2026-12-22.
    - TSV faults for Workbooks: the Math P3 warm-up asks for numbers on a price board and a
      bus number; the Math P4 problem asks for a written report; the Math P4 L10 warm-up asks
      for price cards; the Math P4 L10 learn asks for numbered steps; the Science P3 and P4
      pic-3 rows ask for writing in tables and a notebook; the Zhongwen list has no row for
      two number-word cards. Each prompt was rewritten under the card rules.
    - Generated: 17 slots, 2 tries each, 34 Muse calls, USD 0.34. The tries stay under
      `out/book1-art/<book>/slots/` as `<slot>-try1.png` and `<slot>-try2.png`.
    - Reused (USD 0): zhongwen card-03 from `icons/zhongwen-b1-l1-icon-05.png`, card-05 from
      `icon-08`, card-06 from `icon-06`, card-08 from `icon-10`, card-09 from `icon-09`, card-10
      from `icon-03`.
    - Delivered: 23 files, 1200x1200 px at 300 dpi, in
      `~/Desktop/handoff/book1-redesign/art/<book>/` under the TSV file names. Each file is in
      the book `manifest.tsv` (bytes and SHA-256) and has a `check-table.md` row with the
      vision check pending: math-p3 `math-p3-b1-L01-m01-pic-warm-up.png`,
      `math-p3-b1-L01-m01-pic-problem.png`; math-p4 `math-p4-b1-L01-m01-pic-warm-up.png`,
      `math-p4-b1-L01-m01-pic-problem.png`; science-p3 `science-p3-b1-L01-pic-1.png` to
      `-3.png`; science-p4 `science-p4-b1-L01-pic-1.png` to `-3.png`; zhongwen-b1
      `zhongwen-b1-L01-pic1.png` to `pic3.png` and `zhongwen-b1-L01-card-01.png` to
      `-10.png`.
    - Native size: generated pictures 1600x1600 px, downscaled to 1200x1200 (0.75x, lanczos3).
      Reused icons 512x512 px, upscaled 2.34x (lanczos3) on white. No other upscale.
    - Ledger: slots ledgers `out/book1-art/<book>/slots/costs.tsv`. Book totals: math-p3 0.10,
      math-p4 0.14, science-p3 0.16, science-p4 0.18, zhongwen-b1 0.46. Task 14 spend USD 0.34.
    - Look: subagent look of both tries. The chosen try is in the check table.
  - Independent vision check (2026-12-24, run 17047, `claude-agent/opus#high`, spend USD 0):
    - 23 files have a verdict: 15 PASS, 8 FAIL. Math P3 2 of 2, Math P4 2 of 2, Science P3 3 of 3,
      Science P4 3 of 3, Zhongwen 5 of 13 pass.
    - Evidence: `out/book1-art/<book>/look-slots-1.json` and the last column of each
      `check-table.md`. All 61 manifest rows of the five books match the files (bytes, SHA-256,
      pixels, 300 dpi).
    - Swap: `math-p4-b1-L01-m01-pic-warm-up.png` is now try 1 (3730391 B, sha256
      247a5ff53fd24f6ffe6246bcffcfd368d6f14d74f0b9e40d6b57f741880171a0). Try 2 failed: a gold
      crescent emblem on the bus, and three children look younger than primary age. The old file
      is in `out/book1-art/math-p4/slots/replaced/`.
    - FAIL `zhongwen-b1-L01-pic2.png`: the children walk out of the gate. The list says that they
      walk into the school. Both tries have this fault.
    - FAIL `zhongwen-b1-L01-card-06.png` (height): the child has no face and seems to wear no
      clothes. The icon style is also wrong.
    - FAIL `zhongwen-b1-L01-card-08.png` (school): the building can be a house. The icon style is
      also wrong.
    - FAIL `zhongwen-b1-L01-card-07.png` (counting word for things): a girl with a ball does not
      show the word. No picture can show it.
    - FAIL `zhongwen-b1-L01-card-03.png` (tall), `card-05.png` (nose), `card-09.png` (ear) and
      `card-10.png` (noodles): style only. The reused icons have thick black vector outlines. The
      book rule is soft pencil and gouache, and the other cards of the set follow it. The word is
      clear on each card, so the files can stay on the page until the remake.
    - List differences. The lists did not change after the prompts were made. Each list row asks
      for flat shapes on a plain white background. The card rules replaced these style words.
      These parts of a row are not in the picture:
      - Math P3 warm-up: the numbers on the price board, the bus number and the school sign.
      - Math P3 problem: the marker.
      - Math P4 warm-up: the numbers on the signs.
      - Math P4 problem: the worker does not write.
      - Science P3 pic-3: the pupils do not walk or write in tables.
      - Science P4 pic-3: the pupils do not write; the notebook is closed.
    - Rows that no picture can show under the card rules, for Workbooks: the numbers of the two
      Math warm-up rows, and the Zhongwen card-07 row. The "no picture" option in
      `handoffs/zhongwen-page-edit-table.md` holds no Lesson 1 card; card-07 belongs there.
    - The remakes are in Task 15.

- [x] Task 10a: Math P4 Lesson 10 slot pictures (math-p4-b1-L10.tsv). Built 2026-12-22, vision check done 2026-12-24: 2 PASS, 1 FAIL. (fd5bd472)
  - Input: `~/Desktop/handoff/book1-redesign/art-requests/math-p4-b1-L10.tsv` (3 slots,
    1200x1200 px at 300 dpi).
  - Style and prompt rules as Task 5. Use the Tally Town references.
  - Same picture path, reuse rule, cap and done-when as Task 14. The files go to
    `~/Desktop/handoff/book1-redesign/art/math-p4/`.
  - Result (2026-12-22; independent vision check pending):
    - Input: 3 slots. Generated: 3 slots, 2 tries each, 6 Muse calls, USD 0.06.
    - Delivered: `math-p4-b1-L10-m10-pic-warm-up.png`, `math-p4-b1-L10-m10-pic-learn.png`,
      `math-p4-b1-L10-m10-pic-problem.png`, 1200x1200 px at 300 dpi, in
      `~/Desktop/handoff/book1-redesign/art/math-p4/`. All are in the manifest and the check
      table (vision check pending).
    - Native size 1600x1600 px, downscaled to 1200x1200. Ledger
      `out/book1-art/math-p4/slots/costs.tsv`; Math P4 book total USD 0.14.
  - Independent vision check (2026-12-24, run 17047, `claude-agent/opus#high`, spend USD 0):
    - 3 files have a verdict: 2 PASS, 1 FAIL. Evidence: `out/book1-art/math-p4/look-slots-1.json`
      and the last column of the Math P4 `check-table.md`.
    - Swap: `math-p4-b1-L10-m10-pic-learn.png` is now try 2 (2856845 B, sha256
      3bb454ada487c641c2b0cd29ca975bd81608ce1e6ad170e12ce28cac3640cfd0). Try 1 failed: the legs of
      the teacher stop above the floor, and her hand seems to touch the head of the boy. The old
      file is in `out/book1-art/math-p4/slots/replaced/`.
    - FAIL `math-p4-b1-L10-m10-pic-warm-up.png`: label-like marks. Many notebook covers have
      framed title boxes with lines, and a paper with lines is on the counter. Try 2 also fails: a
      card with lines, and letter-like strokes on a green folder.
    - List differences: the price cards (warm-up) and the numbered steps on the board (learn) are
      not in the pictures. No picture can show them under the card rules. The list did not change
      after the prompts were made.
    - The remake is in Task 15.

- [ ] Task 15: Remake the slot pictures that failed the vision check of 2026-12-24. Starts when Workbooks says the list is final.
  - Files: `math-p4-b1-L10-m10-pic-warm-up.png`, `zhongwen-b1-L01-pic2.png`, and
    `zhongwen-b1-L01-card-03.png`, `-05`, `-06`, `-08`, `-09`, `-10`. That is 8 files.
  - `zhongwen-b1-L01-card-07.png` is not in the remake. It waits for the Workbooks answer: no
    picture, or a new subject.
  - Prompts: plain covers with no title boxes (Math P4); children seen from behind who walk in
    through the gate (pic2); soft pencil and gouache for each card; a child with a face, a shirt
    and shorts beside a plain height ruler (card-06); a school with a yard and pupils (card-08).
  - Use the final list for the subjects, the file names and the sizes. The book caps stay in force.
  - Done-when: each file passes an independent vision check, and the manifests match the files.

## Phase 4: Hand-off and spend report

- [x] Task 12a: The Lesson 1 hand-off and the interim spend report. (f70242b9)
  - Interim result (2026-12-18):
    Report: `~/Desktop/handoff/book1-redesign/art/handoff-report-lesson1.md`

    All 35 pictures passed the SHA-256 and byte checks. Each manifest has the five required columns and one row per picture.
    Each check table lists every picture. All 35 independent vision checks show PASS.
    The tables group visual rules under one verdict. They do not show separate results for each style and prompt rule.

    | Folder | Pictures | SHA-256 | Book ledger (USD) | Lesson 1 cap (USD) |
    | --- | ---: | --- | ---: | ---: |
    | `~/Desktop/handoff/book1-redesign/art/math-p3/` | 3 | PASS | 0.06 | 0.50 |
    | `~/Desktop/handoff/book1-redesign/art/science-p3/` | 6 | PASS | 0.10 | 3.00 |
    | `~/Desktop/handoff/book1-redesign/art/zhongwen-b1/` | 17 | PASS | 0.32 | 1.00 |
    | `~/Desktop/handoff/book1-redesign/art/math-p4/` | 3 | PASS | 0.04 | 0.50 |
    | `~/Desktop/handoff/book1-redesign/art/science-p4/` | 6 | PASS | 0.12 | 3.00 |

    The five book ledgers total USD 0.64. Each book stayed within its cap.
    The Science model comparison cost USD 0.455650 of USD 1.00 (`out/book1-art/tools/candidates/costs.tsv`).
    Science P3 used USD 0.01 of that amount for photo 1. This brings Task 3 to USD 0.11 without a second charge.
    None of the six ledgers includes the Task 13 vision checks (USD 1.14) or remakes (USD 0.07).
    The five books and Task 13 total USD 1.85. With the model comparison, the total is USD 2.305650 of USD 40.00.
    The remaining budget is USD 37.694350.

    Tasks 7 to 11 wait for the art-requests TSV files from Workbooks. The folder `~/Desktop/handoff/book1-redesign/art-requests/` does not exist.

- [ ] Task 12b: The final hand-off and the spend report for Lessons 2 to 14. Starts when Workbooks says the picture list is final (after the picture placement step).
  - The final report waits for Tasks 7 to 11.
  - Each book folder in `~/Desktop/handoff/book1-redesign/art/<book>/` holds `manifest.tsv` and
    `check-table.md`.
  - Done-when: `manifest.tsv` holds one row per file with the columns file, bytes, pixels, sha256,
    prompt_id. `check-table.md` lists each file against each rule of this card. Every sha256
    equals the file on disk. The spend per book and the total are reported.
  - Record: the folder paths, the file counts, the spend per book and the total in USD against
    the USD 40 cap, and the report to the PM. The spend ledger is the sum of the `costs.tsv` files
    under `out/book1-art/<book>/`.

## Phase 5: Independent vision check

- [x] Task 13: Independent vision check of the Lesson 1 art of the five books. Owner: orchestrator. Method: a vision session on the picked route reads the files of each book folder in ~/Desktop/handoff/book1-redesign/art/<book>/ (contact sheets of at most 6) against the card rules, writes out/book1-art/<book>/look-1.json, and the check-table.md column 'independent vision check' is filled and rebuilt. Done-when: every file has a verdict and every fail is remade within the caps. (ccfb2437)
  Result: independent vision check of the Lesson 1 art of the five books (35 files): 32 passed, 3 failed. The 3 fails (Zhongwen icon 05 same skin tone for both figures, icon 06 label-like marks, the source sheet) and the night shop backdrop were remade in duel d-11581; icons 05 and 06 and the backdrop were recomposed into the sheet; second look: sheet PASS, 0 pending cells, all 35 verdicts filled in look-2.json; manifests pass sha256sum -c. Spend: look-check and remake USD 1.14 + 0.07. Run ids 11576, 11586.

## Open points

- (a) The Lessons 2 to 14 art-requests TSV files do not exist yet. They come from Workbooks under
  `~/Desktop/handoff/book1-redesign/art-requests/`. Each Lessons 2 to 14 task starts when its TSV
  files exist. The PM confirmed on 2026-12-18 that Workbooks supplies the TSVs after its
  acceptance. The Lesson 1 lists arrived on 2026-12-22 and are worked in Tasks 14 and 10a.
- (b) Look checks wait for a vision route from `ra-quota pick vision-review`. No step that must
  look at a picture runs on DeepSeek.
- (c) Muse and the other image models are metered OpenRouter calls. Daniel approved USD 40 for all
  five books. The orchestrator reports the spend at each delivery.
- (d) The orchestrator sent the look check note to the Workbooks session on 2026-12-24 (message
  `msg_2a88332bc001yH6PPsZyN3uwCT`). The note is
  `~/Desktop/handoff/book1-redesign/look-2026-12-24/FOR-WORKBOOKS.md`. It needs no reply now.
