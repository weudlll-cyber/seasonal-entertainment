// ============================================================
// File:        OpenComingSoon.jsx
// Path:        client/src/games/OpenComingSoon.jsx
// Project:     Seasonal Entertainment
// Description: The "Open" link on a "Coming soon" game card, for who may enter that game before it
//              is public: its testers, hosts and admins (decided 2026-12-03). The server decides
//              (GET /api/games: canOpen, games/testers.js); everyone else sees only the badge.
//              The game's path, in this tab. Shared by the /games page and the home page's
//              featured game.
// ============================================================

import { Link } from 'react-router';

// game: a card of GET /api/games.
export default function OpenComingSoon({ game }) {
  if (!game.canOpen) return null;
  return (
    <Link className="button" to={game.path} aria-label={`Open ${game.name}`}>
      Open
    </Link>
  );
}
