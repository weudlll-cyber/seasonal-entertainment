// ============================================================
// File:        ConnectionLimitNotice.jsx
// Path:        client/src/chat/ConnectionLimitNotice.jsx
// Project:     Seasonal Entertainment
// Description: The chat area's line when the server refused this page's live connection as one
//              too many (connection.js; the limit is a site setting, named by the server, docs/CHAT.md): what
//              to do, and "Try again". Nothing otherwise. Shown by the room and direct-message panels.
// ============================================================

import { ActionMessage } from '@seasonal/kit/react';
import { useEffect, useState } from 'react';
import { connectionRefused, onConnectionRefused, retryConnection } from './connection.js';

export default function ConnectionLimitNotice() {
  const [refused, setRefused] = useState(connectionRefused);
  useEffect(() => onConnectionRefused(setRefused), []);
  if (!refused) return null;
  const { limit } = refused;
  return (
    <div className="chat-notice">
      <ActionMessage tone="error">
        You have the chat open in too many windows{limit > 0 ? ` (at most ${limit})` : ''}. Close
        one and try again.{' '}
        <button className="chat-link-button" type="button" onClick={retryConnection}>
          Try again
        </button>
      </ActionMessage>
    </div>
  );
}
