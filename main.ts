// Build the submission dossier: copy game/ + screenshots/ to the output
// directory and write dossier.json describing them.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root: string = dirname(fileURLToPath(import.meta.url));
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(root, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(root, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier: Uint8Array = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('Floodlight Derby dossier written to ' + join(outputDir, 'dossier.json') + ' (' + dossier.length + ' bytes)');
