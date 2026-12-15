#!/usr/bin/env node
// Samples the mean colour of rectangular regions of a picture (subject_theme_art_20261215, Task 7).
//
//   node scripts/subject-theme-r7-hue.mjs <picture> <x,y,w,h> [<x,y,w,h> ...]
//
// It prints the mean RGB, the hex colour, and the hue in degrees of each region. It is the pixel check
// of the clip and apron hues: the theme clip is #e879f9 (hue 292) and the theme apron is #86198f (hue 296).
import sharp from 'sharp';

const [file, ...boxes] = process.argv.slice(2);
const hue = (r, g, b) => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return Math.round((h * 60 + 360) % 360);
};
for (const box of boxes) {
  const [left, top, width, height] = box.split(',').map(Number);
  const { data } = await sharp(file).extract({ left, top, width, height }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let r = 0;
  let g = 0;
  let b = 0;
  const n = data.length / 3;
  for (let i = 0; i < data.length; i += 3) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  r = Math.round(r / n);
  g = Math.round(g / n);
  b = Math.round(b / n);
  const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  console.log(`${box}: rgb(${r},${g},${b}) ${hex} hue ${hue(r, g, b)}`);
}
