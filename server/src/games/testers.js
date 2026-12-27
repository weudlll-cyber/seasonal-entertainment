// ============================================================
// File:        testers.js
// Path:        server/src/games/testers.js
// Project:     Seasonal Entertainment
// Description: "Coming soon" games are for testers (decided 2026-12-03; docs/GAME-INTEGRATION.md,
//              "Test rounds"): while the card of an embedded game, the card whose path is
//              /games/<slug>, has the status coming_soon, only its testers, hosts and admins may
//              enter the game; the game does the refusing, told by X-Game-Testers-Only. This file
//              answers the site's side: which games are testers-only now, and for whom a card
//              gets its "Open" link.
// ============================================================

import { gameCardPath, gameSlugOfPath } from '@seasonal-entertainment/shared/gameRules.js';
import { mayHost, mayTest } from '../accounts/gameHosts.js';
import { EMBEDDED_GAMES } from './embedded.js';

// Is the game's card "Coming soon" right now? No card at all: no, as for a game on its own.
export function testersOnly(db, slug) {
  return Boolean(
    db
      .prepare("SELECT 1 FROM games WHERE status = 'coming_soon' AND path = ?")
      .get(gameCardPath(slug))
  );
}

// slug -> testersOnly, for every game of the allowlist (the public read, season/routes.js).
export const testersOnlyBySlug = (db) =>
  Object.fromEntries(Object.keys(EMBEDDED_GAMES).map((slug) => [slug, testersOnly(db, slug)]));

// May this viewer open the "Coming soon" card? Admins any card; a host or tester only the card of
// the embedded game they were granted. Guests never. Other statuses need no such link.
export function mayOpenCard(db, user, game) {
  if (!user || game.status !== 'coming_soon') return false;
  if (user.role === 'admin') return true;
  const slug = gameSlugOfPath(game.path);
  return (
    Object.hasOwn(EMBEDDED_GAMES, slug) && (mayHost(db, user, slug) || mayTest(db, user, slug))
  );
}
