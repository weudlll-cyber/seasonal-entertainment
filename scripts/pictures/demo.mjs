// ============================================================
// File:        demo.mjs
// Path:        scripts/pictures/demo.mjs
// Project:     Seasonal Entertainment
// Description: The throwaway demo site for the pictures of the filled state (docs/HOW-TO-CHECK.md,
//              "Pictures of the filled state"): deletes data/pictures-demo/, builds fake bot data
//              there, then runs the call server (port 7885) and the dev site (API 3801, pages
//              5381) on it until stopped. Ports and data are apart from an owner's dev site; .env
//              is read by the site for everything not set here, never changed.
// ============================================================

import { spawn, spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';
import { DEMO, ORIGIN, demoEnv } from './settings.mjs';

rmSync(DEMO, { recursive: true, force: true });
const env = demoEnv();
const run = (command) => spawn(command, { stdio: 'inherit', shell: true, env });

const built = spawnSync('npm run dev:bot-fixtures', { stdio: 'inherit', shell: true, env });
if (built.status !== 0) process.exit(built.status ?? 1);

const children = [run('npm run dev:calls'), run('npm run dev')];
// If either side ends, this script ends too; stop it with its whole process tree (the sheet).
for (const child of children) child.on('exit', (code) => process.exit(code ?? 0));
console.log(`[pictures] demo data in ${path.resolve(DEMO)}, site on ${ORIGIN}`);
