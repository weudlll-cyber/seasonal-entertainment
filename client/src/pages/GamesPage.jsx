// ============================================================
// File:        GamesPage.jsx
// Path:        client/src/pages/GamesPage.jsx
// Project:     Seasonal Entertainment
// Description: /games: the game cards the viewer may see (the server filters by role).
//              Available games link to their page (a full page load, games/GameLink.jsx); others show their status only. Reloads
//              when the signed-in user changes, so member-only games appear after login. SE style:
//              the Games header with the controller quarter, cards with a coloured image band
//              (bandColour). A game with an open sign-up shows "Sign-up open" with its soonest
//              start and Join (games/OpenRoundHint.jsx), for everyone; the others nothing. A
//              "Coming soon" card shows its badge to everyone and an "Open" link to the game's
//              testers, hosts and admins (games/OpenComingSoon.jsx).
// ============================================================

import { GAME_STATUS_LABELS } from '@seasonal-entertainment/shared/gameRules.js';
import { api } from '../api/http.js';
import PageHeader from '../brand/PageHeader.jsx';
import GameLink from '../games/GameLink.jsx';
import OpenComingSoon from '../games/OpenComingSoon.jsx';
import { JoinLink, OpenRoundLine } from '../games/OpenRoundHint.jsx';
import { bandColour } from '../games/gameBand.js';
import { GAME_IMAGE_FILES } from '../games/gameImages.js';
import { useSession } from '../session/SessionContext.jsx';
import { LoadState, Panel, useLoad } from '@seasonal/kit/react';
import './GamesPage.css';

export default function GamesPage() {
  const { user } = useSession();
  const load = useLoad(() => api('/games').then((data) => data.games), String(user?.id));
  const games = load.kind === 'ready' ? load.value : null;

  return (
    <section className="page page--wide">
      <PageHeader
        quarter="games"
        title="Games"
        lead="Play together with the Seasonal Tokens community."
      />
      {load.kind === 'loading' && <LoadState status="loading" />}
      {load.kind === 'failed' && (
        <LoadState status="failed" onRetry={load.retry}>
          {load.error}
        </LoadState>
      )}
      {games?.length === 0 && <LoadState status="empty">No games yet.</LoadState>}
      <ul className="game-grid">
        {games?.map((game, position) => (
          <li key={game.id}>
            <Panel
              scroll={false}
              className="game-card"
              label={game.name}
              band={
                <div
                  className={`game-card__band game-card__band--${bandColour(position, game.image)}`}
                >
                  <img
                    src={GAME_IMAGE_FILES[game.image]}
                    alt=""
                    width="150"
                    height="150"
                    loading="lazy"
                  />
                </div>
              }
            >
              <p className={`game-card__status game-card__status--${game.status}`}>
                {GAME_STATUS_LABELS[game.status]}
              </p>
              <h2>{game.name}</h2>
              <p>{game.description}</p>
              {/* An open sign-up: the badge, the soonest start and Join (docs/OPEN-ROUNDS.md). */}
              <OpenRoundLine rounds={game.openRounds} full={false} />
              <JoinLink rounds={game.openRounds} />
              {game.status === 'available' && (
                <GameLink className="button" game={game}>
                  Play {game.name}
                </GameLink>
              )}
              {/* Coming soon: the badge for everyone, this link for its testers, hosts, admins. */}
              <OpenComingSoon game={game} />
            </Panel>
          </li>
        ))}
      </ul>
    </section>
  );
}
