// ============================================================
// File:        MessageList.jsx
// Path:        client/src/chat/MessageList.jsx
// Project:     Seasonal Entertainment
// Description: The scrolling list of a room's messages inside a chat panel, pinned to the
//              newest message while the reader is at the bottom (useScrollPin), with a
//              "New messages" button when they have scrolled up and something new arrives.
//              Whenever the newest message is in view, onSeen(its id) moves the read marker.
//              emptyText, when given and there is no message, is said inside the list's box.
//              focus: the message a jump landed on (useMessageJump.js), scrolled into view and
//              outlined; away: an older page is shown, so "Back to latest" (onLatest) instead
//              of "New messages".
// ============================================================

import { useEffect, useRef } from 'react';
import ChatMessage from './ChatMessage.jsx';
import { useScrollPin } from './useScrollPin.js';

export default function MessageList({
  room,
  roomName,
  messages,
  emptyText,
  moderator,
  onAction,
  onSeen,
  focus = null,
  away = false,
  onLatest,
}) {
  const list = useRef(null);
  const { onScroll, unseen, showNewest } = useScrollPin(list, room, messages, focus);
  const newestId = messages.at(-1)?.id;
  // Pinned to the bottom (no "New messages" waiting): the newest message has been seen.
  useEffect(() => {
    if (newestId && !unseen) onSeen(newestId);
  }, [newestId, unseen, onSeen]);
  return (
    <div className="chat-messages-frame">
      <ol
        ref={list}
        className="chat-messages"
        aria-label={`Messages in ${roomName}`}
        onScroll={onScroll}
      >
        {messages.map((m) => (
          <ChatMessage
            key={m.id}
            message={m}
            moderator={moderator}
            onAction={onAction}
            focused={focus?.id === m.id}
          />
        ))}
      </ol>
      {emptyText && messages.length === 0 && (
        <p className="chat-note chat-messages-empty">{emptyText}</p>
      )}
      {away ? (
        <button
          type="button"
          className="chat-new-messages"
          onClick={() => {
            onLatest();
            showNewest();
          }}
        >
          Back to latest
        </button>
      ) : (
        unseen && (
          <button type="button" className="chat-new-messages" onClick={showNewest}>
            New messages
          </button>
        )
      )}
    </div>
  );
}
