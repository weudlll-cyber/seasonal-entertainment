// ============================================================
// File:        TeamOnly.jsx
// Path:        client/src/calls/TeamOnly.jsx
// Project:     Seasonal Entertainment
// Description: Team-only calls (docs/CALLS.md, "Team-only calls"; decided 2026-12-04): the
//              "Team only" badge a call shows while only organisers and admins can see it (on its
//              card, its page and the event lists; only the team ever receives such a call), and
//              the "Open to everyone" button for organisers and admins. The button asks first
//              (the browser's confirmation, as deleting a call does, deleteCall.js), then POST
//              /api/calls/:id/open; it cannot be undone, which the question says.
// ============================================================

import { useState } from 'react';
import { api } from '../api/http.js';
import { FormMessage } from '../components/FormField.jsx';
import './TeamOnly.css';

// Visible text, not decorative: it tells a screen reader who can see the call.
export function TeamOnlyBadge() {
  return <span className="team-badge">Team only</span>;
}

export const openToEveryoneQuestion = (call) =>
  `Open the call "${call.title}" to everyone? Its page, recordings, polls and chat become ` +
  'visible to every visitor, and it cannot be made team only again.';

// call: { id, title, teamOnly }; onChanged(): after the server opened it. Nothing for a call that
// is open already.
export function OpenToEveryone({ call, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (!call.teamOnly) return null;

  async function open() {
    if (!window.confirm(openToEveryoneQuestion(call))) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/calls/${call.id}/open`, { method: 'POST' });
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className="button button--secondary"
        disabled={busy}
        aria-label={`Open ${call.title} to everyone`}
        onClick={open}
      >
        Open to everyone
      </button>
      <FormMessage error={error} />
    </div>
  );
}
