// ============================================================
// File:        guestIdentity.js
// Path:        server/src/chat/guestIdentity.js
// Project:     Seasonal Entertainment
// Description: A guest's identity in the chat: a unique guest name, given on the guest's first
//              message or report (or when a guest joins a call, calls/), kept in the session;
//              in a frame on another site, handed to the frame as a signed guest token instead
//              (embed/guestTokens.js), which the frame keeps and sends back. The call area uses
//              it through the chat's handle (mount.js).
// ============================================================

import { sendError } from '../http/errors.js';
import { EMBED_GUEST_HEADER } from '../embed/guestTokens.js';
import { saveSession } from '../http/session.js';
import { assignGuestName, touchGuest } from './store.js';

// A guest's first message (or report) gives them a name nobody else holds, kept in the
// session; later ones mark it as still in use. false (after answering 503) if no name is free.
// In a frame on another site the name goes back as a guest token in the answer's header, a
// fresh one at every use (it lapses after 30 days unused, embed/guestTokens.js); a token whose
// name was released meanwhile gets a new name.
export async function ensureGuest(req, res, viewer, db) {
  if (viewer.user) return true;
  const held = viewer.guest && (touchGuest(db, viewer.guest.id) || !req.embedSite);
  if (!held) {
    viewer.guest = assignGuestName(db);
    if (!viewer.guest) {
      sendError(res, 503, 'guest_names_exhausted', 'Guest chat is full right now. Please log in.');
      return false;
    }
  }
  if (req.embedSite) {
    res.set(EMBED_GUEST_HEADER, req.signEmbedGuest(viewer.guest));
  } else if (!held) {
    req.session.chatGuest = viewer.guest;
    await saveSession(req);
  }
  return true;
}
