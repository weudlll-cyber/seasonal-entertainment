// ============================================================
// File:        people.js
// Path:        server/src/calls/people.js
// Project:     Seasonal Entertainment
// Description: How a participant appears to the others: the name (a member's username, a guest's
//              guest name; a member who hides their online status is "A listener" while listening
//              (shared/callPeople.js) — counted, not named, decided 2026-10-18) and the attributes
//              every client reads: kind (host, member, guest), the player figure (members whose
//              name is shown) and the raised hand with its time; and how many are on the stage.
// ============================================================

import { HIDDEN_LISTENER } from '@seasonal-entertainment/shared/callPeople.js';
import { figureOf } from '../profiles/figure.js';

// who: { user, guest } (chat viewer); on the stage everyone is named.
export function shownName(who, onStage) {
  if (!who.user) return who.guest.name;
  return onStage || who.user.showOnline ? who.user.username : HIDDEN_LISTENER;
}

// kind: 'host' for organisers and admins (with 2FA in order), 'member', 'guest'.
export const kindOf = (who) => (who.staff ? 'host' : who.user ? 'member' : 'guest');

// How many are on the stage right now: those the call service lets publish.
export const countSpeakers = (inRoom) => inRoom.filter((p) => p.permission?.canPublish).length;

// The player figure every client draws for a speaker without camera (decided 2026-12-08): a
// member's (stored or random, profiles/figure.js) while their name is shown; '' for guests and
// for "A listener", whom a figure would name. who: { user } as for shownName.
export function figureAttribute(db, who, onStage) {
  const named = Boolean(who.user) && shownName(who, onStage) !== HIDDEN_LISTENER;
  return { figure: named ? figureOf(db, who.user.id) : '' };
}

export const handAttributes = (handRaisedAt) => ({
  hand: handRaisedAt ? '1' : '0',
  handAt: handRaisedAt ?? '',
});
