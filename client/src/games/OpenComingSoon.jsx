// ============================================================
// File:        OpenComingSoon.jsx
// Path:        client/src/games/OpenComingSoon.jsx
// Project:     Seasonal Entertainment
// Description: The "Open" link on a "Coming soon" game card, for who may enter that game before it
//              is public: its testers, hosts and admins (decided 2026-12-03). The server decides
//              (GET /api/games: canOpen, games/testers.js); everyone else sees only the badge.
//              The game's path, in this tab, as a full page load (GameLink.jsx). Shared by the
//              /games page and the home page's featured game.
// ============================================================

import GameLink from './GameLink.jsx';

// game: a card of GET /api/games.
export default function OpenComingSoon({ game }) {
  if (!game.canOpen) return null;
  return (
    <GameLink className="button" game={game} aria-label={`Open ${game.name}`}>
      Open
    </GameLink>
  );
}
