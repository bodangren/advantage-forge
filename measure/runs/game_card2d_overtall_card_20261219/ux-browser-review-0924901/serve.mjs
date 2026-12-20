// Dev server for the UX browser review (run 13196): the vite demo config with no file watcher, as startRig does.
// Usage: node serve.mjs <url-file>   (the URL is written to <url-file>; SIGTERM stops the server)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createServer } from 'vite';

const ROOT = '/home/daniebo/Desktop/advantage-forge';
const urlFile = process.argv[2];
const noWatch = { name: 'browse-no-watch', config: (c) => void ((c.server ??= {}).watch = null) };
const server = await createServer({
  configFile: join(ROOT, 'vite.demo.config.ts'),
  logLevel: 'error',
  server: { port: 5491, strictPort: false, hmr: false },
  plugins: [noWatch],
});
await server.listen();
const url = server.resolvedUrls.local[0];
try {
  if (urlFile) writeFileSync(urlFile, url);
} catch (error) {
  console.log('url file not written:', String(error));
}
console.log('DEV_URL=' + url, fileURLToPath(import.meta.url));
const stop = async () => {
  await server.close();
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
setInterval(() => {}, 1 << 30);
