// ============================================================
// File:        messageTime.js
// Path:        client/src/chat/messageTime.js
// Project:     Seasonal Entertainment
// Description: The time a chat message shows beside its author: the reader's local hours and
//              minutes, 24-hour clock (a room's message and a direct message alike).
// ============================================================

export const messageTime = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
