// ============================================================
// File:        ChatMessage.jsx
// Path:        client/src/chat/ChatMessage.jsx
// Project:     Seasonal Entertainment
// Description: One chat message: the author's figure bust (AuthorFigure; members only), author
//              (with a Guest badge; an admin's or organiser's name in
//              its role colour with an Admin / Organiser badge; a member's name opens the name
//              menu, NameMenu; the site's own messages, the weekly recap, carry a Site badge and
//              their site paths as links; the author's Discord steps after the name and staff
//              badge, StepBadge, variant C), local time, then its text (MessageParts: members'
//              https links become links, @mentions name chips) and its sticker / GIF from the
//              site's library, a link preview card (PreviewCard), an uploaded file (MessageFile),
//              and its "…" menu (MessageMenu: Report; for moderators Hide / Mute / Ban / Remove
//              file / Remove preview / Pin / Unpin). A message that mentions the reader is
//              highlighted for them; a pinned one carries a small pin mark beside its time
//              (ChatPins.css), and the one a jump landed on (focused) is outlined.
// ============================================================

import ChatPollCard from '../polls/ChatPollCard.jsx';
import { useSession } from '../session/SessionContext.jsx';
import AuthorFigure from './AuthorFigure.jsx';
import MessageFile from './MessageFile.jsx';
import MessageMenu, { roomMessageActions } from './MessageMenu.jsx';
import { MessageMedia, MessageText } from './MessageParts.jsx';
import NameMenu from './NameMenu.jsx';
import PreviewCard from './PreviewCard.jsx';
import StepBadge from './StepBadge.jsx';
import Icon from '../app/icons.jsx';
import { STAFF_BADGES } from './staffBadges.js';
import './ChatMessage.css';
import './ChatPins.css';

const time = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

export default function ChatMessage({ message, moderator, onAction, focused = false }) {
  const { user } = useSession();
  // A message mentioning the reader stands out for them.
  const mentionsMe = Boolean(user) && (message.mentions ?? []).some((m) => m.id === user.id);
  const staff = STAFF_BADGES[message.authorRole];
  return (
    <li
      className={`chat-message${message.hiddenAt ? ' chat-message--hidden' : ''}${mentionsMe ? ' chat-message--mention' : ''}${focused ? ' chat-message--focus' : ''}`}
      data-message-id={message.id}
    >
      <div
        className={`chat-message__meta${staff ? ` chat-message__meta--${message.authorRole}` : ''}`}
      >
        <AuthorFigure figure={message.authorFigure} authorId={message.authorId} />
        {/* The site's own message: no account behind its name, so no name menu. */}
        {message.isSystem ? (
          <strong>{message.author}</strong>
        ) : (
          <NameMenu name={message.author} authorId={message.authorId} steps={message.authorSteps} />
        )}
        {staff && <span className={`chat-badge chat-badge--${message.authorRole}`}>{staff}</span>}
        <StepBadge steps={message.authorSteps} />
        {message.isGuest && <span className="chat-badge">Guest</span>}
        {message.isSystem && <span className="chat-badge">Site</span>}
        <time dateTime={message.createdAt}>{time(message.createdAt)}</time>
        {message.pinned && (
          <span className="chat-pin-mark" role="img" aria-label="Pinned" title="Pinned">
            <Icon name="pin" size={14} />
          </span>
        )}
        {message.hiddenAt && <em>hidden by {message.hiddenBy}</em>}
      </div>
      {message.body && (
        <p className="chat-message__text">
          <MessageText
            body={message.body}
            linkify={!message.isGuest}
            sitePaths={message.isSystem}
            mentions={message.mentions ?? []}
          />
        </p>
      )}
      {(message.kind === 'sticker' || message.kind === 'gif') && (
        <MessageMedia kind={message.kind} media={message.media} />
      )}
      {/* A poll's card (docs/POLLS.md): voted right here, live like the Polls page. */}
      {message.pollId && <ChatPollCard pollId={message.pollId} />}
      {message.file && <MessageFile file={message.file} />}
      {message.preview && <PreviewCard preview={message.preview} />}
      {message.previewHeld && (
        <p className="chat-note">Preview hidden from others until the reports are reviewed.</p>
      )}
      <MessageMenu
        items={roomMessageActions(message, moderator, onAction)}
        author={message.author}
      />
    </li>
  );
}
