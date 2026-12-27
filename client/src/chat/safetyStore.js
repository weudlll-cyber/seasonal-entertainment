// ============================================================
// File:        safetyStore.js
// Path:        client/src/chat/safetyStore.js
// Project:     Seasonal Entertainment
// Description: What this device remembers about a direct conversation's keys (docs/CHAT.md,
//              "Safety numbers"), per signed-in member and partner, in this browser's storage
//              (never sent to the server): the partner's key id last seen here (trust on first
//              use). Another device of the same member keeps its own. The numbers the member
//              marked as verified are not here: they live on the server, sealed (safetyMarks.js).
// ============================================================

import { readStored, writeStored } from '../app/storage.js';

const seenEntry = (meId, partnerId) => `se.dm.seenKey.${meId}.${partnerId}`;

// Remembers the partner's current key id; true when this device had seen another one before.
export function partnerKeyChanged(meId, partnerId, keyId) {
  const seen = readStored(seenEntry(meId, partnerId));
  writeStored(seenEntry(meId, partnerId), String(keyId));
  return seen !== null && seen !== String(keyId);
}
