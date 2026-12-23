// ============================================================
// File:        kitBuild.mjs
// Path:        scripts/pictures/kitBuild.mjs
// Project:     Seasonal Entertainment
// Description: Puts a local build of the kit into the installed @seasonal/kit of this checkout
//              (docs/HOW-TO-CHECK.md, "Review pictures for the kit"): `source` is a folder with
//              the kit's package.json and dist (a link into another checkout's node_modules is
//              fine: it is copied, not followed later) or a .tgz from `npm pack`. It replaces the
//              installed copies in node_modules only: no package.json, no lockfile. Vite's cache of
//              the pre-bundled kit is removed, or the dev site keeps serving the old one.
// ============================================================

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const HOMES = ['node_modules', 'client/node_modules', 'server/node_modules'];

// The folder of a kit build: `source` itself, or the "package" folder of a tarball unpacked into
// `scratch`.
function kitFolder(source, scratch) {
  if (!existsSync(source)) throw new Error(`no kit at ${source}`);
  if (!/\.(tgz|tar\.gz)$/.test(source)) return source;
  // The archive by its bare name from its own folder: GNU tar (Git Bash) reads "C:" in a
  // path after -f as a host name.
  execFileSync('tar', ['-xzf', path.basename(source), '-C', scratch], {
    cwd: path.dirname(source),
  });
  return path.join(scratch, 'package');
}

// Returns the kit's version and the folders it replaced.
export function useKit(source, root) {
  const scratch = mkdtempSync(path.join(tmpdir(), 'se-kit-'));
  try {
    const from = kitFolder(path.resolve(source), scratch);
    const manifest = path.join(from, 'package.json');
    if (!existsSync(manifest) || !existsSync(path.join(from, 'dist'))) {
      throw new Error(`${from} holds no kit build (package.json and dist)`);
    }
    const { name, version } = JSON.parse(readFileSync(manifest, 'utf8'));
    if (name !== '@seasonal/kit') throw new Error(`${from} is ${name}, not @seasonal/kit`);
    const installed = HOMES.map((home) => path.join(root, home, '@seasonal', 'kit')).filter(
      (folder) => existsSync(folder)
    );
    if (installed.length === 0)
      throw new Error('no installed @seasonal/kit: run npm install first');
    for (const folder of installed) {
      // The source may be an installed copy itself: deleting it first would delete the build.
      if (realpathSync(folder) === realpathSync(from)) continue;
      rmSync(folder, { recursive: true, force: true });
      cpSync(from, folder, {
        recursive: true,
        dereference: true,
        // Relative to the kit: the folder itself may lie inside another checkout's node_modules.
        filter: (item) => !path.relative(from, item).split(path.sep).includes('node_modules'),
      });
    }
    rmSync(path.join(root, 'client', 'node_modules', '.vite'), { recursive: true, force: true });
    return { version, replaced: installed };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
