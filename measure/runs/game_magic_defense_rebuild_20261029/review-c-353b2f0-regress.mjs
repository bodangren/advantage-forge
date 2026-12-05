// Re-run the previous independent route and keyboard probe on the current HEAD.
// Resolve bare module imports before importing its unchanged logic.
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./review-c-3406b48-regress.mjs',import.meta.url),'utf8')
  .replaceAll('review-c-3406b48','review-c-353b2f0')
  .replace("from 'vite'",`from '${import.meta.resolve('vite')}'`)
  .replace("from 'playwright'",`from '${import.meta.resolve('playwright')}'`);
await import(`data:text/javascript,${encodeURIComponent(source)}`);
