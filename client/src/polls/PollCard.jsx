// ============================================================
// File:        PollCard.jsx
// Path:        client/src/polls/PollCard.jsx
// Project:     Seasonal Entertainment
// Description: One poll (the Polls page; docs/POLLS.md): its question, when it ends or ended,
//              the number of votes and whether it is anonymous; the vote form while the viewer
//              may vote (PollVote), the rule of when its results show ("Results after you
//              vote" / "after the poll ends"; organisers and admins: live), "You voted" with
//              the way to change it where the poll allows, the results when the server shows
//              them (PollResults), otherwise why not ("Results after the end", "Sign in to
//              vote", "Voting from <steps>" for a member without the step); a team poll says
//              so; a call's poll counts down (Countdown) and, on the Polls page, links its
//              call. Organisers and admins end it early, extend it, and switch anonymous
//              before the first vote; admins delete it after a question. Every change reloads
//              the lists (pollsChanged).
// ============================================================

import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/http.js';
import { formatWhen } from '../app/dates.js';
import { FormField } from '../components/FormField.jsx';
import Countdown from './Countdown.jsx';
import PollResults from './PollResults.jsx';
import PollVote from './PollVote.jsx';
import { pollsChanged } from './usePolls.js';
import { ActionButton, ConfirmButton, Panel } from '@seasonal/kit/react';

// A call's poll counts down (it lasts minutes); others name their end.
function endLine(poll) {
  if (!poll.open) return `Ended ${formatWhen(poll.endedAt ?? poll.endsAt)}`;
  if (poll.endsAt && poll.callId) return <Countdown endsAt={poll.endsAt} />;
  return poll.endsAt ? `Ends ${formatWhen(poll.endsAt)}` : 'Ends by hand';
}

// When the results show, in words for the viewer and for the team (who read it about members).
const RULE_WORDS = {
  after_vote: { viewer: 'after you vote', team: 'after their vote' },
  after_end: { viewer: 'after the poll ends', team: 'after the poll ends' },
};

// When the results show (decided 2026-11-11: every voter sees the rule); organisers and admins
// see them live whatever it says.
function resultsRule(poll, canManage) {
  const afterEnd = poll.resultsWhen === 'after_end';
  // A vote has already met "after you vote": nothing left to announce to this viewer.
  if (!canManage && poll.voted && !afterEnd) return null;
  const words = RULE_WORDS[afterEnd ? 'after_end' : 'after_vote'];
  return canManage
    ? `You see live results. Members: results ${words.team}.`
    : `Results ${words.viewer}.`;
}

// signedIn: whether someone is signed in (guests get a sign-in hint); canManage, canDelete:
// the list's answer; showCall: name the call or chat room a poll was started in (the Polls
// page).
export default function PollCard({ poll, signedIn, canManage, canDelete, showCall = false }) {
  const [extendTo, setExtendTo] = useState('');

  // What a button of this poll asks the server; the kit's buttons show a refusal under themselves.
  const ask = (path, options) => () => api(`/polls/${poll.id}${path}`, options);

  const votes = `${poll.votes} ${poll.votes === 1 ? 'vote' : 'votes'}`;
  const rule = poll.open && resultsRule(poll, canManage);
  return (
    <li>
      <Panel scroll={false} className="poll-card" level={2} title={poll.question} titleLook="plain">
        <p className="poll-card__meta">
          {endLine(poll)} · {votes} · {poll.anonymous ? 'Anonymous' : 'Not anonymous'}
          {poll.voters === 'team' && ' · Organisers and admins only'}
          {poll.createdBy && ` · by ${poll.createdBy}`}
          {showCall && poll.roomSlug && (
            <>
              {' · in the room '}
              <Link to={`/chat?room=${encodeURIComponent(poll.roomSlug)}`}>{poll.roomName}</Link>
            </>
          )}
          {showCall && poll.callId && (
            <>
              {' · in the call '}
              <Link to={`/calls/${poll.callId}`}>{poll.callTitle}</Link>
            </>
          )}
        </p>
        {rule && <p className="poll-card__rule">{rule}</p>}
        {poll.canVote && poll.voted && (
          <p>
            You voted. You can change your vote until the poll ends
            {poll.anonymous && ' (it is anonymous: your earlier answers are not shown)'}.
          </p>
        )}
        {poll.canVote && <PollVote poll={poll} onVoted={pollsChanged} />}
        {poll.open && signedIn && !poll.mayVote && poll.steps.length > 0 && (
          <p>Voting from {poll.steps.join(' or ')}.</p>
        )}
        {poll.open && !signedIn && (
          <p>
            <Link to="/login">Sign in</Link> to vote.
          </p>
        )}
        {poll.voted && !poll.canVote && poll.open && <p>You voted.</p>}
        {poll.results ? (
          <PollResults poll={poll} />
        ) : (
          poll.open && poll.voted && <p>The results show after the end.</p>
        )}
        {canManage && poll.open && (
          <div className="poll-card__manage" role="group" aria-label="Manage this poll">
            <ConfirmButton
              label="End now"
              question="End this poll now? Nobody can vote after that."
              confirmLabel="End now"
              action={ask('/end', { method: 'POST' })}
              onDone={pollsChanged}
            />
            <FormField
              label="New end"
              type="datetime-local"
              className="search-input"
              value={extendTo}
              onChange={(e) => setExtendTo(e.target.value)}
            />
            <ActionButton
              disabled={!extendTo}
              action={() =>
                ask('/extend', {
                  method: 'POST',
                  // datetime-local has no time zone: the browser's own, turned into UTC here.
                  body: { endsAt: new Date(extendTo).toISOString() },
                })()
              }
              onDone={pollsChanged}
            >
              Extend
            </ActionButton>
            {poll.votes === 0 && (
              <ActionButton
                action={ask('/anonymous', { method: 'POST', body: { anonymous: !poll.anonymous } })}
                onDone={pollsChanged}
              >
                {poll.anonymous ? 'Make it not anonymous' : 'Make it anonymous'}
              </ActionButton>
            )}
          </div>
        )}
        {canDelete && (
          <ConfirmButton
            danger
            label="Delete poll"
            question="Delete this poll and its votes for good?"
            confirmLabel="Delete"
            keepLabel="Keep it"
            action={ask('', { method: 'DELETE' })}
            onDone={pollsChanged}
          />
        )}
      </Panel>
    </li>
  );
}
