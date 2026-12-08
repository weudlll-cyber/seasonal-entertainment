// ============================================================
// File:        figure.js
// Path:        server/src/profiles/figure.js
// Project:     Seasonal Entertainment
// Description: A member's player figure (docs/AUTH.md, "Member profiles"; decided 2026-12-07):
//              the kit's figure code (@seasonal/kit: figureCode, parseFigure, randomFigure),
//              stored in member_profiles.figure (profiles/schema.js). A member who never chose
//              one has none stored and is drawn as randomFigure(their account id), the same
//              figure everywhere (account card, chat, the games' sign-in header). No gender is
//              asked or stored; the code holds only the drawn parts and colours.
// ============================================================

import { figureCode, parseFigure, randomFigure } from '@seasonal/kit';

// The code to show for an account: the stored one, else the account's own random figure.
export const shownFigure = (stored, userId) => stored ?? figureCode(randomFigure(String(userId)));

// The stored code (null for none).
export function storedFigure(db, userId) {
  return (
    db.prepare('SELECT figure FROM member_profiles WHERE user_id = ?').get(userId)?.figure ?? null
  );
}

export const figureOf = (db, userId) => shownFigure(storedFigure(db, userId), userId);

// A sent code in its canonical form, or null when the kit does not read it as a figure.
export function cleanFigure(code) {
  if (typeof code !== 'string') return null;
  const spec = parseFigure(code);
  return spec === undefined ? null : figureCode(spec);
}
