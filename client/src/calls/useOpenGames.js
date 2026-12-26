// ============================================================
// File:        useOpenGames.js
// Path:        client/src/calls/useOpenGames.js
// Project:     Seasonal Entertainment
// Description: The games with an open sign-up for the call page's "Games with sign-up open" box
//              (docs/CALLS.md; decided 2026-12-03): GET /api/games (the games page's list and
//              order, docs/OPEN-ROUNDS.md) cut down to the games with at least one open round.
//              Asked when `eligible` turns true (the call is live and shared with the games), again
//              every GAMES_REFRESH_MS (api/pollGames.js, shared with the home page) while it stays true, and at once when `version` changes (the share
//              switch). The timer stops with eligibility and when the page is left. A failed
//              answer keeps the last list: the box is a hint, never an error on the call page.
// ============================================================

import { useEffect, useState } from 'react';
import { pollGames } from '../api/pollGames.js';

// eligible: show the box at all; version: any change asks again at once.
export function useOpenGames(eligible, version) {
  const [games, setGames] = useState([]);

  useEffect(() => {
    if (!eligible) return undefined;
    return pollGames(
      (list) => setGames(list.filter((game) => game.openRounds?.length)),
      () => {}
    );
  }, [eligible, version]);

  // Not eligible: nothing, whatever an earlier answer left behind.
  return eligible ? games : [];
}
