// Tumble Isles — the hand-in program (Node 22, standard library only).
//
// game/ is the whole game as plain static files (index.html, its ES modules and the vendored
// three.js build), so it plays from any static server with no build step. This program copies
// game/ and screenshots/ from this repository to the output directory and writes dossier.json,
// the source-and-screenshots summary the judge reads, using the kit's vendored library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// It only ever removes its own outputs (game/, screenshots/, dossier.json) from the output
// directory, so running it twice leaves the same bytes behind.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const OWN_OUTPUTS = ['game', 'screenshots', 'dossier.json'];
mkdirSync(out, { recursive: true });
for (const name of OWN_OUTPUTS) {
  rmSync(join(out, name), { recursive: true, force: true });
}

cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
}

writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
