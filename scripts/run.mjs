// ============================================================
// File:        run.mjs
// Path:        scripts/run.mjs
// Project:     Seasonal Entertainment
// Description: The one place that starts npm or npx through a shell: shell: true lets "npm" and
//              "npx" resolve to npm.cmd and npx.cmd on Windows and to the plain programs on Linux
//              alike. The command is always a script's own fixed text, never typed input.
//              runNpm waits for it and returns spawnSync's result; startNpm returns the running
//              child (stop it with stopTree.mjs).
// ============================================================

import { spawn, spawnSync } from 'node:child_process';

export function runNpm(command, options) {
  // nosemgrep: javascript.lang.security.audit.spawn-shell-true.spawn-shell-true
  return spawnSync(command, { ...options, shell: true });
}

export function startNpm(command, options) {
  // nosemgrep: javascript.lang.security.audit.spawn-shell-true.spawn-shell-true
  return spawn(command, { ...options, shell: true });
}
