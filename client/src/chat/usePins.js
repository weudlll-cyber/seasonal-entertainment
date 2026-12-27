// ============================================================
// File:        usePins.js
// Path:        client/src/chat/usePins.js
// Project:     Seasonal Entertainment
// Description: A room's pinned messages for the pin bar (PinBar.jsx; docs/CHAT.md, "Pinned
//              messages"), the newest pin first: loaded once the account is known, then kept
//              live through the shared connection ("pinned", "unpinned", a hidden or deleted
//              message's pin gone) and fetched again whenever the room's subscription is
//              confirmed (pins changed while the connection was away). Off (enabled false), it
//              loads and listens to nothing: the embedded chat inside a game shows no pins.
// ============================================================

import { useEffect, useState } from 'react';
import { api } from '../api/http.js';
import { joinRoom } from './connection.js';
import { roomPath } from './roomPath.js';

// A pushed event applied to the pins (newest first). A hidden message's pin goes for everyone:
// the server unpins it in the same step (and says so with "unpinned" too).
function applyPinEvent(pins, event) {
  switch (event.type) {
    case 'pinned':
      return [event.pin, ...pins.filter((p) => p.id !== event.pin.id)];
    case 'unpinned':
    case 'hidden':
      return pins.filter((p) => p.id !== event.id);
    case 'deleted':
      return pins.filter((p) => !event.ids.includes(p.id));
    default:
      return pins;
  }
}

// user: the account (undefined while it loads); enabled: false where pins are not shown.
export function usePins(room, user, enabled = true) {
  const [pins, setPins] = useState([]);
  const known = user !== undefined;
  const userId = user?.id;

  useEffect(() => {
    if (!enabled || !known) return undefined;
    let current = true; // a load for an earlier room or reader must not land here
    const load = () =>
      api(`${roomPath(room)}/pins`)
        .then((data) => current && setPins(data.pins ?? []))
        .catch(() => {}); // no pins shown is the calm failure; the next subscribe retries
    setPins([]);
    load();
    const leave = joinRoom(room, (event) => {
      if (event.type === 'subscribed') load();
      else setPins((list) => applyPinEvent(list, event));
    });
    return () => {
      current = false;
      leave();
    };
  }, [enabled, known, room, userId]);

  return enabled ? pins : [];
}
