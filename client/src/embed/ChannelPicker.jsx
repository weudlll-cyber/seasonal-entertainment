// ============================================================
// File:        ChannelPicker.jsx
// Path:        client/src/embed/ChannelPicker.jsx
// Project:     Seasonal Entertainment
// Description: The low embedded chat's channel picker, in the input's row instead of the tab row
//              (EmbedChatPage.jsx): one native select of the rooms the reader may read and, for
//              members, "Private messages", each with its unread count; the tabs' two badges sit
//              on its corner. A closed select cannot wrap its text, so the choice is written
//              out above the select (which lies invisible over it): two lines at most, and only
//              the chevron where the picker is narrow (EmbedChat.css).
// ============================================================

import { UnreadCount, useChatRooms, useUnread } from '../chat/index.js';

// The select's value for private messages: no room slug holds an "@".
export const DIRECT = '@direct';

const counted = (name, count) => (count ? `${name} (${count})` : name);

// value: the room's slug or DIRECT; onPick(value); member: private messages are offered.
export default function ChannelPicker({ value, onPick, member }) {
  const { info } = useChatRooms();
  const unread = useUnread();
  const options = (info?.rooms ?? []).map((room) => ({
    value: room.slug,
    label: counted(room.name, unread.room(room.slug)),
  }));
  if (member) {
    options.push({ value: DIRECT, label: counted('Private messages', unread.directTotal) });
  }
  const chosen = options.find((option) => option.value === value)?.label ?? '';
  return (
    <span className="embed-channel">
      <span className="embed-channel__shown" aria-hidden="true">
        <span className="embed-channel__name two-lines">{chosen}</span>
      </span>
      <select
        aria-label="Channel"
        title={chosen || undefined}
        value={value ?? ''}
        onChange={(e) => onPick(e.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span className="embed-channel__counts">
        <UnreadCount
          count={unread.roomTotal}
          kind="room"
          label={`${unread.roomTotal} unread in rooms`}
        />
        <UnreadCount
          count={member ? unread.directTotal : 0}
          kind="direct"
          label={`${unread.directTotal} unread private messages`}
        />
      </span>
    </span>
  );
}
