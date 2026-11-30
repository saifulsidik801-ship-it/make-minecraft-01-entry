import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR || 'out';

mkdirSync(outDir, { recursive: true });
if (existsSync('game')) cpSync('game', join(outDir, 'game'), { recursive: true, force: true });
if (existsSync('screenshots')) cpSync('screenshots', join(outDir, 'screenshots'), { recursive: true, force: true });

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const buf = buildDossier(outDir, caps);
writeFileSync(join(outDir, 'dossier.json'), buf);
console.log('wrote', join(outDir, 'dossier.json'), buf.byteLength, 'bytes');
