// Ember Clash — make.fun hand-in program (Node 22, standard library only).
//
// Copies this repository's game/ and screenshots/ into the output directory
// and writes /output/dossier.json with buildDossier from the vendored
// make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program is deterministic: same input files, same output bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(src, dest) {
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}

mkdirSync(outDir, { recursive: true });
copyTree(join(repoRoot, 'game'), join(outDir, 'game'));
if (existsSync(join(repoRoot, 'screenshots'))) {
  copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
}

// Sanity checks with plain words before the dossier is built, so a local
// run explains what is missing instead of failing silently.
const problems = [];
if (!existsSync(join(outDir, 'game', 'index.html'))) problems.push('game/index.html is missing');
const shots = existsSync(join(outDir, 'screenshots'))
  ? readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.'))
  : [];
if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (needs 3 or 4)`);
for (const name of shots) {
  const bytes = statSync(join(outDir, 'screenshots', name)).size;
  if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
}
if (problems.length > 0) {
  fail('entry is not ready:\n  - ' + problems.join('\n  - '));
} else {
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    }));
    console.log(`main.ts: wrote ${join(outDir, 'dossier.json')} (${shots.length} screenshots)`);
  } catch (err) {
    fail(`no dossier.json written: ${err.message}`);
  }
}
