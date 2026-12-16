// ============================================================
// File:        deletionReplay.js
// Path:        server/src/accounts/deletionReplay.js
// Project:     Seasonal Entertainment
// Description: After a restore (docs/DEPLOYMENT.md, "Restoring"; decided 2026-11-02), the
//              deletions the backup does not know are made again: reapplyDeletions deletes every
//              account deleted after the backup was taken that the restored database still has
//              under the same id and name, exactly as the site deletes one (deletion.js), and
//              reports each. It reads the journal (deletionJournal.js); it lives apart from it
//              because deletion.js writes the journal and this file calls deletion.js, so one
//              file for both was an import cycle.
// ============================================================

import { chatAccounts as chatAccountsOf } from '../chat/mount.js';
import { deleteAccount } from './deletion.js';
import { readJournal } from './deletionJournal.js';
import { LastAdminError } from './userAdmin.js';

// After a restore (the site stopped): every account deleted after takenAt (the backup's time,
// ISO) that db still has with the same id and username is deleted again with its chat data and
// files. An earlier deletion is not in the backup anyway, and an account found under its id and
// name in it would be a newer one (ids are given anew). Returns { deleted: [entry], kept:
// [{ ...entry, reason }] }.
export function reapplyDeletions(db, { journal, mediaDir, takenAt }, now = new Date()) {
  const chatAccounts = chatAccountsOf(db, { mediaDir });
  const deleted = [];
  const kept = [];
  const after = readJournal(journal, now).filter(
    (entry) => Date.parse(entry.at) > Date.parse(takenAt)
  );
  for (const entry of after) {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(entry.id);
    if (!user || user.username !== entry.username) continue; // not in this backup
    try {
      // No journal here: the deletion is noted already.
      deleteAccount(db, { chatAccounts }, user);
      deleted.push(entry);
    } catch (error) {
      if (!(error instanceof LastAdminError)) throw error;
      kept.push({ ...entry, reason: 'the last admin of the restored site' });
    }
  }
  return { deleted, kept };
}
