// serve.ts — tiny dev server for Sakura Hollow.
// Serves game/ on http://127.0.0.1:8080 so the game can be played locally
// without any build step. Run with: node serve.ts
// (Node 22+ runs TypeScript directly; there are no dependencies.)

import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(join(here, 'game'));
const PORT = Number(process.env.PORT ?? 8080);

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const server = createServer((req, res) => {
  let route = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  if (route.endsWith('/')) route += 'index.html';
  const file = resolve(join(root, normalize(route)));
  if (!file.startsWith(root + sep)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  try {
    const info = statSync(file);
    res.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'content-length': info.size,
    });
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404).end('missing');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Sakura Hollow dev server: http://127.0.0.1:${PORT}/`);
  console.log(`Shots: http://127.0.0.1:${PORT}/?shot=title (title/play/flip/hunt)`);
});
