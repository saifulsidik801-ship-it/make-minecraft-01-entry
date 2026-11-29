// Render the four Sakura Hollow captures with Playwright.
//
//   NODE_PATH=/tmp/pw/node_modules node scripts/render.mjs
//
// The script serves game/ itself, opens each ?shot= scene at 1280x720, waits for the game's own
// ready flag and writes JPEGs under screenshots/, stepping quality down until each is under the
// 256 KiB dossier cap. Requires playwright-core and a cached Chromium.

import { createReadStream, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Playwright lives outside the repo; keep the project install-free.
const require = createRequire(process.env.PLAYWRIGHT_ROOT ?? '/tmp/pw/');
const { chromium } = require('playwright-core');

const repo = fileURLToPath(new URL('..', import.meta.url));
const root = resolve(join(repo, 'game'));
const outDir = resolve(join(repo, 'screenshots'));
mkdirSync(outDir, { recursive: true });

const PORT = 8119;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const server = createServer((req, res) => {
  let route = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (route.endsWith('/')) route += 'index.html';
  const file = resolve(join(root, normalize(route)));
  if (!file.startsWith(root + sep)) {
    res.writeHead(403).end();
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

await new Promise((done) => server.listen(PORT, '127.0.0.1', done));

const browser = await chromium.launch({
  args: [
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
  ],
});

const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('console', (msg) => {
  if (msg.type() === 'error') console.log('[page]', msg.text());
});
page.on('pageerror', (error) => console.log('[pageerror]', error.message));

const shots = ['title', 'play', 'flip', 'hunt'];
const files = { title: '1-title.jpg', play: '2-play.jpg', flip: '3-flip.jpg', hunt: '4-hunt.jpg' };

for (const shot of shots) {
  const url = `http://127.0.0.1:${PORT}/?shot=${shot}&seed=20261128`;
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 180000 });
  await page.waitForTimeout(1400);

  const path = join(outDir, files[shot]);
  let quality = 90;
  for (;;) {
    await page.screenshot({ path, type: 'jpeg', quality, timeout: 120000 });
    const bytes = statSync(path).size;
    if (bytes <= 262144 || quality <= 55) {
      console.log(shot, `${bytes} bytes`, `q${quality}`);
      break;
    }
    quality -= 5;
  }
}

await browser.close();
await new Promise((done) => server.close(done));
