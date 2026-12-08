// main.ts — Derby Senja entrypoint for best-soccer-game-20261207-1600.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor library. Node 22, standard library only. Deterministic:
// two runs write byte-identical output.

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTreeSorted(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  chmodSync(targetDir, 0o755);
  const entries = readdirSync(sourceDir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    const source = join(sourceDir, entry.name);
    const target = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copyTreeSorted(source, target);
    } else if (entry.isFile()) {
      cpSync(source, target);
      chmodSync(target, 0o644);
    }
    // Anything else (symlinks, sockets) is left out: game/ is plain files only.
  }
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    throw new Error('main.ts: game/ is missing from the repository');
  }
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    throw new Error('main.ts: screenshots/ is missing from the repository');
  }

  // Never wipe the repository itself: refuse an output directory that IS
  // the repo root (a typo in MAKEFUN_OUTPUT_DIR must fail loudly instead
  // of deleting the entry). A subdirectory such as ./out1 is fine.
  if (OUTPUT_DIR === REPO_ROOT) {
    throw new Error(`main.ts: refusing to use ${OUTPUT_DIR} as output: it is the repository itself`);
  }

  // Start from a clean output directory so a second run cannot inherit
  // stale files from a first one. The output directory itself is a
  // grader-owned mount: never remove, recreate, or chmod it — only clear
  // its contents.
  mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const child of readdirSync(OUTPUT_DIR)) {
    rmSync(join(OUTPUT_DIR, child), { recursive: true, force: true });
  }

  copyTreeSorted(gameDir, join(OUTPUT_DIR, 'game'));
  copyTreeSorted(shotsDir, join(OUTPUT_DIR, 'screenshots'));

  const dossier = buildDossier(REPO_ROOT, DOSSIER_CAPS);
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
  verifyOutput(dossierPath, dossier);
}

// Read the dossier back and confirm the bytes on disk are exactly the
// bytes buildDossier produced; a mismatch means the copy step corrupted it.
function verifyOutput(dossierPath: string, expected: Uint8Array): void {
  const onDisk = readFileSync(dossierPath);
  if (onDisk.length !== expected.length || !onDisk.equals(Buffer.from(expected))) {
    throw new Error('main.ts: dossier.json on disk does not match buildDossier output');
  }
  const gameCount = countFiles(join(OUTPUT_DIR, 'game'));
  const shotCount = readdirSync(join(OUTPUT_DIR, 'screenshots')).length;
  console.log(
    `Derby Senja: wrote ${gameCount} game files, ${shotCount} screenshots, dossier.json (${onDisk.length} bytes) to ${OUTPUT_DIR}`,
  );
}

function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

main();
