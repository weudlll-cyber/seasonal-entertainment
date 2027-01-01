// ============================================================
// File:        VoiceDraftPanel.jsx
// Path:        client/src/chat/VoiceDraftPanel.jsx
// Project:     Seasonal Entertainment
// Description: The voice message being made, above the composer's field (docs/CHAT.md, "Voice
//              messages"). Recording: a running timer with the time left, Stop and Cancel, and
//              the warnings (one minute before the longest length, 90 % of the file limit),
//              announced to screen readers without stopping, a small level bar (hidden from screen
//              readers) and, once the input has been silent for 3 seconds, one line saying so
//              (announced once; the recording goes on). Stopped, by the member or by itself
//              at a limit (with a note saying so): the recording to play, Send and Discard. A
//              failed send keeps it with the reason and a Retry. Reaching a limit is never an
//              error: the recording is never refused, only kept. The state lives in
//              voiceDraft.js, so closing the panel or changing room does not lose it; a panel
//              that goes away mid-recording stops it, whole.
// ============================================================

import { useEffect } from 'react';
import { useSiteSettings } from '../session/SessionContext.jsx';
import ChatButton from './ChatButton.jsx';
import VoicePlayer from './VoicePlayer.jsx';
import { useVoiceDraft } from './useVoiceDraft.js';
import { clock, voiceLimits } from './voiceRules.js';
import { ActionMessage } from '@seasonal/kit/react';

// A member who prefers no motion sees the bar move in five steps instead of continuously.
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// The input level as a small horizontal bar. Decoration only: the recording's timer and the
// silence hint carry the meaning, so it is hidden from screen readers.
function LevelBar({ level }) {
  const shown = reducedMotion() ? Math.ceil(level * 5) / 5 : level;
  return (
    <span className="chat-voice-draft__meter" aria-hidden="true">
      <span className="chat-voice-draft__level" style={{ width: `${Math.round(shown * 100)}%` }} />
    </span>
  );
}

// scope: as VoiceButton. upload(blob, seconds): stores the recording and returns what the message
// carries (a room's upload, or a conversation's encrypted file). deliver(upload): sends the
// message with it and answers whether it went out.
export default function VoiceDraftPanel({ scope, upload, deliver }) {
  const settings = useSiteSettings();
  const { draft, state } = useVoiceDraft(scope);
  // Closing the drawer or changing room mid-recording keeps what was said.
  useEffect(() => () => draft.leave(), [draft]);

  if (state.status === 'idle') return null;
  const left = voiceLimits(settings).maxSeconds - state.seconds;
  const recording = state.status === 'recording';
  const busy = state.status === 'sending';
  return (
    <div
      className="chat-voice-draft"
      role="group"
      aria-label={recording ? 'Recording a voice message' : 'Voice message to send'}
    >
      {recording ? (
        <>
          <div className="chat-voice-draft__line">
            <span className="chat-voice-draft__dot" aria-hidden="true" />
            <span>Recording</span>
            <span className="chat-voice-draft__timer">{clock(state.seconds)}</span>
            <span>({clock(left)} left)</span>
            {state.metered && <LevelBar level={state.level} />}
          </div>
          {/* Present from the start, so the hint is announced once when it is put in. */}
          <div aria-live="polite">
            {state.metered && state.silent && (
              <p className="chat-note chat-voice-draft__hint">
                No sound is coming in. Check your microphone.
              </p>
            )}
          </div>
          <div className="chat-voice-draft__buttons">
            <ChatButton icon="stop" text="Stop" onClick={() => draft.stop()} />
            <ChatButton icon="close" text="Cancel" secondary onClick={() => draft.cancel()} />
          </div>
        </>
      ) : (
        <>
          <VoicePlayer src={state.url} seconds={state.seconds} />
          <div className="chat-voice-draft__buttons">
            <ChatButton
              icon="send"
              text={state.status === 'failed' ? 'Retry' : 'Send voice message'}
              disabled={busy}
              onClick={() => draft.send(upload, deliver)}
            />
            <ChatButton
              icon="close"
              text="Discard"
              secondary
              disabled={busy}
              onClick={() => draft.discard()}
            />
          </div>
        </>
      )}
      {/* One live region, present from the start, so what is put into it is announced. */}
      <div aria-live="polite">
        {(state.warning ?? state.note) && (
          <div className="chat-notice">
            <ActionMessage tone="done">{state.warning ?? state.note}</ActionMessage>
          </div>
        )}
      </div>
      {state.error && (
        <div className="chat-notice">
          <ActionMessage tone="error">{state.error}</ActionMessage>
        </div>
      )}
    </div>
  );
}
