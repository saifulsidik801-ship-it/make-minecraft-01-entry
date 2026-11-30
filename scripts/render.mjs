import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS = ['title', 'play', 'flip', 'hunt'];
const FILES = ['1-title.jpg', '2-play.jpg', '3-flip.jpg', '4-hunt.jpg'];

(async () => {
  const browser = await chromium.launch({
    args: ['--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();

  const outDir = path.resolve(process.cwd(), 'screenshots');
  fs.mkdirSync(outDir, { recursive: true });

  for (let i = 0; i < SHOTS.length; i++) {
    const shot = SHOTS[i];
    const file = FILES[i];
    await page.goto(`http://localhost:8080/?shot=${shot}&seed=7`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 180000 });
    const outPath = path.join(outDir, file);
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 85 });
    const bytes = fs.statSync(outPath).size;
    console.log(`${file}: ${bytes} bytes`);
    if (bytes > 256 * 1024) {
      throw new Error(`${file} exceeds 256 KiB (${bytes} bytes)`);
    }
  }

  await browser.close();
})();