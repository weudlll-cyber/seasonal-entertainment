// ============================================================
// File:        EmbedCallView.jsx
// Path:        client/src/embed/EmbedCallView.jsx
// Project:     Seasonal Entertainment
// Description: What the call view inside a game shows (EmbedCallPage.jsx holds its state;
//              docs/GAME-INTEGRATION.md section 9). Four forms by the frame's size
//              (callView.js formOf): the 16:9 picture (letterboxed: a row of controls — the
//              Recording mark, Mute or Listen again, Leave, Open the call page, Collapse, all
//              44 px — above the call page's Stage, so nothing lies over a tile or a name; while
//              not listening, Listen and the call's state in the middle); the
//              48 px column (LIVE and recording marks, Listen or Mute with a ring while someone
//              on the stage talks, Expand); the phone's 48 px strip (the same, with the name of
//              who speaks); the low row of a desktop's 100 px docked strip (the marks over the
//              name, the state or the error; Listen or Mute, Leave, Open the call page; no
//              Expand, which could not act there). The call's sound plays in every form while listening, out of sight
//              too; the picture is left out while the game says the view is out of sight, so
//              no video is received. "Open the call page" opens a new tab: the game stays. A
//              member who is in the shared call elsewhere sees its title and a note, no
//              picture and no Listen. Sound the browser holds back after joining: Listen again.
// ============================================================

import Icon from '../app/icons.jsx';
import LiveBadge from '../calls/LiveBadge.jsx';
import RecordingConsent from '../calls/RecordingConsent.jsx';
import Breakable from '../components/Breakable.jsx';
import Stage from '../calls/Stage.jsx';
import { RoomAudio } from '../calls/TrackMedia.jsx';
import { recordingLabel } from '../calls/recordingLabel.js';
import { spotlightSpeaker } from '../calls/stageModel.js';
import { formOf, onPhone } from './callView.js';
import { ActionMessage } from '@seasonal/kit/react';
import '../calls/callPage.css';
import './EmbedCall.css';

const NO_MENU = () => null;

/** @param {{ icon: string, label: string, onClick: any, pressed?: boolean, talking?: boolean }} props */
function ViewButton({ icon, label, onClick, pressed, talking = false }) {
  return (
    <button
      type="button"
      className={`embed-call__button${talking ? ' embed-call__button--talking' : ''}`}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onClick={onClick}
    >
      <Icon name={icon} size={22} />
    </button>
  );
}

function OpenCallPage({ id }) {
  return (
    <a
      className="embed-call__button"
      href={`/calls/${id}`}
      target="_blank"
      rel="noopener"
      aria-label="Open the call page"
      title="Open the call page"
    >
      <Icon name="external" size={22} />
    </a>
  );
}

const ELSEWHERE = "You're in this call in another tab or on another device. The call plays there.";

// What the view says instead of the call: not started, over, joining, in it elsewhere, left.
function stateText(status, gone, liveStatus) {
  if (gone) return 'This call no longer exists.';
  if (status === 'ended') return 'The call has ended.';
  if (status === 'scheduled') return 'Not started yet';
  if (liveStatus === 'joining') return 'Joining…';
  if (liveStatus === 'elsewhere') return ELSEWHERE;
  if (liveStatus === 'left') return 'You left the call.';
  return null;
}

// Outside a game of this site: only the way to the call page (the calls, for the shared view).
export function RefusedView({ href }) {
  return (
    <main className="embed-call embed-call--refused">
      <p>This call view opens inside the site&apos;s games.</p>
      <a href={href} target="_top">
        Open the call page
      </a>
    </main>
  );
}

// Nothing to show: no call is shared (text), or the first answer has not come (no text).
export function EmptyView({ text }) {
  return (
    <main className="embed-call embed-call--refused">{text && <p role="status">{text}</p>}</main>
  );
}

export default function EmbedCallView({
  id,
  allowed,
  call,
  status,
  gone,
  live,
  size,
  collapsed,
  visible,
  muted,
  onListen,
  onDecline,
  onMute,
  onCollapse,
}) {
  if (!allowed) return <RefusedView href={`/calls/${id}`} />;
  const joined = live.status === 'joined';
  const recording = joined ? live.recording : Boolean(call?.recording);
  const recordingState = joined ? live.recordingState : call?.recordingState;
  const speakers = live.people.filter((p) => p.speaker);
  const talking = speakers.filter((p) => live.activeSpeakers.has(p.identity));
  // Joined, but the browser plays no sound until a click.
  const blocked = joined && live.room?.canPlaybackAudio === false;
  const elsewhere = status === 'live' && live.status === 'elsewhere';
  const canListen =
    blocked || (status === 'live' && !joined && !elsewhere && live.status !== 'joining');
  const form = formOf({ ...size, collapsed, phone: onPhone() });
  const listenOrMute =
    joined && !blocked ? (
      <ViewButton
        icon={muted ? 'volumeOff' : 'volume'}
        label={muted ? 'Unmute the call' : 'Mute the call'}
        pressed={muted}
        talking={talking.length > 0}
        onClick={onMute}
      />
    ) : canListen ? (
      <ViewButton icon="volume" label="Listen" onClick={onListen} />
    ) : null;
  const marks = (
    <>
      {status === 'live' && <LiveBadge />}
      {recording && (
        <span className="embed-call__dot" role="img" aria-label="Being recorded">
          <Icon name="record" size={16} />
        </span>
      )}
    </>
  );
  const text = stateText(status, gone, live.status);
  // Who speaks now, else the spotlight, else the first speaker: the strip's name.
  const speaking = talking[0] ?? spotlightSpeaker(live.spotlight, speakers) ?? speakers[0];
  // The words of the bars: who speaks while joined, else what the view says instead.
  const who = joined ? speaking?.name : text;
  const leave = joined && <ViewButton icon="leave" label="Leave" onClick={live.controls.leave} />;

  let content;
  if (form === 'picture') {
    content = (
      <div className="embed-call__picture">
        <div className="embed-call__top">
          {recording && (
            <span className="call-recording-mark" role="status">
              <Icon name="record" size={16} />
              <span className="embed-call__mark-words">
                {recordingLabel(recordingState, 'Recording')}
              </span>
            </span>
          )}
          {joined && listenOrMute}
          {leave}
          <OpenCallPage id={id} />
          <ViewButton icon="shrink" label="Collapse" onClick={() => onCollapse(true)} />
        </div>
        {joined && live.error && <ActionMessage tone="error">{live.error}</ActionMessage>}
        {joined && visible && (
          <Stage
            speakers={speakers}
            room={live.room}
            spotlight={live.spotlight}
            talking={live.activeSpeakers}
            me={live.people.find((p) => p.isLocal)}
            tileMenu={NO_MENU}
            fit
          />
        )}
        {(!joined || text) && (
          <div className="embed-call__middle">
            {canListen && (
              <button type="button" className="button embed-call__listen" onClick={onListen}>
                <Icon name="volume" size={20} /> Listen
              </button>
            )}
            {elsewhere && (
              <p>
                <strong>{call?.title}</strong>
              </p>
            )}
            {text && <p role="status">{text}</p>}
            {!joined && live.error && <ActionMessage tone="error">{live.error}</ActionMessage>}
          </div>
        )}
      </div>
    );
  } else if (form === 'low') {
    // The one place for words here, so an error takes it too.
    const line = live.error || who;
    content = (
      <div className="embed-call__bar embed-call__bar--low">
        <span className="embed-call__info">
          <span className="embed-call__marks">{marks}</span>
          <span
            className="embed-call__line two-lines"
            role={live.error || !joined ? 'status' : undefined}
            title={line || undefined}
          >
            {line && <Breakable text={line} />}
          </span>
        </span>
        {listenOrMute}
        {leave}
        <OpenCallPage id={id} />
      </div>
    );
  } else {
    content = (
      <div className={`embed-call__bar embed-call__bar--${form}`}>
        <span className="embed-call__marks">{marks}</span>
        {form === 'strip' && (
          <span className="embed-call__name two-lines" title={who ?? undefined}>
            <Breakable text={who ?? ''} />
          </span>
        )}
        {form === 'column' && text && <span className="visually-hidden">{text}</span>}
        {listenOrMute}
        <ViewButton icon="expand" label="Expand" onClick={() => onCollapse(false)} />
      </div>
    );
  }
  return (
    <main className={`embed-call embed-call--${form}`}>
      {content}
      {joined && <RoomAudio room={live.room} muted={muted} />}
      {live.consent && (
        <RecordingConsent onConfirm={live.controls.confirmRecording} onDecline={onDecline} />
      )}
    </main>
  );
}
