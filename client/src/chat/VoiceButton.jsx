// ============================================================
// File:        VoiceButton.jsx
// Path:        client/src/chat/VoiceButton.jsx
// Project:     Seasonal Entertainment
// Description: The composer's microphone button (docs/CHAT.md, "Voice messages"): starts a
//              recording for its scope (a room or a conversation), 44 px, showing "Voice message"
//              and named "Record a voice message" (its tooltip too). It waits while a recording
//              or an unsent one is there (the panel above the field shows that one), and while
//              the message already carries an attachment (a message has one). A microphone the browser refused says why, beside the button.
//              Not shown where this browser cannot record (no recorder, no secure page).
// ============================================================

import { useSiteSettings } from '../session/SessionContext.jsx';
import ChatButton from './ChatButton.jsx';
import { useVoiceDraft } from './useVoiceDraft.js';
import { canRecordHere, voiceLimits } from './voiceRules.js';
import { ActionMessage } from '@seasonal/kit/react';

// scope: where the recording belongs; blocked: the message has an attachment already.
export default function VoiceButton({ scope, blocked = false }) {
  const settings = useSiteSettings();
  const { draft, state } = useVoiceDraft(scope);
  if (!canRecordHere()) return null;
  return (
    <div className="chat-upload">
      <ChatButton
        icon="mic"
        text="Voice message"
        aria-label="Record a voice message"
        secondary
        className="chat-button--voice"
        title="Record a voice message"
        disabled={blocked || state.status !== 'idle'}
        onClick={() => draft.start(voiceLimits(settings))}
      />
      {state.status === 'idle' && state.error && (
        <div className="chat-notice">
          <ActionMessage tone="error">{state.error}</ActionMessage>
        </div>
      )}
    </div>
  );
}
