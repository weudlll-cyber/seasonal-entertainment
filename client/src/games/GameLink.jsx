// ============================================================
// File:        GameLink.jsx
// Path:        client/src/games/GameLink.jsx
// Project:     Seasonal Entertainment
// Description: A link that leaves the website for a game ("Play", "Open"). A game is its own
//              application under /games/<slug>/ (docs/GAME-INTEGRATION.md), never a route of this
//              single-page app: a router link would stay inside it and show "Page not found". So
//              this is a plain anchor, a full page load in the same tab, to the game's path with its
//              trailing slash (nginx redirects the bare path there). Any other props (class, text,
//              aria-label, title) go to the anchor as given.
// ============================================================

// The game's address as the browser should ask for it: with a trailing slash.
export const gameAddress = (path) => (path.endsWith('/') ? path : `${path}/`);

// game: a card of GET /api/games (its path is read).
export default function GameLink({ game, children, ...anchor }) {
  return (
    <a href={gameAddress(game.path)} {...anchor}>
      {children}
    </a>
  );
}
