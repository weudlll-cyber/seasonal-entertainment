// ============================================================
// File:        ChatComposer.jsx
// Path:        client/src/chat/ChatComposer.jsx
// Project:     Seasonal Entertainment
// Description: Where a visitor writes in a room: the guest note, the message being written
//              (optional text plus at most one attachment, shown above the field with an ×),
//              the picker (emojis go into the text at the cursor; a member's sticker or GIF
//              becomes the attachment), a member's "Attach file" (an uploaded image or PDF
//              becomes the attachment), a member's microphone (a voice message: VoiceButton,
//              VoiceDraftPanel) and Send, which sends both as one message. In a room, a
//              member typing "@" gets mention suggestions (MentionSuggestions). The buttons carry
//              an icon and their text; the compact variant (the drawer, a call's chat) shows one
//              row — field and icon buttons, the texts kept as their names and tooltips
//              (ChatComposer.css, ChatButton.jsx).
//              A host may follow the draft (onDraft) and show something above the field
//              (above: a direct message's link preview card, DirectConversation.jsx).
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { MESSAGE_MAX } from '@seasonal-entertainment/shared/chatRules.js';
import ChatButton from './ChatButton.jsx';
import ChatPicker from './ChatPicker.jsx';
import ComposerAttachment from './ComposerAttachment.jsx';
import ComposerUpload from './ComposerUpload.jsx';
import VoiceButton from './VoiceButton.jsx';
import VoiceDraftPanel from './VoiceDraftPanel.jsx';
import { useMentionSuggestions } from './MentionSuggestions.jsx';
import './ChatComposer.css';

// onSend(payload) resolves true when the message went out (then text and attachment clear).
// payload: { body, attachment?: { type: 'sticker' | 'gif', itemId } | { type: 'file', uploadId } }.
// files: offer "Attach file" to members (false where uploads are refused); uploadFile, accept:
// a direct message's own upload (encrypted first) and file types (ComposerUpload).
// room: the room's slug, for @mention suggestions (none in direct messages, none for guests).
// onDraft(text): told every change of the text (also its clearing after sending); above: shown
// above the field; actions: more buttons before Send (a room's "Poll" for organisers and
// admins, ChatPanel.jsx; never in direct messages). lead: a host's control at the start of the
// low form's row (ChatLow.css). voice: { scope, upload(blob, seconds) } offers members the
// microphone (docs/CHAT.md, "Voice messages"), null where voice messages are off or only played
// (the embedded chat): the recording is sent as the message's one attachment, with the text.
/**
 * @param {{ user: any, guestName?: any, onSend: any, files?: boolean, room?: any, onDraft?: any,
 *   above?: any, uploadFile?: any, accept?: string, actions?: any, lead?: any, voice?: any }} props
 */
export default function ChatComposer({
  user,
  guestName,
  onSend,
  files = true,
  room = null,
  onDraft,
  above = null,
  uploadFile,
  accept,
  actions = null,
  lead = null,
  voice = null,
}) {
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState(null); // { type, item } or { type: 'file', upload }
  const field = useRef(null);
  const mentions = useMentionSuggestions({ field, draft, setDraft, room: user ? room : null });
  useEffect(() => onDraft?.(draft), [draft, onDraft]);

  // Inserts at the cursor (or replaces the selection), never beyond the length limit, and
  // puts the cursor right after the emoji.
  function insertEmoji(emoji) {
    const { selectionStart: start, selectionEnd: end } = field.current;
    const next = draft.slice(0, start) + emoji + draft.slice(end);
    if (next.length > MESSAGE_MAX) return;
    setDraft(next);
    // A frame later the composer may be gone (the panel closed): then there is nothing to do.
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  async function submit(event) {
    event.preventDefault();
    const payload = { body: draft };
    if (attachment?.type === 'file')
      payload.attachment = { type: 'file', uploadId: attachment.upload.id };
    else if (attachment) payload.attachment = { type: attachment.type, itemId: attachment.item.id };
    if (await onSend(payload)) {
      setDraft('');
      setAttachment(null);
    }
  }

  // Sends the message with the stored recording; answers whether it went out (the draft keeps
  // the recording otherwise, voiceDraft.js).
  async function deliverVoice(stored) {
    const sent = await onSend({ body: draft, attachment: { type: 'file', uploadId: stored.id } });
    if (sent) setDraft('');
    return sent;
  }

  return (
    <form className="chat-composer" onSubmit={submit}>
      {lead && <div className="chat-composer__lead">{lead}</div>}
      {!user && (
        <p className="chat-note">
          {guestName
            ? `You are writing as ${guestName} (guest). Links are for members only.`
            : 'You are a guest: your first message gets a guest name. Links are for members only.'}
        </p>
      )}
      {attachment && (
        <ComposerAttachment attachment={attachment} onRemove={() => setAttachment(null)} />
      )}
      {voice && user && (
        <VoiceDraftPanel scope={voice.scope} upload={voice.upload} deliver={deliverVoice} />
      )}
      {above}
      {mentions.list}
      <label>
        <span className="chat-label">Message</span>
        <textarea
          ref={field}
          rows={2}
          maxLength={MESSAGE_MAX}
          value={draft}
          {...mentions.fieldProps}
          onChange={(e) => {
            setDraft(e.target.value);
            mentions.trackCaret(e);
          }}
          onKeyDown={mentions.onKeyDown}
        />
      </label>
      <div className="chat-composer__actions">
        <ChatPicker
          member={Boolean(user)}
          onEmoji={insertEmoji}
          onMedia={(type, item) => setAttachment({ type, item })}
        />
        {user && files && (
          <ComposerUpload
            onUploaded={(upload) => setAttachment({ type: 'file', upload })}
            send={uploadFile}
            accept={accept}
          />
        )}
        {voice && user && <VoiceButton scope={voice.scope} blocked={Boolean(attachment)} />}
        {actions}
        <ChatButton icon="send" text="Send" type="submit" disabled={!draft.trim() && !attachment} />
      </div>
    </form>
  );
}
