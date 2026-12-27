// ============================================================
// File:        backupEncrypted.test.js
// Path:        server/test/backupEncrypted.test.js
// Project:     Seasonal Entertainment
// Description: Encrypted backups (server/src/backup/encrypted.js): a running site's backup,
//              encrypted to an age public key, holds nothing readable; decrypted with the
//              matching private key (as the owner's PC does with the age tool) it is a .tar
//              that restores into a temporary location, sound — integrity check, the same rows,
//              the same files. A private key or no key is refused before anything is written;
//              old encrypted backups are pruned like plain ones; the scripts encrypt by default
//              and restore from the decrypted .tar (a timeout of their own, measured: SCRIPTS).
// ============================================================

import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { generateIdentity, identityToRecipient } from 'age-encryption';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { openBackup } from '../src/backup/archive.js';
import { checkDatabase } from '../src/backup/files.js';
import { makeEncryptedBackup } from '../src/backup/encrypted.js';
import { restoreBackup } from '../src/backup/restore.js';
import { DAY_MS } from '@seasonal-entertainment/shared/time.js';
import {
  backupRoot,
  backupSite,
  decryptAge,
  restoreTarget,
  runScript,
  usernames,
} from './helpers/backup.js';

const NOW = new Date('2026-10-19T03:00:00.000Z');

let t;
let work;
let identity; // the owner's private key: on the PC only
let recipient; // its public key: what the server gets
beforeEach(async () => {
  work = mkdtempSync(path.join(tmpdir(), 'se-encbackup-'));
  identity = await generateIdentity();
  recipient = await identityToRecipient(identity);
});
afterEach(() => {
  t?.close();
  t = null;
  rmSync(work, { recursive: true, force: true });
});

async function site() {
  const { t: app, ...data } = await backupSite();
  t = app;
  t.db.pragma('wal_checkpoint(TRUNCATE)'); // the scripts open the file from another process
  return data;
}
const root = () => backupRoot(work);
const target = () => restoreTarget(work);

// What the owner's PC does: age -d -i key.txt <file> > <file without .age>.
async function decryptOnThePc(file) {
  const tar = file.replace(/\.age$/, '');
  writeFileSync(tar, await decryptAge(identity, file));
  return tar;
}

it('holds nothing readable, and decrypts into a backup that restores sound', async () => {
  const data = await site();
  const { file, manifest } = await makeEncryptedBackup({
    ...data,
    backupRoot: root(),
    recipient,
    now: NOW,
  });
  expect(readdirSync(root())).toEqual(['2026-10-19T03-00-00Z.tar.age']);
  expect(manifest.media.files).toBe(1);
  const sealed = readFileSync(file);
  expect(sealed.subarray(0, 21).toString()).toBe('age-encryption.org/v1');
  for (const plain of ['SQLite format 3', 'anna', 'sticker bytes', 'manifest.json']) {
    expect(sealed.includes(plain)).toBe(false);
  }

  const opened = openBackup(await decryptOnThePc(file));
  try {
    restoreBackup({ backupDir: opened.dir, ...target() });
  } finally {
    opened.cleanup();
  }
  checkDatabase(target().databasePath);
  expect(usernames(target().databasePath)).toEqual(['anna', 'ben']);
  const sticker = path.join(target().mediaDir, 'library', 'spring.webp');
  expect(readFileSync(sticker, 'utf8')).toBe('sticker bytes');
});

it('refuses a private key or no key, before anything is written', async () => {
  const data = await site();
  for (const [key, message] of [
    [identity, /PRIVATE key/],
    ['', /BACKUP_RECIPIENT is not set/],
    ['age1notakey', /Unknown letter/], // age's own refusal of a text that is no public key
  ]) {
    await expect(
      makeEncryptedBackup({ ...data, backupRoot: root(), recipient: key, now: NOW })
    ).rejects.toThrow(message);
  }
  expect(existsSync(root())).toBe(false);
});

it('prunes encrypted backups older than 14 days', async () => {
  const data = await site();
  const make = (now) => makeEncryptedBackup({ ...data, backupRoot: root(), recipient, now });
  await make(new Date(NOW - 15 * DAY_MS));
  await make(new Date(NOW - 13 * DAY_MS));
  const { pruned } = await make(NOW);
  expect(pruned).toEqual(['2026-10-04T03-00-00Z.tar.age']);
  expect(readdirSync(root()).sort()).toEqual([
    '2026-10-06T03-00-00Z.tar.age',
    '2026-10-19T03-00-00Z.tar.age',
  ]);
});

// Four runs of the real scripts, each a fresh node that loads part of the server first
// (restore.mjs alone 1.1–1.3 s of imports, almost all deletionJournal.js). Measured
// 2026-11-13: 10–20 s on a quiet machine, 38 s and up to 56 s next to the full server suite,
// where the 45 s default timed out. The data is tiny already; the time is the processes'.
const SCRIPTS = { timeout: 120_000 };

it(
  'the scripts: encrypted by default, a key required; restore from the decrypted .tar',
  SCRIPTS,
  async () => {
    const data = await site();
    const env = {
      ...process.env,
      NODE_ENV: 'development',
      DATABASE_PATH: data.databasePath,
      MEDIA_DIR: data.mediaDir,
      BACKUP_DIR: root(),
    };
    delete env.BACKUP_ENCRYPTION;
    const run = (script, args, extra) => runScript(work, env, script, args, extra);
    expect(() => run('backup.mjs')).toThrow(/BACKUP_RECIPIENT is not set/);
    expect(run('backup.mjs', [], { BACKUP_RECIPIENT: recipient })).toMatch(
      /\.tar\.age \(encrypted\)/
    );
    const [name] = readdirSync(root());
    const tar = await decryptOnThePc(path.join(root(), name));
    expect(run('restore.mjs', [tar, '--check'])).toMatch(/is sound/);
    const restored = target();
    const extra = { DATABASE_PATH: restored.databasePath, MEDIA_DIR: restored.mediaDir };
    expect(run('restore.mjs', [tar], extra)).toMatch(/restored the backup/);
    expect(usernames(restored.databasePath)).toEqual(['anna', 'ben']);
  }
);
