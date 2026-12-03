// ============================================================
// File:        OpenGamesBox.jsx
// Path:        client/src/calls/OpenGamesBox.jsx
// Project:     Seasonal Entertainment
// Description: "Games with sign-up open" on the call page, under the listeners (docs/CALLS.md;
//              decided 2026-12-03): one row per game with an open round (its name, the round's line
//              and Join, both from games/OpenRoundHint.jsx). Rendered only for a live call shared
//              with the games and only while a game has an open round: otherwise nothing, not even
//              the heading. Join opens the game in this tab, so the shared call keeps playing in the
//              game's call slot. A long list scrolls inside the box (callOpenGames.css). In a narrow
//              window (useNarrowWindow.js) it is one collapsed line, "Games with sign-up open (N)",
//              the account page's Disclosure: a click opens and closes it, the choice is not kept;
//              on every wider window it is always open, whatever the window's height.
// ============================================================

import { useState } from 'react';
import Disclosure from '../components/Disclosure.jsx';
import { JoinLink, OpenRoundLine } from '../games/OpenRoundHint.jsx';
import { useNarrowWindow } from './useNarrowWindow.js';
import { useOpenGames } from './useOpenGames.js';
import './callOpenGames.css';

const TITLE = 'Games with sign-up open';

// call: GET /api/calls/:id's call; version: bumped when the share switch changed.
export default function OpenGamesBox({ call, version }) {
  const games = useOpenGames(call.status === 'live' && call.sharedWithGames, version);
  const narrow = useNarrowWindow();
  const [open, setOpen] = useState(false);
  if (!games.length) return null;
  const list = (
    <ul className="open-games__list">
      {games.map((game) => (
        <li key={game.id} className="open-games__item">
          <strong className="open-games__name">{game.name}</strong>
          <OpenRoundLine rounds={game.openRounds} />
          <JoinLink rounds={game.openRounds} />
        </li>
      ))}
    </ul>
  );
  // The slot keeps the box out of the stage's height where the page is narrow (the css).
  return (
    <div className="open-games-slot">
      {narrow ? (
        <Disclosure
          id="open-games"
          className="open-games open-games--collapsible"
          title={`${TITLE} (${games.length})`}
          open={open}
          onToggle={setOpen}
        >
          {list}
        </Disclosure>
      ) : (
        <section className="open-games" aria-labelledby="open-games-heading">
          <h2 id="open-games-heading" className="open-games__heading">
            {TITLE}
          </h2>
          {list}
        </section>
      )}
    </div>
  );
}
