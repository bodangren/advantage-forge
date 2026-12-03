// Builds docs/map-review.html: static map shots with accept/reject marks, plus one card for each
// seeded map (5 types x seeds 1, 2, 3) with a "Reject seed" control.
// Usage: node scripts/map-review-page.mjs [--maps <dir>]
//        node scripts/map-review-page.mjs --reject <slug>-<seed>
// --maps <dir> holds cards.json, the list of seeded cards [{slug, seed}] (default: the five
// slugs with seeds 1, 2, 3). --reject validates the slug (one of the five) and the seed (uint32),
// writes scenes/maps-seeded/rejected.json under the repository root (the parent of scripts/),
// replaces the slug's earlier rejection, and skips the page build. Exit 2 on bad input.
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
  ? fs.readFileSync(logFile, 'utf8').trim().split('\n').map((l) => l.split('\t'))
  : [];
const last = {};
for (const r of log) if (r[2] === 'map-p2') last[r[1]] = { rating: r[10], status: r[11], note: r[12] || '' };
const names = fs.existsSync(dir)
  ? fs.readdirSync(dir).filter((f) => f.endsWith('-3q.png') && !f.startsWith('seeded-')).map((f) => f.slice(0, -7)).sort()
  : [];
const oldMaps = names.map((n) => {
  const m = last[n] || {};
  const md = fs.existsSync(`${dir}/${n}.md`) ? fs.readFileSync(`${dir}/${n}.md`, 'utf8') : '';
  const pieces = (md.match(/\((\d+) pieces\)/) || [])[1] || '';
  return { id: n, rating: m.rating || '', status: m.status || '', note: m.note, pieces,
    reviewed: /not re-viewed|without/.test(m.note || '') };
});
const cardsFile = mapsDir && path.join(mapsDir, 'cards.json');
const cards = cardsFile && fs.existsSync(cardsFile)
  ? JSON.parse(fs.readFileSync(cardsFile, 'utf8'))
  : SLUGS.flatMap((slug) => SEEDS.map((seed) => ({ slug, seed })));
const rejected = readRejected();
const seededMaps = cards
  .filter((c) => !(Object.hasOwn(rejected, c.slug) && rejected[c.slug] === c.seed))
  .map((c) => ({ id: `seeded-${c.slug}-${c.seed}`, slug: c.slug, seed: c.seed, rating: '', status: '', note: '',
    pieces: '', reviewed: false }));
const maps = [...oldMaps, ...seededMaps];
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
const MAPS=${JSON.stringify(maps)};
const KEY='map-review-v1';let S={};try{S=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const grid=document.getElementById('grid'),zoom=document.getElementById('zoom');
function render(){const f=document.getElementById('filter').value;grid.innerHTML='';let n=0,a=0,r=0;
for(const m of MAPS){const s=S[m.id]||{};if(s.d==='accept')a++;if(s.d==='reject')r++;
if(f==='undecided'&&s.d)continue;if((f==='accept'||f==='reject')&&s.d!==f)continue;if(f==='reserve'&&m.status!=='reserve')continue;if(f==='unviewed'&&!m.reviewed)continue;n++;
const c=document.createElement('div');c.className='card '+(s.d||'');
const seeded=m.seed!==undefined;
c.innerHTML='<h2>'+m.id+'</h2><div class="meta">'+(seeded?'Seed '+m.seed+' · '+m.slug:'Agent rating '+(m.rating||'?')+' · '+(m.status||'no log')+(m.pieces?' · '+m.pieces+' pieces':'')+(m.reviewed?' · <span class="tag">not viewed</span>':''))+'</div>'+
'<div class="imgs"><img loading="lazy" src="map-mockups/'+m.id+'-3q.png" alt="'+m.id+' 3/4 view"><div class="stack"><img loading="lazy" src="map-mockups/'+m.id+'-top.png" alt="top view"><img loading="lazy" src="map-mockups/'+m.id+'.jpg" alt="mockup"></div></div>'+
'<div class="row"><button class="a'+(s.d==='accept'?' on':'')+'">Accept</button><button class="r'+(s.d==='reject'?' on':'')+'">'+(seeded?'Reject seed':'Reject')+'</button><input class="note" placeholder="Note" value="'+(s.n||'').replace(/"/g,'&quot;')+'"></div>';
const set=(d)=>{S[m.id]=Object.assign(S[m.id]||{},{d:S[m.id]&&S[m.id].d===d?'':d});save();render()};
c.querySelector('.a').onclick=()=>set('accept');
c.querySelector('.r').onclick=seeded?()=>{if(S[m.id]&&S[m.id].d==='reject')return;S[m.id]=Object.assign(S[m.id]||{},{d:'reject'});save();download('reject-'+m.slug+'-'+m.seed+'.json',{slug:m.slug,seed:m.seed});render()}:()=>set('reject');
c.querySelector('.note').onchange=(e)=>{S[m.id]=Object.assign(S[m.id]||{},{n:e.target.value});save()};
c.querySelectorAll('img').forEach(i=>i.onclick=()=>{zoom.firstChild.src=i.src;zoom.style.display='flex'});grid.appendChild(c)}
document.getElementById('count').textContent=n+' shown · '+a+' accepted · '+r+' rejected · '+(MAPS.length-a-r)+' undecided'}
zoom.onclick=()=>zoom.style.display='none';document.getElementById('filter').onchange=render;
const rows=()=>MAPS.map(m=>{const s=S[m.id]||{};return{map:m.id,decision:s.d||'',note:s.n||'',agentRating:m.rating}});
function download(name,data){const b=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const u=document.createElement('a');u.href=URL.createObjectURL(b);u.download=name;u.click()}
document.getElementById('export').onclick=()=>download('map-review.json',rows());
document.getElementById('copy').onclick=()=>navigator.clipboard.writeText(rows().map(r=>[r.map,r.decision,r.note].join('\\t')).join('\\n'));
render();
</script></body></html>`;
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs', 'map-review.html'), html);
console.log(maps.length, 'maps -> docs/map-review.html');
