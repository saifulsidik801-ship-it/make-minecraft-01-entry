import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const gameDir = path.join(root, 'game');
const outDir = path.join(root, 'screenshots');
const chromePath = process.env.CHROME || '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const shots = [
  { name: '1-title.jpg', shot: 'title' },
  { name: '2-play.jpg', shot: 'play' },
  { name: '3-flip.jpg', shot: 'flip' },
  { name: '4-interior.jpg', shot: 'interior' },
];

// static server
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(gameDir, p);
  if (!file.startsWith(gameDir)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});
await new Promise((r) => server.listen(8799, '127.0.0.1', r));

function cdp(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/json/list`, (res) => {
      let d = '';
      res.on('data', (c) => d += c);
      res.on('end', () => {
        try { resolve(JSON.parse(d)); } catch { resolve([]); }
      });
    });
    req.on('error', () => resolve([]));
  });
}

async function renderOne(shotName, outFile) {
  const port = 9200 + Math.floor(Math.random() * 100);
  const url = `http://127.0.0.1:8799/?shot=${shotName}`;
  const proc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    `--remote-debugging-port=${port}`,
    '--window-size=1280,720',
    url,
  ], { stdio: 'ignore' });

  // wait for target
  let wsUrl = null;
  for (let i = 0; i < 150; i++) {
    await new Promise((r) => setTimeout(r, 200));
    const targets = await cdp(port);
    const t = targets.find((x) => x.type === 'page');
    if (t && t.webSocketDebuggerUrl) { wsUrl = t.webSocketDebuggerUrl; break; }
  }
  if (!wsUrl) { proc.kill(); throw new Error('no target'); }

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let msgId = 1;
  function send(method, params = {}) {
    return new Promise((resolve) => {
      const id = msgId++;
      const handler = (ev) => {
        const data = JSON.parse(ev.data);
        if (data.id === id) {
          ws.removeEventListener('message', handler);
          resolve(data.result);
        }
      };
      ws.addEventListener('message', handler);
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  await send('Page.enable');
  await send('Runtime.enable');
  // wait for __shotReady
  for (let i = 0; i < 100; i++) {
    const r = await send('Runtime.evaluate', { expression: 'window.__shotReady === true' });
    if (r && r.result && r.result.value === true) break;
    await new Promise((r2) => setTimeout(r2, 100));
  }
  // set viewport
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
  fs.writeFileSync(outFile, Buffer.from(shot.data, 'base64'));
  ws.close();
  proc.kill();
  await new Promise((r) => setTimeout(r, 300));
}

fs.mkdirSync(outDir, { recursive: true });
for (const s of shots) {
  const out = path.join(outDir, s.name);
  console.log('rendering', s.name);
  await renderOne(s.shot, out);
}
server.close();
console.log('done');