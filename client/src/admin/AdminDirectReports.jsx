// ============================================================
// File:        AdminDirectReports.jsx
// Path:        client/src/admin/AdminDirectReports.jsx
// Project:     Seasonal Entertainment
// Description: The admin chat page's "Reported private conversations": who reported whom and
//              why. When the reporter chose to share messages, "Show shared messages" loads the
//              copies (every view is audited on the server), labelled as content provided by
//              the reporter. "Mark reviewed" closes a report; its copies are deleted 90 days
//              later. Moderators can read no private message in any other way.
// ============================================================

import { useState } from 'react';
import { api } from '../api/http.js';
import { formatWhen } from '../app/dates.js';
import { KitButton } from '../components/KitButtons.jsx';
import { useRunAndReload } from './useRunAndReload.js';
import { ActionButton, ActionMessage, Panel } from '@seasonal/kit/react';

export const SHARED_LABEL =
  'Shared by the reporter from a private conversation — content as provided by the reporter';

function SharedCopies({ reportId }) {
  const [copies, setCopies] = useState(null);
  if (!copies) {
    return (
      <ActionButton
        action={async () =>
          setCopies((await api(`/chat/direct-reports/${reportId}/copies`)).copies)
        }
      >
        Show shared messages
      </ActionButton>
    );
  }
  return (
    <Panel
      scroll={false}
      className="report-copies"
      level={4}
      title={SHARED_LABEL}
      titleLook="plain"
    >
      <ul aria-label="Shared messages">
        {copies.map((c) => (
          <li key={c.messageId}>
            <strong>{c.author}</strong> ({formatWhen(c.sentAt)}):{' '}
            {c.text || (c.file ? '' : '(sticker or GIF)')}
            {/* The reporter's decrypted copy of the message's file: a download only. */}
            {c.file && (
              <a href={`/api/chat/direct-reports/${reportId}/files/${c.messageId}`} download>
                Download {c.file.name}
              </a>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export default function AdminDirectReports() {
  const { data, error, run } = useRunAndReload(() => api('/chat/direct-reports'));
  const reports = data?.reports ?? [];

  return (
    <>
      <h3>Reported private conversations</h3>
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
      {reports.length === 0 && <p>No open reports.</p>}
      <ul className="link-list">
        {reports.map((r) => (
          <li key={r.id}>
            <strong>{r.reporter}</strong> reported a private conversation with{' '}
            <strong>{r.partner}</strong>: <q>{r.reason}</q>{' '}
            {r.shared > 0 ? <SharedCopies reportId={r.id} /> : '(no messages shared)'}{' '}
            <KitButton
              onClick={() =>
                run(() => api(`/chat/direct-reports/${r.id}/reviewed`, { method: 'POST' }))
              }
            >
              Mark reviewed
            </KitButton>
          </li>
        ))}
      </ul>
    </>
  );
}
