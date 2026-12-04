// ============================================================
// File:        routes.js
// Path:        server/src/games/routes.js
// Project:     Seasonal Entertainment
// Description: Public GET /api/games: the game cards this viewer may see (guests: "everyone"
//              only; members also "members"; organisers and admins all), each with its open
//              sign-ups (openRounds: soonest first; docs/OPEN-ROUNDS.md), shown to everyone who
//              sees the card, signed in or not (decided 2026-11-04). Hidden games are not sent at
//              all. A "Coming soon" card carries canOpen for who may enter that game meanwhile.
// ============================================================

import express from 'express';
import { allow } from '../http/access.js';
import { listGamesFor } from './store.js';
import { mayOpenCard } from './testers.js';

// openRounds: the poller (openRounds.js). canOpen: true on a "Coming soon" card this viewer may
// open (testers.js: an admin, or a host or tester of that game); the cards show an "Open" link.
export function gameRoutes(db, openRounds) {
  const router = express.Router();
  router.get('/', allow('public'), (req, res) => {
    const games = listGamesFor(db, req.user).map((game) => ({
      ...game,
      openRounds: openRounds.roundsFor(game.id),
      canOpen: mayOpenCard(db, req.user, game),
    }));
    res.json({ ok: true, games });
  });
  return router;
}
