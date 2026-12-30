// ============================================================
// File:        ChatPanel.jsx
// Path:        client/src/chat/ChatPanel.jsx
// Project:     Seasonal Entertainment
// Description: The chat module's one public component (docs/CHAT.md): a room's live messages,
//              per-message actions and the composer, for whoever is signed in (or a guest);
//              the connection-limit line when the live connection was refused (too many);
//              for organisers and admins a "Poll" button that opens the poll form for this
//              room (polls/PollForm.jsx; its card then shows in the timeline); the room's pin
//              bar over its messages (PinBar.jsx) where pins are shown.
//              Self-contained: data, the shared live connection and styles live in this
//              folder; it needs only its props and the site's account context.
// ============================================================

import { useState } from 'react';
import PollForm from '../polls/PollForm.jsx';
import { useSession } from '../session/SessionContext.jsx';
import ChatButton, { ChatVariant } from './ChatButton.jsx';
import ChatComposer from './ChatComposer.jsx';
import ConnectionLimitNotice from './ConnectionLimitNotice.jsx';
import LowMessageList from './LowMessageList.jsx';
import MessageList from './MessageList.jsx';
import PinBar from './PinBar.jsx';
import RoomTabs from './RoomTabs.jsx';
import { useChatRoom } from './useChatRoom.js';
import { usePins } from './usePins.js';
import { uploadRoomVoice } from './voiceUpload.js';
import { ActionMessage } from '@seasonal/kit/react';
import './ChatPanel.css';
import './ChatPanelVariants.css';
import './ChatPicker.css';
import './ChatFavourites.css';

// room: slug of the room shown; when it changes the panel follows (a host's room picker).
// variant: 'full' (a page of its own) or 'compact' (a box beside other content); also given to
// its buttons (ChatVariant, ChatButton.jsx).
// showRoomTabs: let the reader switch between their rooms (favourites first, RoomTabs);
// unlisted: the room may be one not in the room lists (a call's chat, or a link to one), so it
// is asked for by name.
// roomNote: a host's line for its own room (RoomPanel: "This room isn't available."), shown
// until the reader picks another room.
// files: the composer's "Attach file" for members (ChatComposer); false where uploads are refused
// (it also goes while the "File uploads in rooms" setting is off).
// guestPrompt: shown to a guest instead of the composer where a guest cannot write (the chat
// embedded on another site: a guest name needs a cookie there); null keeps the guest composer.
// emptyText: said inside the list once the room's messages have loaded and there are none
// (a call's chat after the call); null leaves an empty list empty.
// readOnlyNote: the host's own words where the reader cannot write (a call's chat after the
// call: "This call's chat is closed."); null keeps the general line.
// low: the host's box is under 120 px high (a game's docked strip): the newest messages one line
// each and a one-row composer with Send alone (LowMessageList, ChatLow.css); compact only.
// lead: the host's control at the start of that row (the embed's channel picker).
// voice: false where voice messages are only played, not recorded (the embedded chat); else the
// microphone shows to members while the "Voice messages in rooms" setting is on.
// pins: the pin bar over the messages (docs/CHAT.md, "Pinned messages"); false where the chat
// is embedded in a game, which shows no pins; never in the low form either.
export default function ChatPanel({
  room: roomInput,
  variant = 'full',
  showRoomTabs = false,
  unlisted = false,
  files = true,
  guestPrompt = null,
  roomNote = null,
  emptyText = null,
  readOnlyNote = null,
  low = false,
  lead = null,
  voice = true,
  pins: showPins = true,
}) {
  const { user, settings } = useSession();
  const chat = useChatRoom(roomInput, user, unlisted);
  const { info, room, current } = chat;
  const pins = usePins(room, user, showPins && !low);
  const roomName = current?.name ?? room;
  const [pollForm, setPollForm] = useState(false); // the room's poll form is open
  // Where the composer is not: the host's lead stays beside the line that says why.
  const instead = (line) =>
    lead ? (
      <div className="chat-low-row">
        {lead}
        {line}
      </div>
    ) : (
      line
    );

  // Under the messages: the read-only note, a guest's prompt, or the composer (with the poll
  // form for organisers and admins, docs/POLLS.md).
  function footer() {
    if (!current) return null;
    if (!current.canWrite) {
      return instead(
        <p className="chat-note">
          {readOnlyNote ?? 'You can read this room, but not write in it.'}
        </p>
      );
    }
    if (!user && guestPrompt) return instead(guestPrompt);
    return (
      <>
        {pollForm && (
          <div className="chat-poll-form">
            <PollForm room={room} onCreated={() => setPollForm(false)} />
          </div>
        )}
        <ChatComposer
          user={user}
          guestName={info.me.guestName}
          onSend={chat.send}
          room={room}
          files={files && settings['chat.uploads']}
          lead={lead}
          voice={
            voice && settings['chat.voiceRooms']
              ? { scope: `room:${room}`, upload: uploadRoomVoice }
              : null
          }
          actions={
            info.me.moderator && (
              <ChatButton
                icon="poll"
                text={pollForm ? 'Close poll form' : 'Poll'}
                secondary
                aria-expanded={pollForm}
                onClick={() => setPollForm(!pollForm)}
              />
            )
          }
        />
      </>
    );
  }

  return (
    <section
      className={`se-chat se-chat--${variant}${showRoomTabs ? ' se-chat--rooms' : ''}${low ? ' se-chat--low' : ''}`}
      aria-label={`Chat: ${roomName}`}
    >
      <ChatVariant.Provider value={variant}>
        {showRoomTabs ? (
          <RoomTabs rooms={info?.rooms ?? []} current={room} onPick={chat.setRoom} />
        ) : (
          <p className="chat-panel__title two-lines" title={roomName}>
            {roomName}
          </p>
        )}
        <div className="chat-conversation">
          <PinBar key={room} pins={pins} onJump={chat.jumpTo} />
          {low ? (
            <LowMessageList roomName={roomName} messages={chat.messages} onSeen={chat.markSeen} />
          ) : (
            <MessageList
              room={room}
              roomName={roomName}
              messages={chat.messages}
              emptyText={chat.loaded ? emptyText : null}
              moderator={info?.me.moderator}
              onAction={chat.act}
              onSeen={chat.markSeen}
              focus={chat.focus}
              away={chat.away}
              onLatest={chat.showLatest}
            />
          )}
          <ConnectionLimitNotice />
          {chat.error ? (
            <div className="chat-notice">
              <ActionMessage tone="error">{chat.error}</ActionMessage>
            </div>
          ) : (
            (chat.notice ?? (room === roomInput ? roomNote : null)) && (
              <div className="chat-notice">
                <ActionMessage tone="done">
                  {chat.notice ?? (room === roomInput ? roomNote : null)}
                </ActionMessage>
              </div>
            )
          )}
          {footer()}
        </div>
      </ChatVariant.Provider>
    </section>
  );
}
