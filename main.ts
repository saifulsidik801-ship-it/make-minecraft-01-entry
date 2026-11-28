// Sakura Hollow hand-in program (Node 22, standard library only).
//
// The game itself is a folder of static files: game/index.html, the ES modules under game/src and
// the vendored three.js build. There is no bundler and no install step, so what is handed in is
// exactly what a browser loads.
//
// This program collects the entry:
//
//   * game/          — the playable build
//   * screenshots/   — the four 1280x720 captures
//   * dossier.json   — the kit's buildDossier, with the source text embedded
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Without MAKEFUN_OUTPUT_DIR the target is /output, which is where the grader looks. Only the
// three things this program owns are removed before copying, so repeated runs are safe.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const OWNED = ['game', 'screenshots', 'dossier.json'];

mkdirSync(output, { recursive: true });
for (const entry of OWNED) {
  rmSync(join(output, entry), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(output, 'game'), { recursive: true });

const shotsFrom = join(here, 'screenshots');
const shotsTo = join(output, 'screenshots');
if (existsSync(shotsFrom)) {
  cpSync(shotsFrom, shotsTo, { recursive: true });
} else {
  mkdirSync(shotsTo, { recursive: true });
}

// Caps mirror the scorer's gate: the embedded source text may not exceed 160 KiB, screenshots are
// limited to four at 256 KiB, game/ to 993 files and 48 MiB, and every relative path must stay
// under 1000 bytes.
writeFileSync(
  join(output, 'dossier.json'),
  buildDossier(output, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log('Sakura Hollow packed into', output);
