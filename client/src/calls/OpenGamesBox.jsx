// ============================================================
// File:        OpenGamesBox.jsx
// Path:        client/src/calls/OpenGamesBox.jsx
// Project:     Seasonal Entertainment
// Description: "Games with sign-up open" on the call page, under the listeners (docs/CALLS.md;
//              decided 2026-12-03): one row per game with an open round (its name, the round's line
//              and Join, both from games/OpenRoundHint.jsx). Rendered only for a live call shared
//              with the games and only while a game has an open round: otherwise nothing, not even
//              the heading. Join opens the game in this tab, so the shared call keeps playing in the
//              game's call slot. A long list scrolls inside the box (callOpenGames.css).
// ============================================================

import { JoinLink, OpenRoundLine } from '../games/OpenRoundHint.jsx';
import { useOpenGames } from './useOpenGames.js';
import './callOpenGames.css';

// call: GET /api/calls/:id's call; version: bumped when the share switch changed.
export default function OpenGamesBox({ call, version }) {
  const games = useOpenGames(call.status === 'live' && call.sharedWithGames, version);
  if (!games.length) return null;
  return (
    <section className="open-games" aria-labelledby="open-games-heading">
      <h2 id="open-games-heading" className="open-games__heading">
        Games with sign-up open
      </h2>
      <ul className="open-games__list">
        {games.map((game) => (
          <li key={game.id} className="open-games__item">
            <strong className="open-games__name">{game.name}</strong>
            <OpenRoundLine rounds={game.openRounds} />
            <JoinLink rounds={game.openRounds} />
          </li>
        ))}
      </ul>
    </section>
  );
}
