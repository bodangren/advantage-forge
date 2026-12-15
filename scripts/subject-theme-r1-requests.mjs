#!/usr/bin/env node
// Writes docs/subject-themes/requests-1.json: the Muse requests of the character sheets
// (subject_theme_art_20261215, Task 1).
//
//   node scripts/subject-theme-r1-requests.mjs
//
// Four characters, two styles, two files each (turnaround and poses): 16 requests. The order of
// making is 3D turnaround, then 3D poses and flat turnaround (both from the 3D turnaround), then
// flat poses (from the 3D poses and the flat turnaround). A reference names an accepted file in
// `accepted/` of the work folder.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const OUT = resolve(ROOT, 'docs/subject-themes/requests-1.json');

/** The closing sentences of both themes, so each picture is safe for both. */
const CLOSING =
  'No readable text, no numbers, no flags. No readable text, no Chinese characters, no flags, no emblems.';

const STYLE_3D =
  'Chibi 3D game render in the style of a cute mobile fantasy game: smooth soft rounded shapes, a big head and a small body, soft studio light, gentle shading, a clean clay-like finish.';
const STYLE_FLAT =
  'Printed picture-book illustration: soft pencil outlines, flat gouache colour, warm light, a matte paper feel, no gradients, no 3D shading.';

const TURNAROUND =
  'Character turnaround sheet on a plain white ground. The same character appears three times in one row, evenly spaced and not touching: the front view on the left, the three-quarter view in the middle, the side view on the right. All three stand at the same size in a calm neutral pose. Nothing else is in the picture.';

/** The grid sentence of a pose sheet for a number of poses and a layout text. */
const posesIntro = (count, layout) =>
  `Pose sheet on a plain white ground. The same character appears ${count} times, each in its own pose, ${layout}. Each pose has clear white space around it. Nothing touches or overlaps. Poses:`;

const REF_3D_TURN =
  'The reference picture shows the character design. Keep the same design, shapes, colours and proportions.';
const REF_FLAT_POSES =
  'The first reference picture shows the poses to redraw. The second reference picture shows the final picture-book drawing style and the exact character design. Keep the same design, colours and poses.';

/** The ground clause of a flat sheet. A first flat turnaround had a paper texture, so it was retried with it. */
const WHITE_GROUND =
  'The background of the whole sheet is plain flat pure white (#ffffff): no paper texture, no speckles, no tint, no vignette. Only the characters carry the pencil and gouache look.';

/** The clauses added to a prompt on a retry (the `--suffix` of the Muse call), kept on record. */
const FIXES = [
  {
    id: 'lin-3d-turnaround',
    attempt: 2,
    suffix:
      'The middle picture is a true three-quarter view: the whole body and the face turned about 45 degrees toward the viewer, so both eyes and the front of the apron still show. The right picture is the pure side view.',
  },
  {
    id: 'mimi-3d-turnaround',
    attempt: 2,
    suffix:
      'Mimi is a real cat that stands on four legs on the ground, not upright on two legs, with a long tail that is fully visible in the side view. The middle picture is a true three-quarter view turned about 45 degrees toward the viewer.',
  },
  ...['tik', 'lin', 'mimi', 'ink-blot'].map((name) => ({
    id: `${name}-flat-turnaround`,
    attempt: 2,
    suffix: WHITE_GROUND,
  })),
];

/** The characters. Each has a theme folder, a design text, a palette, and the pose list. */
const CHARACTERS = {
  tik: {
    theme: 'math',
    design:
      'Tik, a small round house gecko with a deep navy blue body, a deep navy outline, bright orange spots on the head and back, a soft cream belly, big friendly round eyes, and a tail of exactly ten equal bands that alternate navy and cream. All ten tail bands are plain and unlit.',
    palette: 'Palette: orange #fb923c, deep navy #1e3a8a, cream #fff7ed.',
    poseCount: 6,
    layout: 'in a grid of three columns and two rows',
    poses:
      '1 pointing with one small hand to the side, 2 holding up a blank plain card with both hands, 3 the tail curled up in front so all ten equal tail bands show clearly, 4 cheering with both arms raised, 5 thinking with one hand on its chin, 6 sitting on the top edge of a plain empty wooden picture frame with no picture inside.',
  },
  lin: {
    theme: 'zhongwen',
    design:
      'Lin, a girl about nine years old with a straight black bob haircut, a fuchsia hair clip, a white short-sleeved shirt, teal shorts, a plum canvas painter\'s apron with a front pocket that holds brushes, and simple sandals. Describe her only by her hair and clothes.',
    palette: 'Palette: fuchsia #e879f9, plum #86198f, shutter teal #115e59, cream #fffbeb.',
    poseCount: 6,
    layout: 'in a grid of three columns and two rows',
    poses:
      '1 waving with one hand, 2 reading a blank plain card held in both hands, 3 pointing with one arm out, 4 painting a blank plain wooden sign with a brush, 5 listening with one hand cupped behind the ear, 6 cheering with both arms raised.',
  },
  mimi: {
    theme: 'zhongwen',
    design:
      'Mimi, a shop cat with white fur and ginger orange patches on the head, back and tail, a teal collar with one small plain round tag, a pink nose and bright round eyes.',
    palette: 'Palette: ginger orange, white, shutter teal #115e59, cream #fffbeb.',
    poseCount: 7,
    layout:
      'in two rows: four poses in the top row and three poses in the bottom row. Every tail pose is a side view of the cat standing on four legs so the whole tail shape is easy to see',
    poses:
      'Top row: 1 sitting upright, 2 walking, 3 the tail held flat and high, straight out level behind the cat, 4 the tail rising, a smooth slant from low up to high. Bottom row: 5 the tail dipping then rising, a smooth shallow dip in the middle that rises again at the tip, 6 the tail falling, a smooth slant from high down to low, 7 the tail curled into a tight loop.',
  },
  'ink-blot': {
    theme: 'zhongwen',
    design:
      'Ink Blot, a friendly but a little menacing smudge creature made of glossy dark ink with glossy plum highlights, a rounded blob body with a few drips running down, two big round white eyes with dark pupils, a wide mischievous grin, two stubby ink arms, and no legs. It slides along on a small puddle. It is not a dragon. It has no wings, no horns, no fire and no writing.',
    palette: 'Palette: dark ink #1c1917 and plum #86198f only, with white eyes.',
    poseCount: 5,
    layout: 'in two rows: three poses in the top row and two poses in the bottom row',
    poses:
      'Top row: 1 idle, calm and wobbling a little, 2 looming, tall and leaning forward with a big grin, 3 spreading ink, both arms thrown wide while ink spreads out in a wide puddle. Bottom row: 4 hurt, squashed and flinching with the eyes squeezed shut and a few drops flying off, 5 defeated, a small shrunken flat puddle with two tiny dizzy eyes.',
  },
};

const STYLES = {
  '3d': STYLE_3D,
  flat: STYLE_FLAT,
};

const requests = [];

for (const [name, c] of Object.entries(CHARACTERS)) {
  for (const style of ['3d', 'flat']) {
    for (const kind of ['turnaround', 'poses']) {
      const id = `${name}-${style}-${kind}`;
      const refs = [];
      let refText = '';
      if (style === '3d' && kind === 'poses') {
        refs.push({ path: `${name}-3d-turnaround.png` });
        refText = REF_3D_TURN;
      } else if (style === 'flat' && kind === 'turnaround') {
        refs.push({ path: `${name}-3d-turnaround.png` });
        refText = REF_3D_TURN;
      } else if (style === 'flat' && kind === 'poses') {
        refs.push({ path: `${name}-3d-poses.png` });
        refs.push({ path: `${name}-flat-turnaround.png` });
        refText = REF_FLAT_POSES;
      }
      const body =
        kind === 'turnaround'
          ? TURNAROUND
          : `${posesIntro(c.poseCount, c.layout)} ${c.poses}`;
      const ground = style === 'flat' && kind === 'poses' ? WHITE_GROUND : '';
      const prompt = [STYLES[style], c.design, body, c.palette, refText, ground, CLOSING]
        .filter(Boolean)
        .join(' ');
      requests.push({
        id,
        theme: c.theme,
        output_file: `${id}.png`,
        aspect_ratio: '3:2',
        prompt,
        references: refs,
      });
    }
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify({ model: 'meta/muse-image', result: 1, fixes: FIXES, requests }, null, 2)}\n`);
console.log(`wrote ${requests.length} requests to ${OUT}`);
