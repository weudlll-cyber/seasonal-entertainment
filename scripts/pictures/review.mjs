// ============================================================
// File:        review.mjs
// Path:        scripts/pictures/review.mjs
// Project:     Seasonal Entertainment
// Description: One command for the review pictures of named screens and windows, optionally with a
//              local kit build (docs/HOW-TO-CHECK.md, "Review pictures for the kit"):
//              npm run review-pictures -- --kit <folder|tarball> --screens <names|all>
//                --windows <a,b,c> --out <folder> [--port <n>]
//              It puts the kit build into node_modules (kitBuild.mjs), starts the demo site
//              (demo.mjs) on its own ports and a throwaway fake-data folder, takes the pictures
//              (shoot.mjs, review mode: no comparison with an earlier run), stops the site and
//              deletes the demo data. Refuses to run where a .env exists (a fresh clone has none)
//              and never reads the development database.
// ============================================================

import { spawn } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stopTree } from '../stopTree.mjs';
import { useKit } from './kitBuild.mjs';
import { parseReviewArgs } from './reviewArgs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function fail(message) {
  console.error(`[review-pictures] ${message}`);
  process.exit(1);
}

const isFree = (port) =>
  new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, () => probe.close(() => resolve(true)));
  });

let args;
try {
  args = parseReviewArgs(process.argv.slice(2));
} catch (error) {
  fail(error.message);
}
if (existsSync(path.join(ROOT, '.env'))) {
  fail('a .env exists here: run the review pictures in a fresh clone, which has none');
}
const out = path.resolve(args.out);
if (existsSync(out) && readdirSync(out).length > 0) fail(`--out ${out} is not empty`);
for (const port of args.ports) {
  if (!(await isFree(port)))
    fail(`port ${port} is held by another program; not started, not stopped`);
}

if (args.kit) {
  try {
    const { version, replaced } = useKit(args.kit, ROOT);
    console.log(`[review-pictures] kit ${version} from ${args.kit} in ${replaced.length} place(s)`);
  } catch (error) {
    fail(error.message);
  }
}

const demoFolder = path.join(ROOT, 'data', `review-demo-${args.port}`);
const env = {
  ...process.env,
  SE_PICTURES_PORT: String(args.port),
  SE_PICTURES_DEMO: demoFolder,
  SE_PICTURES_OUT: out,
  SE_PICTURES_REVIEW: '1',
  SE_PICTURES_WINDOWS: args.windows.join(','),
};
const demo = spawn(process.execPath, ['scripts/pictures/demo.mjs'], {
  cwd: ROOT,
  env,
  stdio: 'inherit',
  detached: process.platform !== 'win32',
});
const shoot = spawn(process.execPath, ['scripts/pictures/shoot.mjs', ...args.screens], {
  cwd: ROOT,
  env,
  stdio: 'inherit',
});

const code = await new Promise((resolve) => {
  shoot.on('exit', (status) => resolve(status ?? 1));
  demo.on('exit', () => {
    // The demo ending first means it never came up: nothing to shoot.
    if (shoot.exitCode === null) stopTree(shoot);
  });
});
stopTree(demo);
rmSync(demoFolder, { recursive: true, force: true });
console.log(`[review-pictures] ${code === 0 ? 'done' : 'failed'}: pictures in ${out}`);
process.exit(code);
