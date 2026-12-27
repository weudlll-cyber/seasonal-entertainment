// ============================================================
// File:        chatFixtures.js
// Path:        client/src/test/chatFixtures.js
// Project:     Seasonal Entertainment
// Description: Test helper for the chat tests: the usual rooms, the answers of GET /chat/rooms
//              and of a room's messages, and a room message as the server lists it (a text from
//              mia in General; a test passes the fields that differ).
// ============================================================

export const GENERAL = { slug: 'general', name: 'General', canWrite: true };
export const HELP = { slug: 'help', name: 'Help', canWrite: true };
export const ANNOUNCEMENTS = { slug: 'announcements', name: 'Announcements', canWrite: false };

// The three rooms most tests list, in the order the server lists them.
export const ROOMS = [GENERAL, ANNOUNCEMENTS, HELP];

// GET /chat/rooms: the rooms and what the caller is in them.
export const roomsAnswer = (rooms = [GENERAL], { guestName = null, moderator = false } = {}) => ({
  body: { ok: true, rooms, me: { guestName, moderator } },
});

// GET /chat/rooms/<room>/messages.
export const messagesAnswer = (messages = []) => ({ body: { ok: true, messages } });

export const roomMessage = (id, fields = {}) => ({
  id,
  room: 'general',
  author: 'mia',
  isGuest: false,
  kind: 'text',
  body: `message ${id}`,
  media: null,
  file: null,
  preview: null,
  createdAt: '2026-10-17T18:00:00.000Z',
  hiddenAt: null,
  ...fields,
});
