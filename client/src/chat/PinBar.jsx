// ============================================================
// File:        PinBar.jsx
// Path:        client/src/chat/PinBar.jsx
// Project:     Seasonal Entertainment
// Description: The slim bar under an opened room's header while the room has pinned messages
//              (docs/CHAT.md, "Pinned messages"): a pin mark, the current pin's sender and the
//              start of its text on one line (cut with an ellipsis), "n of m", and previous /
//              next arrows to page through the pins (newest pin first). Activating the text
//              jumps to that message in the list (onJump). Nothing at all without pins, and
//              never in the compact chat inside a game (ChatPanel's pins).
// ============================================================

import { useState } from 'react';
import Icon from '../app/icons.jsx';
import './ChatPins.css';

const KINDS = { sticker: 'Sticker', gif: 'GIF' };

// What the bar says for a message without text (as the low list does).
function summary(message) {
  if (message.body) return message.body;
  if (message.pollId) return 'Poll';
  if (message.file) return message.file.removed ? 'File removed' : `File: ${message.file.name}`;
  return KINDS[message.kind] ?? '';
}

// pins: newest first, each { id, message }; onJump(messageId).
export default function PinBar({ pins, onJump }) {
  const [index, setIndex] = useState(0);
  if (pins.length === 0) return null;
  // A pin removed live can leave the index past the end: show the last one then.
  const at = Math.min(index, pins.length - 1);
  const { message } = pins[at];
  const text = summary(message);
  const step = (by) => setIndex((at + by + pins.length) % pins.length);
  const several = pins.length > 1;
  return (
    <div className="chat-pins" role="region" aria-label="Pinned messages">
      <button
        type="button"
        className="chat-pins__jump"
        title={`${message.author}: ${text}`}
        aria-label={`Go to pinned message from ${message.author}: ${text}`}
        onClick={() => onJump(message.id)}
      >
        <Icon name="pin" size={16} />
        <span className="chat-pins__line two-lines">
          <strong>{message.author}</strong> {text}
        </span>
      </button>
      <span className="chat-pins__count" aria-live="polite">
        {at + 1} of {pins.length}
      </span>
      {several && (
        <>
          <button
            type="button"
            className="chat-pins__step"
            aria-label="Previous pinned message"
            title="Previous pinned message"
            onClick={() => step(-1)}
          >
            <Icon name="chevronLeft" size={18} />
          </button>
          <button
            type="button"
            className="chat-pins__step"
            aria-label="Next pinned message"
            title="Next pinned message"
            onClick={() => step(1)}
          >
            <Icon name="chevronRight" size={18} />
          </button>
        </>
      )}
    </div>
  );
}
