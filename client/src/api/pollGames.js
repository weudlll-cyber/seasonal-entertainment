// ============================================================
// File:        pollGames.js
// Path:        client/src/api/pollGames.js
// Project:     Seasonal Entertainment
// Description: The one "ask GET /api/games now and again every GAMES_REFRESH_MS" loop (open
//              sign-ups come and go, docs/OPEN-ROUNDS.md), used by the home page and the call
//              page's open-games box. An answer that arrives after stop() is dropped.
// ============================================================

import { api } from './http.js';

export const GAMES_REFRESH_MS = 60_000;

// onGames(list) gets each answer's `games`; onFail() each failure. Returns the stop function,
// usable as an effect cleanup.
export function pollGames(onGames, onFail) {
  let stopped = false;
  const load = () =>
    api('/games')
      .then((data) => {
        if (!stopped) onGames(data.games);
      })
      .catch(() => {
        if (!stopped) onFail();
      });
  load();
  const timer = setInterval(load, GAMES_REFRESH_MS);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
