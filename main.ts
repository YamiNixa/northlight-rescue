// Northlight Rescue — hand-in entry point.
//
// Copies the playable game and its screenshots into the output folder
// the grader provides (MAKEFUN_OUTPUT_DIR, or /output), then writes a
// dossier.json describing the bundle. All paths resolve relative to
// this file, so it runs identically from any working directory,
// including a read-only copy of the repo.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outDir, { recursive: true });
cpSync(join(here, "game"), join(outDir, "game"), { recursive: true });
cpSync(join(here, "screenshots"), join(outDir, "screenshots"), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, "dossier.json"), dossier);
console.log("Northlight Rescue hand-in written to " + outDir);
