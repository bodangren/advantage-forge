#!/usr/bin/env node
// Writes docs/subject-themes/requests-5.json: the Muse requests of the wave 2 backdrops
// (subject_theme_art_20261215, Task 5).
//
//   node scripts/subject-theme-r5-requests.mjs
//
// Each backdrop has four pictures. The order of making is portrait day, portrait night (from the
// portrait day), landscape day (from the portrait day), landscape night (from the landscape day).
// The references name accepted files in `accepted/` of the work folder.
// The method and the styling are the ones of `scripts/subject-theme-r2-requests.mjs`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const OUT = resolve(ROOT, 'docs/subject-themes/requests-5.json');

/** The closing sentence of every backdrop except `festival-street`. */
const CLOSING =
  'No readable text, no numbers, no Chinese characters, no flags, no emblems. No people, no characters, no lanterns, no hanging lamps, no temple, no shrine.';

/** The closing sentence of `festival-street`: lanterns are allowed there as street light only. */
const CLOSING_FESTIVAL =
  'Lanterns appear only as small round street lights on strings over the lane, plain and without any marks. No readable text, no numbers, no Chinese characters, no flags, no emblems, no dragon, no sign text. No people, no characters, no temple, no shrine.';

const MATH_PALETTE = 'Palette: orange #fb923c, deep navy #1e3a8a, cream #fff7ed.';
const ZH_PALETTE = 'Palette: fuchsia #e879f9, plum #86198f, shutter teal #115e59, cream #fffbeb.';

const CENTRE = 'Keep the centre of the picture quiet, open and low in detail for UI panels; put the detail at the edges.';
const STYLE = 'Chibi 3D fantasy game backdrop, soft clean render, mobile game art, no characters.';

/** The scene text of each backdrop (section 6 of the theme files). */
const SCENES = {
  'tile-works': {
    theme: 'math',
    palette: MATH_PALETTE,
    closing: CLOSING,
    day: 'A chibi 3D fantasy tile workshop interior in morning light: wooden racks and shelves holding stacks of plain square tiles, triangle tiles and hexagon tiles in solid flat orange, navy and cream colours, a long wooden bench with loose tiles, a half-tiled wall. Plain solid colours only: no patterns, no drawings and no diagrams on any tile or wall.',
    night: 'A chibi 3D fantasy tile workshop interior at night under a deep navy window sky: the same wooden racks with stacks of plain square, triangle and hexagon tiles in solid flat colours, the same long wooden bench with loose tiles, the same half-tiled wall. Warm orange glow spills in through the window. Plain solid colours only: no patterns, no drawings and no diagrams.',
  },
  'weigh-pier': {
    theme: 'math',
    palette: MATH_PALETTE,
    closing: CLOSING,
    day: 'A chibi 3D fantasy river pier at morning: wooden planks and posts, burlap sacks stacked on the pier, a large brass balance on a wooden stand, glass measuring jugs with plain smooth sides and no marks and no scale lines, a small wooden boat tied at the pier, calm water.',
    night: 'A chibi 3D fantasy river pier at night under a deep navy sky with a soft moon: the same wooden planks and posts, the same stacked burlap sacks, the same large brass balance on its wooden stand, the same plain glass measuring jugs with no marks, the same small wooden boat, calm water with moon glints. Warm orange light glows from the pier house window.',
  },
  'clock-tower': {
    theme: 'math',
    palette: MATH_PALETTE,
    closing: CLOSING,
    day: 'A chibi 3D fantasy clock tower room in morning light: one large round clock face with plain tick marks only and no numerals, two plain hands, beside it a wall calendar shown as a blank grid of empty cream squares with no numbers and no words, wooden beams and gears at the edges.',
    night: 'A chibi 3D fantasy clock tower room at night under a deep navy window sky with a soft moon: the same large round clock face with plain tick marks only and no numerals, the same plain hands, the same wall calendar as a blank grid of empty cream squares, the same wooden beams and gears. Warm orange light glows from the window.',
  },
  'tally-hall': {
    theme: 'math',
    palette: MATH_PALETTE,
    closing: CLOSING,
    day: 'A chibi 3D fantasy records hall in morning light: tall wall boards left completely blank and dark, wooden shelves with wooden crates stacked in loose, uneven, natural piles at different heights. No chart, no axes, no bars, no graph, no drawing on the boards, and the crates are not lined up like a bar chart.',
    night: 'A chibi 3D fantasy records hall at night under a deep navy sky: the same tall blank dark wall boards, the same wooden shelves with wooden crates in loose, uneven, natural piles. Warm orange light glows from the windows. No chart, no axes, no bars, no graph, no drawing on the boards, and the crates are not lined up like a bar chart.',
  },
  'tea-house': {
    theme: 'zhongwen',
    palette: ZH_PALETTE,
    closing: CLOSING,
    day: 'A chibi 3D fantasy old-town tea house interior in morning light: round marble-topped tables with teal wooden chairs, a tall wall of shelves filled with round blank tea tins with plain lids and no labels as the bookshelf, a window with teal shutters.',
    night: 'A chibi 3D fantasy old-town tea house interior at night under a deep plum and navy window sky with a soft moon: the same round marble-topped tables with teal chairs, the same tall wall of shelves with round blank tea tins with no labels, the same window with teal shutters. Warm light glows softly from the window and the wall.',
  },
  'breakfast-shop': {
    theme: 'zhongwen',
    palette: ZH_PALETTE,
    closing: CLOSING,
    day: 'A chibi 3D fantasy old-town breakfast shop in morning light: an open serving window with a wooden counter and teal shutters, steaming pots and bamboo steamers with soft steam, a round family table with stools in front, cream walls with fuchsia accents. No signs with writing.',
    night: 'A chibi 3D fantasy old-town breakfast shop at night under a deep plum and navy sky with a soft moon: the same open serving window with wooden counter and teal shutters, the same steaming pots and steamers with soft steam, the same round family table with stools. Warm light glows from the serving window.',
  },
  'river-pier': {
    theme: 'zhongwen',
    palette: ZH_PALETTE,
    closing: CLOSING,
    day: 'A chibi 3D fantasy old-town river pier in calm late afternoon light: a wooden pier with posts, two small wooden boats tied at the pier, a quiet wooden bench at the end of the pier, a few shophouses with teal shutters on the far bank, still water.',
    night: 'A chibi 3D fantasy old-town river pier at night under a deep plum and navy sky with a soft moon: the same wooden pier with posts, the same two small wooden boats, the same quiet wooden bench, the same shophouses with teal shutters on the far bank, still water with moon glints. Warm light glows only from the shophouse windows.',
  },
  'festival-street': {
    theme: 'zhongwen',
    palette: ZH_PALETTE,
    closing: CLOSING_FESTIVAL,
    day: 'A chibi 3D fantasy old-town shophouse lane at dusk on the evening of the moon festival: two-storey shophouses with teal shutters, food stalls with fuchsia and cream awnings, a large festival drum on a wooden stand, a pale full moon rising in the sky, a few small round lanterns on strings over the lane as street light. Blank sign boards with no marks.',
    night: 'A chibi 3D fantasy old-town shophouse lane at night on the moon festival under a deep plum and navy sky with a bright full moon: the same two-storey shophouses with teal shutters, the same food stalls with fuchsia and cream awnings, the same large festival drum on its wooden stand, the same blank sign boards, and a few small round warm lanterns on strings over the lane as street light, plain and without any marks.',
  },
};

const ASPECT = { portrait: '9:16', landscape: '16:9' };
const SIZE = { portrait: '1080x1920', landscape: '1920x1080' };

/**
 * The prompt of one picture.
 *
 * @param {string} name the backdrop
 * @param {'portrait'|'landscape'} format the format
 * @param {'day'|'night'} time the time of day
 * @returns {string} the prompt
 */
const promptOf = (name, format, time) => {
  const s = SCENES[name];
  const head = `Mobile game backdrop, ${format}. ${STYLE}`;
  let link = '';
  if (time === 'night' && format === 'portrait') {
    link = 'Use the reference picture: the same scene at night, same layout, same camera, same objects in the same places.';
  } else if (time === 'day' && format === 'landscape') {
    link = 'Use the reference picture: the same place in a wide composition, the same objects, the same style and colours, extended to fill a wide frame.';
  } else if (time === 'night' && format === 'landscape') {
    link = 'Use the reference picture: the same scene at night, same layout, same camera, same objects in the same places.';
  }
  return [head, s[time], s.palette, CENTRE, link, s.closing].filter(Boolean).join(' ');
};

const requests = [];
for (const name of Object.keys(SCENES)) {
  const order = [
    ['portrait', 'day', null],
    ['portrait', 'night', ['portrait', 'day']],
    ['landscape', 'day', ['portrait', 'day']],
    ['landscape', 'night', ['landscape', 'day']],
  ];
  for (const [format, time, ref] of order) {
    const id = `${name}-${format}-${time}`;
    requests.push({
      id,
      theme: SCENES[name].theme,
      output_file: `${id}.png`,
      aspect_ratio: ASPECT[format],
      target_size: SIZE[format],
      prompt: promptOf(name, format, time),
      references: ref ? [{ path: `accepted/${name}-${ref[0]}-${ref[1]}.png` }] : [],
    });
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify({ model: 'meta/muse-image', result: 5, requests }, null, 2)}\n`);
console.log(`wrote ${requests.length} requests to docs/subject-themes/requests-5.json`);
