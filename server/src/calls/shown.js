// ============================================================
// File:        shown.js
// Path:        server/src/calls/shown.js
// Project:     Seasonal Entertainment
// Description: What the browser sees of a call row: never the call service's room name, the
//              flags as booleans, and the slug of the call's chat room. Shared by the call
//              routes (routes.js), the event link (eventRoutes.js) and the games' share
//              (sharedRoutes.js).
// ============================================================

// chat: mountChat's handle (chat/mount.js).
export const shown = (call, chat) => {
  const { roomName, chatRoomId, recordFromStart, sharedWithGames, teamOnly, ...rest } = call;
  return {
    ...rest,
    recordFromStart: Boolean(recordFromStart),
    sharedWithGames: Boolean(sharedWithGames),
    teamOnly: Boolean(teamOnly),
    chatRoom: chatRoomId ? (chat.rooms.find(chatRoomId)?.slug ?? null) : null,
  };
};
