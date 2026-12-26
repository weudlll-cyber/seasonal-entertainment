// ============================================================
// File:        messageList.js
// Path:        client/src/chat/messageList.js
// Project:     Seasonal Entertainment
// Description: A list of chat messages kept by id, for a room (useChatRoom.js) and a direct
//              conversation (useDirectConversation.js) alike.
// ============================================================

// Fetched messages merged into the list: one entry per id (the fetched copy wins), by id.
// A plain replace would drop a message pushed while the fetch was on its way.
export function mergeMessages(list, fetched) {
  const byId = new Map(list.map((m) => [m.id, m]));
  fetched.forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}
