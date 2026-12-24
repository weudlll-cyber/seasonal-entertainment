// ============================================================
// File:        userAdmin.js
// Path:        server/src/accounts/userAdmin.js
// Project:     Seasonal Entertainment
// Description: Admin-side changes to accounts: list/search (with the games each may host and
//              test, gameHosts.js), role, lock (which also ends its web push, push/store.js, and all its sessions).
//              The last active admin can be neither demoted nor locked, nor deleted
//              (deletion.js): enforced here, in the data layer, so no route can bypass it (as
//              in the race game).
// ============================================================

import { noteAccountChange } from './accountChanges.js';
import { grantedGamesByUser, grantedTestGamesByUser } from './gameHosts.js';
import { escapeLike } from '../db/like.js';
import { removeUserSubscriptions } from '../push/store.js';
import { bumpSessionEpoch } from './userStore.js';

export class LastAdminError extends Error {
  constructor() {
    super('The last admin cannot be removed.');
  }
}

const LIST_COLUMNS = `id, username, email, role, locked,
  created_at AS createdAt,
  EXISTS (SELECT 1 FROM two_factor t WHERE t.user_id = users.id AND t.enabled_at IS NOT NULL)
    AS twoFactorEnabled`;

// Search matches username or email, case-insensitively; results in username order.
// hostGames, testGames: the game slugs an admin granted (admins may host and test every game
// anyway).
export function listUsers(db, { search = '', limit = 200 } = {}) {
  const pattern = `%${escapeLike(search)}%`;
  const hosts = grantedGamesByUser(db);
  const testers = grantedTestGamesByUser(db);
  return db
    .prepare(
      `SELECT ${LIST_COLUMNS} FROM users
       WHERE username LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\'
       ORDER BY username COLLATE NOCASE LIMIT ?`
    )
    .all(pattern, pattern, limit)
    .map((u) => ({
      ...u,
      hostGames: hosts.get(u.id) ?? [],
      testGames: testers.get(u.id) ?? [],
      locked: u.locked === 1,
      twoFactorEnabled: u.twoFactorEnabled === 1,
    }));
}

// Admins who can still act: role admin and not locked.
function countActiveAdmins(db) {
  return db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND locked = 0").get().n;
}

// Would this change leave no active admin? Checked inside the same transaction as the write.
// deleted: the account goes altogether (accounts/deletion.js).
/**
 * @param {any} db
 * @param {any} user
 * @param {{ role?: string, locked?: any, deleted?: boolean }} change
 */
export function guardLastAdmin(db, user, { role, locked, deleted = false }) {
  const activeNow = user.role === 'admin' && !user.locked;
  const activeAfter = !deleted && (role ?? user.role) === 'admin' && !(locked ?? user.locked);
  if (activeNow && !activeAfter && countActiveAdmins(db) <= 1) throw new LastAdminError();
}

// Each change that really changes something is noted for the games in the same transaction
// (accountChanges.js): "rights" for the role (and, in gameHosts.js, a game's hosting),
// "locked" / "unlocked".
export function setRole(db, user, role) {
  db.transaction(() => {
    guardLastAdmin(db, user, { role });
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, user.id);
    if (role !== user.role) noteAccountChange(db, user.id, 'rights');
  })();
}

export function setLocked(db, user, locked) {
  db.transaction(() => {
    guardLastAdmin(db, user, { locked });
    db.prepare('UPDATE users SET locked = ? WHERE id = ?').run(locked ? 1 : 0, user.id);
    // A locked account's devices get no more web push; unlocking does not bring them back
    // (the member turns the switch on again).
    if (locked) removeUserSubscriptions(db, user.id);
    // Locking ends every session issued before it for good (the same epoch bump as a password
    // change, userStore.js): unlocking brings none back, the member signs in again. Open chat
    // sockets end with them (chat/viewer.js judges the session by the epoch).
    if (locked) bumpSessionEpoch(db, user.id);
    if (Boolean(locked) !== Boolean(user.locked)) {
      noteAccountChange(db, user.id, locked ? 'locked' : 'unlocked');
    }
  })();
}
