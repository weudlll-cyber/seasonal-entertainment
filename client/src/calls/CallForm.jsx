// ============================================================
// File:        CallForm.jsx
// Path:        client/src/calls/CallForm.jsx
// Project:     Seasonal Entertainment
// Description: Creating a call (organisers and admins): title, optional description, an
//              optional planned start in the browser's local time (sent as UTC) and, optionally,
//              the event bot occurrence it belongs to (EventSelect.jsx). Without a planned start
//              the button reads "Start call now" (the Calls page then starts the call and joins
//              it, docs/CALLS.md, "Starting a call"); with one, "Create call". It switches as the
//              field changes. While recording is set up and allowed (canRecord), "Record from the
//              start" (off by default): starting the call starts its recording too (docs/CALLS.md,
//              "Recording"). "Share with the games" (off by default) makes it the shared call.
//              "Team only" (off by default): only organisers and admins see the call, until it
//              is opened to everyone (TeamOnly.jsx; docs/CALLS.md, "Team-only calls").
// ============================================================

import { useState } from 'react';
import { FormField } from '../components/FormField.jsx';
import { SubmitButton } from '../components/KitButtons.jsx';
import EventSelect from './EventSelect.jsx';
import { ActionMessage, useAction } from '@seasonal/kit/react';

const EMPTY = {
  title: '',
  description: '',
  when: '',
  event: null,
  recordFromStart: false,
  sharedWithGames: false,
  teamOnly: false,
};

// onCreate({ title, description, scheduledFor, botOccurrenceId, recordFromStart,
// sharedWithGames, teamOnly }) resolves when saved (and, with no scheduledFor, started) — to false when
// nothing was created, which keeps the fields — and throws on an error. events: the bot's
// upcoming occurrences for the picker.
export default function CallForm({ onCreate, events, canRecord }) {
  const [call, setCall] = useState(EMPTY);
  const { busy, error, run } = useAction();
  const set = (name) => (event) => setCall({ ...call, [name]: event.target.value });

  function submit(event) {
    event.preventDefault();
    void run(async () => {
      const reset = () => setCall(EMPTY);
      const created = await onCreate(
        {
          title: call.title,
          description: call.description,
          // datetime-local has no time zone: the browser's own, turned into UTC here.
          scheduledFor: call.when ? new Date(call.when).toISOString() : null,
          botOccurrenceId: call.event,
          recordFromStart: canRecord && call.recordFromStart,
          sharedWithGames: call.sharedWithGames,
          teamOnly: call.teamOnly,
        },
        reset
      );
      if (created !== false) reset();
    });
  }

  return (
    <form className="form card" aria-label="New call" onSubmit={submit}>
      <h2>New call</h2>
      <FormField label="Title" type="text" value={call.title} onChange={set('title')} required />
      <label className="form-field">
        <span className="form-field__label">Description (optional)</span>
        <textarea rows={3} value={call.description} onChange={set('description')} />
      </label>
      <FormField
        label="Planned start (optional)"
        type="datetime-local"
        value={call.when}
        onChange={set('when')}
      />
      <EventSelect
        label="Event of the event bot (optional)"
        value={call.event}
        onChange={(event) => setCall({ ...call, event })}
        occurrences={events}
      />
      {canRecord && (
        <label className="form-check">
          <input
            type="checkbox"
            checked={call.recordFromStart}
            onChange={(event) => setCall({ ...call, recordFromStart: event.target.checked })}
          />
          <span>Record from the start</span>
        </label>
      )}
      <label className="form-check">
        <input
          type="checkbox"
          checked={call.sharedWithGames}
          onChange={(event) => setCall({ ...call, sharedWithGames: event.target.checked })}
        />
        <span>Share with the games</span>
      </label>
      <label className="form-check">
        <input
          type="checkbox"
          checked={call.teamOnly}
          onChange={(event) => setCall({ ...call, teamOnly: event.target.checked })}
        />
        <span>Team only (only organisers and admins can see it)</span>
      </label>
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
      <SubmitButton busy={busy}>{call.when ? 'Create call' : 'Start call now'}</SubmitButton>
    </form>
  );
}
