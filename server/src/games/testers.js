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

import { mayHost, mayTest } from '../accounts/gameHosts.js';
import { EMBEDDED_GAMES } from './embedded.js';

// The card's path of an embedded game; one trailing slash is the same card.
const cardPaths = (slug) => [`/games/${slug}`, `/games/${slug}/`];

// Is the game's card "Coming soon" right now? No card at all: no, as for a game on its own.
export function testersOnly(db, slug) {
  const [bare, slash] = cardPaths(slug);
  return Boolean(
    db
      .prepare("SELECT 1 FROM games WHERE status = 'coming_soon' AND path IN (?, ?)")
      .get(bare, slash)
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
  const slug = Object.keys(EMBEDDED_GAMES).find((s) => cardPaths(s).includes(game.path));
  return Boolean(slug) && (mayHost(db, user, slug) || mayTest(db, user, slug));
}
