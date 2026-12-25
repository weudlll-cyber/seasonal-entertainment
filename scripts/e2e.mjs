// ============================================================
// File:        e2e.mjs
// Path:        scripts/e2e.mjs
// Project:     Seasonal Entertainment
// Description: `npm run test:e2e`: runs Playwright with a fresh temporary data directory
//              and deletes it afterwards, so no test account survives a run. Deleting here,
//              after Playwright has exited, works on Windows too: by then the test server
//              that held the database file is gone. Playwright's own command line is started
//              with node and the typed arguments as a list, no shell: each argument arrives as
//              typed, and a space or a quote in one cannot become another command.
// ============================================================

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dir = mkdtempSync(path.join(tmpdir(), 'se-e2e-'));
const playwright = createRequire(import.meta.url).resolve('@playwright/test/cli');
const run = spawnSync(process.execPath, [playwright, 'test', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, SE_E2E_DIR: dir },
});
rmSync(dir, { recursive: true, force: true });
process.exit(run.status ?? 1);
