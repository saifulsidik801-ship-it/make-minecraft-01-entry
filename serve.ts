// Static server for the game folder (Node 22, standard library only).
//
//   node serve.ts                  # http://localhost:8080
//   node serve.ts --port 3000
//
// The document root is game/, and a path that escapes it is refused. No build step exists, so the
// served modules and the handed-in modules are byte for byte the same.

import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const docroot = resolve(fileURLToPath(new URL('./game', import.meta.url)));

const argv = process.argv.slice(2);
const flag = argv.indexOf('--port');
const candidate = flag === -1 ? 8080 : Number(argv[flag + 1]);
const port = Number.isInteger(candidate) && candidate > 0 && candidate < 65536 ? candidate : 8080;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
};

const server = createServer((request, response) => {
  const target = new URL(request.url ?? '/', 'http://localhost');
  let route: string;
  try {
    route = decodeURIComponent(target.pathname);
  } catch {
    response.writeHead(400, { 'content-type': 'text/plain' }).end('bad request');
    return;
  }

  if (route === '' || route.endsWith('/')) route += 'index.html';

  const file = resolve(join(docroot, normalize(route)));
  if (file !== docroot && !file.startsWith(docroot + sep)) {
    response.writeHead(403, { 'content-type': 'text/plain' }).end('forbidden');
    return;
  }

  let bytes: number;
  try {
    const info = statSync(file);
    if (!info.isFile()) throw new Error('directory');
    bytes = info.size;
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
    return;
  }

  response.writeHead(200, {
    'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'content-length': bytes,
    'cache-control': 'no-store',
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(file).pipe(response);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Sakura Hollow is open at http://localhost:${port}`);
});
