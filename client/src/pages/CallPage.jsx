// ============================================================
// File:        CallPage.jsx
// Path:        client/src/pages/CallPage.jsx
// Project:     Seasonal Entertainment
// Description: /calls/:id, one call in the app shell (fixed viewport; nothing scrolls but
//              inner lists): header (LIVE, start time, how many speak and listen), then the
//              stage taking all the height left, the control bar and the listeners, and the
//              call's chat on the right (CallChat: collapsible to a slim tab). On narrow
//              screens the chat opens as a drawer over the page. The sidebar is an icon rail
//              here (Layout, Sidebar). Sound starts only after "Join call" (browsers need a
//              click before they play sound). Not live: what is the case, and the chat. A call
//              linked to an event bot occurrence names that event (docs/CALLS.md). Recording
//              (docs/CALLS.md, "Recording"): organisers start and stop it here (also while it
//              starts); while it runs the call shows a red "Recording" (and, to someone not in
//              it, "Being recorded"), "Recording starts…" until the egress records; a start
//              during the call shows a banner; organisers see "The recording did not start. Try
//              again." after a start that did not come; and joining or sending asks first
//              (RecordingConsent); the recordings are listed with a player (CallRecordings);
//              the call's polls under the stage, started here by organisers and admins
//              (CallPolls; docs/POLLS.md). A call shared with the games says so; organisers and
//              admins share and unshare a planned or live one here (ShareSwitch). A team-only
//              call (seen by the team alone) wears the "Team only" badge, with "Open to
//              everyone" for organisers and admins (TeamOnly.jsx). A live one also
//              lists the games with an open sign-up under the listeners (OpenGamesBox).
//              Admins delete an ended call here ("Delete call", calls/deleteCall.js), and land on
//              the calls list. Sent here by starting a call (calls/callIntent.js), it joins once
//              by itself through the same join as the button, or shows why the start failed; a
//              failed join leaves the Join button and its error, a reload never joins. Joined so,
//              the organiser's microphone goes on, the camera stays off (decided 2026-11-09).
//              Loading the call is asked again while it is refused for the moment (too many
//              reads from one address, a restart, the network): without the answer there is no
//              Join button, and one lost answer must not leave the page without it.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, ApiError } from '../api/http.js';
import CallChat from '../calls/CallChat.jsx';
import { useChatCollapsed } from '../calls/useChatCollapsed.js';
import CallPolls from '../calls/CallPolls.jsx';
import CallRecordings from '../calls/CallRecordings.jsx';
import { useCallIntent } from '../calls/callIntent.js';
import { RECORDING_FAILED, recordingLabel } from '../calls/recordingLabel.js';
import CallStage from '../calls/CallStage.jsx';
import { confirmAndDeleteCall } from '../calls/deleteCall.js';
import LiveBadge from '../calls/LiveBadge.jsx';
import OpenGamesBox from '../calls/OpenGamesBox.jsx';
import RecordingConsent from '../calls/RecordingConsent.jsx';
import ShareSwitch from '../calls/ShareSwitch.jsx';
import { OpenToEveryone, TeamOnlyBadge } from '../calls/TeamOnly.jsx';
import { useCallRoom } from '../calls/useCallRoom.js';
import { callsChanged } from '../calls/useCallsSummary.js';
import { formatWhen } from '../app/dates.js';
import Icon from '../app/icons.jsx';
import { FormMessage } from '../components/FormField.jsx';
import '../calls/callPage.css';

export const RETRY_MS = 5000;

// A refusal that passes (429, a server error, no answer at all: api/http.js's 'no_answer'),
// unlike "no such call".
const passing = (err) =>
  !(err instanceof ApiError) || err.code === 'no_answer' || err.status === 429 || err.status >= 500;

const STATUS_TEXT = {
  idle: null,
  joining: 'Joining…',
  left: 'You left the call.',
  ended: 'The call has ended.',
};

export default function CallPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  // { join } or { startError } from the Calls page, this visit only.
  const intent = useCallIntent();
  const autoJoined = useRef(false);
  const micAfterStart = useRef(false);
  // GET /api/calls/:id: { call, canManage, recordingEnabled }.
  const [answer, setAnswer] = useState(null);
  const [version, setVersion] = useState(0); // after a recording or the share changes
  const [attempt, setAttempt] = useState(0); // a load refused for the moment, asked again
  const [loadError, setLoadError] = useState(null);
  const [pollForm, setPollForm] = useState(false); // "Start a poll" opened (CallPolls)
  const [error, setError] = useState(intent.startError ?? null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatCollapsed, setChatCollapsed] = useChatCollapsed();
  const live = useCallRoom(id);

  useEffect(() => {
    let stopped = false;
    let retry = null;
    api(`/calls/${id}`)
      .then((next) => {
        if (stopped) return;
        setAnswer(next);
        setLoadError(null);
      })
      .catch((err) => {
        if (stopped) return;
        setLoadError(err.message);
        if (passing(err)) retry = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
      });
    return () => {
      stopped = true;
      clearTimeout(retry);
    };
  }, [id, live.status, live.recording, version, attempt]);
  // Just started by this organiser: join once the call is known to be live, as "Join call" does.
  const liveNow = answer?.call.status === 'live';
  useEffect(() => {
    if (!intent.join || !liveNow || autoJoined.current || live.status !== 'idle') return;
    autoJoined.current = true;
    live.controls.join();
  }, [intent.join, liveNow, live.status, live.controls]);
  // Not in the call, a recording starting: asked again until it records or is given up (in
  // the call the room's metadata says it).
  const startingOutside =
    live.status !== 'joined' && ['starting', 'waiting'].includes(answer?.call.recordingState);
  useEffect(() => {
    if (!startingOutside) return undefined;
    const again = setTimeout(() => setVersion((v) => v + 1), RETRY_MS);
    return () => clearTimeout(again);
  }, [startingOutside, version]);
  // Joined that way and on the stage (organisers start there while it has room): the
  // microphone on, once, through the button's own toggle, so a running recording asks first
  // (useCallRoom.js sending) and a refused microphone shows as the page's error line, the call
  // joined. The camera stays off; an ordinary join turns nothing on.
  const onStage = live.people.some((p) => p.isLocal && p.speaker);
  useEffect(() => {
    if (!intent.join || micAfterStart.current || live.status !== 'joined' || !onStage) return;
    micAfterStart.current = true;
    live.controls.toggleMicrophone();
  }, [intent.join, live.status, onStage, live.controls]);
  // An ended call changes the list and the sidebar's LIVE badge.
  useEffect(() => {
    if (live.status === 'ended') callsChanged();
  }, [live.status]);

  if (!answer) return <FormMessage error={loadError} />;
  const info = answer.call;
  const joined = live.status === 'joined';
  const recording = joined ? live.recording : info.recording;
  const recordingState = joined ? live.recordingState : info.recordingState;
  const recordingFailedAt = joined ? live.recordingFailedAt : info.recordingFailedAt;
  const canRecord = answer.canManage && answer.recordingEnabled && info.status === 'live';

  async function toggleRecording() {
    setError(null);
    try {
      await api(`/calls/${id}/recording/${recording ? 'stop' : 'start'}`, { method: 'POST' });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  }
  // Admins only, an ended call only (the server's canDelete): afterwards the calls list.
  async function removeCall() {
    setError(null);
    try {
      if (!(await confirmAndDeleteCall(info))) return;
      callsChanged();
      navigate('/calls', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  }
  const speakers = live.people.filter((p) => p.speaker).length;
  return (
    <section
      className={`call-page${chatOpen ? ' call-page--chat-open' : ''}${chatCollapsed ? ' call-page--chat-collapsed' : ''}`}
    >
      <header className="call-page__header">
        <h1>
          {/* At most two lines, so a long title leaves the stage its room on a phone. */}
          <span className="two-lines" title={info.title}>
            {info.title}
          </span>{' '}
          {info.status === 'live' && <LiveBadge />}
          {info.teamOnly && <TeamOnlyBadge />}
          {joined && recording && (
            <span className="call-recording-mark" role="status">
              <Icon name="record" size={16} />
              {recordingLabel(recordingState, 'Recording')}
            </span>
          )}
        </h1>
        <p className="call-page__facts">
          {info.status === 'live' && `Started ${formatWhen(info.startedAt)}`}
          {info.status === 'scheduled' && 'This call has not started yet.'}
          {info.status === 'ended' && 'This call has ended.'}
          {info.event && ` · Event: ${info.event.name}`}
          {info.sharedWithGames && ' · Shared with the games'}
          {!joined && recording && ` · ${recordingLabel(recordingState, 'Being recorded')}`}
          {joined && ` · ${speakers} speaking · ${live.people.length - speakers} listening`}
        </p>
        {canRecord && (
          <button type="button" className="button button--secondary" onClick={toggleRecording}>
            {recording ? 'Stop recording' : 'Start recording'}
          </button>
        )}
        {answer.canManage && info.status === 'live' && !pollForm && (
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setPollForm(true)}
          >
            Start a poll
          </button>
        )}
        {answer.canManage && info.status !== 'ended' && (
          <ShareSwitch call={info} onChanged={() => setVersion((v) => v + 1)} />
        )}
        {answer.canManage && (
          <OpenToEveryone call={info} onChanged={() => setVersion((v) => v + 1)} />
        )}
        {answer.canDelete && info.status === 'ended' && (
          <button type="button" className="button button--secondary" onClick={removeCall}>
            Delete call
          </button>
        )}
        <button
          type="button"
          className="button button--secondary call-page__chat-button"
          aria-expanded={chatOpen}
          aria-controls="call-chat"
          onClick={() => setChatOpen(!chatOpen)}
        >
          {chatOpen ? 'Hide chat' : 'Show chat'}
        </button>
        {/* Inside the header: the page is a grid of header, stage and chat. */}
        {live.recordingNotice && (
          <p className="banner call-recording-banner" role="status">
            {recordingLabel(recordingState, 'This call is now being recorded')}{' '}
            <button
              type="button"
              className="button button--secondary"
              onClick={live.controls.dismissRecordingNotice}
            >
              Dismiss
            </button>
          </p>
        )}
        {/* Only while nothing records: a new start clears it on the server. */}
        {answer.canManage && info.status === 'live' && !recording && recordingFailedAt && (
          <FormMessage error={RECORDING_FAILED} />
        )}
        <FormMessage error={error ?? loadError} />
      </header>
      <div className="call-page__main">
        {joined ? (
          <CallStage call={live} />
        ) : (
          <div className="call-page__join">
            {info.status === 'live' && live.status !== 'ended' && (
              <button type="button" className="button" onClick={() => live.controls.join()}>
                Join call
              </button>
            )}
            <p role="status">{STATUS_TEXT[live.status]}</p>
            <FormMessage error={live.error} />
            <CallRecordings callId={id} canManage={answer.canManage} version={version} />
          </div>
        )}
        {/* Under the listeners (or, before joining, under the join area): only a live call
            shared with the games, only while a game has an open round. */}
        <OpenGamesBox call={info} version={version} />
        {/* Under the stage (an auto row of the main column; the stage keeps the rest). */}
        <CallPolls
          callId={Number(id)}
          creating={pollForm && info.status === 'live'}
          onDone={() => setPollForm(false)}
        />
      </div>
      {live.consent && (
        <RecordingConsent
          onConfirm={live.controls.confirmRecording}
          onDecline={live.controls.declineRecording}
        />
      )}
      {info.chatRoom && (
        <CallChat
          room={info.chatRoom}
          status={info.status}
          collapsed={chatCollapsed}
          onCollapse={setChatCollapsed}
        />
      )}
    </section>
  );
}
