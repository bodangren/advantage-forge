#!/usr/bin/env node
// Writes docs/subject-themes/requests-2.json: the Muse requests of the wave 1 backdrops
// (subject_theme_art_20261215, Task 2).
//
//   node scripts/subject-theme-r2-requests.mjs
//
// Each backdrop has four pictures. The order of making is portrait day, portrait night (from the
// portrait day), landscape day (from the portrait day), landscape night (from the landscape day).
// The references name accepted files in `accepted/` of the work folder.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const OUT = resolve(ROOT, 'docs/subject-themes/requests-2.json');

/** The closing sentence of both themes, so each picture is safe for both. */
const CLOSING =
  'No readable text, no numbers, no Chinese characters, no flags, no emblems. No people, no characters, no lanterns, no temple, no shrine.';

const MATH_PALETTE = 'Palette: orange #fb923c, deep navy #1e3a8a, cream #fff7ed.';
const ZH_PALETTE = 'Palette: fuchsia #e879f9, plum #86198f, shutter teal #115e59, cream #fffbeb.';

const CENTRE = 'Keep the centre of the picture quiet, open and low in detail for UI panels; put the detail at the edges.';
const STYLE = 'Chibi 3D fantasy game backdrop, soft clean render, mobile game art, no characters.';

/** The scene text of each backdrop (section 6 of the theme files and section 8 prompts). */
const SCENES = {
  'market-square': {
    theme: 'math',
    palette: MATH_PALETTE,
    day: 'A chibi 3D fantasy market square at morning: fruit stalls with orange awnings, a wooden price board with three blank paper notices as the quest board, a brass balance on a stall. A half-built wooden bridge crosses a river behind the stalls.',
    night: 'A chibi 3D fantasy market square at night under a deep navy sky with a soft moon: the same fruit stalls, the same wooden price board with three blank paper notices, the same brass balance, the same half-built wooden bridge across the river behind. Warm orange light spills from the stall canopies and windows.',
  },
  'carpenter-yard': {
    theme: 'math',
    palette: MATH_PALETTE,
    day: 'A chibi 3D fantasy carpenter yard at morning: a sturdy wooden workbench with planks and tools, a long wooden wall ruler with plain tick marks and no numbers, stacked timber, wood shavings on the ground.',
    night: 'A chibi 3D fantasy carpenter yard at night under a deep navy sky: the same wooden workbench with planks and tools, the same wall ruler with plain tick marks and no numbers, the same stacked timber. Warm orange light glows from the workshop window.',
  },
  'counting-house': {
    theme: 'math',
    palette: MATH_PALETTE,
    day: 'A chibi 3D fantasy counting house interior in morning light: a wall of large wooden abacus frames with round beads, trays of plain round coins on a wooden counter, cream plaster walls with navy timber.',
    night: 'A chibi 3D fantasy counting house interior at night: the same wall of large wooden abacus frames, the same trays of plain round coins on the wooden counter, deep navy shadows, warm orange glow from a lamp and window.',
  },
  'shophouse-lane': {
    theme: 'zhongwen',
    palette: ZH_PALETTE,
    day: 'A chibi 3D fantasy old-town street of two-storey shophouses with teal wooden shutters, pink bougainvillea climbing the walls, morning light. Blank wooden shop sign boards with no marks. A sign painter\'s shop stands in the centre of the lane.',
    night: 'A chibi 3D fantasy old-town street of two-storey shophouses with teal wooden shutters at night under a deep plum and navy sky with a soft moon: the same pink bougainvillea, the same blank wooden shop sign boards, the same sign painter\'s shop in the centre of the lane. Warm light glows from the shop windows.',
  },
  'sign-shop': {
    theme: 'zhongwen',
    palette: ZH_PALETTE,
    day: 'A chibi 3D fantasy sign painter\'s workshop interior in morning light: a long wooden painter\'s bench, brushes standing in a pot, a dark stone ink stone, blank wooden sign boards leaning on the teal wall, a window with teal shutters.',
    night: 'A chibi 3D fantasy sign painter\'s workshop interior at night: the same long wooden painter\'s bench, the same brushes in a pot, the same dark ink stone, the same blank wooden sign boards on the teal wall. Warm light glows from a lamp, and plum shadows fill the corners.',
  },
  'fresh-market': {
    theme: 'zhongwen',
    palette: ZH_PALETTE,
    day: 'A chibi 3D fantasy fresh morning market under teal and fuchsia awnings: stalls of fruit, bamboo baskets of steamed buns with steam rising, and a noodle stall with big pots, wooden crates and cream cloth.',
    night: 'A chibi 3D fantasy fresh market at night under a deep plum and navy sky with a soft moon: the same stalls of fruit, the same bamboo baskets of steamed buns with steam, the same noodle stall with big pots. Warm light glows from the stall canopies.',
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
  return [head, s[time], s.palette, CENTRE, link, CLOSING].filter(Boolean).join(' ');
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
writeFileSync(OUT, `${JSON.stringify({ model: 'meta/muse-image', result: 2, requests }, null, 2)}\n`);
console.log(`wrote ${requests.length} requests to docs/subject-themes/requests-2.json`);
