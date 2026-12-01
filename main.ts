import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryFolder(name) {
  const source = join(entryRoot, name);
  if (existsSync(source)) {
    cpSync(source, join(outputRoot, name), { recursive: true });
  }
}

try {
  mkdirSync(outputRoot, { recursive: true });
  copyEntryFolder('game');
  copyEntryFolder('screenshots');
  const dossier = buildDossier(outputRoot, dossierCaps);
  writeFileSync(join(outputRoot, 'dossier.json'), dossier);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
