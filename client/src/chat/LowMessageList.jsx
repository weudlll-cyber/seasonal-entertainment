// ============================================================
// File:        LowMessageList.jsx
// Path:        client/src/chat/LowMessageList.jsx
// Project:     Seasonal Entertainment
// Description: The messages of a low chat panel (ChatPanel with low; the 100 px strip of a game):
//              the newest ones — the author's figure bust (AuthorFigure, one line high), author,
//              Guest or staff badge and text, wrapping to at most two lines (then an ellipsis,
//              whole in the tooltip); an attachment or poll without text is named; a
//              voice message also has its play button (ChatLowVoice.css: at least 24 px high).
//              Up to three show, as many as fit whole (the kit's useWholeItems). Plain text only: no
//              links, name menus or "…" menu, which have no room here. Showing the newest moves
//              the read marker, as MessageList does.
// ============================================================

import { useWholeItems } from '@seasonal/kit/react';
import { Fragment, useEffect } from 'react';
import Breakable from '../components/Breakable.jsx';
import { useSession } from '../session/SessionContext.jsx';
import AuthorFigure from './AuthorFigure.jsx';
import { STAFF_BADGES } from './staffBadges.js';
import VoicePlayer from './VoicePlayer.jsx';
import { useFileLinks } from './useFileLinks.js';
import './ChatLow.css';
import './ChatLowVoice.css';

const SHOWN = 3;
const KINDS = { sticker: 'Sticker', gif: 'GIF' };

// What stands for a message without text.
function stands(message) {
  if (message.pollId) return 'Poll';
  if (message.file?.kind === 'voice') return '[voice message]';
  if (message.file) return message.file.removed ? 'File removed' : `File: ${message.file.name}`;
  return KINDS[message.kind] ?? '';
}

// A voice message can be played here, never recorded: the play button only, beside its words.
function LowVoice({ file }) {
  const linked = useFileLinks(file);
  return linked && <VoicePlayer compact src={linked.audioUrl} seconds={file.seconds} />;
}

// The parts before the text, each with a place to wrap after it (no space: the text stays as
// written).
function parts(message) {
  const staff = STAFF_BADGES[message.authorRole];
  return [
    <span
      className={`chat-low-message__author${staff ? ` chat-message__meta--${message.authorRole}` : ''}`}
    >
      <strong>
        <Breakable text={message.author} />
      </strong>
    </span>,
    staff && <span className={`chat-badge chat-badge--${message.authorRole}`}>{staff}</span>,
    message.isGuest && <span className="chat-badge">Guest</span>,
    message.isSystem && <span className="chat-badge">Site</span>,
  ].filter(Boolean);
}

// newest: the kit never hides an item marked data-sk-own (the viewer's own, in its words), which
// is how the newest message stays even where the strip is lower than it. Temporary: remove the
// mark when the kit has a "keep at least one" setting (docs/BACKLOG.md, the useWholeItems finding).
function LowMessage({ message, mentionsMe, newest }) {
  const text = message.body || stands(message);
  return (
    <li
      className={`chat-low-message${message.hiddenAt ? ' chat-message--hidden' : ''}${mentionsMe ? ' chat-message--mention' : ''}`}
      title={`${message.author}: ${text}`}
      data-sk-own={newest ? '' : undefined}
    >
      {/* One child inside the clamped box, so its parts flow as one text. */}
      <span className="chat-low-message__body two-lines">
        <span>
          <AuthorFigure figure={message.authorFigure} authorId={message.authorId} />
          {parts(message).map((part, i) => (
            <Fragment key={i}>
              {part}
              <wbr />
            </Fragment>
          ))}
          <span className="chat-low-message__text">{text}</span>
        </span>
      </span>
      {message.file?.kind === 'voice' && <LowVoice file={message.file} />}
    </li>
  );
}

export default function LowMessageList({ roomName, messages, onSeen }) {
  const { user } = useSession();
  const newestId = messages.at(-1)?.id;
  useEffect(() => {
    if (newestId) onSeen(newestId);
  }, [newestId, onSeen]);
  const shown = messages.slice(-SHOWN);
  // Only whole messages, the newest first to keep: the kit hides the older ones that do not fit.
  const wholeItems = useWholeItems({ fromEnd: true });
  return (
    <ol ref={wholeItems} className="chat-low-messages" aria-label={`Messages in ${roomName}`}>
      {shown.map((m, index) => (
        <LowMessage
          key={m.id}
          message={m}
          newest={index === shown.length - 1}
          mentionsMe={Boolean(user) && (m.mentions ?? []).some((who) => who.id === user.id)}
        />
      ))}
    </ol>
  );
}
