// ============================================================
// File:        CallChat.jsx
// Path:        client/src/calls/CallChat.jsx
// Project:     Seasonal Entertainment
// Description: The call's chat beside the stage: the chat module's compact ChatPanel with the
//              call's unlisted room, and a collapse button. Collapsed, it is a slim vertical
//              tab with how many messages arrived meanwhile (useNewMessageCount); this browser
//              remembers the choice (useChatCollapsed.js). Below 1000px the chat is a
//              drawer instead, opened from the page header (callPage.css). After the call
//              the chat says it is closed, and "No messages in this call." when it is empty.
// ============================================================

import Icon from '../app/icons.jsx';
import { ChatPanel, useNewMessageCount } from '../chat/index.js';

// After the call its chat is read-only (server: endCall.js): said plainly, and an empty one
// says so instead of showing a blank box (seen 2026-11-13).
const ENDED_CHAT = {
  emptyText: 'No messages in this call.',
  readOnlyNote: "This call's chat is closed.",
};

// room: the chat room's slug; status: the call's status (a new one reloads the chat: it is
// read-only once the call ended); onCollapse(collapsed): tells the page, which narrows its
// chat column.
export default function CallChat({ room, status, collapsed, onCollapse }) {
  const news = useNewMessageCount(room, collapsed);
  if (collapsed) {
    const label = news > 0 ? `Show the call chat, ${news} new` : 'Show the call chat';
    return (
      <aside id="call-chat" className="call-page__chat call-chat--collapsed" aria-label="Call chat">
        <button
          type="button"
          className="call-chat__tab"
          aria-label={label}
          aria-expanded="false"
          onClick={() => onCollapse(false)}
        >
          <Icon name="chat" size={20} />
          <span className="call-chat__tab-text" aria-hidden="true">
            Chat
          </span>
          {news > 0 && (
            <span className="chat-count chat-count--room" aria-hidden="true">
              {news > 99 ? '99+' : news}
            </span>
          )}
        </button>
      </aside>
    );
  }
  return (
    <aside id="call-chat" className="call-page__chat" aria-label="Call chat">
      <button
        type="button"
        className="call-chat__collapse"
        aria-label="Collapse the call chat"
        aria-expanded="true"
        data-tooltip="Collapse the chat"
        onClick={() => onCollapse(true)}
      >
        <Icon name="chevron" size={18} />
      </button>
      <ChatPanel
        key={status}
        room={room}
        variant="compact"
        unlisted
        {...(status === 'ended' && ENDED_CHAT)}
      />
    </aside>
  );
}
