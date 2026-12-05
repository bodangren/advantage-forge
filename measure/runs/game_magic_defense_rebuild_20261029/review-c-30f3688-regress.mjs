// Repeat independent regression checks on the current tree without writing the old audit files.
import {readFileSync} from 'node:fs';
const prior=readFileSync(new URL('./review-c-38976fd-regress.mjs',import.meta.url),'utf8');
const extra=prior.slice(prior.indexOf('const extra = `')+'const extra = `'.length,prior.indexOf('`;\nconst source='));
const source=readFileSync(new URL('./review-c-3406b48-regress.mjs',import.meta.url),'utf8')
  .replaceAll('review-c-3406b48','review-c-30f3688')
  .replace("from 'vite'",`from '${import.meta.resolve('vite')}'`)
  .replace("from 'playwright'",`from '${import.meta.resolve('playwright')}'`)
  .replace("try {\n  await server.listen();",extra+"\ntry {\n  await server.listen();")
  .replace("await keys(fallback,r);","await newContract(fallback,r);\n    await keys(fallback,r);");
await import(`data:text/javascript,${encodeURIComponent(source)}`);
