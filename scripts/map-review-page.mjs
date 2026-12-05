// Builds docs/map-review.html: static map shots with accept/reject marks, plus one card for each
// seeded map (5 types x seeds 1, 2, 3) with a "Reject seed" control.
// Usage: node scripts/map-review-page.mjs [--maps <dir>]
//        node scripts/map-review-page.mjs --reject <slug>-<seed>
// --maps <dir> holds cards.json (the seeded cards [{slug, seed, title?}]) and the shots
// seeded-<slug>-<seed>-{3q,top,side}.png; the builder copies the shots into docs/map-mockups
// (default: the five slugs with seeds 1, 2, 3, shots already in docs/map-mockups). --reject
// validates the slug (one of the five) and the seed (uint32), writes
// scenes/maps-seeded/rejected.json under the repository root (the parent of scripts/), replaces the
// slug's earlier rejection, and skips the page build. Exit 2 on bad input.
// The rejected.json rule (key one of the five slugs, value an integer in 0 to 2^32 - 1) is
// repeated in scripts/lib/map-seed.mjs (validateRejected) for the check script: this file stays
// self-contained because the tests copy it alone.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SLUGS = ['labyrinth', 'village', 'grove', 'cave', 'tavern'];
const SEEDS = [1, 2, 3];
const UINT32_LIMIT = 4294967296;
const REJECTED_FILE = path.join(ROOT, 'scenes', 'maps-seeded', 'rejected.json');

function fail(message) {
  console.error(
    [
      'usage: node scripts/map-review-page.mjs [--maps <dir>]',
      `       node scripts/map-review-page.mjs --reject <slug>-<seed>   (slug: ${SLUGS.join(', ')}; seed: 0 to ${UINT32_LIMIT - 1})`,
      message,
    ].join('\n'),
  );
  process.exit(2);
}

const SAFE_TITLE = /^[A-Za-z0-9 .,'()_-]{0,80}$/;
const isSeed = (v) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < UINT32_LIMIT;

/** The rejection table: an object of slug to seed. A missing file is an empty table. */
function readRejected() {
  if (!fs.existsSync(REJECTED_FILE)) return {};
  let table;
  try {
    table = JSON.parse(fs.readFileSync(REJECTED_FILE, 'utf8'));
  } catch (error) {
    fail(`scenes/maps-seeded/rejected.json is not valid JSON: ${error.message}`);
  }
  if (typeof table !== 'object' || table === null || Array.isArray(table)) {
    fail('scenes/maps-seeded/rejected.json must hold a JSON object of slug to seed');
  }
  for (const [slug, seed] of Object.entries(table)) {
    if (!SLUGS.includes(slug))
      fail(`scenes/maps-seeded/rejected.json entry ${JSON.stringify(slug)}: unknown slug`);
    if (!isSeed(seed)) {
      fail(
        `scenes/maps-seeded/rejected.json entry ${JSON.stringify(slug)}: the seed ${JSON.stringify(seed)} is not an integer in 0 to ${UINT32_LIMIT - 1}`,
      );
    }
  }
  return table;
}

function reject(args) {
  if (args.length !== 2) fail('--reject takes exactly one value, <slug>-<seed>');
  const match = /^([a-z]+)-(.*)$/.exec(args[1]);
  if (!match || !SLUGS.includes(match[1])) fail(`unknown slug in ${JSON.stringify(args[1])}`);
  if (!/^(0|[1-9][0-9]*)$/.test(match[2]) || Number(match[2]) >= UINT32_LIMIT) {
    fail(`invalid seed ${JSON.stringify(match[2])}`);
  }
  const table = readRejected();
  table[match[1]] = Number(match[2]);
  fs.mkdirSync(path.dirname(REJECTED_FILE), { recursive: true });
  fs.writeFileSync(REJECTED_FILE, `${JSON.stringify(table, null, 2)}\n`);
  console.log(`rejected ${match[1]}-${match[2]}`);
  process.exit(0);
}

const args = process.argv.slice(2);
if (args[0] === '--reject') reject(args);
let mapsDir = null;
if (args.length > 0) {
  if (args.length !== 2 || args[0] !== '--maps') fail(`unexpected arguments: ${args.join(' ')}`);
  mapsDir = path.resolve(args[1]);
}

const dir = path.join(ROOT, 'docs', 'map-mockups');
const logFile = path.join(ROOT, 'bench', 'sonnet', 'log.tsv');
const log = fs.existsSync(logFile)
  ? fs
      .readFileSync(logFile, 'utf8')
      .trim()
      .split('\n')
      .map((l) => l.split('\t'))
  : [];
const last = {};
for (const r of log) if (r[2] === 'map-p2') last[r[1]] = { rating: r[10], status: r[11], note: r[12] || '' };
const names = fs.existsSync(dir)
  ? fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('-3q.png') && !f.startsWith('seeded-'))
      .map((f) => f.slice(0, -7))
      .sort()
  : [];
const oldMaps = names.map((n) => {
  const m = last[n] || {};
  const md = fs.existsSync(`${dir}/${n}.md`) ? fs.readFileSync(`${dir}/${n}.md`, 'utf8') : '';
  const pieces = (md.match(/\((\d+) pieces\)/) || [])[1] || '';
  return {
    id: n,
    rating: m.rating || '',
    status: m.status || '',
    note: m.note,
    pieces,
    reviewed: /not re-viewed|without/.test(m.note || ''),
  };
});
function readCards() {
  if (!mapsDir) return SLUGS.flatMap((slug) => SEEDS.map((seed) => ({ slug, seed })));
  const file = path.join(mapsDir, 'cards.json');
  if (!fs.existsSync(file)) fail(`${file} is missing`);
  let cards;
  try {
    cards = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(`${file} is not valid JSON: ${error.message}`);
  }
  if (!Array.isArray(cards)) fail(`${file} must hold a JSON array of cards`);
  cards.forEach((card, index) => {
    const at = `${file} card ${index}`;
    if (typeof card !== 'object' || card === null || Array.isArray(card)) fail(`${at} is not an object`);
    for (const key of Object.keys(card)) {
      if (!['slug', 'seed', 'title'].includes(key)) fail(`${at}: unknown key ${JSON.stringify(key)}`);
    }
    if (!SLUGS.includes(card.slug))
      fail(`${at}: slug ${JSON.stringify(card.slug)} is not one of ${SLUGS.join(', ')}`);
    if (!isSeed(card.seed))
      fail(`${at}: seed ${JSON.stringify(card.seed)} is not an integer in 0 to ${UINT32_LIMIT - 1}`);
    if (card.title !== undefined && !(typeof card.title === 'string' && SAFE_TITLE.test(card.title))) {
      fail(
        `${at}: title ${JSON.stringify(card.title)} holds characters outside letters, digits, space, and . , ' ( ) _ -`,
      );
    }
  });
  return cards;
}

const rejected = readRejected();
const cards = readCards();
const shown = cards.filter((c) => !(Object.hasOwn(rejected, c.slug) && rejected[c.slug] === c.seed));
if (mapsDir) {
  fs.mkdirSync(dir, { recursive: true });
  for (const c of shown) {
    for (const view of ['3q', 'top', 'side']) {
      const name = `seeded-${c.slug}-${c.seed}-${view}.png`;
      const from = path.join(mapsDir, name);
      if (!fs.existsSync(from)) fail(`${from} is missing`);
      fs.copyFileSync(from, path.join(dir, name));
    }
  }
}
const seededMaps = shown.map((c) => ({
  id: `seeded-${c.slug}-${c.seed}`,
  slug: c.slug,
  seed: c.seed,
  title: c.title || '',
  rating: '',
  status: '',
  note: '',
  pieces: '',
  reviewed: false,
}));
const maps = [...oldMaps, ...seededMaps];
/** JSON for an inline script: no markup character survives. */
const safeJson = (v) =>
  JSON.stringify(v)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Map Review</title><style>
:root{--bg:#f6f5f1;--fg:#222;--card:#fff;--line:#d8d5cc;--ok:#1f7a3d;--no:#b3261e;--mut:#6b6860}
@media(prefers-color-scheme:dark){:root{--bg:#161614;--fg:#e8e6e0;--card:#222220;--line:#3a3935;--ok:#5fc582;--no:#ff8a80;--mut:#9a978e}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.4 system-ui,sans-serif}
header{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);padding:10px 16px;z-index:5;display:flex;flex-wrap:wrap;gap:10px;align-items:center}
header h1{font-size:18px;margin:0 12px 0 0}button,select{font:inherit;padding:4px 10px;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:6px;cursor:pointer}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr));gap:16px;padding:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px}.card.accept{border-color:var(--ok);border-width:2px}.card.reject{border-color:var(--no);border-width:2px}
.card h2{margin:0 0 4px;font-size:17px}.meta{color:var(--mut);font-size:13px;margin-bottom:8px}
.imgs{display:grid;grid-template-columns:2fr 1fr;gap:6px}.imgs img{width:100%;border-radius:6px;display:block;cursor:zoom-in;background:#000}
.imgs .stack{display:grid;gap:6px;align-content:start}.row{display:flex;gap:8px;margin-top:10px;align-items:center}
.row button{flex:0 0 auto}.a.on{background:var(--ok);color:#fff}.r.on{background:var(--no);color:#fff}
input.note{flex:1;min-width:0;font:inherit;padding:4px 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg)}
#zoom{position:fixed;inset:0;background:#000d;display:none;align-items:center;justify-content:center;z-index:10}#zoom img{max-width:96vw;max-height:96vh}
.tag{display:inline-block;padding:0 6px;border-radius:4px;border:1px solid var(--line);font-size:12px}
</style></head><body>
<header><h1>Map review</h1><span id="count"></span>
<select id="filter"><option value="all">All maps</option><option value="undecided">Undecided</option><option value="accept">Accepted</option><option value="reject">Rejected</option><option value="reserve">Reserve (agent)</option><option value="unviewed">Not viewed by orchestrator</option></select>
<button id="export">Export JSON</button><button id="copy">Copy TSV</button></header>
<main id="grid"></main><div id="zoom"><img alt=""></div>
<script>
const MAPS=${safeJson(maps)};
const REJECTED=${safeJson(rejected)};
const KEY='map-review-v1';let S={};try{S=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
// A reject mark of a seed that rejected.json no longer lists is stale: drop it on load.
let stale=false;
for(const m of MAPS){if(m.seed===undefined)continue;const s=S[m.id];
if(s&&s.d==='reject'&&!(Object.prototype.hasOwnProperty.call(REJECTED,m.slug)&&REJECTED[m.slug]===m.seed)){s.d='';stale=true}}
if(stale)save();
const grid=document.getElementById('grid'),zoom=document.getElementById('zoom');
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function img(src,alt){const i=document.createElement('img');i.setAttribute('loading','lazy');i.setAttribute('src',src);i.setAttribute('alt',alt);return i}
function download(name,data){const b=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const u=document.createElement('a');u.href=URL.createObjectURL(b);u.download=name;u.click()}
function render(){const f=document.getElementById('filter').value;grid.textContent='';let n=0,a=0,r=0;
for(const m of MAPS){const s=S[m.id]||{};if(s.d==='accept')a++;if(s.d==='reject')r++;
if(f==='undecided'&&s.d)continue;if((f==='accept'||f==='reject')&&s.d!==f)continue;if(f==='reserve'&&m.status!=='reserve')continue;if(f==='unviewed'&&!m.reviewed)continue;n++;
const seeded=m.seed!==undefined;const p='map-mockups/'+encodeURIComponent(m.id);
const c=el('div','card '+(s.d||''));
c.appendChild(el('h2','',m.id));
const meta=el('div','meta',seeded?'Seed '+m.seed+' · '+m.slug+(m.title?' · '+m.title:''):'Agent rating '+(m.rating||'?')+' · '+(m.status||'no log')+(m.pieces?' · '+m.pieces+' pieces':''));
if(!seeded&&m.reviewed){meta.appendChild(document.createTextNode(' · '));meta.appendChild(el('span','tag','not viewed'))}
c.appendChild(meta);
const imgs=el('div','imgs');imgs.appendChild(img(p+'-3q.png',m.id+' 3/4 view'));
const stack=el('div','stack');stack.appendChild(img(p+'-top.png','top view'));
stack.appendChild(seeded?img(p+'-side.png',m.id+' side view'):img(p+'.jpg','mockup'));imgs.appendChild(stack);c.appendChild(imgs);
const row=el('div','row');
const ab=el('button','a'+(s.d==='accept'?' on':''),'Accept');
const rb=el('button','r'+(s.d==='reject'?' on':''),seeded?'Reject seed':'Reject');
const note=el('input','note');note.setAttribute('placeholder','Note');note.value=s.n||'';
row.appendChild(ab);row.appendChild(rb);row.appendChild(note);c.appendChild(row);
const set=(d)=>{S[m.id]=Object.assign(S[m.id]||{},{d:S[m.id]&&S[m.id].d===d?'':d});save();render()};
ab.onclick=()=>set('accept');
rb.onclick=seeded?()=>{if(S[m.id]&&S[m.id].d==='reject')return;S[m.id]=Object.assign(S[m.id]||{},{d:'reject'});save();download('reject-'+m.slug+'-'+m.seed+'.json',{slug:m.slug,seed:m.seed});render()}:()=>set('reject');
note.onchange=(e)=>{S[m.id]=Object.assign(S[m.id]||{},{n:e.target.value});save()};
c.querySelectorAll('img').forEach(i=>i.onclick=()=>{zoom.firstElementChild.src=i.src;zoom.style.display='flex'});grid.appendChild(c)}
document.getElementById('count').textContent=n+' shown · '+a+' accepted · '+r+' rejected · '+(MAPS.length-a-r)+' undecided'}
zoom.onclick=()=>zoom.style.display='none';document.getElementById('filter').onchange=render;
const rows=()=>MAPS.map(m=>{const s=S[m.id]||{};return{map:m.id,decision:s.d||'',note:s.n||'',agentRating:m.rating}});
document.getElementById('export').onclick=()=>download('map-review.json',rows());
document.getElementById('copy').onclick=()=>navigator.clipboard.writeText(rows().map(r=>[r.map,r.decision,r.note].join('\\t')).join('\\n'));
render();
</script></body></html>`;
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs', 'map-review.html'), html);
console.log(maps.length, 'maps -> docs/map-review.html');
