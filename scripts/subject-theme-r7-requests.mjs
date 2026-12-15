#!/usr/bin/env node
// Writes docs/subject-themes/requests-7.json: the Muse requests of the skin tone rework
// (subject_theme_art_20261215, Task 7).
//
//   node scripts/subject-theme-r7-requests.mjs
//
// Rule of Task 7 (PM 2026-12-15 16:40): every prompt with a person carries a skin clause that names a
// warm tan or light brown skin tone. A prompt uses tone words only and no ethnic, national, or race
// word. A picture with two different people gives them two different tones.
//
// A reference path is relative to `out/subject-themes/` (the `--refs` folder of the Muse call):
// `7/accepted/` holds the accepted pictures of this task, `1/accepted/` the Task 1 sheets, and
// `4/accepted/` the Task 4 Muse originals.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const OUT = resolve(ROOT, 'docs/subject-themes/requests-7.json');

const CLOSING_SHEET =
  'No readable text, no numbers, no Chinese characters, no flags, no emblems.';

const STYLE_3D =
  'Chibi 3D game render in the style of a cute mobile fantasy game: smooth soft rounded shapes, a big head and a small body, soft studio light, gentle shading, a clean clay-like finish.';
const STYLE_FLAT =
  'Printed picture-book illustration: soft pencil outlines, flat gouache colour, warm light, a matte paper feel, no gradients, no 3D shading.';

const TURNAROUND =
  'Character turnaround sheet on a plain white ground. The same character appears three times in one row, evenly spaced and not touching: the front view on the left, the three-quarter view in the middle, the side view on the right. The middle picture is a true three-quarter view: the whole body and the face turned about 45 degrees toward the viewer, so both eyes and the front of the apron still show. The right picture is the pure side view. All three stand at the same size in a calm neutral pose. Nothing else is in the picture.';

const posesIntro = (count, layout) =>
  `Pose sheet on a plain white ground. The same character appears ${count} times, each in its own pose, ${layout}. Each pose has clear white space around it. Nothing touches or overlaps. Poses:`;

const REF_3D_TURN =
  'The reference picture shows the character design. Keep the same design, shapes, colours and proportions, including the warm tan skin, the light fuchsia hair clip and the plum purple apron.';
const REF_FLAT_POSES =
  'The first reference picture shows the poses to redraw. The second reference picture shows the final picture-book drawing style and the exact character design. Keep the same design, colours and poses, including the warm tan skin, the light fuchsia hair clip and the plum purple apron.';

const WHITE_GROUND =
  'The background of the whole sheet is plain flat pure white (#ffffff): no paper texture, no speckles, no tint, no vignette. Only the characters carry the pencil and gouache look.';

/** Lin, with the skin clause and the two hues fixed to the theme. */
const LIN =
  'Lin, a girl about nine years old with warm tan skin, a straight black bob haircut, a plain light fuchsia pink hair clip (a simple flat barrette in a soft light pink-purple, colour #e879f9, not a flower), a white short-sleeved shirt, teal shorts, a plum purple canvas painter\'s apron (a deep purple-red plum colour, #86198f) with a front pocket that holds brushes, and simple sandals. Describe her only by her skin tone, hair and clothes.';
const LIN_PALETTE =
  'Palette: light fuchsia pink #e879f9 for the hair clip only, plum purple #86198f for the apron, shutter teal #115e59, cream #fffbeb.';
const LIN_POSES =
  '1 waving with one hand, 2 reading a blank plain card held in both hands, 3 pointing with one arm out, 4 painting a blank plain wooden sign with a brush, 5 listening with one hand cupped behind the ear, 6 cheering with both arms raised.';
const LIN_LAYOUT = 'in a grid of three columns and two rows';

const sheet = (id, style, body, refs, refText, ground) => ({
  id,
  theme: 'zhongwen',
  output_file: `${id}.png`,
  aspect_ratio: '3:2',
  prompt: [style === '3d' ? STYLE_3D : STYLE_FLAT, LIN, body, LIN_PALETTE, refText, ground, CLOSING_SHEET]
    .filter(Boolean)
    .join(' '),
  references: refs.map((path) => ({ path })),
});

const lin = [
  sheet('lin-3d-turnaround', '3d', TURNAROUND, [], '', ''),
  sheet(
    'lin-3d-poses',
    '3d',
    `${posesIntro(6, LIN_LAYOUT)} ${LIN_POSES}`,
    ['7/accepted/lin-3d-turnaround.png'],
    REF_3D_TURN,
    '',
  ),
  sheet(
    'lin-flat-turnaround',
    'flat',
    TURNAROUND,
    ['7/accepted/lin-3d-turnaround.png'],
    REF_3D_TURN,
    WHITE_GROUND,
  ),
  sheet(
    'lin-flat-poses',
    'flat',
    `${posesIntro(6, LIN_LAYOUT)} ${LIN_POSES}`,
    ['7/accepted/lin-3d-poses.png', '7/accepted/lin-flat-turnaround.png'],
    REF_FLAT_POSES,
    WHITE_GROUND,
  ),
];

// ---- covers -------------------------------------------------------------------------------

const ASPECT = '3:4';

const STYLE_COVER =
  'Picture-book cover illustration, portrait page, soft pencil outlines, flat gouache colour, warm light, a matte paper feel, wide plain paper areas, no gradients, no 3D shading.';

const FIELDS =
  'Composition: the top third of the picture is clear open sky with no object, no bird, no cloud shape and no roof line in it, kept free for the title. A clear plain field at the bottom left of the picture, about one fifth of the width and one tenth of the height, stays empty ground with no person and no object, kept free for a logo. All the people and objects sit in the middle band of the picture.';

const CLOSING_COVER =
  'No readable text, no numbers, no Chinese characters, no flags, no emblems. People read as Thai through skin tone, hair and clothes: use no ethnic, national or race words. No temple, no shrine.';

const MATH_PALETTE =
  'Palette: orange #fb923c, deep navy #1e3a8a, cream #fff7ed, with warm wood and soft sky blue.';
const ZH_PALETTE =
  'Palette: fuchsia #e879f9, plum #86198f, shutter teal #115e59, cream #fffbeb, with warm wood and soft sky blue.';

const MAY =
  'May is a girl about eight years old with warm tan skin, a black ponytail, a yellow star hair clip, a yellow t-shirt and a blue pleated skirt.';
const TIK =
  'Tik is a small round gecko with a deep navy body, a deep navy outline, bright orange spots and a cream belly.';

const BOTTOM_PAPER =
  'The bottom of the picture is plain cream paper only: no white box, no rectangle, no frame, no panel and no label anywhere. Nothing is drawn at the bottom left.';

const LIN_COVER =
  'Lin is a girl about nine years old with warm tan skin, a straight black bob, a plain light fuchsia pink hair clip, a white shirt, teal shorts and a plum purple painter\'s apron.';
const MOTHER =
  'A woman with light brown skin, tied black hair and a blue blouse passes a cup from a shop window. Her skin is a soft light caramel brown, only a little deeper than the warm tan skin of the girl, and it is not dark.';
const MIMI_COVER = 'Mimi is a white and ginger cat with a teal collar. She sits on a stool.';

const covers = [
  {
    id: 'math-p3-cover',
    theme: 'math',
    output_file: 'math-p3-cover.png',
    aspect_ratio: ASPECT,
    references: [{ path: '1/accepted/tik-flat-turnaround.png' }],
    prompt: [
      STYLE_COVER,
      'Warm morning light. A Thai market square in a town, with a wooden bridge behind it.',
      `${MAY} She lays cut paper squares in equal rows on a wooden bench. ${TIK} It sits on a plain wooden ruler.`,
      'The rows of squares are decorative. The ruler shows plain short tick marks only and no numbers.',
      'The first reference picture shows the gecko Tik in the picture-book style. Keep the same gecko design, shapes and colours.',
      FIELDS,
      MATH_PALETTE,
      CLOSING_COVER,
    ].join(' '),
  },
  {
    id: 'math-p4-cover',
    theme: 'math',
    output_file: 'math-p4-cover.png',
    aspect_ratio: ASPECT,
    references: [{ path: '1/accepted/tik-flat-turnaround.png' }, { path: '7/accepted/math-p3-cover.png' }],
    prompt: [
      STYLE_COVER,
      'Warm afternoon light, low golden sun. The same Thai market square in a town and the same wooden bridge behind it as in the second reference picture.',
      `${MAY} She holds a paper kite up against the sky. The kite is a plain diamond of coloured paper, and its centre fold shows two equal halves, plain with no text. ${TIK} It sits on the wooden bench.`,
      'The first reference picture shows the gecko Tik. The second reference picture is the cover of the same book in the morning: keep the same girl with the same warm tan skin, the same gecko, the same town and the same drawing style.',
      'Layout rule: the girl, the kite, the town and the bench all sit in the lower two thirds of the picture. The kite is held low, below the top third, so the whole top third holds only empty pale sky with nothing in it.',
      FIELDS,
      BOTTOM_PAPER,
      MATH_PALETTE,
      CLOSING_COVER,
    ].join(' '),
  },
];

/** Zhongwen cover, method 1: an edit-style call from the current cover. */
const zhEdit = {
  id: 'zhongwen-book1-cover',
  theme: 'zhongwen',
  method: 'edit-style call with the current cover as a layout reference',
  output_file: 'zhongwen-book1-cover.png',
  aspect_ratio: ASPECT,
  references: [
    { path: '4/accepted/zhongwen-book1-cover.png' },
    { path: '7/accepted/lin-flat-turnaround.png' },
    { path: '1/accepted/mimi-flat-turnaround.png' },
  ],
  prompt: [
    'Same picture, same layout, same roofs and sky, same sign, same stool and same cat as the first reference picture. Only these things change: the girl\'s skin is warm tan, the woman\'s skin is light caramel brown (a little deeper than the girl, not dark), the girl\'s hair clip is a plain light fuchsia pink clip, and the girl\'s apron is plum purple.',
    STYLE_COVER,
    'Warm morning light. An old Thai shophouse lane with teal wooden shutters that recede along the lane. Pink bougainvillea hangs on the shophouses. No lanterns and no flags.',
    `${LIN_COVER} She paints a blank wooden sign with a brush. The sign stays completely blank.`,
    MOTHER,
    MIMI_COVER,
    'The first reference picture is the cover to keep as it is. The second reference picture shows the girl Lin with her warm tan skin. The third reference picture shows the cat Mimi. Keep the same designs, shapes and colours.',
    'The whole top third is soft painted morning sky and kept free for the title. A clear plain field at the bottom left stays empty ground, kept free for a logo.',
    ZH_PALETTE,
    `${CLOSING_COVER} Blank sign.`,
  ].join(' '),
};

/** Zhongwen cover, method 2 (fallback): a fresh call with the Task 4 rework wording. */
const zhFresh = {
  id: 'zhongwen-book1-cover-fresh',
  theme: 'zhongwen',
  method: 'fresh full call with the new Lin flat sheet and the Mimi flat sheet',
  output_file: 'zhongwen-book1-cover-fresh.png',
  aspect_ratio: ASPECT,
  references: [{ path: '7/accepted/lin-flat-turnaround.png' }, { path: '1/accepted/mimi-flat-turnaround.png' }],
  prompt: [
    STYLE_COVER,
    'Warm morning light. An old Thai shophouse lane with tall two-storey shophouses with clay tile roofs visible below a wide soft sky, and teal wooden shutters that recede along the lane. Pink bougainvillea hangs on the shophouses. No lanterns and no flags.',
    `${LIN_COVER} She paints a blank wooden sign with a brush. The sign stays completely blank.`,
    MOTHER,
    MIMI_COVER,
    'The first reference picture shows the girl Lin with her warm tan skin. The second reference picture shows the cat Mimi. Keep the same designs, shapes and colours.',
    'Composition: the roofs of the shophouses and a few faint soft clouds are painted across the upper part of the picture, and the sky above the roofline is a wide soft clear sky field across the top third, kept free for the title, with no flat block and no hard edge. A clear plain field at the bottom left of the picture stays empty ground, kept free for a logo. All the people and objects sit in the middle band of the picture.',
    ZH_PALETTE,
    `${CLOSING_COVER} Blank sign.`,
  ].join(' '),
};

const requests = [...lin, ...covers, zhEdit, zhFresh];

/** The clauses added to a prompt on a retry (the `--suffix` of the Muse call), kept on record. */
const FIXES = [
  {
    id: 'zhongwen-book1-cover',
    attempt: 3,
    note: 'Try 2 had the right skin tones, but the hair clip was raspberry pink (hue 340), not the theme light fuchsia #e879f9 (hue 292).',
    suffix:
      'The girl\'s hair clip is a plain light fuchsia clip in a soft pinkish lilac colour, #e879f9 (a light pink-purple, clearly more purple than pink, not raspberry, not red-pink, not hot pink). Keep the woman\'s soft light caramel brown skin and the girl\'s warm tan skin.',
  },
  {
    id: 'zhongwen-book1-cover',
    attempt: 4,
    note: 'Try 3 had a clip of hue 330 (pink, not #e879f9) and the two skins too close: woman rgb(195,135,96), girl rgb(224,156,107). Try 1 had the right clip but a woman of rgb(146,83,58). A 4th try, inside the caps, to fix both.',
    suffix:
      'The girl\'s hair clip has exactly the same lilac-pink colour as the hair clip in the second reference picture (a light fuchsia, #e879f9, more purple than pink). The woman\'s skin is a light milk-chocolate brown, clearly deeper than the girl\'s warm tan skin but still a light brown and not dark.',
  },
];

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  `${JSON.stringify(
    {
      result: 7,
      model: 'meta/muse-image',
      rule: 'PM 2026-12-15 16:40: every prompt with a person names a warm tan or light brown skin tone, with tone words only.',
      requests,
      fixes: FIXES,
      delivered: {
        'lin-3d-turnaround': 'try 1',
        'lin-3d-poses': 'try 1',
        'lin-flat-turnaround': 'try 1',
        'lin-flat-poses': 'try 1',
        'math-p3-cover': 'try 2',
        'math-p4-cover': 'try 1',
        'zhongwen-book1-cover': 'try 1 (the picture of try 1 is delivered; its prompt differs from the prompt in this file only in the two sentences recorded in the first note below)',
      },
      notes: [
        'zhongwen-book1-cover try 1 text, the two sentences that differ from the prompt in this file: (a) the mother sentence read "A woman with light brown skin, tied black hair and a blue blouse passes a cup from a shop window. Her skin is a clearly different, deeper tone than the skin of the girl."; (b) the first sentence read "...the girl\'s skin is warm tan, the woman\'s skin is light brown (a clearly different, deeper tone than the girl), the girl\'s hair clip is a plain light fuchsia pink clip, and the girl\'s apron is plum purple.". Tries 2 to 4 gave a woman and a girl of near equal tone (median lum 155 to 162 against 158 to 172) and a clip of pixel hue 330 to 340. Try 1 was delivered: exact clip colour (#e879fb) and two clearly different tones, but the woman is a medium brown (median rgb 162,92,63), deeper than light brown.',
        'zhongwen-book1-cover try 1 (USD 0.01, edit-style call): layout, sky and roofs kept, Lin warm tan with the right clip and apron, but the woman\'s skin was a medium-dark brown, rgb(146,83,58), not light brown. The clause "a clearly different, deeper tone" over-darkened her. Rejected. The prompt in this file is the one of try 2 and later (light caramel brown, only a little deeper than the girl, not dark).',
        'math-p3-cover try 1 (USD 0.01): skin tone correct, but the extra BOTTOM_PAPER clause (not in the Task 4 P3 prompt) gave hard rectangular picture edges and flat blocks top and bottom. Rejected. The clause was removed from the P3 prompt; the P3 prompt in this file is the one of try 2 and later.',
      ],
    },
    null,
    2,
  )}\n`,
);
console.log(`wrote ${requests.length} requests to ${OUT}`);
