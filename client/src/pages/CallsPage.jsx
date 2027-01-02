// ============================================================
// File:        CallsPage.jsx
// Path:        client/src/pages/CallsPage.jsx
// Project:     Seasonal Entertainment
// Description: /calls: live calls on top, then upcoming and recent ones (docs/CALLS.md).
//              Organisers and admins create, start and end calls here; admins delete an ended
//              one completely (calls/deleteCall.js). Without a call service
//              admins see "not configured"; the sidebar hides Calls from everyone else then.
//              SE style: the Calls header with the play-button quarter; an empty list shows a
//              friendly card instead (never a bare "None."). Planned calls offer "Add to
//              calendar" and, to members, "Remind me on this site" (CallActions.jsx). Organisers
//              link a planned call to an event bot occurrence (docs/CALLS.md). "All recordings"
//              leads to the archive (/calls/recordings). A call made without a planned start is
//              started at once, and starting a call leads to its page, joined there
//              (calls/callIntent.js; docs/CALLS.md, "Starting a call"). Organisers share a call
//              with the games here, on its card or as they create it (calls/ShareSwitch.jsx).
// ============================================================

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api/http.js';
import { useKeptLoad } from '../api/useKeptLoad.js';
import CallCard from '../calls/CallCard.jsx';
import CallForm from '../calls/CallForm.jsx';
import { goToCall } from '../calls/callIntent.js';
import { deleteCallRequest } from '../calls/deleteCall.js';
import { sendOrAskToReplace } from '../calls/shareWithGames.js';
import PageHeader from '../brand/PageHeader.jsx';
import { callsChanged } from '../calls/useCallsSummary.js';
import { useSession } from '../session/SessionContext.jsx';
import { ActionMessage, Panel, useAction, useConfirm } from '@seasonal/kit/react';
import '../calls/calls.css';

const LEAD = 'Community calls with speakers on stage and everyone listening.';
const SECTIONS = [
  ['live', 'Live now'],
  ['upcoming', 'Upcoming'],
  ['recent', 'Recent'],
];
// What an empty section says: [title, line].
const EMPTY = {
  live: [
    'No call is live right now',
    'When an organiser starts a community call, it shows up here.',
  ],
  upcoming: ['No call is planned yet', 'Organisers announce the next community calls here.'],
  recent: ['No calls yet', 'Calls that have ended show up here.'],
};

export default function CallsPage() {
  const { user } = useSession();
  const navigate = useNavigate();
  const [version, setVersion] = useState(0);
  const confirm = useConfirm();
  const doing = useAction(); // a card's start, end or event change: one at a time, its refusal
  const [events, setEvents] = useState([]); // the bot's upcoming occurrences, for organisers
  const userId = user?.id;

  // Once the account is known (undefined while it loads): one read for the right reader, not a
  // first one for "nobody yet" that the account's read then replaces.
  const known = user !== undefined;
  const list = useKeptLoad(
    () => (known ? api('/calls') : null),
    `${String(known)}|${String(userId)}|${String(version)}`
  );
  const data = list.value ?? null;
  const error = doing.error ?? list.error;
  const canManage = Boolean(data?.canManage);
  const canDelete = Boolean(data?.canDelete);

  useEffect(() => {
    if (!canManage) return;
    api('/calls/bot-occurrences')
      .then((answer) => setEvents(answer.occurrences))
      .catch(() => setEvents([])); // the picker then offers "No event" only
  }, [canManage]);

  // After a change: this list and the sidebar's LIVE badge reload.
  const changed = () => {
    setVersion((v) => v + 1);
    callsChanged();
  };

  const act = (call, action) =>
    doing.run(async () => {
      await api(`/calls/${call.id}/${action}`, { method: 'POST' });
      changed();
      // A started call: on to its page, joined there.
      if (action === 'start') goToCall(navigate, call.id, { join: true });
    });

  const remove = (call) => confirm.ask(deleteCallRequest(call, changed));

  const link = (call, botOccurrenceId) =>
    doing.run(async () => {
      await api(`/calls/${call.id}/event`, { method: 'PUT', body: { botOccurrenceId } });
      changed();
    });

  // Without a planned start, "Start call now": the two calls an organiser would make (create,
  // then start), then its page, joined there. A start that fails leaves the call planned and
  // shows why on its page. false: another call is shared and stays so; nothing was created.
  // reset(): empties the form, also when the creating comes after the organiser's "Replace it".
  async function create(call, reset) {
    // Set inside the callback, which has run once `sent` is true.
    /** @type {any} */
    let created;
    return sendOrAskToReplace(
      async (replace) => {
        const body = { ...call, ...(replace && { replace }) };
        ({ call: created } = await api('/calls', { method: 'POST', body }));
      },
      confirm.ask,
      async () => {
        reset();
        changed();
        if (call.scheduledFor) return;
        try {
          await api(`/calls/${created.id}/start`, { method: 'POST' });
          changed();
          goToCall(navigate, created.id, { join: true });
        } catch (err) {
          goToCall(navigate, created.id, { startError: err.message });
        }
      }
    );
  }

  if (data && !data.configured) {
    return (
      <section className="page">
        <PageHeader quarter="calls" title="Calls" lead={LEAD} />
        <p>
          {user?.role === 'admin'
            ? 'Calls are not configured: the call service keys are missing (docs/CALLS.md).'
            : 'There are no calls.'}
        </p>
      </section>
    );
  }

  return (
    <section className="page page--wide">
      <PageHeader quarter="calls" title="Calls" lead={LEAD} />
      <p>
        <Link to="/calls/recordings">All recordings</Link>
      </p>
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
      {confirm.element}
      {data &&
        SECTIONS.map(([key, title]) => (
          <section key={key} aria-label={title} className="calls-section">
            <h2>{title}</h2>
            {data.calls[key].length === 0 ? (
              <Panel scroll={false} className="calls-none" label={EMPTY[key][0]}>
                <p className="calls-none__title">{EMPTY[key][0]}</p>
                <p className="calls-section__empty">{EMPTY[key][1]}</p>
              </Panel>
            ) : (
              <ul className="call-list">
                {data.calls[key].map((call) => (
                  <CallCard
                    key={call.id}
                    call={call}
                    reminded={data.reminders?.includes(call.id)}
                    onAction={canManage ? act : null}
                    onLink={canManage ? link : null}
                    onDelete={canDelete ? remove : null}
                    onShared={canManage ? changed : null}
                    events={events}
                  />
                ))}
              </ul>
            )}
          </section>
        ))}
      {/* After the lists: live calls stay on top (decided 2026-10-18). */}
      {canManage && (
        <CallForm onCreate={create} events={events} canRecord={Boolean(data?.recordingEnabled)} />
      )}
    </section>
  );
}
