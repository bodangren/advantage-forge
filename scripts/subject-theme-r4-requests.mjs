#!/usr/bin/env node
// Writes docs/subject-themes/requests-4.json: the Muse requests of the three covers
// (subject_theme_art_20261215, Task 4).
//
//   node scripts/subject-theme-r4-requests.mjs
//
// Three portrait covers in the printed picture-book style. The page is 210 x 285 mm. A reference
// path is relative to `out/subject-themes/`: `1/accepted/` holds the Task 1 sheets, and
// `4/accepted/` holds the accepted covers of this task (the P4 cover uses the accepted P3 cover).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const OUT = resolve(ROOT, 'docs/subject-themes/requests-4.json');

/** The aspect ratio of the cover. The book page is 210 x 285 mm, near 3:4. */
const ASPECT = '3:4';

const STYLE =
  'Picture-book cover illustration, portrait page, soft pencil outlines, flat gouache colour, warm light, a matte paper feel, wide plain paper areas, no gradients, no 3D shading.';

/** The two fields that stay empty. Code and the print studio place the title and the logo there. */
const FIELDS =
  'Composition: the top third of the picture is clear open sky with no object, no bird, no cloud shape and no roof line in it, kept free for the title. A clear plain field at the bottom left of the picture, about one fifth of the width and one tenth of the height, stays empty ground with no person and no object, kept free for a logo. All the people and objects sit in the middle band of the picture.';

const CLOSING =
  'No readable text, no numbers, no Chinese characters, no flags, no emblems. People read as Thai through hair and clothes only: use no skin or ethnic words. No temple, no shrine.';

const MATH_PALETTE = 'Palette: orange #fb923c, deep navy #1e3a8a, cream #fff7ed, with warm wood and soft sky blue.';
const ZH_PALETTE =
  'Palette: fuchsia #e879f9, plum #86198f, shutter teal #115e59, cream #fffbeb, with warm wood and soft sky blue.';

const MAY =
  'May is a girl about eight years old with a black ponytail, a yellow star hair clip, a yellow t-shirt and a blue pleated skirt.';
const TIK =
  'Tik is a small round gecko with a deep navy body, a deep navy outline, bright orange spots and a cream belly.';

const requests = [
  {
    id: 'math-p3-cover',
    output_file: 'math-p3-cover.png',
    aspect_ratio: ASPECT,
    theme: 'math',
    references: [{ path: '1/accepted/tik-flat-turnaround.png' }],
    prompt: [
      STYLE,
      'Warm morning light. A Thai market square in a town, with a wooden bridge behind it.',
      `${MAY} She lays cut paper squares in equal rows on a wooden bench. ${TIK} It sits on a plain wooden ruler.`,
      'The rows of squares are decorative. The ruler shows plain short tick marks only and no numbers.',
      'The first reference picture shows the gecko Tik in the picture-book style. Keep the same gecko design, shapes and colours.',
      FIELDS,
      MATH_PALETTE,
      CLOSING,
    ].join(' '),
  },
  {
    id: 'math-p4-cover',
    output_file: 'math-p4-cover.png',
    aspect_ratio: ASPECT,
    theme: 'math',
    references: [
      { path: '1/accepted/tik-flat-turnaround.png' },
      { path: '4/accepted/math-p3-cover.png' },
    ],
    prompt: [
      STYLE,
      'Warm afternoon light, low golden sun. The same Thai market square in a town and the same wooden bridge behind it as in the second reference picture.',
      `${MAY} She holds a paper kite up against the sky. The kite is a plain diamond of coloured paper, and its centre fold shows two equal halves, plain with no text. ${TIK} It sits on the wooden bench.`,
      'The first reference picture shows the gecko Tik. The second reference picture is the cover of the same book in the morning: keep the same girl, the same gecko, the same town and the same drawing style.',
      FIELDS,
      MATH_PALETTE,
      CLOSING,
    ].join(' '),
  },
  {
    id: 'zhongwen-book1-cover',
    output_file: 'zhongwen-book1-cover.png',
    aspect_ratio: ASPECT,
    theme: 'zhongwen',
    references: [
      { path: '1/accepted/lin-flat-turnaround.png' },
      { path: '1/accepted/mimi-flat-turnaround.png' },
    ],
    prompt: [
      STYLE,
      'Warm morning light. An old Thai shophouse lane with teal wooden shutters that recede along the lane. Pink bougainvillea hangs on the shophouses. No lanterns and no flags.',
      'Lin is a girl about nine years old with a black bob and a fuchsia hair clip. She paints a blank wooden sign with a brush. The sign stays completely blank.',
      'A woman with tied black hair and a blue blouse passes a cup from a shop window.',
      'Mimi is a white and ginger cat with a teal collar. She sits on a stool.',
      'The first reference picture shows the girl Lin. The second reference picture shows the cat Mimi. Keep the same designs, shapes and colours.',
      FIELDS,
      ZH_PALETTE,
      CLOSING,
    ].join(' '),
  },
];

/** The clauses added to a prompt on a retry (the `--suffix` of the Muse call), kept on record. */
const FIXES = [
  {
    id: 'math-p4-cover',
    attempt: 2,
    note: 'Try 1 had a drawn white box at the logo field.',
    suffix:
      'The bottom of the picture is plain cream paper only: no white box, no rectangle, no frame, no panel and no label anywhere. Nothing is drawn at the bottom left.',
  },
  {
    id: 'zhongwen-book1-cover',
    attempt: 2,
    note: 'Try 1 had a lattice panel with strokes that looked like characters.',
    suffix:
      'The wooden fretwork above the doors is a plain geometric lattice of straight bars and diamonds only, with no shape that looks like a letter or a character. The shop walls have no carvings that look like writing.',
  },
  {
    id: 'math-p4-cover',
    attempt: 3,
    note: 'Try 2 had the kite inside the title sky. Accepted: try 3.',
    suffix:
      'Layout rule: the girl, the kite, the town and the bench all sit in the lower two thirds of the picture. The kite is held low, below the top third, so the whole top third holds only empty pale sky with nothing in it. The bottom of the picture is plain cream paper only: no white box, no rectangle, no frame and no label anywhere.',
  },
  {
    id: 'zhongwen-book1-cover',
    attempt: 3,
    note: 'Try 2 had roofs and flowers in the title sky. Accepted: try 3.',
    suffix:
      'Layout rule: the shophouses, roofs, flowers and all people sit in the lower two thirds of the picture, so the whole top third holds only empty pale sky with nothing in it, no roof and no branch. The bottom left corner is plain empty ground. The wooden fretwork above the doors is a plain geometric lattice of straight bars and diamonds only, with no shape that looks like a letter or a character, and the walls have no carvings that look like writing.',
  },
];

/**
 * The rework of the Zhongwen Book 1 cover (2026-12-15). The accepted cover had a flat pale block in
 * the top 24 percent with a hard edge, and the roofs were cut at that edge. Method 1 extends the
 * accepted picture upward at 3:4. Method 2 is a fresh full call with the two flat sheets.
 */
const REWORK_CLOSING = `${CLOSING} Blank sign.`;
const REWORK = {
  note: 'Rework of zhongwen-book1-cover. Cap USD 0.30 on top of the USD 0.07 of the first run. Old entries stay on record above.',
  cap_usd: 0.3,
  requests: [
    {
      id: 'zhongwen-book1-cover-ext',
      output_file: 'zhongwen-book1-cover-ext.png',
      aspect_ratio: ASPECT,
      theme: 'zhongwen',
      method: 'extension of the accepted cover at 3:4',
      references: [{ path: '4/accepted/zhongwen-book1-cover-v1.png' }],
      prompt: [
        'Same picture-book cover, same girl, woman, cat, stool and sign. Continue the shophouse fronts upward: finish the two-storey shophouse upper floors, roofs with clay tiles and shutters, and a soft painted morning sky with a few faint clouds. Keep the lower part the same. Clear sky across the top third. Blank sign. Soft pencil outlines, flat gouache, warm morning light.',
        'The reference picture is the cover to extend: its top part is an empty flat pale block that must become painted shophouse upper floors, roofs and sky.',
        ZH_PALETTE,
        REWORK_CLOSING,
      ].join(' '),
    },
    {
      id: 'zhongwen-book1-cover-ext-from2',
      output_file: 'zhongwen-book1-cover-ext-from2.png',
      aspect_ratio: ASPECT,
      theme: 'zhongwen',
      method: 'try 3 of the extension method: the reference is try 2 of the extension, which still had roofs in the top third at the left',
      references: [{ path: '4/zhongwen-book1-cover-ext-try2.png' }],
      prompt: [
        'Same picture-book cover, same girl, woman, cat, stool and sign, same size and same place. Keep the picture as it is, but lower the roofs of the shophouses: the roof line of every shophouse, also the nearest ones at the left, now stays below the top third of the picture. The whole top third is only soft painted morning sky with a few faint clouds, with no roof, no chimney and no branch in it. Make the upper floors of the shophouses shorter so that the clay tile roofs end in the second third. Soft pencil outlines, flat gouache, warm morning light.',
        ZH_PALETTE,
        REWORK_CLOSING,
      ].join(' '),
    },
    {
      id: 'zhongwen-book1-cover-fresh',
      output_file: 'zhongwen-book1-cover-fresh.png',
      aspect_ratio: ASPECT,
      theme: 'zhongwen',
      method: 'fresh full call with the Lin and Mimi flat sheets',
      references: [
        { path: '1/accepted/lin-flat-turnaround.png' },
        { path: '1/accepted/mimi-flat-turnaround.png' },
      ],
      prompt: [
        STYLE,
        'Warm morning light. An old Thai shophouse lane with tall two-storey shophouses with roofs visible below a wide soft sky, and teal wooden shutters that recede along the lane. Pink bougainvillea hangs on the shophouses. No lanterns and no flags.',
        'Lin is a girl about nine years old with a black bob and a fuchsia hair clip. She paints a blank wooden sign with a brush. The sign stays completely blank.',
        'A woman with tied black hair and a blue blouse passes a cup from a shop window.',
        'Mimi is a white and ginger cat with a teal collar. She sits on a stool.',
        'The first reference picture shows the girl Lin. The second reference picture shows the cat Mimi. Keep the same designs, shapes and colours.',
        'Composition: the roofs of the shophouses and a few faint soft clouds are painted across the upper part of the picture, and the sky above the roofline is a wide soft clear sky field across the top third, kept free for the title, with no flat block and no hard edge. A clear plain field at the bottom left of the picture stays empty ground, kept free for a logo. All the people and objects sit in the middle band of the picture.',
        ZH_PALETTE,
        REWORK_CLOSING,
      ].join(' '),
    },
  ],
  fixes: [],
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  `${JSON.stringify({ result: 4, model: 'meta/muse-image', requests, fixes: FIXES, rework: REWORK }, null, 2)}\n`,
);
console.log(`wrote ${requests.length} requests to ${OUT}`);
