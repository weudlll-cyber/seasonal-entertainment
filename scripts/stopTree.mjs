// ============================================================
// File:        stopTree.mjs
// Path:        scripts/stopTree.mjs
// Project:     Seasonal Entertainment
// Description: Stops a child process started with `shell: true` together with everything it
//              started: killing only the shell would leave node and vite running and holding
//              their ports. taskkill /T on Windows, the process group elsewhere (the child must
//              then have been started `detached`). Shared by `npm run dev` (dev.mjs) and the
//              review pictures (pictures/review.mjs).
// ============================================================

import { spawnSync } from 'node:child_process';

export function stopTree(child) {
  if (child.exitCode !== null) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      // The group is already gone.
    }
  }
}
