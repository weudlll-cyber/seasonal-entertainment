// ============================================================
// File:        deletionJournal.js
// Path:        server/src/accounts/deletionJournal.js
// Project:     Seasonal Entertainment
// Description: The journal of deleted accounts (docs/DEPLOYMENT.md, "Restoring"; decided
//              2026-11-02): a restore must not bring back an account deleted after its backup
//              was taken. Each deletion is noted as one JSON line { id, username, at } in a file
//              outside the backup archive (config.deletionJournal, beside the database by
//              default), nothing else, and lines older than JOURNAL_DAYS are dropped whenever the
//              file is written. After a restore, reapplyDeletions (deletionReplay.js) deletes
//              again what the backup does not know.
// ============================================================

import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { DAY_MS } from '@seasonal-entertainment/shared/time.js';

export const JOURNAL_DAYS = 30;

// The entries of the last JOURNAL_DAYS days; a line that is not one (a cut write) is skipped.
export function readJournal(file, now = new Date()) {
  if (!file || !existsSync(file)) return [];
  const since = now.getTime() - JOURNAL_DAYS * DAY_MS;
  const entries = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    try {
      const entry = JSON.parse(line);
      if (Number.isSafeInteger(entry.id) && Date.parse(entry.at) >= since) entries.push(entry);
    } catch {
      // empty or cut line
    }
  }
  return entries;
}

// Notes one deletion: the account's id and name and the time, no more. Written to a new file
// that replaces the old one, so a crash never leaves half a journal.
export function noteDeletion(file, user, now = new Date()) {
  const entries = [
    ...readJournal(file, now),
    { id: user.id, username: user.username, at: now.toISOString() },
  ];
  writeFileSync(`${file}.new`, entries.map((entry) => `${JSON.stringify(entry)}\n`).join(''));
  renameSync(`${file}.new`, file);
}
