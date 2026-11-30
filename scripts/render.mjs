import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pw = require('/home/hatch/workspace/bcg-tools/node_modules/playwright-core');

const ROOT = resolve('game');
const SHOT_DIR = resolve('screenshots');
const PORT = 8765;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://localhost:${PORT}`);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const file = join(ROOT, pathname);
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
});

await new Promise((resolveListen) => server.listen(PORT, resolveListen));

mkdirSync(SHOT_DIR, { recursive: true });

const browser = await pw.chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage'],
});

const shots = [
  { name: 'title', file: '1-title.jpg' },
  { name: 'play', file: '2-play.jpg' },
  { name: 'flip', file: '3-flip.jpg' },
  { name: 'hunt', file: '4-hunt.jpg' },
];

for (const s of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`http://localhost:${PORT}/?shot=${s.name}&seed=42`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__shotReady === true, { timeout: 30000 });
  // small settle
  await page.waitForTimeout(500);
  const out = join(SHOT_DIR, s.file);
  await page.screenshot({ path: out, type: 'jpeg', quality: 80 });
  const size = statSync(out).size;
  console.log(`${out} ${size} bytes`);
  await page.close();
}

await browser.close();
server.close();
console.log('done');
