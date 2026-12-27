// ============================================================
// File:        senderLimit.js
// Path:        server/src/chat/senderLimit.js
// Project:     Seasonal Entertainment
// Description: Message rate limit per sender (account or guest), stricter for guests (decided
//              2026-10-17), built on the sliding-window counter of http/rateLimit.js. In memory: a
//              restart forgets the counts, which is fine for windows of seconds.
// ============================================================

import { makeWindowLimit } from '../http/rateLimit.js';

// Members and guests have separate windows (guests stricter).
export function makeSenderLimit({ member, guest }) {
  const members = makeWindowLimit(member);
  const guests = makeWindowLimit(guest);
  // true = may send now (and the message is counted), false = too many.
  return (key, isGuest, now = Date.now()) => (isGuest ? guests : members)(key, now);
}
