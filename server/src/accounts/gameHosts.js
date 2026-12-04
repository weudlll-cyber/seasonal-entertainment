// ============================================================
// File:        gameHosts.js
// Path:        server/src/accounts/gameHosts.js
// Project:     Seasonal Entertainment
// Description: Who may host matches and who may test, per embedded game (docs/AUTH.md, "Embedded
//              games"; hosting decided 2026-11-09, testing 2026-12-03): an admin always, a member
//              only for the games an admin granted them (user_game_hosts, user_game_testers: one
//              row per account and game slug). Both grants are one mechanism over two tables
//              (GRANT_TABLES): the same reads, the same change. The games are the whole allowlist
//              of games/embedded.js, switched on or not, so a game added there gets its own grants
//              with nothing else to change. A change that really changes something is noted for
//              the games as "rights" (accountChanges.js), in the same transaction, so the game
//              signs the member in again.
// ============================================================

import { EMBEDDED_GAMES } from '../games/embedded.js';
import { noteAccountChange } from './accountChanges.js';

// The kind of grant -> its table. Fixed names, never taken from a request (they go into SQL).
const GRANT_TABLES = { host: 'user_game_hosts', test: 'user_game_testers' };

export const isGame = (slug) => Object.hasOwn(EMBEDDED_GAMES, slug);

// The games an admin granted, for many accounts at once (the admin list): user id -> slugs.
function grantedByUserOf(kind, db) {
  const byUser = new Map();
  for (const { userId, game } of db
    .prepare(`SELECT user_id AS userId, game FROM ${GRANT_TABLES[kind]}`)
    .all()) {
    if (isGame(game)) byUser.set(userId, [...(byUser.get(userId) ?? []), game]);
  }
  return byUser;
}

// An admin always, or an account with a grant for that game.
const mayOf = (kind, db, user, game) =>
  user.role === 'admin' ||
  Boolean(
    db
      .prepare(`SELECT 1 FROM ${GRANT_TABLES[kind]} WHERE user_id = ? AND game = ?`)
      .get(user.id, game)
  );

// Grants or takes back one game for one account; true when it changed.
function setGrant(kind, db, user, game, value) {
  const table = GRANT_TABLES[kind];
  return db.transaction(() => {
    const changed = value
      ? db
          .prepare(`INSERT INTO ${table} (user_id, game) VALUES (?, ?) ON CONFLICT DO NOTHING`)
          .run(user.id, game).changes === 1
      : db.prepare(`DELETE FROM ${table} WHERE user_id = ? AND game = ?`).run(user.id, game)
          .changes === 1;
    if (changed) noteAccountChange(db, user.id, 'rights');
    return changed;
  })();
}

export const grantedGamesByUser = (db) => grantedByUserOf('host', db);
export const grantedTestGamesByUser = (db) => grantedByUserOf('test', db);

// X-Acting-User-Can-Host and X-Acting-User-Can-Test for that game (games/embeddedRoutes.js).
export const mayHost = (db, user, game) => mayOf('host', db, user, game);
export const mayTest = (db, user, game) => mayOf('test', db, user, game);

// Grants or takes back hosting / testing `game` (a slug of the allowlist); true when it changed.
export const setGameHost = (db, user, game, value) => setGrant('host', db, user, game, value);
export const setGameTester = (db, user, game, value) => setGrant('test', db, user, game, value);
