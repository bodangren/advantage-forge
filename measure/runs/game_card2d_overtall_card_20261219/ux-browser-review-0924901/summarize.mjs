// Prints a compact table of a results file of review.mts and writes summary-<tag>.txt next to it.
// Usage: node summarize.mjs <results-file> <summary-out>
import { readFileSync, writeFileSync } from 'node:fs';

const [, , file, out] = process.argv;
const data = JSON.parse(readFileSync(file, 'utf8'));
const r2 = (n) => (typeof n === 'number' ? Math.round(n * 100) / 100 : n);
const lines = [];
lines.push(`results file: ${file}`);
lines.push(`base: ${data.base}`);
lines.push('');
lines.push('device | state | H | boxTop | height | bottom | look(y,css) | go(y,css) | chip css (w x h) | bottom margin css | hidden above (game px, css px) | gap | pass');
for (const r of data.records) {
  const sc = r.look.canvas && r.look.gameSize ? r.look.canvas.height / r.look.gameSize.height : 1;
  const hiddenGame = r.geo.boxTop < 0 ? -r.geo.boxTop : 0;
  const chip = r.look.chipCss ? `${r2(r.look.chipCss.w)}x${r2(r.look.chipCss.h)}` : '-';
  lines.push(
    [
      r.device,
      r.state,
      r.geo.H,
      r2(r.geo.boxTop),
      r2(r.geo.height),
      r2(r.geo.bottom),
      `${r2(r.look.gameY)},${r2(r.look.cssY)}`,
      `${r2(r.go.gameY)},${r2(r.go.cssY)}`,
      chip,
      r2(Math.min(r.look.distanceToCanvasBottomCss ?? NaN, r.go.distanceToCanvasBottomCss ?? NaN)),
      `${r2(hiddenGame)}, ${r2(hiddenGame * sc)}`,
      r.gap,
      r.pass,
    ].join(' | '),
  );
}
lines.push('');
lines.push('elements above the canvas top (game px), per state:');
for (const r of data.records) {
  if (r.geo.above.length === 0) continue;
  lines.push(`${r.device} ${r.state}: ${r.geo.above.length} element(s); first 4: ${JSON.stringify(r.geo.above.slice(0, 4))}`);
}
lines.push('');
lines.push('cover at the card top (elementFromPoint at the first card line):');
for (const r of data.records) lines.push(`${r.device} ${r.state}: ${r.coverAtCardTop}`);
lines.push('');
lines.push('card targets outside the canvas or covered by another element (targetHits):');
for (const r of data.records) {
  if (!r.targetHits) continue;
  const bad = r.targetHits.filter((t) => !t.inCanvas || !t.hitIsCanvas);
  lines.push(`${r.device} ${r.state}: ${r.targetHits.length} targets, ${bad.length} blocked${bad.length ? ': ' + JSON.stringify(bad) : ''}`);
}
lines.push('');
lines.push('fits-old check (a card that fits must keep the old fit() top):');
for (const r of data.records) lines.push(`${r.device} ${r.state}: fitsOld=${r.geo.fitsOld} boxTop=${r2(r.geo.boxTop)} oldTop=${r2(r.geo.oldTop)} anchor=${r.geo.anchor}`);
lines.push('');
lines.push('flows:');
for (const r of data.records) lines.push(`${r.device} ${r.state}: ${JSON.stringify(r.flow)}`);
if (data.liveRecords?.length) {
  lines.push('');
  lines.push('live flows:');
  for (const l of data.liveRecords) lines.push(JSON.stringify({ device: l.device, seed: l.seed, sentenceTurn: l.sentenceTurn, error: l.error ?? null, steps: l.steps.map((s) => ({ step: s.step, reach: s.reach, opened: s.opened, ended: s.ended })), pageErrors: l.pageErrors, consoleErrors: l.consoleErrors }));
}
const text = lines.join('\n') + '\n';
if (out) writeFileSync(out, text);
console.log(text);
