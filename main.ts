// Nine Rivers: A Sword Journey — build entry.
//
// Copies the static game and its screenshots into the output directory and
// writes the make.fun dossier describing them. Run with Node 22+:
//   node main.ts
// The output directory comes from MAKEFUN_OUTPUT_DIR, defaulting to /output.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });

// Start from a clean copy so stale files never leak into the dossier.
for (const name of ['game', 'screenshots']) {
  rmSync(join(outDir, name), { recursive: true, force: true });
  cpSync(join(here, name), join(outDir, name), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`nine-rivers-sword-journey: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outDir}`);
