// Phase acceptance probe (run 13193): time the in-process --fast build of the Riven base.
// It writes nothing. It builds with textureSize 0, the same call as tests/riven-proportions.test.ts.
import { pathToFileURL } from 'node:url';

const ROOT = '/home/daniebo/Desktop/advantage-forge';
const asset = await import(pathToFileURL(`${ROOT}/src/asset.ts`).href);
const base = await import(pathToFileURL(`${ROOT}/packs/riven-lands/assets/avatar-base.ts`).href);
const def = base.default;
const times: number[] = [];
for (let i = 0; i < 3; i++) {
  const t0 = performance.now();
  const { root } = await asset.buildAsset(def, { textureSize: 0 });
  times.push(Math.round(performance.now() - t0));
  void root;
}
const sorted = [...times].sort((a, b) => a - b);
console.log(`fast_build_ms=${times.join(',')} median_ms=${sorted[1]} limit_ms=10000`);
