// ============================================================
// File:        CallCard.jsx
// Path:        client/src/calls/CallCard.jsx
// Project:     Seasonal Entertainment
// Description: One call in the /calls list: title, LIVE mark, when (planned, started or ended, in
//              the viewer's time zone), description, who created it, a link to the call's page
//              (dates in the site's one format, app/dates.js); for a planned call "Add to calendar"
//              and the member's reminder (CallActions.jsx); for organisers and admins the Start /
//              End button its status allows and, on a planned call, its event bot occurrence
//              (EventSelect.jsx); for admins, on an ended call, "Delete <title>"
//              (calls/deleteCall.js). A call whose recording runs says "Being recorded", or
//              "Recording starts…" until the egress records. The shared call says "Shared with
//              the games"; organisers and admins have the switch on a planned or live call
//              (ShareSwitch.jsx). A team-only call (only the team is ever sent one) wears the
//              "Team only" badge, and organisers and admins have "Open to everyone" on it
//              (TeamOnly.jsx).
// ============================================================

import { Panel } from '@seasonal/kit/react';
import { Link } from 'react-router';
import { formatWhen } from '../app/dates.js';
import CallActions from './CallActions.jsx';
import EventSelect from './EventSelect.jsx';
import LiveBadge from './LiveBadge.jsx';
import { recordingLabel } from './recordingLabel.js';
import ShareSwitch from './ShareSwitch.jsx';
import { OpenToEveryone, TeamOnlyBadge } from './TeamOnly.jsx';

function timeLine(call) {
  if (call.status === 'live') return `Started ${formatWhen(call.startedAt)}`;
  if (call.status === 'ended') return `Ended ${formatWhen(call.endedAt)}`;
  return call.scheduledFor ? `Planned for ${formatWhen(call.scheduledFor)}` : 'Not planned yet';
}

// reminded: this member has a reminder for it; onAction(call, 'start' | 'end') and
// onLink(call, occurrenceId | null): only passed to organisers and admins, with events (the
// bot's upcoming occurrences); onDelete(call): only passed to admins; onShared(): only passed
// to organisers and admins, after their switch changed what is shared.
export default function CallCard(props) {
  const { call, reminded, onAction, onLink, onDelete, onShared, events } = props;
  return (
    <li>
      <Panel
        scroll={false}
        className={`call-card call-card--${call.status}`}
        level={3}
        title={
          <>
            {call.title}
            {call.status === 'live' && <LiveBadge />}
            {call.teamOnly && <TeamOnlyBadge />}
          </>
        }
      >
        {call.recording && (
          <p className="call-card__recording">
            {recordingLabel(call.recordingState, 'Being recorded')}
          </p>
        )}
        <p className="call-card__time">{timeLine(call)}</p>
        {call.sharedWithGames && <p>Shared with the games</p>}
        {call.description && <p>{call.description}</p>}
        {call.createdBy && <p className="call-card__by">Created by {call.createdBy}</p>}
        <p>
          {call.status === 'live' ? (
            <Link to={`/calls/${call.id}`} className="button" title={`Open ${call.title}`}>
              <span className="two-lines">Open {call.title}</span>
            </Link>
          ) : (
            <Link to={`/calls/${call.id}`}>Details of {call.title}</Link>
          )}
        </p>
        <CallActions call={call} reminded={reminded} />
        {onLink && call.status === 'scheduled' && (
          <EventSelect
            label={`Event of ${call.title}`}
            // The entry holding the linked copy (a link may name any channel's copy); one no
            // longer in the bot's list shows as "No event".
            value={events.find((o) => o.ids.includes(call.botOccurrenceId))?.id ?? null}
            onChange={(id) => onLink(call, id)}
            occurrences={events}
          />
        )}
        {onShared && call.status !== 'ended' && <ShareSwitch call={call} onChanged={onShared} />}
        {onShared && <OpenToEveryone call={call} onChanged={onShared} />}
        {onDelete && call.status === 'ended' && (
          <div className="call-card__actions">
            <button
              className="button button--secondary"
              type="button"
              onClick={() => onDelete(call)}
            >
              Delete {call.title}
            </button>
          </div>
        )}
        {onAction && call.status !== 'ended' && (
          <div className="call-card__actions">
            {call.status === 'scheduled' && (
              <button className="button" type="button" onClick={() => onAction(call, 'start')}>
                Start {call.title}
              </button>
            )}
            <button
              className="button button--secondary"
              type="button"
              onClick={() => onAction(call, 'end')}
            >
              {call.status === 'live' ? `End ${call.title} for everyone` : `Cancel ${call.title}`}
            </button>
          </div>
        )}
      </Panel>
    </li>
  );
}
