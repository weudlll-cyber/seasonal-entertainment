// ============================================================
// File:        backup.js
// Path:        server/test/helpers/backup.js
// Project:     Seasonal Entertainment
// Description: Test helpers for the backup tests (server/src/backup/): a running site with two
//              members and one media file, where a backup is restored to, the usernames of a
//              restored database, one run of the real backup or restore script, and what the
//              owner's PC does with an age-encrypted file.
// ============================================================

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { Decrypter } from 'age-encryption';
import { makeTestApp, registerUser } from './testApp.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const DAY_MS = 24 * 60 * 60 * 1000;

// A running site with two members and one media file: { t, databasePath, mediaDir }; the caller
// closes t.
export async function backupSite() {
  const t = makeTestApp();
  await registerUser(t, 'anna');
  await registerUser(t, 'ben');
  mkdirSync(path.join(t.config.mediaDir, 'library'), { recursive: true });
  writeFileSync(path.join(t.config.mediaDir, 'library', 'spring.webp'), 'sticker bytes');
  return { t, databasePath: t.config.databasePath, mediaDir: t.config.mediaDir };
}

// Where the test's backups go, and where one is restored to, inside its temporary folder `work`.
export const backupRoot = (work) => path.join(work, 'backups');
export const restoreTarget = (work) => ({
  databasePath: path.join(work, 'restored', 'seasonal.db'),
  mediaDir: path.join(work, 'restored', 'media'),
});

export const usernames = (file) => {
  const db = new Database(file, { readonly: true });
  const names = db.prepare('SELECT username FROM users ORDER BY id').all();
  db.close();
  return names.map((row) => row.username);
};

// One run of scripts/<script> in `work` (not the repository: its own .env must not be read) with
// the environment `env` plus `extra`; returns what it printed.
export const runScript = (work, env, script, args = [], extra = {}) =>
  execFileSync(process.execPath, [path.join(repoRoot, 'scripts', script), ...args], {
    cwd: work,
    env: { ...env, ...extra },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });

// What the owner's PC does: age -d -i key.txt <file>; the bytes of the plain file.
export async function decryptAge(identity, file) {
  const decrypter = new Decrypter();
  decrypter.addIdentity(identity);
  return decrypter.decrypt(readFileSync(file));
}
