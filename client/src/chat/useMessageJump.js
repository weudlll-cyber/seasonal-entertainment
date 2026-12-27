// ============================================================
// File:        useMessageJump.js
// Path:        client/src/chat/useMessageJump.js
// Project:     Seasonal Entertainment
// Description: Jumping to a message in a room's list (a pinned one, PinBar.jsx): one already in
//              the list is only focused; an older one loads the page around it (the server's
//              ?around=<id>) in place of the list. While that page does not reach the newest
//              message the list is "away": pushed new messages are not added to it (they would
//              leave a gap) and the list offers "Back to latest", which loads the newest
//              messages again. Edits pushed meanwhile (hidden, previews, files) still apply.
//              focus: { id } of the message the jump landed on (a new object per jump, so the
//              same message can be jumped to twice), or null.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { api } from '../api/http.js';
import { roomPath } from './roomPath.js';

// messages, setMessages, setError: the room's list state (useChatRoom).
export function useMessageJump(room, messages, setMessages, setError) {
  const [focus, setFocus] = useState(null);
  const [away, setAway] = useState(false);
  const awayNow = useRef(false); // read inside the live connection's handler
  const roomNow = useRef(room); // an answer for a room left meanwhile is dropped
  awayNow.current = away;
  roomNow.current = room;

  // Another room opens at its newest messages.
  useEffect(() => {
    setFocus(null);
    setAway(false);
  }, [room]);

  async function jumpTo(id) {
    setError(null);
    if (messages.some((m) => m.id === id)) return setFocus({ id });
    try {
      const data = await api(`${roomPath(room)}/messages?around=${id}`);
      if (roomNow.current !== room) return;
      setMessages(data.messages);
      setAway(!data.newest);
      setFocus({ id });
    } catch (err) {
      setError(err.message);
    }
  }

  async function showLatest() {
    setFocus(null);
    try {
      const data = await api(`${roomPath(room)}/messages`);
      if (roomNow.current !== room) return;
      setMessages(data.messages);
      setAway(false);
    } catch (err) {
      setError(err.message);
    }
  }

  return { focus, away, awayNow, jumpTo, showLatest };
}
