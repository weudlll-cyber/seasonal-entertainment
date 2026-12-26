// ============================================================
// File:        oldDatabase.js
// Path:        server/test/helpers/oldDatabase.js
// Project:     Seasonal Entertainment
// Description: Test helper for "an older database is brought up to date" tests: a database file in
//              a temporary folder, shaped by the test as an earlier version left it, then opened
//              by the server's openDatabase (which migrates it). The folder is always removed.
// ============================================================

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { openDatabase } from '../../src/db/database.js';

// setup(db): shapes the old file, given a bare database, or with { current: true } the
// current schema, which setup then alters; check(db, { file, dir }): runs on the file opened
// by openDatabase (a test that opens again uses `file`, or a new file in `dir`). The handles are
// closed afterwards; closing one twice is harmless.
export function withOldDatabase(setup, check, { current = false } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'se-old-'));
  const file = path.join(dir, 'old.db');
  try {
    const old = current ? openDatabase(file) : new Database(file);
    try {
      setup(old);
    } finally {
      old.close();
    }
    const db = openDatabase(file);
    try {
      check(db, { file, dir });
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
