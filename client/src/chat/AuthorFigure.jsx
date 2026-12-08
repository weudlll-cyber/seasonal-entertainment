// ============================================================
// File:        AuthorFigure.jsx
// Path:        client/src/chat/AuthorFigure.jsx
// Project:     Seasonal Entertainment
// Description: The small player figure bust before a sender's name in rooms, direct messages and
//              the compact in-game chat (decided 2026-12-07): inline at the text's height, so a
//              line grows no taller, and decorative (the name beside it says who it is). figure:
//              the saved code (null when never chosen: the account's random figure, drawn from
//              its id); none for guests and the site's own messages (no account id).
// ============================================================

import { Figure } from '@seasonal/kit/react';
import './AuthorFigure.css';

export default function AuthorFigure({ figure, authorId }) {
  if (authorId == null) return null;
  return (
    <Figure
      code={figure ?? undefined}
      fallbackSeed={String(authorId)}
      view="bust"
      // Exactly one line's height: the row cannot grow taller for it.
      size="1lh"
      className="author-figure"
      decorative
    />
  );
}
