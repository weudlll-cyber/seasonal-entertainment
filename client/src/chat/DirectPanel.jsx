// ============================================================
// File:        DirectPanel.jsx
// Path:        client/src/chat/DirectPanel.jsx
// Project:     Seasonal Entertainment
// Description: The chat module's direct-message view (public, index.js): "Find a member"
//              (MemberSearch) above the member's private conversations — favourite members first
//              (with an online mark), then the most recent, each with its unread count — or one
//              conversation (DirectConversation). The host passes the member's unlocked key (and
//              shows the unlock step while there is none; docs/CHAT.md). Members only. Above it,
//              the connection-limit line when the live connection was refused
//              (ConnectionLimitNotice).
// ============================================================

import Breakable from '../components/Breakable.jsx';
import { useSession } from '../session/SessionContext.jsx';
import { ChatVariant } from './ChatButton.jsx';
import ConnectionLimitNotice from './ConnectionLimitNotice.jsx';
import DirectConversation from './DirectConversation.jsx';
import MemberSearch from './MemberSearch.jsx';
import UserStar from './UserStar.jsx';
import { showDirect, useDirectPartner } from './directView.js';
import { useDirectConversations } from './useDirect.js';
import { useUnread } from './unread.js';
import UnreadCount from './UnreadCount.jsx';
import { ActionMessage } from '@seasonal/kit/react';
import './ChatPanel.css';
import './ChatPanelVariants.css';
import './ChatPicker.css';
import './ChatDirect.css';

function ConversationList() {
  const { conversations, error } = useDirectConversations();
  const unread = useUnread();
  if (error) {
    return (
      <div className="chat-notice">
        <ActionMessage tone="error">{error}</ActionMessage>
      </div>
    );
  }
  if (!conversations) return null;
  if (conversations.length === 0) {
    return (
      <p className="chat-note">
        No private conversations yet. Choose &quot;Send private message&quot; on a member&apos;s
        name in a room.
      </p>
    );
  }
  return (
    <ul className="chat-direct-list" aria-label="Private conversations">
      {conversations.map(({ partner }) => (
        <li key={partner.id} className="chat-direct-list__row">
          <button
            type="button"
            className="chat-direct-list__item"
            onClick={() => showDirect({ id: partner.id, username: partner.username })}
          >
            <span className="chat-direct-list__name two-lines" title={partner.username}>
              <Breakable text={partner.username} />
            </span>
            {partner.online && <span className="chat-online">online</span>}
            <UnreadCount
              count={unread.direct(partner.id)}
              kind="direct"
              label={`${unread.direct(partner.id)} unread from ${partner.username}`}
            />
          </button>
          <UserStar member={partner} />
        </li>
      ))}
    </ul>
  );
}

// keyId, privateKey: the signed-in member's unlocked key (the host's key state, keys/).
// voice: false where voice messages are only played, not recorded (the embedded chat).
export default function DirectPanel({ keyId, privateKey, variant = 'full', voice = true }) {
  const { user } = useSession();
  const partner = useDirectPartner();
  return (
    <section className={`se-chat se-chat--${variant}`} aria-label="Private messages">
      <ChatVariant.Provider value={variant}>
        <ConnectionLimitNotice />
        {partner ? (
          <DirectConversation
            partner={partner}
            me={user}
            keyId={keyId}
            privateKey={privateKey}
            voice={voice}
          />
        ) : (
          <>
            <MemberSearch />
            <ConversationList />
          </>
        )}
      </ChatVariant.Provider>
    </section>
  );
}
