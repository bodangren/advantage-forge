// Science Advantage P3 Book 1 lesson 1 pictures.
// Free Forge pipeline: transparent cast/props cut-outs (forge cutout) composited
// on code-drawn SVG backgrounds with sharp. No paid generation.
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PEOPLE = path.join(ROOT, 'out/science-p3-b1/people');
const GEST = path.join(ROOT, 'out/science-p3-b1/gestures');
const PROPS = path.join(ROOT, 'out/science-p3-b1/props');
const OUT = path.join(ROOT, 'out/science-p3-b1/final');
const HANDOFF = path.join(process.env.HOME, 'Desktop/handoff/science-p3-b1-pictures-2026-12-05');

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

// Load a cut-out, trim empty borders. Warm remap light skin pixels toward tan for people.
async function loadCut(file) {
  const meta0 = await sharp(file).metadata();
  const trimmed = await sharp(file).trim().png().toBuffer();
  const meta = await sharp(trimmed).metadata();
  return { buf: trimmed, w: meta.width, h: meta.height, srcW: meta0.width, srcH: meta0.height };
}

const svgBuf = (w, h, inner) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`)).png().toBuffer();

async function resized(img, targetH) {
  const w = Math.round(img.w * (targetH / img.h));
  const buf = await sharp(img.buf).resize(w, targetH).png().toBuffer();
  return { buf, w, h: targetH };
}

async function build(W, H, bgInner, items) {
  const comps = [];
  for (const it of items) {
    const r = await resized(it.img, it.h);
    comps.push({ input: r.buf, left: Math.round(it.cx - r.w / 2), top: Math.round(it.bottom - r.h) });
  }
  const bg = await svgBuf(W, H, bgInner);
  return sharp(bg).composite(comps).png().toBuffer();
}

const shadow = (cx, cy, w, op = 0.16) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${w / 9}" fill="#1d3a12" opacity="${op}"/>`;

const leaves = (list) =>
  list.map(([x, y, r, c]) =>
    `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 -26 C 22 -12 24 14 0 30 C -24 14 -22 -12 0 -26 Z" fill="${c}"/><path d="M0 -22 L0 24" stroke="#2f6b1e" stroke-width="3"/></g>`).join('');

const wind = (x, y, s = 1, col = '#7fc4e8') => `
<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${col}" stroke-width="15" stroke-linecap="round">
<path d="M-200 25 C -80 -35 80 -25 175 12 C 205 1 215 -22 200 -38"/>
<path d="M-160 100 C -40 55 100 70 185 95" opacity=".6"/>
</g>`;

const glassWater = (cx, base, w = 380, h = 500) => {
  const t = base - h;
  const wy = t + h * 0.38;
  return `<g>
<path d="M${cx - w / 2} ${t} L${cx - w * 0.4} ${base} L${cx + w * 0.4} ${base} L${cx + w / 2} ${t} Z" fill="#dff4fc" stroke="#5b93ad" stroke-width="11"/>
<path d="M${cx - w * 0.44} ${wy} L${cx - w * 0.4} ${base - 8} L${cx + w * 0.4} ${base - 8} L${cx + w * 0.44} ${wy} Z" fill="#3fa7dd"/>
<ellipse cx="${cx}" cy="${wy}" rx="${w * 0.445}" ry="${w * 0.055}" fill="#8fd0f2"/>
<rect x="${cx - w * 0.38}" y="${t + 50}" width="30" height="${h * 0.4}" rx="15" fill="#ffffff" opacity=".6"/>
</g>`;
};

const waterBowl = (cx, base, w = 440) => {
  const h = w * 0.42;
  return `<g>
<ellipse cx="${cx}" cy="${base + 14}" rx="${w / 2}" ry="${w * 0.06}" fill="#000" opacity=".14"/>
<path d="M${cx - w / 2} ${base - h} Q${cx} ${base - h * 0.35} ${cx + w / 2} ${base - h} L${cx + w * 0.32} ${base} Q${cx} ${base + h * 0.22} ${cx - w * 0.32} ${base} Z" fill="#c8543a" stroke="#8e3420" stroke-width="10"/>
<ellipse cx="${cx}" cy="${base - h}" rx="${w / 2 - 6}" ry="${w * 0.11}" fill="#3fa7dd"/>
<ellipse cx="${cx}" cy="${base - h}" rx="${w * 0.3}" ry="${w * 0.06}" fill="#8fd0f2"/>
<path d="M${cx - w * 0.28} ${base - h + 4} Q${cx} ${base - h + 22} ${cx + w * 0.28} ${base - h + 4}" fill="none" stroke="#e8f7ff" stroke-width="8"/>
</g>`;
};

const foodBowl = (cx, base, w = 460) => {
  const h = w * 0.4;
  return `<g>
<ellipse cx="${cx}" cy="${base + 14}" rx="${w / 2}" ry="${w * 0.06}" fill="#000" opacity=".14"/>
<path d="M${cx - w / 2} ${base - h} Q${cx} ${base - h * 0.3} ${cx + w / 2} ${base - h} L${cx + w * 0.3} ${base} Q${cx} ${base + h * 0.2} ${cx - w * 0.3} ${base} Z" fill="#2f6fb5" stroke="#1d4e82" stroke-width="10"/>
<ellipse cx="${cx}" cy="${base - h}" rx="${w / 2 - 4}" ry="${w * 0.1}" fill="#ffffff" stroke="#d9dee6" stroke-width="6"/>
<ellipse cx="${cx - w * 0.18}" cy="${base - h - 6}" rx="${w * 0.16}" ry="${w * 0.05}" fill="#f4f6f9"/>
<circle cx="${cx + w * 0.16}" cy="${base - h - 2}" r="${w * 0.05}" fill="#f2994a"/>
<circle cx="${cx - w * 0.02}" cy="${base - h - 12}" r="${w * 0.045}" fill="#7cc46a"/>
<circle cx="${cx + w * 0.3}" cy="${base - h + 4}" r="${w * 0.04}" fill="#f2994a"/>
</g>`;
};

const bottle = (cx, base, h = 520) => {
  const w = h * 0.34;
  return `<g>
<ellipse cx="${cx}" cy="${base + 12}" rx="${w * 0.62}" ry="${w * 0.1}" fill="#000" opacity=".14"/>
<rect x="${cx - w * 0.22}" y="${base - h}" width="${w * 0.44}" height="${h * 0.12}" rx="10" fill="#d64541"/>
<path d="M${cx - w * 0.22} ${base - h * 0.88} L${cx - w / 2} ${base - h * 0.62} L${cx - w / 2} ${base} L${cx + w / 2} ${base} L${cx + w / 2} ${base - h * 0.62} L${cx + w * 0.22} ${base - h * 0.88} Z" fill="#bfe9f7" stroke="#5b93ad" stroke-width="9"/>
<path d="M${cx - w / 2 + 8} ${base - h * 0.42} L${cx + w / 2 - 8} ${base - h * 0.42} L${cx + w / 2 - 8} ${base - 8} L${cx - w / 2 + 8} ${base - 8} Z" fill="#3fa7dd"/>
<rect x="${cx - w * 0.34}" y="${base - h * 0.6}" width="24" height="150" rx="12" fill="#fff" opacity=".55"/>
</g>`;
};

const pinwheel = (cx, top, s = 1) => `
<g transform="translate(${cx} ${top}) scale(${s})">
<rect x="-9" y="120" width="18" height="340" rx="9" fill="#8a5a34"/>
<g>
<path d="M0 0 L95 -70 L60 40 Z" fill="#e8544f"/>
<path d="M0 0 L95 70 L-10 -30 Z" fill="#f6c453" transform="rotate(90)"/>
<path d="M0 0 L-95 70 L-60 -40 Z" fill="#4da3d8"/>
<path d="M0 0 L-95 -70 L10 30 Z" fill="#7cc46a"/>
<circle cx="0" cy="0" r="22" fill="#333"/>
</g></g>`;
const pinwheel2 = (cx, top, s = 1) => `
<g transform="translate(${cx} ${top}) scale(${s})">
<rect x="-9" y="120" width="18" height="340" rx="9" fill="#8a5a34"/>
<path d="M0 0 L110 0 L30 55 Z" fill="#e8544f"/>
<path d="M0 0 L0 110 L-55 30 Z" fill="#f6c453"/>
<path d="M0 0 L-110 0 L-30 -55 Z" fill="#4da3d8"/>
<path d="M0 0 L0 -110 L55 -30 Z" fill="#7cc46a"/>
<circle cx="0" cy="0" r="22" fill="#333"/>
</g>`;

const tick = (x, y, s = 1, col = '#2e9e4f') =>
  `<path d="M${x - 34 * s} ${y + 2 * s} L${x - 10 * s} ${y + 30 * s} L${x + 40 * s} ${y - 34 * s}" fill="none" stroke="${col}" stroke-width="${17 * s}" stroke-linecap="round" stroke-linejoin="round"/>`;

function tickTable(x, y, w, h, ticked) {
  const cols = 4, rows = 4, cw = w / cols, ch = h / rows;
  let g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#ffffff" stroke="#33404f" stroke-width="10"/>`;
  for (let i = 1; i < cols; i++) g += `<line x1="${x + i * cw}" y1="${y}" x2="${x + i * cw}" y2="${y + h}" stroke="#33404f" stroke-width="6"/>`;
  for (let i = 1; i < rows; i++) g += `<line x1="${x}" y1="${y + i * ch}" x2="${x + w}" y2="${y + i * ch}" stroke="#33404f" stroke-width="6"/>`;
  // header icons: apple, glass, wind
  g += `<circle cx="${x + cw * 1.5}" cy="${y + ch / 2}" r="${ch * 0.3}" fill="#e8544f"/><path d="M${x + cw * 1.5} ${y + ch * 0.3} q6 -14 18 -14" stroke="#7a4a21" stroke-width="6" fill="none"/>`;
  g += `<path d="M${x + cw * 2.5 - 22} ${y + ch * 0.25} L${x + cw * 2.5 + 22} ${y + ch * 0.25} L${x + cw * 2.5 + 14} ${y + ch * 0.78} L${x + cw * 2.5 - 14} ${y + ch * 0.78} Z" fill="#3fa7dd"/>`;
  g += `<path d="M${x + cw * 3.5 - 34} ${y + ch * 0.52} q22 -18 42 -4 q-14 12 -28 8" fill="none" stroke="#7fc4e8" stroke-width="8" stroke-linecap="round"/>`;
  // row icons in first column
  const rowsY = [1.5, 2.5, 3.5].map((f) => y + ch * f);
  g += `<circle cx="${x + cw / 2}" cy="${rowsY[0]}" r="${ch * 0.28}" fill="#e8544f"/>`;
  g += `<path d="M${x + cw / 2 - 20} ${rowsY[1] - 24} L${x + cw / 2 + 20} ${rowsY[1] - 24} L${x + cw / 2 + 13} ${rowsY[1] + 26} L${x + cw / 2 - 13} ${rowsY[1] + 26} Z" fill="#3fa7dd"/>`;
  g += `<path d="M${x + cw / 2 - 30} ${rowsY[2] + 4} q20 -16 38 -4" fill="none" stroke="#7fc4e8" stroke-width="8" stroke-linecap="round"/>`;
  for (const [c, r] of ticked) g += tick(x + cw * (c + 0.5), y + ch * (r + 0.5), ch / 110);
  return g;
}

// Pencil whose tip touches (x,y); body extends along local -Y after rotation.
const pencilAtTip = (x, y, ang, s = 1) => `
<g transform="translate(${x} ${y}) rotate(${ang}) scale(${s})">
<rect x="-24" y="-300" width="48" height="230" rx="10" fill="#f6c453" stroke="#c98f1d" stroke-width="6"/>
<path d="M-24 -70 L24 -70 L0 0 Z" fill="#f2d5a7" stroke="#c98f1d" stroke-width="6"/>
<path d="M-8 -24 L8 -24 L0 0 Z" fill="#33404f"/>
<rect x="-24" y="-300" width="48" height="36" rx="10" fill="#ef8fb5"/>
<rect x="-24" y="-264" width="48" height="22" fill="#b9c2cc"/>
</g>`;

const pencil = (x, y, len, ang) => `
<g transform="translate(${x} ${y}) rotate(${ang})">
<rect x="0" y="-150" width="46" height="230" rx="10" fill="#f6c453" stroke="#c98f1d" stroke-width="6"/>
<path d="M0 80 L23 150 L46 80 Z" fill="#f2d5a7" stroke="#c98f1d" stroke-width="6"/>
<path d="M16 122 L23 150 L30 122 Z" fill="#33404f"/>
<rect x="0" y="-150" width="46" height="34" rx="10" fill="#ef8fb5"/>
<rect x="0" y="-116" width="46" height="20" fill="#b9c2cc"/>
</g>`;

// Child forearm + fist gripping a pencil at ang degrees (pencil body along local -Y).
function handWithPencil(cx, cy, ang) {
  return `<g>
  <path d="M1500 60 L${cx + 210} ${cy - 260}" stroke="#3f6fb5" stroke-width="190" stroke-linecap="round"/>
  <path d="M${cx + 150} ${cy - 190} L${cx + 30} ${cy - 40}" stroke="#eab086" stroke-width="120" stroke-linecap="round"/>
  <g transform="translate(${cx} ${cy}) rotate(${ang})">
  <rect x="-105" y="-150" width="210" height="190" rx="70" fill="#eab086" stroke="#b97f56" stroke-width="9"/>
  <path d="M-70 -30 q35 55 72 8 M-5 -42 q35 58 72 10 M62 -30 q32 48 62 4" fill="none" stroke="#b97f56" stroke-width="8"/>
  <ellipse cx="-95" cy="45" rx="42" ry="72" fill="#eab086" stroke="#b97f56" stroke-width="9" transform="rotate(24 -95 45)"/>
  </g></g>`;
}

async function save(name, buf) {
  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, name), buf);
  const m = await sharp(buf).metadata();
  console.log(`${name} ${m.width}x${m.height} sha256:${sha(buf)}`);
  return buf;
}

const results = {};

// ---------- Task 9 smiley faces (SVG flat icons) ----------
function smiley(kind) {
  const face = `<circle cx="750" cy="750" r="560" fill="#ffd93b" stroke="#8a6d00" stroke-width="22"/>`;
  let inner = '';
  if (kind === 'happy') {
    inner = `
    <circle cx="560" cy="620" r="52" fill="#26221c"/><circle cx="940" cy="620" r="52" fill="#26221c"/>
    <circle cx="578" cy="602" r="16" fill="#fff"/><circle cx="958" cy="602" r="16" fill="#fff"/>
    <path d="M480 545 q80 -45 160 -8 M860 537 q80 -37 160 8" stroke="#26221c" stroke-width="20" fill="none" stroke-linecap="round"/>
    <path d="M520 850 Q750 1090 980 850 Q750 945 520 850 Z" fill="#7e2a2e"/>
    <path d="M540 858 Q750 1010 960 858 Q750 925 540 858 Z" fill="#fbf8f0"/>
    <path d="M610 945 Q750 1045 890 945 Q750 985 610 945 Z" fill="#e86a7a"/>
    <ellipse cx="420" cy="830" rx="85" ry="52" fill="#f59d8f" opacity=".75"/>
    <ellipse cx="1080" cy="830" rx="85" ry="52" fill="#f59d8f" opacity=".75"/>`;
  } else if (kind === 'notsure') {
    inner = `<g transform="rotate(-5 750 750)">
    <circle cx="545" cy="625" r="50" fill="#26221c"/><circle cx="925" cy="625" r="50" fill="#26221c"/>
    <circle cx="565" cy="608" r="15" fill="#fff"/><circle cx="945" cy="608" r="15" fill="#fff"/>
    <path d="M470 520 q75 -50 150 -15" stroke="#26221c" stroke-width="20" fill="none" stroke-linecap="round"/>
    <path d="M855 495 q80 -35 155 5" stroke="#26221c" stroke-width="20" fill="none" stroke-linecap="round"/>
    <path d="M545 915 q55 -38 105 0 q50 38 100 0 q50 -38 105 0 q50 38 100 0" fill="none" stroke="#26221c" stroke-width="22" stroke-linecap="round"/>
    </g>`;
  } else {
    inner = `
    <circle cx="560" cy="620" r="54" fill="#26221c"/><circle cx="940" cy="620" r="54" fill="#26221c"/>
    <circle cx="578" cy="600" r="16" fill="#fff"/><circle cx="958" cy="600" r="16" fill="#fff"/>
    <path d="M465 565 Q560 505 655 500 M845 500 Q940 505 1035 565" stroke="#26221c" stroke-width="22" fill="none" stroke-linecap="round"/>
    <path d="M615 925 q38 -30 75 0 q37 30 75 0 q38 -30 75 0 q37 30 75 0" fill="none" stroke="#26221c" stroke-width="20" stroke-linecap="round"/>
    <path d="M1315 300 Q1400 440 1400 530 Q1400 630 1315 630 Q1230 630 1230 530 Q1230 440 1315 300 Z" fill="#5eb2e8" stroke="#2f7fb5" stroke-width="12"/>`;
  }
  return svgBuf(1500, 1500, `<rect width="1500" height="1500" fill="#ffffff"/>${face}${inner}`);
}

// ---------- load cast (old Sprouts bases only; no -kim figures, no skin recolour) ----------
const lilyReachRaw = await loadCut(path.join(ROOT, 'out/science-p3-b1/gesturesTex/science-p3-lily/gesture-reach-1-three-quarter.png'));
const lilyReachBuf = await sharp(lilyReachRaw.buf).flop().png().toBuffer();
const lilyReachMeta = await sharp(lilyReachBuf).metadata();
const lilyReach = { buf: lilyReachBuf, w: lilyReachMeta.width, h: lilyReachMeta.height };
const maySide = await loadCut(path.join(PEOPLE, 'sprout-may/side.png'));
const pip3q = await loadCut(path.join(ROOT, 'out/science-p3-b1/texPip/sprout-pip/three-quarter.png'));
const pipFront = await loadCut(path.join(PEOPLE, 'sprout-pip/front.png'));
const pipSide = await loadCut(path.join(PEOPLE, 'sprout-pip/side.png'));
const pipSniffSide = await loadCut(path.join(GEST, 'sprout-pip/sniff-0.42-side.png'));
const pipSniffFront = await loadCut(path.join(GEST, 'sprout-pip/sniff-0.42.png'));
const benPoint = await loadCut(path.join(ROOT, 'out/science-p3-b1/gesturesTex/science-p3-ben/gesture-point-forward-1-three-quarter.png'));
const apple = await loadCut(path.join(PROPS, 'apple/three-quarter.png'));
const bread = await loadCut(path.join(PROPS, 'bread/three-quarter.png'));
const flower = await loadCut(path.join(ROOT, 'out/science-p3-b1/deskprops/flower/front.png'));

async function fitBox(img, box) {
  const s = Math.min(box / img.w, box / img.h);
  const w = Math.round(img.w * s), h = Math.round(img.h * s);
  const buf = await sharp(img.buf).resize(w, h).png().toBuffer();
  return { buf, w, h };
}

// ---------- Task 4 badge (Pip front, transparent; tail hidden behind body) ----------
{
  const r = await fitBox(pipFront, 1400);
  const buf = await sharp({ create: { width: 1500, height: 1500, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: r.buf, left: Math.round((1500 - r.w) / 2), top: Math.round((1500 - r.h) / 2) }]).png().toBuffer();
  results.badge = await save('04-pip-badge.png', buf);
}

// ---------- Task 9 smileys ----------
results.smileyHappy = await save('09a-smiley-happy.png', await smiley('happy'));
results.smileyUnsure = await save('09b-smiley-not-sure.png', await smiley('notsure'));
results.smileyHelp = await save('09c-smiley-need-help.png', await smiley('help'));

// ---------- Task 5 vocabulary ----------
{
  const bg = `<rect width="1500" height="1500" fill="#ffffff"/>
  ${shadow(750, 1115, 850, 0.12)}`;
  results.vocabFood = await save('05a-vocabulary-food.png', await build(1500, 1500, bg, [
    { img: apple, h: 400, cx: 545, bottom: 1075 },
    { img: bread, h: 330, cx: 925, bottom: 1075 },
  ]));
}
{
  const bg = `<rect width="1500" height="1500" fill="#ffffff"/>
  <path d="M600 250 Q720 420 720 520 Q720 620 600 620 Q480 620 480 520 Q480 420 600 250 Z" fill="#6fc3ee" stroke="#2f7fb5" stroke-width="14"/>
  <ellipse cx="570" cy="500" rx="22" ry="55" fill="#fff" opacity=".6" transform="rotate(-18 570 500)"/>
  ${shadow(790, 1160, 520, 0.1)}
  ${glassWater(800, 1150, 430, 580)}`;
  results.vocabWater = await save('05b-vocabulary-water.png', await build(1500, 1500, bg, []));
}
{
  const bg = `<rect width="1500" height="1500" fill="#ffffff"/>
  ${wind(660, 600, 2.3)}
  ${wind(580, 920, 1.6, '#a8dcf5')}
  ${leaves([[380, 460, -30, '#7cc46a'], [1020, 560, 40, '#a5d66d'], [880, 1020, -50, '#7cc46a'], [500, 1120, 25, '#f2b84b']])}
  ${pinwheel2(1150, 320, 1.5)}`;
  results.vocabAir = await save('05c-vocabulary-air.png', await build(1500, 1500, bg, []));
}

// ---------- Task 2 air ----------
{
  const bg = `<rect width="1500" height="1500" fill="#f7fbff"/>
  <circle cx="830" cy="640" r="500" fill="#e3f2fb"/>
  ${shadow(900, 1435, 560)}
  <g fill="none" stroke="#5eb2e8" stroke-width="15" stroke-linecap="round">
  <path d="M655 675 C 580 640 520 640 485 615"/>
  <path d="M660 720 C 590 695 535 695 500 665" opacity=".75"/>
  <path d="M650 630 C 580 590 520 585 490 560" opacity=".55"/>
  </g>
  ${leaves([[250, 300, -25, '#7cc46a'], [1240, 420, 35, '#f2b84b'], [1330, 760, -40, '#7cc46a']])}
  <rect x="326" y="900" width="18" height="500" fill="#8a5a34"/>
  ${pinwheel2(335, 395, 1.25)}`;
  results.air = await save('02-air-child-breath.png', await build(1500, 1500, bg, [
    { img: maySide, h: 1310, cx: 910, bottom: 1435 },
  ]));
}

// ---------- Task 3 Pip drinks ----------
{
  // Sniff side pose lifted by the hind paws; a 13 degree clockwise turn about the
  // front-paw ground contact levels hind and front paws on the same ground line.
  const rotBuf = await sharp(pipSniffSide.buf).rotate(13, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).trim().png().toBuffer();
  const rotMeta = await sharp(rotBuf).metadata();
  const pipDrink = { buf: rotBuf, w: rotMeta.width, h: rotMeta.height };
  const dishBack = `<ellipse cx="370" cy="880" rx="320" ry="70" fill="#3fa7dd"/>
  <ellipse cx="370" cy="880" rx="205" ry="42" fill="#8fd0f2"/>`;
  const dishFront = `<path d="M50 880 Q370 955 690 880 L645 1185 Q370 1245 95 1185 Z" fill="#c8543a" stroke="#8e3420" stroke-width="10"/>
  <path d="M50 880 Q370 955 690 880" fill="none" stroke="#8e3420" stroke-width="10"/>
  <path d="M155 915 Q370 970 585 915" fill="none" stroke="#e8a08a" stroke-width="9" opacity=".7"/>`;
  const bg = `<rect width="1500" height="1500" fill="#ffffff"/>
  <rect y="1180" width="1500" height="320" fill="#eef5ef"/>
  <path d="M0 1180 Q750 1120 1500 1180 L1500 1500 L0 1500 Z" fill="#dcefd8"/>
  ${shadow(850, 1226, 920)}
  ${dishBack}`;
  const base = await build(1500, 1500, bg, [
    { img: pipDrink, h: 980, cx: 930, bottom: 1222 },
  ]);
  const front = await svgBuf(1500, 1500, dishFront);
  results.drink = await save('03-pip-drinks-water.png',
    await sharp(base).composite([{ input: front, left: 0, top: 0 }]).png().toBuffer());
}

// ---------- Task 1 opening scene ----------
{
  const bg = `
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#8fd0f7"/><stop offset="0.7" stop-color="#cdeffb"/><stop offset="1" stop-color="#eafaf0"/>
  </linearGradient></defs>
  <rect width="4000" height="1850" fill="url(#sky)"/>
  <g transform="translate(640 420)"><circle r="170" fill="#ffd93b"/><g stroke="#ffb52e" stroke-width="28" stroke-linecap="round">
  <path d="M0 -250 L0 -330 M180 -180 L240 -240 M250 0 L330 0 M180 180 L240 240 M0 250 L0 330 M-180 180 L-240 240 M-250 0 L-330 0 M-180 -180 L-240 -240"/>
  </g></g>
  <g fill="#ffffff" opacity=".95">
  <ellipse cx="1150" cy="420" rx="330" ry="105"/><ellipse cx="1380" cy="360" rx="230" ry="95"/>
  <ellipse cx="2900" cy="330" rx="280" ry="90"/><ellipse cx="3080" cy="285" rx="180" ry="75"/>
  </g>
  ${wind(2150, 800, 2.1)} ${wind(3250, 1100, 1.5, '#a8dcf5')}
  ${leaves([[1750, 1050, -30, '#7cc46a'], [2550, 1250, 35, '#f2b84b'], [3100, 850, -45, '#a5d66d'], [1350, 1350, 20, '#7cc46a'], [2250, 1500, -15, '#a5d66d']])}
  <path d="M0 1750 Q1000 1560 2100 1720 Q3100 1860 4000 1700 L4000 3000 L0 3000 Z" fill="#8fd06a"/>
  <path d="M0 2050 Q1200 1900 2500 2030 Q3400 2120 4000 2000 L4000 3000 L0 3000 Z" fill="#74bd52"/>
  ${shadow(1080, 2680, 780)} ${shadow(2380, 2650, 900)}
  <rect x="1750" y="2480" width="1500" height="300" rx="40" fill="#e8544f" opacity=".92"/>
  <rect x="1750" y="2480" width="1500" height="300" rx="40" fill="none"/>
  <g stroke="#ffffff" stroke-width="26" opacity=".75">
  <path d="M2000 2480 L2050 2780 M2250 2480 L2300 2780 M2500 2480 L2550 2780 M2750 2480 L2800 2780 M3000 2480 L3050 2780"/>
  <path d="M1750 2560 L3250 2560 M1750 2660 L3250 2660"/>
  </g>
  ${foodBowl(2060, 2620, 540)}
  ${bottle(3130, 2620, 620)}
  ${glassWater(3390, 2620, 330, 470)}
  ${pinwheel2(3620, 1720, 1.7)}`;
  results.opening = await save('01-opening-child-pip-food-water-air.png', await build(4000, 3000, bg, [
    { img: lilyReach, h: 1850, cx: 1120, bottom: 2680 },
    { img: pip3q, h: 1010, cx: 2430, bottom: 2660 },
    { img: apple, h: 330, cx: 2480, bottom: 2600 },
    { img: bread, h: 360, cx: 2900, bottom: 2640 },
  ]));
}

// ---------- Task 6 survey ----------
const classroom = `<rect width="1500" height="1500" fill="#fdf3e0"/>
<rect y="1150" width="1500" height="350" fill="#e8d3ac"/>
<rect x="90" y="130" width="620" height="420" rx="24" fill="#33526b"/>
<rect x="90" y="130" width="620" height="420" rx="24" fill="none" stroke="#8a6d42" stroke-width="18"/>
<rect x="1050" y="120" width="360" height="300" rx="18" fill="#bfe9f7" stroke="#ffffff" stroke-width="16"/>
<path d="M1230 120 L1230 420 M1050 270 L1410 270" stroke="#ffffff" stroke-width="14"/>`;

{
  const bg = `${classroom}
  ${shadow(450, 1420, 640)}
  <g transform="translate(700 130) scale(0.85)">
  <path d="M60 300 Q60 40 320 40 L560 40 Q820 40 820 300 L820 430 Q820 560 690 560 L330 560 Q210 560 180 660 L150 740 Q140 770 165 760 L235 660 Q60 650 60 430 Z" fill="#ffffff" stroke="#33404f" stroke-width="12"/>
  ${tick(440, 300, 3.2)}
  </g>`;
  results.surveyChild = await save('06a-survey-child-answers.png', await build(1500, 1500, bg, [
    { img: benPoint, h: 1260, cx: 460, bottom: 1420 },
  ]));
}
{
  const bg = `${classroom}
  <g>
  <rect x="740" y="280" width="660" height="800" rx="26" fill="#ffffff" stroke="#8a6d42" stroke-width="16"/>
  ${tickTable(785, 325, 570, 710, [[1, 1], [2, 2], [1, 3]])}
  <path d="M840 1080 L795 1320 M1300 1080 L1345 1320" stroke="#8a6d42" stroke-width="22"/>
  </g>
  <path d="M1128 622 L1168 658 L1242 572" fill="none" stroke="#2e9e4f" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M1135 -40 L1105 360" stroke="#c9b48c" stroke-width="195" stroke-linecap="round" fill="none"/>
  <path d="M1135 -40 L1105 360" stroke="#f2e7d0" stroke-width="172" stroke-linecap="round" fill="none"/>
  <path d="M1112 300 L1105 360" stroke="#e6d3ae" stroke-width="182" stroke-linecap="round" fill="none"/>
  <g transform="translate(1242 572) rotate(-28)">
  <rect x="-27" y="-235" width="54" height="180" rx="12" fill="#2e9e4f" stroke="#1d6b34" stroke-width="6"/>
  <rect x="-27" y="-235" width="54" height="44" rx="12" fill="#ffffff"/>
  <path d="M-27 -55 L27 -55 L0 0 Z" fill="#33404f"/>
  </g>
  <g transform="translate(1118 415) rotate(-24)">
  <rect x="-125" y="-100" width="250" height="195" rx="78" fill="#eab086" stroke="#b97f56" stroke-width="9"/>
  <path d="M-82 -22 q40 60 78 8 M-10 -34 q40 62 78 10 M64 -22 q36 52 66 4" fill="none" stroke="#b97f56" stroke-width="8"/>
  <ellipse cx="-112" cy="54" rx="45" ry="76" fill="#eab086" stroke="#b97f56" stroke-width="9" transform="rotate(24 -112 54)"/>
  </g>`;
  results.surveyTeacher = await save('06b-survey-teacher-writes.png', await build(1500, 1500, bg, []));
}

{
  const bg = `<rect width="1500" height="1500" fill="#ffffff"/>
  <rect x="180" y="300" width="1140" height="900" rx="30" fill="#ffffff"/>
  ${tickTable(250, 370, 1000, 760, [[1, 1], [2, 1], [3, 2], [1, 3], [2, 3]])}
  ${pencil(1080, 980, 0, -32)}`;
  results.surveyTable = await save('06c-survey-tick-table.png', await build(1500, 1500, bg, []));
}

// ---------- Task 7 hand ticks a box ----------
{
  const bg = `<rect width="1500" height="1500" fill="#f3e2c2"/>
  <rect y="1150" width="1500" height="350" fill="#d9b77c"/>
  <g transform="translate(690 750) rotate(-3)">
  <rect x="-560" y="-450" width="1120" height="900" rx="26" fill="#ffffff" stroke="#c3cedb" stroke-width="10"/>
  ${tickTable(-470, -360, 940, 700, [[1, 1], [2, 2], [3, 3]])}
  </g>
  ${pencilAtTip(1010, 1020, 32, 1.05)}
  ${handWithPencil(1115, 865, 32)}`;
  results.handTick = await save('07-hand-ticks-box.png', await build(1500, 1500, bg, []));
}

// ---------- Task 8 drawing box: plant with roots ----------
{
  const bg = `<rect width="1500" height="1500" fill="#ffffff"/>
  <rect x="330" y="980" width="840" height="420" rx="30" fill="#6b4426"/>
  <rect x="330" y="980" width="840" height="70" fill="#8a5a34"/>
  <g fill="none" stroke="#f4e4c4" stroke-linecap="round">
  <path d="M750 1045 C 745 1160 740 1260 750 1370" stroke-width="32"/>
  <path d="M750 1100 C 665 1160 595 1195 520 1215" stroke-width="22"/>
  <path d="M750 1100 C 835 1160 905 1195 980 1215" stroke-width="22"/>
  <path d="M750 1190 C 665 1250 595 1285 520 1300" stroke-width="18"/>
  <path d="M750 1190 C 835 1250 905 1285 980 1300" stroke-width="18"/>
  <path d="M748 1280 C 695 1320 640 1345 585 1355" stroke-width="15"/>
  <path d="M750 1300 C 805 1340 865 1360 920 1365" stroke-width="15"/>
  <path d="M520 1215 l-60 30 M980 1215 l60 28 M520 1300 l-55 32 M980 1300 l55 30 M585 1355 l-50 30" stroke-width="11"/>
  </g>
  <ellipse cx="750" cy="1010" rx="460" ry="42" fill="#8a5a34"/>`;
  const base = await build(1500, 1500, bg, [
    { img: flower, h: 980, cx: 750, bottom: 1055 },
  ]);
  // Soil mound over the flower asset bulb: the stem runs straight into the soil.
  const mound = await svgBuf(1500, 1500, `<ellipse cx="750" cy="965" rx="310" ry="115" fill="#8a5a34"/>
  <rect x="335" y="965" width="830" height="130" fill="#8a5a34"/>`);
  results.drawingPlant = await save('08-drawing-box-plant-roots.png',
    await sharp(base).composite([{ input: mound, left: 0, top: 0 }]).png().toBuffer());
}

// ---------- Task 10 label picture: Pip parts ----------
{
  const bg = `<rect width="1500" height="1500" fill="#ffffff"/>
  ${shadow(750, 1320, 950, 0.13)}`;
  const fit = await fitBox(pipSide, 1320);
  results.labelPip = await save('10-label-pip-parts.png', await build(1500, 1500, bg, [
    { img: fit, h: fit.h, cx: 750, bottom: Math.round(750 + fit.h / 2 + 60) },
  ]));
}

await mkdir(HANDOFF, { recursive: true });
console.log('done', Object.keys(results).length);
